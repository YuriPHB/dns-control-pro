"""Teste de integração de horários com SQLite e mecanismo DNS."""
import tempfile
import unittest
from pathlib import Path
from datetime import datetime
from db import Store
from dns_server import DNSServer


class ScheduleIntegrationTests(unittest.TestCase):
    def test_schedule_changes_resolution_without_restart(self):
        with tempfile.TemporaryDirectory() as tmp:
            store=Store(Path(tmp)/"test.db")
            dns=DNSServer(store, turbo_ttl=0)
            try:
                dns.refresh_rules(force=True)
                self.assertTrue(dns._lookup("doubleclick.net")[0])
                domain_id=next(d["id"] for d in store.list_domains()
                               if d["domain"]=="doubleclick.net")
                tomorrow=(datetime.now().weekday()+1)%7
                schedule=store.set_schedule(domain_id,[tomorrow],"12:00","13:00")
                self.assertEqual(schedule["days"],[tomorrow])
                dns.refresh_rules(force=True)
                self.assertFalse(dns._lookup("ads.doubleclick.net")[0])
                self.assertEqual(len(store.list_schedules()),1)
                store.delete_schedule(domain_id)
                dns.refresh_rules(force=True)
                self.assertTrue(dns._lookup("ads.doubleclick.net")[0])
            finally:
                store.close()


if __name__=="__main__":
    unittest.main()
