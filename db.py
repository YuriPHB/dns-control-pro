"""Persistencia SQLite do DNS Control Pro: usuarios, aparelhos, dominios, consultas e ajustes."""
from __future__ import annotations

import re
import secrets
import sqlite3
import threading
import time
from datetime import datetime

CATEGORIES = [
    "Social", "Gaming", "Streaming", "Ads", "Analytics",
    "Tracking", "News", "Cloud", "Outros",
]

# Lista inicial: dominios de anuncio/rastreio ja vem bloqueados de fabrica.
SEED_DOMAINS = [
    ("instagram.com", "Social", 0),
    ("facebook.com", "Social", 0),
    ("tiktok.com", "Social", 0),
    ("x.com", "Social", 0),
    ("discord.com", "Social", 0),
    ("roblox.com", "Gaming", 0),
    ("steamcommunity.com", "Gaming", 0),
    ("twitch.tv", "Streaming", 0),
    ("netflix.com", "Streaming", 0),
    ("youtube.com", "Streaming", 0),
    ("doubleclick.net", "Ads", 1),
    ("googlesyndication.com", "Ads", 1),
    ("google-analytics.com", "Analytics", 1),
    ("hotjar.com", "Analytics", 1),
    ("g1.globo.com", "News", 0),
    ("microsoft.com", "Cloud", 0),
    ("github.com", "Cloud", 0),
]

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    token TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS devices (
    ip TEXT PRIMARY KEY,
    host TEXT NOT NULL DEFAULT '',
    user_id INTEGER,
    last_seen REAL NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS domains (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL DEFAULT 'Outros',
    blocked INTEGER NOT NULL DEFAULT 0,
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS queries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts REAL NOT NULL,
    ip TEXT NOT NULL,
    domain TEXT NOT NULL,
    qtype TEXT NOT NULL DEFAULT 'A',
    blocked INTEGER NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'Outros'
);
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_queries_ts ON queries(ts);
CREATE INDEX IF NOT EXISTS idx_queries_ip ON queries(ip);
CREATE INDEX IF NOT EXISTS idx_queries_domain ON queries(domain);
"""

DOMAIN_RE = re.compile(r"^[a-z0-9]([a-z0-9\-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9\-]{0,61}[a-z0-9])?)+$")


def normalize_domain(value: str) -> str | None:
    """Aceita 'https://www.site.com/pagina' e devolve 'www.site.com'."""
    text = (value or "").strip().lower()
    for prefix in ("https://", "http://", "www."):
        if text.startswith(prefix):
            text = text[len(prefix):]
    text = text.split("/")[0].split(":")[0].strip(".")
    if not text or not DOMAIN_RE.match(text) or len(text) > 253:
        return None
    return text


def start_of_day(ts: float | None = None) -> float:
    now = datetime.fromtimestamp(time.time() if ts is None else ts)
    return now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()


class Store:
    DEFAULT_SETTINGS = {"notifications": True, "detailed_logs": True, "turbo": True}

    def __init__(self, path):
        self.path = str(path)
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(self.path, check_same_thread=False, timeout=15)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.execute("PRAGMA synchronous=NORMAL")
        with self._lock:
            self._conn.executescript(SCHEMA)
            self._conn.execute("""
                CREATE TABLE IF NOT EXISTS domain_schedules (
                    domain_id INTEGER PRIMARY KEY,
                    days TEXT NOT NULL,
                    start_time TEXT NOT NULL,
                    end_time TEXT NOT NULL,
                    FOREIGN KEY(domain_id) REFERENCES domains(id) ON DELETE CASCADE
                )
            """)
            if "name" not in {r["name"] for r in self._conn.execute("PRAGMA table_info(devices)")}:
                self._conn.execute("ALTER TABLE devices ADD COLUMN name TEXT NOT NULL DEFAULT ''")
            empty = self._conn.execute("SELECT COUNT(*) FROM domains").fetchone()[0] == 0
            if empty:
                now = time.time()
                self._conn.executemany(
                    "INSERT OR IGNORE INTO domains(domain, category, blocked, created_at) VALUES(?,?,?,?)",
                    [(d, c, b, now) for d, c, b in SEED_DOMAINS],
                )
            self._conn.commit()

    def close(self) -> None:
        """Fecha o SQLite para liberar o arquivo, especialmente no Windows."""
        with self._lock:
            self._conn.close()

    # ------------------------------------------------------------------ ajustes

    def settings(self) -> dict:
        data = dict(self.DEFAULT_SETTINGS)
        for row in self._conn.execute("SELECT key, value FROM settings").fetchall():
            if row["key"] in data:
                data[row["key"]] = row["value"] == "1"
        return data

    def update_settings(self, patch: dict) -> dict:
        with self._lock:
            for key, value in (patch or {}).items():
                if key in self.DEFAULT_SETTINGS:
                    self._conn.execute(
                        "INSERT INTO settings(key, value) VALUES(?,?) "
                        "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                        (key, "1" if value else "0"),
                    )
            self._conn.commit()
        return self.settings()

    # ------------------------------------------------------------------ usuarios

    @staticmethod
    def _user_dict(row) -> dict:
        name = row["name"] or ""
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "usuario"
        return {
            "id": row["id"],
            "name": name,
            "email": row["email"],
            "link": "dns://%s-%s" % (slug, row["token"]),
            "active": bool(row["active"]),
            "devices": row["devices"],
            "traffic": row["traffic"],
            "last_seen": row["last_seen"],
            "created_at": row["created_at"],
        }

    def list_users(self) -> list[dict]:
        rows = self._conn.execute(
            """
            SELECT u.id, u.name, u.email, u.token, u.active, u.created_at,
                   (SELECT COUNT(*) FROM devices d WHERE d.user_id = u.id) AS devices,
                   (SELECT MAX(d.last_seen) FROM devices d WHERE d.user_id = u.id) AS last_seen,
                   (SELECT COUNT(*) FROM queries q
                     WHERE q.ip IN (SELECT ip FROM devices WHERE user_id = u.id)) AS traffic
            FROM users u
            ORDER BY u.name COLLATE NOCASE
            """
        ).fetchall()
        return [self._user_dict(r) for r in rows]

    def get_user(self, user_id: int) -> dict | None:
        row = self._conn.execute(
            """
            SELECT u.id, u.name, u.email, u.token, u.active, u.created_at,
                   (SELECT COUNT(*) FROM devices d WHERE d.user_id = u.id) AS devices,
                   (SELECT MAX(d.last_seen) FROM devices d WHERE d.user_id = u.id) AS last_seen,
                   (SELECT COUNT(*) FROM queries q
                     WHERE q.ip IN (SELECT ip FROM devices WHERE user_id = u.id)) AS traffic
            FROM users u WHERE u.id = ?
            """,
            (user_id,),
        ).fetchone()
        return self._user_dict(row) if row else None

    def add_user(self, name: str, email: str) -> dict:
        with self._lock:
            cur = self._conn.execute(
                "INSERT INTO users(name, email, token, active, created_at) VALUES(?,?,?,1,?)",
                (name.strip(), (email or "").strip(), secrets.token_hex(4), time.time()),
            )
            self._conn.commit()
            user_id = cur.lastrowid
        return self.get_user(user_id)

    def set_user_active(self, user_id: int, active: bool) -> dict | None:
        with self._lock:
            self._conn.execute("UPDATE users SET active = ? WHERE id = ?", (1 if active else 0, user_id))
            self._conn.commit()
        return self.get_user(user_id)

    def delete_user(self, user_id: int) -> None:
        with self._lock:
            self._conn.execute("UPDATE devices SET user_id = NULL WHERE user_id = ?", (user_id,))
            self._conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
            self._conn.commit()

    # ------------------------------------------------------------------ aparelhos

    def list_devices(self) -> list[dict]:
        rows = self._conn.execute(
            "SELECT ip, host, name, user_id, last_seen FROM devices ORDER BY last_seen DESC LIMIT 100"
        ).fetchall()
        return [dict(r) for r in rows]

    def rename_device(self, ip: str, name: str) -> bool:
        import ipaddress
        try:
            ip = str(ipaddress.ip_address(ip))
        except ValueError:
            return False
        name = str(name).strip()
        if len(name) > 80:
            return False
        with self._lock:
            cur = self._conn.execute("UPDATE devices SET name=? WHERE ip=?", (name, ip))
            self._conn.commit()
        return bool(cur.rowcount)

    def user_devices(self, user_id: int) -> list[dict]:
        rows = self._conn.execute(
            "SELECT ip, host, last_seen FROM devices WHERE user_id = ? ORDER BY last_seen DESC",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]

    def assign_device(self, user_id: int, ip: str) -> bool:
        ip = (ip or "").strip()
        if not ip or len(ip) > 64:
            return False
        with self._lock:
            self._conn.execute(
                "INSERT INTO devices(ip, user_id, last_seen) VALUES(?,?,?) "
                "ON CONFLICT(ip) DO UPDATE SET user_id = excluded.user_id",
                (ip, user_id, time.time()),
            )
            self._conn.commit()
        return True

    def unassign_device(self, ip: str) -> None:
        with self._lock:
            self._conn.execute("UPDATE devices SET user_id = NULL WHERE ip = ?", (ip,))
            self._conn.commit()

    # ------------------------------------------------------------------ dominios

    def list_domains(self) -> list[dict]:
        since = start_of_day()
        rows = self._conn.execute(
            """
            SELECT d.id, d.domain, d.category, d.blocked, d.created_at,
                   (SELECT COUNT(*) FROM queries q
                     WHERE q.ts >= ? AND (q.domain = d.domain OR q.domain LIKE '%.' || d.domain)) AS requests
            FROM domains d
            ORDER BY d.blocked DESC, requests DESC, d.domain COLLATE NOCASE
            """,
            (since,),
        ).fetchall()
        return [
            {
                "id": r["id"],
                "domain": r["domain"],
                "category": r["category"],
                "blocked": bool(r["blocked"]),
                "requests": r["requests"],
            }
            for r in rows
        ]

    def add_domain(self, value: str, category: str) -> dict | None:
        domain = normalize_domain(value)
        if not domain:
            return None
        category = category if category in CATEGORIES else "Outros"
        with self._lock:
            self._conn.execute(
                "INSERT INTO domains(domain, category, blocked, created_at) VALUES(?,?,1,?) "
                "ON CONFLICT(domain) DO UPDATE SET category = excluded.category, blocked = 1",
                (domain, category, time.time()),
            )
            self._conn.commit()
        row = self._conn.execute("SELECT id FROM domains WHERE domain = ?", (domain,)).fetchone()
        return {"id": row["id"], "domain": domain, "category": category, "blocked": True}

    def set_domain_blocked(self, domain_id: int, blocked: bool) -> None:
        with self._lock:
            self._conn.execute("UPDATE domains SET blocked = ? WHERE id = ?", (1 if blocked else 0, domain_id))
            self._conn.commit()

    def delete_domain(self, domain_id: int) -> None:
        with self._lock:
            self._conn.execute("DELETE FROM domain_schedules WHERE domain_id = ?", (domain_id,))
            self._conn.execute("DELETE FROM domains WHERE id = ?", (domain_id,))
            self._conn.commit()

    def set_schedule(self, domain_id: int, days, start, end) -> dict | None:
        from policy import validate_schedule
        import json
        days, start, end = validate_schedule(days, start, end)
        with self._lock:
            row = self._conn.execute("SELECT id FROM domains WHERE id=?", (domain_id,)).fetchone()
            if row is None:
                return None
            self._conn.execute(
                "INSERT INTO domain_schedules(domain_id,days,start_time,end_time) "
                "VALUES(?,?,?,?) ON CONFLICT(domain_id) DO UPDATE SET "
                "days=excluded.days,start_time=excluded.start_time,end_time=excluded.end_time",
                (domain_id, json.dumps(days), start, end))
            self._conn.commit()
        return {"domain_id":domain_id,"days":days,"start":start,"end":end}

    def delete_schedule(self, domain_id: int) -> None:
        with self._lock:
            self._conn.execute("DELETE FROM domain_schedules WHERE domain_id=?", (domain_id,))
            self._conn.commit()

    def list_schedules(self) -> list[dict]:
        import json
        rows = self._conn.execute(
            "SELECT d.domain,s.domain_id,s.days,s.start_time,s.end_time "
            "FROM domain_schedules s JOIN domains d ON d.id=s.domain_id "
            "ORDER BY d.domain").fetchall()
        return [{"domain":r["domain"],"domain_id":r["domain_id"],
                 "days":json.loads(r["days"]),"start":r["start_time"],
                 "end":r["end_time"]} for r in rows]

    def schedule_rules(self) -> dict:
        return {r["domain"]: (r["days"], r["start"], r["end"])
                for r in self.list_schedules()}

    def blocklist(self) -> dict[str, tuple[bool, str]]:
        """Mapa dominio -> (bloqueado, categoria) usado pelo servidor DNS."""
        rows = self._conn.execute("SELECT domain, blocked, category FROM domains").fetchall()
        return {r["domain"]: (bool(r["blocked"]), r["category"]) for r in rows}

    # ------------------------------------------------------------------ consultas

    def add_query(self, ip: str, domain: str, qtype: str, blocked: bool, category: str, ts: float | None = None) -> None:
        ts = time.time() if ts is None else ts
        with self._lock:
            self._conn.execute(
                "INSERT INTO queries(ts, ip, domain, qtype, blocked, category) VALUES(?,?,?,?,?,?)",
                (ts, ip, domain, qtype, 1 if blocked else 0, category),
            )
            self._conn.execute(
                "INSERT INTO devices(ip, last_seen) VALUES(?,?) "
                "ON CONFLICT(ip) DO UPDATE SET last_seen = excluded.last_seen",
                (ip, ts),
            )
            self._conn.commit()

    def overview(self) -> dict:
        now = time.time()
        sod = start_of_day(now)
        window_start = (int(now // 3600) - 23) * 3600

        slots = self._conn.execute(
            "SELECT CAST((ts - ?) / 3600 AS INTEGER) AS slot, COUNT(*) AS total, SUM(blocked) AS blocked "
            "FROM queries WHERE ts >= ? GROUP BY slot",
            (window_start, window_start),
        ).fetchall()
        total_series = [0] * 24
        blocked_series = [0] * 24
        for row in slots:
            idx = int(row["slot"])
            if 0 <= idx < 24:
                total_series[idx] = row["total"]
                blocked_series[idx] = row["blocked"] or 0

        labels = [
            datetime.fromtimestamp(window_start + i * 3600).strftime("%H:%M")
            for i in range(24)
        ]

        today_total = self._conn.execute(
            "SELECT COUNT(*) c FROM queries WHERE ts >= ?", (sod,)
        ).fetchone()["c"]
        today_blocked = self._conn.execute(
            "SELECT COUNT(*) c FROM queries WHERE ts >= ? AND blocked = 1", (sod,)
        ).fetchone()["c"]
        active_users = self._conn.execute("SELECT COUNT(*) c FROM users WHERE active = 1").fetchone()["c"]
        blocked_domains = self._conn.execute("SELECT COUNT(*) c FROM domains WHERE blocked = 1").fetchone()["c"]
        last_query = self._conn.execute("SELECT MAX(ts) t FROM queries").fetchone()["t"]
        device_count = self._conn.execute(
            "SELECT COUNT(*) c FROM devices WHERE last_seen >= ?", (now - 3600,)
        ).fetchone()["c"]

        categories = [
            {"name": r["category"], "value": r["c"], "blocked": r["b"] or 0}
            for r in self._conn.execute(
                "SELECT category, COUNT(*) c, SUM(blocked) b FROM queries "
                "WHERE ts >= ? GROUP BY category ORDER BY c DESC",
                (sod,),
            ).fetchall()
        ]

        recent = [
            dict(r)
            for r in self._conn.execute(
                "SELECT ts, ip, domain, qtype, blocked, category FROM queries "
                "ORDER BY id DESC LIMIT 15"
            ).fetchall()
        ]

        return {
            "users": self.list_users(),
            "domains": self.list_domains(),
            "schedules": self.list_schedules(),
            "recent": recent,
            "devices": self.list_devices(),
            "categories": categories,
            "settings": self.settings(),
            "traffic": {"labels": labels, "total": total_series, "blocked": blocked_series},
            "today": {"total": today_total, "blocked": today_blocked},
            "active_users": active_users,
            "blocked_domains": blocked_domains,
            "device_count": device_count,
            "last_query": last_query,
            "now": now,
        }

    def export_rows(self, limit: int = 100000) -> list:
        return self._conn.execute(
            "SELECT ts, ip, domain, qtype, blocked, category FROM queries ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()

    def prune(self, days: int) -> int:
        cutoff = time.time() - max(1, days) * 86400
        with self._lock:
            cur = self._conn.execute("DELETE FROM queries WHERE ts < ?", (cutoff,))
            self._conn.commit()
            return cur.rowcount or 0
