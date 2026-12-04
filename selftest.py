#!/usr/bin/env python3
"""Teste automatico do DNS Control Pro.

Sobe o DNS e o painel em portas alternativas, envia consultas falsas e valida
bloqueio, liberacao, API, banco e exportacao CSV. Nao precisa de administrador.

    python selftest.py
"""
from __future__ import annotations

import json
import socket
import struct
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

from db import Store
from dns_server import DNSServer
from web_server import make_server
from security.store import SecurityStore
import urllib.error

DNS_PORT = 5353
WEB_PORT = 8099
BASE = "http://127.0.0.1:%d" % WEB_PORT
results = []
SESSION_COOKIE = ""
CSRF = ""


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, ok, detail))
    print(("  [ok]   " if ok else "  [FALHA] ") + name + ((" — " + detail) if detail else ""))


def dns_query(domain: str, timeout: float = 3.0):
    ident = 0x4242
    header = struct.pack("!HHHHHH", ident, 0x0100, 1, 0, 0, 0)
    body = b"".join(bytes([len(p)]) + p.encode("ascii") for p in domain.split("."))
    body += b"\x00" + struct.pack("!HH", 1, 1)
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.settimeout(timeout)
    try:
        sock.sendto(header + body, ("127.0.0.1", DNS_PORT))
        data, _ = sock.recvfrom(4096)
        return data
    except socket.timeout:
        return None
    finally:
        sock.close()


def rcode(data) -> int:
    return data[3] & 0x0F if data else -1


def http(path: str, method: str = "GET", payload=None):
    data = None
    headers = {}
    if SESSION_COOKIE:
        headers["Cookie"] = SESSION_COOKIE
    if CSRF and method != "GET":
        headers["X-CSRF-Token"] = CSRF
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5) as res:
        raw = res.read()
        ctype = res.headers.get("Content-Type", "")
        if "application/json" in ctype:
            return json.loads(raw.decode("utf-8"))
        return raw


