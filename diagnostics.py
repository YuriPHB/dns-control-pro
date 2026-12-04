"""Diagnosticos locais sob demanda, somente para enderecos IP privados autorizados."""
from __future__ import annotations

import ipaddress
import platform
import subprocess
import socket
import re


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


def _private_ip(target: str, authorized: bool) -> str:
    if not authorized:
        raise ValueError("Confirmacao de autorizacao obrigatoria.")
    try:
        ip = ipaddress.ip_address(target)
    except ValueError as exc:
        raise ValueError("Informe um endereco IP numerico valido.") from exc
    # Proibir destinos publicos e interfaces locais especiais.
    if (ip.version != 4 or not ip.is_private or ip.is_loopback or
            ip.is_link_local or ip.is_multicast or ip.is_unspecified or ip.is_reserved):
        raise ValueError("Somente IPv4 privado da rede autorizada e permitido.")
    return str(ip)


def traceroute_private_target(target: str, authorized: bool) -> dict:
    """Rastreia no maximo 8 saltos ate um IP de rede privada autorizado."""
    ip = _private_ip(target, authorized)
    windows = platform.system().lower() == "windows"
    command = (["tracert", "-d", "-h", "8", "-w", "500", ip] if windows else
               ["traceroute", "-n", "-m", "8", "-w", "1", "-q", "1", ip])
    try:
        result = subprocess.run(command, capture_output=True, text=True,
                                timeout=18, shell=False)
        return {"target": ip, "output": (result.stdout or result.stderr)[-2400:],
                "exit_code": result.returncode}
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"target": ip, "output": str(exc)[:300], "exit_code": -1}


def local_connections() -> dict:
    """Exibe somente um resumo local de sockets; nenhum comando remoto."""
    windows = platform.system().lower() == "windows"
    command = ["netstat", "-ano"] if windows else ["ss", "-tun"]
    try:
        result = subprocess.run(command, capture_output=True, text=True,
                                timeout=5, shell=False)
        return {"output": (result.stdout or result.stderr)[-4000:],
                "exit_code": result.returncode}
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"output": str(exc)[:300], "exit_code": -1}


def dns_lookup(domain: str) -> dict:
    """Resoluçao de um dominio valido usando resolver do sistema."""
    if not isinstance(domain,str) or len(domain)>253 or not re.fullmatch(
            r"[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+", domain):
        raise ValueError("Dominio invalido.")
    try:
        answers = socket.getaddrinfo(domain, None, type=socket.SOCK_STREAM)
        ips = sorted({item[4][0] for item in answers})[:16]
        return {"domain":domain.lower(),"ips":ips}
    except socket.gaierror as exc:
        return {"domain":domain.lower(),"ips":[],"error":str(exc)}


def local_neighbors() -> dict:
    """Descobre vizinhos apenas pela tabela ARP/neighbor do próprio sistema.

    Não executa varredura nem envia pacotes para outros dispositivos.
    """
    windows = platform.system().lower() == "windows"
    command = ["arp", "-a"] if windows else ["ip", "neigh", "show"]
    try:
        result = subprocess.run(command, capture_output=True, text=True,
                                timeout=5, shell=False)
        return {"source":"arp" if windows else "ip-neigh",
                "output":(result.stdout or result.stderr)[-4000:],
                "exit_code":result.returncode,
                "active_scan":False}
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"source":"arp" if windows else "ip-neigh",
                "output":str(exc)[:300], "exit_code":-1, "active_scan":False}
