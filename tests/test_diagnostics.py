"""Seguranca das ferramentas de diagnostico: sem shell nem destinos externos."""
import unittest
from unittest.mock import patch
from diagnostics import (_private_ip, traceroute_private_target, dns_lookup,
                         local_connections, local_neighbors)


class DiagnosticsTests(unittest.TestCase):
    def test_no_public_target_or_without_authorization(self):
        for address in ("8.8.8.8", "127.0.0.1", "169.254.1.1",
                        "192.168.1.1; whoami", "::1"):
            with self.assertRaises(ValueError):
                _private_ip(address, True)
        with self.assertRaises(ValueError):
            _private_ip("192.168.1.1", False)
        self.assertEqual(_private_ip("192.168.1.1", True), "192.168.1.1")

    def test_trace_uses_fixed_executable_not_shell(self):
        with patch("diagnostics.subprocess.run") as run:
            run.return_value.returncode=0
            run.return_value.stdout="OK"
            run.return_value.stderr=""
            result=traceroute_private_target("192.168.1.1", True)
            self.assertEqual(result["target"], "192.168.1.1")
            self.assertEqual(run.call_args.kwargs["shell"], False)
            self.assertEqual(run.call_args.kwargs["timeout"], 18)

    def test_reject_invalid_domain(self):
        for name in ("bad; command", "localhost", "https://example.com",
                     "example.com/path", ""):
            with self.assertRaises(ValueError):
                dns_lookup(name)

    def test_local_commands_fixed(self):
        with patch("diagnostics.subprocess.run") as run:
            run.return_value.returncode=0
            run.return_value.stdout="OK"
            run.return_value.stderr=""
            local_connections()
            self.assertFalse(run.call_args.kwargs["shell"])
            self.assertLessEqual(run.call_args.kwargs["timeout"], 5)
            result=local_neighbors()
            self.assertFalse(result["active_scan"])


if __name__=="__main__":
    unittest.main()