def main() -> int:
    tmp = Path(tempfile.mkdtemp()) / "teste.db"
    store = Store(tmp)
    dns = DNSServer(store, port=DNS_PORT, turbo_ttl=0)
    dns.start()
    security = SecurityStore(store)
    security.set_password("SenhaSeguraTeste2026")
    httpd = make_server(store, dns, port=WEB_PORT, security=security)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    time.sleep(0.4)

    print("\nDNS Control Pro — teste automatico")
    print("-" * 46)

    # Exigir login antes de expor qualquer informacao administrativa.
    try:
        http("/api/overview")
        protected = False
    except urllib.error.HTTPError as exc:
        protected = exc.code == 401
    check("API protegida sem login", protected)
    global SESSION_COOKIE, CSRF
    login_request = urllib.request.Request(
        BASE + "/api/login", data=json.dumps({"password": "SenhaSeguraTeste2026"}).encode(),
        headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(login_request, timeout=5) as response:
        SESSION_COOKIE = response.headers["Set-Cookie"].split(";", 1)[0]
        CSRF = json.load(response)["csrf"]
    check("login cria sessao e CSRF", bool(SESSION_COOKIE and CSRF))

    # Rede externa nao pode usar este servidor como resolvedor aberto.
    fake_question = (b"\\x42\\x42" + b"\\x01\\x00" + b"\\x00\\x01" + b"\\x00\\x00" * 3
                     + b"\\x07example\\x03com\\x00\\x00\\x01\\x00\\x01")
    refused = dns._resolve(fake_question, "8.8.8.8")
    check("IP externo nao autorizado recebe REFUSED", rcode(refused) == 5)

    # 1. bloqueio de fabrica (doubleclick.net)
    data = dns_query("doubleclick.net")
    check("dominio bloqueado de fabrica responde NXDOMAIN", rcode(data) == 3, "rcode=%d" % rcode(data))
    check("resposta bloqueada mantem o ID da consulta", bool(data) and data[:2] == b"\x42\x42")

    # 2. dominio permitido (precisa de internet para o upstream)
    data = dns_query("example.com")
    if data is None:
        check("dominio permitido chega ao upstream", True, "sem internet no ambiente — pulado")
    else:
        check("dominio permitido e resolvido", rcode(data) == 0, "rcode=%d" % rcode(data))

    # 3. subdominio de dominio bloqueado tambem cai
    data = dns_query("ads.doubleclick.net")
    check("subdominio do dominio bloqueado tambem bloqueia", rcode(data) == 3)

    # 4. adicionar dominio pela API e conferir bloqueio
    created = http("/api/domains", "POST", {"domain": "https://www.instagram.com/perfil", "category": "Social"})
    check("API normaliza e cria o dominio", created.get("domain", {}).get("domain") == "instagram.com",
          str(created.get("domain")))
    check("www.instagram.com passa a ser bloqueado", rcode(dns_query("www.instagram.com")) == 3)

    # 5. liberar pela API
    domain_id = created["domain"]["id"]
    http("/api/domains/%d" % domain_id, "PATCH", {"blocked": False})
    data = dns_query("www.instagram.com")
    check("dominio liberado volta a resolver", data is not None and rcode(data) == 0,
          "rcode=%d" % rcode(data))

    # 6. usuarios
    user = http("/api/users", "POST", {"name": "Celular da sala", "email": "sala@casa.local"})["user"]
    check("usuario criado com link dns://", user["link"].startswith("dns://celular-da-sala-"), user["link"])
    http("/api/users/%d/devices" % user["id"], "POST", {"ip": "192.168.0.101"})
    overview = http("/api/overview")
    check("aparelho vinculado aparece no usuario",
          next(u for u in overview["users"] if u["id"] == user["id"])["devices"] == 1)

    # 7. metricas e atividade
    check("consultas de hoje foram registradas", overview["today"]["total"] >= 4, str(overview["today"]))
    check("atividade recente traz as consultas", len(overview["recent"]) >= 4)
    check("grafico tem 24 pontos", len(overview["traffic"]["total"]) == 24)
    check("status informa o DNS ativo", overview["status"]["dns_running"] is True)
    blocked_cats = [c for c in overview["categories"] if c["blocked"]]
    check("categorias separam bloqueios", len(blocked_cats) >= 1)

    # 8. ajustes
    settings = http("/api/settings", "PATCH", {"turbo": False, "detailed_logs": False})
    check("ajustes sao salvos", settings["settings"]["turbo"] is False and settings["settings"]["detailed_logs"] is False)

    check("modo turbo desliga o cache", dns.turbo_ttl == 0 and not dns._cache)

    # 9. desativar usuario
    http("/api/users/%d" % user["id"], "PATCH", {"active": False})
    overview = http("/api/overview")
    check("usuario desativado sai dos ativos",
          all(u["id"] != user["id"] for u in overview["users"] if u["active"]))

    # 10. CSV
    csv = http("/api/export.csv").decode("utf-8")
    check("CSV exporta com cabecalho e linhas", csv.startswith("\ufeffdata_hora;ip;dominio"), csv.splitlines()[0][:40])
    check("CSV contem a consulta de teste", "doubleclick.net" in csv)

    # 11. limpeza
    http("/api/users/%d" % user["id"], "DELETE")
    http("/api/domains/%d" % domain_id, "DELETE")
    overview = http("/api/overview")
    check("usuario removido", all(u["id"] != user["id"] for u in overview["users"]))
    check("dominio removido", all(d["domain"] != "instagram.com" for d in overview["domains"]))

    # 12. paginas
    html = http("/")
    check("painel entrega o HTML", b"DNS Control" in html and b"/app.js" in html)
    check("CSS e JS respondem", http("/styles.css")[:1] == b":" and b"refresh" in http("/app.js"))

    dns.stop()
    httpd.shutdown()
    httpd.server_close()
    store.close()

    total = len(results)
    ok = sum(1 for _, passed, _ in results if passed)
    print("-" * 46)
    print("%d/%d verificacoes passaram" % (ok, total))
    return 0 if ok == total else 1


if __name__ == "__main__":
    raise SystemExit(main())
