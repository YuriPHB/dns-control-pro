"""Persistencia de sessoes e trilha de auditoria em tabelas aditivas SQLite."""
from __future__ import annotations

import secrets
import time

from security.auth import hash_password, token_hash, verify_password


class SecurityStore:
    def __init__(self, store):
        self.store = store
        with store._lock:
            store._conn.executescript("""
                CREATE TABLE IF NOT EXISTS admin_auth (
                    id INTEGER PRIMARY KEY CHECK(id=1),
                    password_hash TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS admin_sessions (
                    token_hash TEXT PRIMARY KEY,
                    csrf_token TEXT NOT NULL,
                    created REAL NOT NULL,
                    expires REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS agent_credentials (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    token_hash TEXT NOT NULL UNIQUE,
                    label TEXT NOT NULL,
                    created REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS security_audit (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ts REAL NOT NULL,
                    ip TEXT NOT NULL,
                    action TEXT NOT NULL,
                    detail TEXT NOT NULL DEFAULT ''
                );
                CREATE INDEX IF NOT EXISTS idx_admin_sessions_exp ON admin_sessions(expires);
                CREATE INDEX IF NOT EXISTS idx_security_audit_ip_ts ON security_audit(ip, ts);
            """)
            store._conn.commit()

    def is_configured(self):
        with self.store._lock:
            return self.store._conn.execute("SELECT 1 FROM admin_auth WHERE id=1").fetchone() is not None

    def set_password(self, password):
        encoded = hash_password(password)
        with self.store._lock:
            self.store._conn.execute(
                "INSERT INTO admin_auth(id,password_hash) VALUES(1,?) "
                "ON CONFLICT(id) DO UPDATE SET password_hash=excluded.password_hash", (encoded,))
            self.store._conn.execute("DELETE FROM admin_sessions")
            self.store._conn.commit()

    def verify(self, password):
        with self.store._lock:
            row = self.store._conn.execute("SELECT password_hash FROM admin_auth WHERE id=1").fetchone()
        return bool(row and verify_password(password, row[0]))

    def audit(self, ip, action, detail=""):
        with self.store._lock:
            self.store._conn.execute(
                "INSERT INTO security_audit(ts,ip,action,detail) VALUES(?,?,?,?)",
                (time.time(), str(ip)[:64], str(action)[:40], str(detail)[:200]))
            self.store._conn.commit()

    def failures(self, ip, seconds=600):
        with self.store._lock:
            return self.store._conn.execute(
                "SELECT COUNT(*) FROM security_audit WHERE ip=? AND action='login_fail' AND ts>=?",
                (ip, time.time()-seconds)).fetchone()[0]

    def create_session(self, hours=12):
        token = secrets.token_urlsafe(32)
        csrf = secrets.token_urlsafe(32)
        now = time.time()
        with self.store._lock:
            self.store._conn.execute(
                "INSERT INTO admin_sessions(token_hash,csrf_token,created,expires) VALUES(?,?,?,?)",
                (token_hash(token),csrf,now,now+hours*3600))
            self.store._conn.commit()
        return token, csrf

    def session(self, token):
        if not token:
            return None
        with self.store._lock:
            row = self.store._conn.execute(
                "SELECT csrf_token,expires FROM admin_sessions WHERE token_hash=? AND expires>?",
                (token_hash(token),time.time())).fetchone()
        return {"csrf":row[0],"expires":row[1]} if row else None

    def logout(self, token):
        with self.store._lock:
            self.store._conn.execute("DELETE FROM admin_sessions WHERE token_hash=?", (token_hash(token),))
            self.store._conn.commit()

    def audit_rows(self, limit=100):
        with self.store._lock:
            rows = self.store._conn.execute(
                "SELECT ts,ip,action,detail FROM security_audit ORDER BY id DESC LIMIT ?",
                (min(max(int(limit),1),500),)).fetchall()
        return [dict(row) for row in rows]

    def prune(self):
        with self.store._lock:
            self.store._conn.execute("DELETE FROM admin_sessions WHERE expires<=?",(time.time(),))
            self.store._conn.commit()

    def issue_agent_token(self, label="computador"):
        import secrets
        token = secrets.token_urlsafe(32)
        with self.store._lock:
            self.store._conn.execute(
                "INSERT INTO agent_credentials(token_hash,label,created) VALUES(?,?,?)",
                (token_hash(token),str(label)[:80],time.time()))
            self.store._conn.commit()
        return token

    def valid_agent_token(self, token):
        if not token or len(token) > 256:
            return False
        with self.store._lock:
            return self.store._conn.execute(
                "SELECT 1 FROM agent_credentials WHERE token_hash=?",
                (token_hash(token),)).fetchone() is not None

    def revoke_agents(self):
        with self.store._lock:
            self.store._conn.execute("DELETE FROM agent_credentials")
            self.store._conn.commit()

    def blocked_events(self, after=0):
        initial = int(after) < 0
        after = max(int(after),0)
        with self.store._lock:
            latest = self.store._conn.execute(
                "SELECT COALESCE(MAX(id),0) FROM queries").fetchone()[0]
            rows = [] if initial else self.store._conn.execute(
                "SELECT id,ts,ip,domain FROM queries WHERE id>? AND blocked=1 "
                "ORDER BY id ASC LIMIT 20", (after,)).fetchall()
        return {"latest_id":latest,"events":[dict(row) for row in rows]}
