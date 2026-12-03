#!/usr/bin/env python3
"""Agente opt-in de avisos sobre dominios bloqueados (Windows/Linux desktop).

Requer DNS_AGENT_TOKEN emitido pelo servidor. Nunca aceita HTTP remoto.
"""
from __future__ import annotations

import argparse
import json
import os
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit


def validate_url(url: str):
    parts = urlsplit(url)
    if parts.username or parts.password or parts.query or parts.fragment:
        raise ValueError("URL de servidor invalida.")
    if parts.scheme != "https" and not (
        parts.scheme == "http" and parts.hostname in ("127.0.0.1", "localhost", "::1")
    ):
        raise ValueError("Use HTTPS em computadores remotos; HTTP so em localhost.")
    if not parts.hostname or parts.path not in ("", "/"):
        raise ValueError("Informe apenas a URL do servidor, sem caminho.")


def fetch(url: str, token: str, after: int) -> dict:
    request = urllib.request.Request(
        url.rstrip("/") + "/api/agent/alerts?after=" + str(int(after)),
        headers={"Authorization": "Bearer " + token})
    with urllib.request.urlopen(request, timeout=7) as response:
        return json.load(response)


def notify(message: str, console=False):
    print(message, flush=True)
    if console:
        return
    try:
        import tkinter as tk
        from tkinter import messagebox
        root = tk.Tk()
        root.withdraw()
        try:
            messagebox.showwarning("DNS Control Ultimate", message, parent=root)
        finally:
            root.destroy()
    except Exception:
        # Em servidores sem ambiente grafico, registrar no terminal.
        pass


def main():
    parser = argparse.ArgumentParser(description="Agente de avisos DNS Control Ultimate")
    parser.add_argument("--server", default="http://127.0.0.1:8080")
    parser.add_argument("--interval", type=int, default=10)
    parser.add_argument("--console", action="store_true", help="somente mensagens no terminal")
    parser.add_argument("--once", action="store_true", help="verifica uma vez, sem notificacoes historicas")
    args = parser.parse_args()
    validate_url(args.server)
    token = os.environ.get("DNS_AGENT_TOKEN", "").strip()
    if not token:
        parser.error("Configure a variavel de ambiente DNS_AGENT_TOKEN.")
    interval = max(5,min(300,args.interval))
    cursor = -1
    while True:
        try:
            result = fetch(args.server, token, cursor)
            events = result.get("events", [])
            cursor = int(result.get("latest_id", cursor))
            if events:
                name = events[-1]["domain"]
                notify(f"{len(events)} bloqueio(s) de dominio. Ultimo: {name}", args.console)
        except (urllib.error.URLError, ValueError, KeyError, json.JSONDecodeError) as exc:
            print("Agente: nao foi possivel consultar o servidor:", exc, flush=True)
        if args.once:
            break
        time.sleep(interval)


if __name__ == "__main__":
    main()
