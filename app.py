#!/usr/bin/env python3
"""DNS Control Pro — servidor DNS com bloqueio por dominio e painel de controle.

Uso:
    python app.py                  # DNS na porta 53 (precisa de administrador) + painel em 8080
    python app.py --dns-port 5353  # porta alternativa, sem administrador
    python app.py --demo           # dados de exemplo para conhecer o painel
"""
from __future__ import annotations

import argparse
import getpass
import os
import json
import random
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path

from db import Store
from dns_server import DNSServer
from web_server import make_server
from security.store import SecurityStore
from security.auth import password_problem

BASE = Path(__file__).resolve().parent
FROZEN = bool(getattr(sys, "frozen", False))
if FROZEN:
    # No Windows o pacote PyInstaller deve guardar dados fora de _internal.
    DATA_DIR = (Path(os.environ.get("LOCALAPPDATA") or Path.home()) /
                "DNSControlUltimate")
else:
    DATA_DIR = BASE

DEFAULT_CONFIG = {
    "dns_port": 53,
    "web_port": 8080,
    "web_host": "127.0.0.1",
    "external_https": False,
    "upstreams": ["1.1.1.1", "8.8.8.8"],
    "allowed_networks": ["127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "100.64.0.0/10"],
    "dedupe_seconds": 45,
    "retention_days": 30,
    "turbo_ttl": 60,
    "open_browser": True,
}

DEMO_SITES = [
    ("instagram.com", "Social"), ("tiktok.com", "Social"), ("discord.com", "Social"),
    ("roblox.com", "Gaming"), ("steamcommunity.com", "Gaming"), ("twitch.tv", "Streaming"),
    ("netflix.com", "Streaming"), ("youtube.com", "Streaming"), ("g1.globo.com", "News"),
    ("microsoft.com", "Cloud"), ("github.com", "Cloud"), ("doubleclick.net", "Ads"),
    ("google-analytics.com", "Analytics"), ("hotjar.com", "Analytics"),
]

DEMO_DEVICES = [
    ("Celular da sala", "192.168.0.101"),
    ("Notebook", "192.168.0.102"),
    ("TV", "192.168.0.103"),
]


def load_config(path: Path) -> dict:
    cfg = dict(DEFAULT_CONFIG)
    if path.exists():
        try:
            cfg.update(json.loads(path.read_text(encoding="utf-8")))
        except (OSError, ValueError) as exc:
            print("[!] config.json invalido (%s); usando padroes." % exc)
    return cfg


def lan_ip() -> str:
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        return sock.getsockname()[0]
    except OSError:
        try:
            return socket.gethostbyname(socket.gethostname())
        except OSError:
            return "127.0.0.1"
    finally:
        sock.close()


def seed_demo(store: Store) -> None:
    """Cria usuarios e aparelhos de exemplo uma unica vez."""
    if store.list_users():
        return
    for name, ip in DEMO_DEVICES:
        user = store.add_user(name, name.lower().replace(" ", ".") + "@casa.local")
        store.assign_device(user["id"], ip)


def demo_loop(store: Store, stop: threading.Event) -> None:
    ips = [ip for _, ip in DEMO_DEVICES]
    while not stop.wait(random.uniform(0.8, 2.6)):
        domain, category = random.choice(DEMO_SITES)
        rules = store.blocklist()
        blocked, cat = False, category
        labels = domain.split(".")
        for i in range(len(labels)):
            hit = rules.get(".".join(labels[i:]))
            if hit:
                blocked, cat = hit
                break
        store.add_query(random.choice(ips), domain, "A", blocked, cat)


def prune_loop(store: Store, days: int, stop: threading.Event) -> None:
    while not stop.wait(3600):
        try:
            removed = store.prune(days)
            if removed:
                print("[i] retencao: %d registros antigos removidos" % removed)
        except Exception:
            pass


def print_banner(ip: str, web_port: int, dns_port: int, dns_ok: bool, db_path: Path) -> None:
    line = "  " + "=" * 58
    print()
    print("  DNS Control Ultimate")
    print(line)
    print("  Painel:     http://%s:%d" % (ip, web_port))
    if dns_ok:
        print("  DNS local:  %s:%d   (bloqueio ativo)" % (ip, dns_port))
    else:
        print("  DNS local:  INDISPONIVEL na porta %d" % dns_port)
    print("  Banco:      %s" % db_path.name)
    print(line)
    print("  Aponte o DNS do roteador (ou dos aparelhos) para o IP acima.")
    print("  Para encerrar: feche esta janela ou pressione Ctrl+C.")
    print()


def configure_admin_password(security: SecurityStore, password_reader=None, output=None, max_attempts: int = 5) -> bool:
    """Configura a senha inicial com confirmacao e nova tentativa em caso de erro."""
    if password_reader is None:
        password_reader = getpass.getpass
    if output is None:
        output = print
    output("Configure uma senha com pelo menos 12 caracteres, maiusculas, minusculas e numero.")
    output("Por seguranca, os caracteres digitados nao aparecem na tela.")
    for attempt in range(1, max_attempts + 1):
        try:
            password = password_reader("Nova senha: ")
            problem = password_problem(password)
            if problem:
                output("[ERRO] " + problem + " Tente novamente.")
                continue
            confirmation = password_reader("Confirme a senha: ")
            if password != confirmation:
                output("[ERRO] As duas senhas sao diferentes. Tente novamente.")
                continue
            security.set_password(password)
            output("[OK] Senha administrativa configurada.")
            return True
        except (EOFError, KeyboardInterrupt):
            output("\\n[ERRO] Configuracao cancelada pelo usuario.")
            return False
    output("[ERRO] Limite de tentativas atingido. Inicie o programa novamente.")
    return False


def main() -> int:
    parser = argparse.ArgumentParser(description="DNS Control Pro — bloqueio de dominios e painel local")
    parser.add_argument("--dns-port", type=int, default=None, help="porta do DNS (padrao: 53)")
    parser.add_argument("--web-port", type=int, default=None, help="porta do painel (padrao: 8080)")
    parser.add_argument("--web-host", default=None, help="IP de escuta do painel (padrao: localhost)")
    parser.add_argument("--db", default=None, help="arquivo do banco SQLite")
    parser.add_argument("--config", default=str(DATA_DIR / "config.json"))
    parser.add_argument("--demo", action="store_true", help="gera trafego de exemplo")
    parser.add_argument("--no-open", action="store_true", help="nao abrir o navegador")
    parser.add_argument("--no-dns", action="store_true", help="sobe apenas o painel")
    parser.add_argument("--issue-agent-token", action="store_true", help="gera credencial para o agente, mediante senha administrativa")
    parser.add_argument("--revoke-agents", action="store_true", help="revoga todos os agentes, mediante senha administrativa")
    parser.add_argument("--set-password", action="store_true", help="configura ou redefine a senha administrativa localmente")
    args = parser.parse_args()

    if FROZEN:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
    config_path = Path(args.config)
    if FROZEN and not config_path.exists() and not (DATA_DIR / "config.json").exists():
        config_path = BASE / "config.json"
    cfg = load_config(config_path)
    dns_port = args.dns_port or int(cfg["dns_port"])
    web_port = args.web_port or int(cfg["web_port"])
    web_host = args.web_host or str(cfg.get("web_host", "127.0.0.1"))
    db_path = Path(args.db) if args.db else DATA_DIR / ("dns-control-demo.db" if args.demo else "dns-control.db")

    store = Store(db_path)
    security = SecurityStore(store)
    if args.set_password or not security.is_configured():
        if not sys.stdin.isatty():
            print("[ERRO] Configure a senha em um terminal interativo: python app.py --set-password")
            return 1
        if not configure_admin_password(security):
            return 1
        if args.set_password:
            return 0
    if args.issue_agent_token or args.revoke_agents:
        if not sys.stdin.isatty() or not security.verify(getpass.getpass("Senha administrativa: ")):
            print("[ERRO] Autenticacao administrativa obrigatoria.")
            return 1
        if args.revoke_agents:
            security.revoke_agents()
            print("[OK] Todas as credenciais de agente foram revogadas.")
        else:
            print("Token do agente (mostrado apenas agora):", security.issue_agent_token())
            print("Guarde em local protegido; nunca publique no GitHub.")
        return 0
    if args.demo:
        seed_demo(store)

    dns = DNSServer(
        store,
        port=dns_port,
        upstreams=tuple(cfg.get("upstreams") or DEFAULT_CONFIG["upstreams"]),
        dedupe_seconds=int(cfg.get("dedupe_seconds", 45)),
        turbo_ttl=int(cfg.get("turbo_ttl", 60)),
        allowed_networks=tuple(cfg.get("allowed_networks") or DEFAULT_CONFIG["allowed_networks"]),
    )
    if not store.settings().get("turbo", True):
        dns.set_turbo(False)
    dns_ok = False
    if not args.no_dns:
        try:
            dns.start()
            dns_ok = True
        except OSError as exc:
            print()
            print("[!] Nao foi possivel abrir o DNS na porta %d: %s" % (dns_port, exc))
            print("    - no Windows, execute como administrador (o .bat ja faz isso);")
            print("    - ou use outra porta:  python app.py --dns-port 5353")
            print("    O painel vai abrir mesmo assim.")

    try:
        httpd = make_server(store, dns, host=web_host, port=web_port, security=security,
                            https_enabled=bool(cfg.get("external_https", False)))
    except OSError as exc:
        print("[!] Nao foi possivel abrir o painel na porta %d: %s" % (web_port, exc))
        return 1

    threading.Thread(target=httpd.serve_forever, name="painel", daemon=True).start()

    stop = threading.Event()
    threading.Thread(target=prune_loop, args=(store, int(cfg.get("retention_days", 30)), stop), daemon=True).start()
    if args.demo:
        threading.Thread(target=demo_loop, args=(store, stop), daemon=True).start()

    ip = lan_ip()
    print_banner(ip if web_host not in ("127.0.0.1", "::1", "localhost") else "127.0.0.1", web_port, dns_port, dns_ok, db_path)
    url = "http://127.0.0.1:%d" % web_port
    if cfg.get("open_browser", True) and not args.no_open:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nEncerrando DNS Control Pro...")
    finally:
        stop.set()
        httpd.shutdown()
        dns.stop()
        store.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
