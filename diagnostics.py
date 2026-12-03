"""Diagnosticos locais sob demanda, somente para enderecos IP privados autorizados."""
from __future__ import annotations

import ipaddress
import platform
import subprocess


def ping_private_target(target: str, authorized: bool) -> dict:
    if not authorized:
        raise ValueError("Confirme que voce administra ou tem autorizacao para testar esta rede.")
    try:
        ip = ipaddress.ip_address(target)
    except ValueError as exc:
        raise ValueError("Informe um endereco IP valido (ex.: 192.168.1.1).") from exc
    if not ip.is_private or ip.is_loopback or ip.is_multicast or ip.is_unspecified:
        raise ValueError("Somente IPs privados da rede autorizada sao permitidos.")
    address = str(ip)
    windows = platform.system().lower() == "windows"
    command = (["ping", "-n", "1", "-w", "1500", address] if windows
               else ["ping", "-c", "1", "-W", "2", address])
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=5, shell=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"target": address, "reachable": False, "message": str(exc)[:250]}
    return {"target": address, "reachable": result.returncode == 0,
            "output": (result.stdout or result.stderr)[-1200:]}
