"""Primitivas de autenticacao adaptadas do NetWatch DNS.

Ainda nao conectadas ao painel: integracao de sessoes e migracao do SQLite
serao realizadas numa etapa separada, acompanhadas de testes HTTP.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets

N = 2 ** 14
R = 8
P = 1
MAXMEM = 64 * 1024 * 1024
MIN_LENGTH = 12


def _encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _decode(value: str) -> bytes:
    return base64.b64decode(value + "=" * (-len(value) % 4), altchars=b"-_", validate=True)


def password_problem(password: str) -> str | None:
    if len(password) < MIN_LENGTH:
        return "A senha precisa ter pelo menos 12 caracteres."
    if not any(ch.isupper() for ch in password) or not any(ch.islower() for ch in password):
        return "Use letras maiusculas e minusculas."
    if not any(ch.isdigit() for ch in password):
        return "Inclua pelo menos um numero."
    return None


def hash_password(password: str) -> str:
    if password_problem(password):
        raise ValueError(password_problem(password))
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=N, r=R, p=P, dklen=32, maxmem=MAXMEM)
    return f"scrypt${N}${R}${P}${_encode(salt)}${_encode(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, n, r, p, salt_str, digest_str = stored.split("$")
        # Nao executar parametros arbitrarios trazidos do banco ou de entradas externas.
        if (algo, n, r, p) != ("scrypt", str(N), str(R), str(P)):
            return False
        salt, expected = _decode(salt_str), _decode(digest_str)
        if len(salt) != 16 or len(expected) != 32:
            return False
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=N, r=R, p=P, dklen=32, maxmem=MAXMEM)
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError, UnicodeError):
        return False


def new_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
