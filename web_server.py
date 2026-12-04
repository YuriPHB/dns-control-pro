"""Painel web do DNS Control Pro: API JSON e arquivos estaticos (biblioteca padrao)."""
from __future__ import annotations

import csv
import io
import json
import hmac
import time
from http.cookies import SimpleCookie
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from urllib.parse import unquote, urlparse

STATIC_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent)) / "static"

CSV_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")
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
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


class Handler(BaseHTTPRequestHandler):
    store = None
    dns = None
    security = None
    cookie_name = "dcu_session"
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

    def _json(self, payload, code: int = 200, extra=None):
        self._send(code, json.dumps(payload, ensure_ascii=False).encode("utf-8"), extra=extra)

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

    def _ip(self):
        return self.client_address[0]

    def _cookie_token(self):
        try:
            jar = SimpleCookie()
            jar.load(self.headers.get("Cookie", ""))
            return jar[self.cookie_name].value if self.cookie_name in jar else ""
        except Exception:
            return ""

    def _session(self):
        return self.security.session(self._cookie_token())

    def _authorized(self, method="GET"):
        session = self._session()
        if session is None:
            if self.path.startswith("/api/"):
                self._error("Autenticacao necessaria", 401)
            else:
                self._send(302, b"", "text/plain", {"Location": "/login"})
            return False
        if method not in ("GET", "HEAD"):
            if not hmac.compare_digest(self.headers.get("X-CSRF-Token", ""), session["csrf"]):
                self._error("CSRF invalido", 403)
                return False
        return True

    def _valid_mutation(self):
        origin = self.headers.get("Origin")
        if origin:
            from urllib.parse import urlsplit
            site = urlsplit(origin)
            target = self.headers.get("Host", "")
            if site.scheme not in ("http", "https") or site.netloc != target:
                self._error("Origem nao permitida", 403)
                return False
        if not self.headers.get("Content-Type", "").lower().startswith("application/json"):
            self._error("Content-Type deve ser application/json", 415)
            return False
        return True

    def _login(self):
        if self.security.failures(self._ip()) >= 8:
            return self._error("Muitas tentativas; aguarde 10 minutos", 429)
        password = str(self._body().get("password") or "")
        if not self.security.verify(password):
            self.security.audit(self._ip(), "login_fail")
            return self._error("Senha incorreta", 401)
        token, csrf = self.security.create_session()
        self.security.audit(self._ip(), "login_ok")
        cookie = f"{self.cookie_name}={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200"
        if getattr(self.server, "https_enabled", False):
            cookie += "; Secure"
        self._json({"ok": True, "csrf": csrf}, 200, {"Set-Cookie": cookie})

    # ------------------------------------------------------------------ GET

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/favicon.ico":
            return self._send(204)
        if path == "/api/agent/alerts":
            auth = self.headers.get("Authorization", "")
            token = auth[7:] if auth.startswith("Bearer ") else ""
            if not self.security.valid_agent_token(token):
                return self._error("Token do agente invalido", 401)
            from urllib.parse import parse_qs
            try:
                after = int(parse_qs(urlparse(self.path).query).get("after", ["0"])[0])
            except ValueError:
                return self._error("Marcador invalido", 400)
            return self._json(self.security.blocked_events(after))
        if path == "/login":
            if self._session():
                return self._send(302, b"", "text/plain", {"Location": "/"})
            return self._static("/login.html")
        if not self._authorized():
            return
        if path == "/api/session":
            return self._json({"authenticated": True, "csrf": self._session()["csrf"]})
        if path == "/api/audit":
            return self._json({"rows": self.security.audit_rows()})
        if path == "/api/overview":
            payload = self.store.overview()
            payload["status"] = self._status()
            return self._json(payload)
        if path == "/api/devices":
            return self._json({"devices": self.store.list_devices()})
        if path == "/api/export.csv":
            return self._csv()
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
        if not self._valid_mutation():
            return
        if urlparse(self.path).path == "/api/login":
            return self._login()
        if not self._authorized("POST"):
            return
        parts = self._parts()
        data = self._body()
        if parts == ["api", "schedules"]:
            try:
                domain_id = int(data.get("domain_id"))
                result = self.store.set_schedule(
                    domain_id, data.get("days"), data.get("start"), data.get("end"))
            except (ValueError, TypeError) as exc:
                return self._error(str(exc))
            if result is None:
                return self._error("Dominio nao encontrado", 404)
            self._refresh_rules()
            self.security.audit(self._ip(), "schedule_set", str(domain_id))
            return self._json({"schedule":result})
        if parts == ["api", "schedules", "remove"]:
            try:
                domain_id = int(data.get("domain_id"))
            except (ValueError, TypeError):
                return self._error("Dominio invalido")
            self.store.delete_schedule(domain_id)
            self._refresh_rules()
            self.security.audit(self._ip(), "schedule_remove", str(domain_id))
            return self._json({"ok":True})
        if parts == ["api", "diagnostics", "traceroute"]:
            from diagnostics import traceroute_private_target
            try:
                result = traceroute_private_target(str(data.get("target") or ""),
                                                   data.get("authorized") is True)
            except ValueError as exc:
                return self._error(str(exc))
            self.security.audit(self._ip(), "diagnostic_trace", result["target"])
            return self._json(result)
        if parts == ["api", "diagnostics", "neighbors"]:
            from diagnostics import local_neighbors
            self.security.audit(self._ip(), "diagnostic_neighbors")
            return self._json(local_neighbors())
        if parts == ["api", "diagnostics", "connections"]:
            from diagnostics import local_connections
            self.security.audit(self._ip(), "diagnostic_sockets")
            return self._json(local_connections())
        if parts == ["api", "diagnostics", "lookup"]:
            from diagnostics import dns_lookup
            try:
                result = dns_lookup(str(data.get("domain") or ""))
            except ValueError as exc:
                return self._error(str(exc))
            self.security.audit(self._ip(), "diagnostic_lookup", result["domain"])
            return self._json(result)
        if parts == ["api", "diagnostics", "ping"]:
            from diagnostics import ping_private_target
            try:
                result = ping_private_target(str(data.get("target") or ""), data.get("authorized") is True)
            except ValueError as exc:
                return self._error(str(exc))
            self.security.audit(self._ip(), "diagnostic_ping", result["target"])
            return self._json(result)
        if parts == ["api", "logout"]:
            self.security.logout(self._cookie_token())
            self.security.audit(self._ip(), "logout")
            return self._json({"ok": True}, extra={"Set-Cookie": f"{self.cookie_name}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"})
        if parts == ["api", "devices", "rename"]:
            ip, name = str(data.get("ip") or ""), str(data.get("name") or "")
            if not self.store.rename_device(ip, name):
                return self._error("Aparelho nao encontrado ou dados invalidos", 400)
            self.security.audit(self._ip(), "device_rename", ip)
            return self._json({"ok": True})
        if parts == ["api", "password"]:
            from security.auth import password_problem
            current, new = str(data.get("current") or ""), str(data.get("new") or "")
            if not self.security.verify(current):
                return self._error("Senha atual incorreta", 403)
            problem = password_problem(new)
            if problem:
                return self._error(problem)
            self.security.set_password(new)
            self.security.audit(self._ip(), "password_change")
            return self._json({"ok": True})

        if parts == ["api", "users"]:
            self.security.audit(self._ip(), "user_create")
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
        if not self._valid_mutation() or not self._authorized("PATCH"):
            return
        self.security.audit(self._ip(), "settings_or_rule_change", urlparse(self.path).path)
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
        if not self._authorized("DELETE"):
            return
        self.security.audit(self._ip(), "delete", urlparse(self.path).path)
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


def make_server(store, dns, host: str = "127.0.0.1", port: int = 8080, security=None, https_enabled: bool = False) -> ThreadingHTTPServer:
    if security is None or not security.is_configured():
        raise ValueError("Configure uma senha administrativa antes de iniciar o painel")
    handler = type("BoundHandler", (Handler,), {"store": store, "dns": dns, "security": security})
    httpd = ThreadingHTTPServer((host, port), handler)
    httpd.daemon_threads = True
    httpd.https_enabled = bool(https_enabled)
    return httpd
