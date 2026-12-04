"""Testes do agente remoto e controles de acesso."""
import tempfile
import unittest
from pathlib import Path

from agent import validate_url
from db import Store
from security.store import SecurityStore


class AgentTests(unittest.TestCase):
    def test_refuse_insecure_remote(self):
        for url in ("http://192.168.0.3:8080", "http://example.com", "ftp://localhost:8080"):
            with self.assertRaises(ValueError):
                validate_url(url)
        validate_url("http://127.0.0.1:8080")
        validate_url("https://dns.exemplo.com")

    def test_agent_token(self):
        with tempfile.TemporaryDirectory() as folder:
            store = Store(Path(folder) / "test.db")
            security = SecurityStore(store)
            token = security.issue_agent_token("notebook")
            self.assertTrue(security.valid_agent_token(token))
            self.assertFalse(security.valid_agent_token("fake"))
            self.assertEqual(security.blocked_events(-1)["events"], [])
            store.add_query("192.168.1.12", "example.org", "A", True, "Outros")
            events = security.blocked_events(0)
            self.assertEqual(events["events"][0]["domain"], "example.org")
            security.revoke_agents()
            self.assertFalse(security.valid_agent_token(token))
            store.close()


if __name__ == "__main__":
    unittest.main()
