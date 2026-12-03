"""Politicas opcionais de horario para os dominios bloqueados.

Horarios usam fuso horario LOCAL do servidor. O intervalo pode atravessar
a meia-noite; nesse caso, os dias selecionados se referem ao dia de inicio.
Dias: 0=segunda, ..., 6=domingo.
"""
from __future__ import annotations
from datetime import datetime, timedelta
import re

CLOCK = re.compile(r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")


def validate_schedule(days, start, end):
    if not isinstance(days, list) or not days or len(days) > 7:
        raise ValueError("Selecione um ou mais dias da semana.")
    if any(type(day) is not int or day < 0 or day > 6 for day in days):
        raise ValueError("Dias da semana invalidos (0 a 6).")
    if len(set(days)) != len(days):
        raise ValueError("Dias repetidos.")
    if not isinstance(start, str) or not CLOCK.fullmatch(start):
        raise ValueError("Horario inicial invalido (HH:MM).")
    if not isinstance(end, str) or not CLOCK.fullmatch(end):
        raise ValueError("Horario final invalido (HH:MM).")
    if start == end:
        raise ValueError("Inicio e fim devem ser diferentes.")
    return sorted(days), start, end


def schedule_active(days, start, end, now=None):
    """Avalia o horario local em instantes normais e atraves da meia-noite."""
    if now is None:
        now = datetime.now()
    clock = now.strftime("%H:%M")
    if start < end:
        return now.weekday() in days and start <= clock < end
    return ((now.weekday() in days and clock >= start) or
            ((now - timedelta(days=1)).weekday() in days and clock < end))


def domain_is_blocked(domain, base_blocked, rules, now=None):
    """Aplica horario apenas ao dominio mais especifico com regra definida."""
    if not base_blocked:
        return False
    rule = rules.get(domain)
    if rule is None:
        return True
    days, start, end = rule
    return schedule_active(days, start, end, now)
