"""Painel web do DNS Control Pro: API JSON e arquivos estaticos (biblioteca padrao)."""
from __future__ import annotations

import csv
import io
import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

STATIC_DIR = Path(__file__).resolve().parent / "static"

CSV_FORMULA_PREFIXES = ("=", "+", "-", "@", "\\t", "\\r")
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
}


def safe_csv_cell(value):
    """Evita que planilhas interpretem dados do DNS como formulas."""
    cell = "" if value is None else str(value)
    return "'" + cell if cell.startswith(CSV_FORMULA_PREFIXES) else cell


MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


class Handler(BaseHTTPRequestHandler):
    store = None
    dns = None
    server_version = "DNSControlPro/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # silencio no console
        pass

    # ------------------------------------------------------------------ base

    def _send(self, code: int, body: bytes = b"", ctype: str = "application/json; charset=utf-8", extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for key, value in SECURITY_HEADERS.items():
            self.send_header(key, value)
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if body:
            self.wfile.write(body)

    def _json(self, payload, code: int = 200):
        self._send(code, json.dumps(payload, ensure_ascii=False).encode("utf-8"))

    def _error(self, message: str, code: int = 400):
        self._json({"error": message}, code)

    def _body(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return {}
        if length <= 0 or length > 1_000_000:
            return {}
        try:
            data = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            return {}
        return data if isinstance(data, dict) else {}

    def _parts(self) -> list[str]:
        return [p for p in unquote(urlparse(self.path).path).split("/") if p]

    def _status(self) -> dict:
        dns = self.dns
        return {
            "dns_running": bool(getattr(dns, "_running", False)),
            "dns_port": getattr(dns, "port", 53),
            "upstreams": list(getattr(dns, "upstreams", ())),
            "turbo_ttl": getattr(dns, "turbo_ttl", 0),
        }

    # ------------------------------------------------------------------ GET

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/overview":
            payload = self.store.overview()
            payload["status"] = self._status()
            return self._json(payload)
        if path == "/api/devices":
            return self._json({"devices": self.store.list_devices()})
        if path == "/api/export.csv":
            return self._csv()
        if path == "/favicon.ico":
            return self._send(204)
        return self._static(path)

    def _csv(self):
        buf = io.StringIO()
        writer = csv.writer(buf, delimiter=";")
        writer.writerow(["data_hora", "ip", "dominio", "tipo", "bloqueado", "categoria"])
        for row in self.store.export_rows():
            writer.writerow([safe_csv_cell(v) for v in [
                datetime.fromtimestamp(row["ts"]).strftime("%d/%m/%Y %H:%M:%S"),
                row["ip"],
                row["domain"],
                row["qtype"],
                "sim" if row["blocked"] else "nao",
                row["category"],
            ]])
        body = ("\ufeff" + buf.getvalue()).encode("utf-8")
        self._send(200, body, "text/csv; charset=utf-8",
                   {"Content-Disposition": 'attachment; filename="dns-control-pro.csv"'})

    def _static(self, path: str):
        if path in ("", "/"):
            path = "/index.html"
        target = (STATIC_DIR / path.lstrip("/")).resolve()
        try:
            target.relative_to(STATIC_DIR.resolve())
        except ValueError:
            return self._error("arquivo nao encontrado", 404)
        if not target.is_file():
            return self._error("arquivo nao encontrado", 404)
        ctype = MIME.get(target.suffix.lower(), "application/octet-stream")
        self._send(200, target.read_bytes(), ctype)

    # ------------------------------------------------------------------ POST

    def do_POST(self):
        parts = self._parts()
        data = self._body()

        if parts == ["api", "users"]:
            name = str(data.get("name") or "").strip()
            email = str(data.get("email") or "").strip()
            if not name:
                return self._error("Informe o nome do usuario.")
            if len(name) > 80 or len(email) > 120:
                return self._error("Nome ou e-mail muito longo.")
            return self._json({"user": self.store.add_user(name, email)}, 201)

        if parts == ["api", "domains"]:
            created = self.store.add_domain(str(data.get("domain") or ""), str(data.get("category") or "Outros"))
            if not created:
                return self._error("Dominio invalido. Exemplo: instagram.com")
            self._refresh_rules()
            return self._json({"domain": created}, 201)

        if len(parts) == 4 and parts[0] == "api" and parts[1] == "users" and parts[3] == "devices":
            user_id = self._as_int(parts[2])
            ip = str(data.get("ip") or "").strip()
            if user_id is None:
                return self._error("Usuario invalido.", 404)
            if not self.store.assign_device(user_id, ip):
                return self._error("Informe o IP do aparelho.")
            return self._json({"user": self.store.get_user(user_id)})

        return self._error("Rota nao encontrada", 404)

    # ------------------------------------------------------------------ PATCH

    def do_PATCH(self):
        parts = self._parts()
        data = self._body()

        if parts == ["api", "settings"]:
            patch = {k: bool(v) for k, v in data.items() if k in self.store.DEFAULT_SETTINGS}
            settings = self.store.update_settings(patch)
            if self.dns is not None and "turbo" in patch:
                self.dns.set_turbo(settings["turbo"])
            return self._json({"settings": settings})

        if len(parts) == 3 and parts[0] == "api" and parts[1] == "users":
            user_id = self._as_int(parts[2])
            if user_id is None:
                return self._error("Usuario invalido.", 404)
            user = self.store.set_user_active(user_id, bool(data.get("active")))
            if not user:
                return self._error("Usuario nao encontrado.", 404)
            return self._json({"user": user})

        if len(parts) == 3 and parts[0] == "api" and parts[1] == "domains":
            domain_id = self._as_int(parts[2])
            if domain_id is None:
                return self._error("Dominio invalido.", 404)
            self.store.set_domain_blocked(domain_id, bool(data.get("blocked")))
            self._refresh_rules()
            return self._json({"ok": True})

        return self._error("Rota nao encontrada", 404)

    # ------------------------------------------------------------------ DELETE

    def do_DELETE(self):
        parts = self._parts()

        if len(parts) == 3 and parts[0] == "api" and parts[1] == "users":
            user_id = self._as_int(parts[2])
            if user_id is None:
                return self._error("Usuario invalido.", 404)
            self.store.delete_user(user_id)
            return self._json({"ok": True})

        if len(parts) == 3 and parts[0] == "api" and parts[1] == "domains":
            domain_id = self._as_int(parts[2])
            if domain_id is None:
                return self._error("Dominio invalido.", 404)
            self.store.delete_domain(domain_id)
            self._refresh_rules()
            return self._json({"ok": True})

        if len(parts) == 5 and parts[0] == "api" and parts[1] == "users" and parts[3] == "devices":
            self.store.unassign_device(parts[4])
            return self._json({"ok": True})

        return self._error("Rota nao encontrada", 404)

    # ------------------------------------------------------------------ util

    @staticmethod
    def _as_int(value: str):
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    def _refresh_rules(self):
        if self.dns is not None:
            self.dns.refresh_rules(force=True)


def make_server(store, dns, host: str = "0.0.0.0", port: int = 8080) -> ThreadingHTTPServer:
    handler = type("BoundHandler", (Handler,), {"store": store, "dns": dns})
    httpd = ThreadingHTTPServer((host, port), handler)
    httpd.daemon_threads = True
    return httpd
