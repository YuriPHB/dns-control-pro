#!/usr/bin/env python3
"""Cria backup consistente do SQLite sem modificar o banco original."""
from __future__ import annotations

import argparse
from datetime import datetime
from pathlib import Path
import sqlite3


def backup_database(source: Path, destination: Path):
    source = source.resolve()
    destination = destination.resolve()
    if source == destination:
        raise ValueError("Origem e destino devem ser diferentes")
    if not source.is_file():
        raise FileNotFoundError(source)
    if destination.exists():
        raise FileExistsError(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(f"file:{source.as_posix()}?mode=ro", uri=True) as original:
        with sqlite3.connect(destination) as copy:
            original.backup(copy)
            result = copy.execute("PRAGMA integrity_check").fetchone()[0]
            if result != "ok":
                raise RuntimeError("Falha ao verificar integridade do backup: "+result)
    try:
        destination.chmod(0o600)
    except OSError:
        pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--db", default="dns-control.db")
    parser.add_argument("--out", default=None)
    args = parser.parse_args()
    name = args.out or "backups/dns-control-" + datetime.now().strftime("%Y%m%d-%H%M%S") + ".db"
    backup_database(Path(args.db), Path(name))
    print("Backup criado:",name)
