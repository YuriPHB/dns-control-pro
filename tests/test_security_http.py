"""Testes de autenticação e isolamento de sessão com SQLite temporário."""
import tempfile
import unittest
import urllib.error
import urllib.request
import json
import threading
from pathlib import Path

from db import Store
from security.store import SecurityStore
from web_server import make_server


class SecurityTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.temp.name)/"security.db")
        self.security = SecurityStore(self.store)
        self.security.set_password("SenhaSeguraTeste2026")
        self.server = make_server(self.store, None, host="127.0.0.1", port=0, security=self.security)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = "http://127.0.0.1:%d" % self.server.server_port

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)
        self.store.close()
        self.temp.cleanup()

    def request(self, path, method="GET", body=None, cookie=None, csrf=None):
        headers = {}
        if body is not None:
            headers["Content-Type"] = "application/json"
        if cookie:
            headers["Cookie"] = cookie
        if csrf:
            headers["X-CSRF-Token"] = csrf
        request = urllib.request.Request(
            self.url+path, data=json.dumps(body).encode() if body is not None else None,
            headers=headers, method=method)
        return urllib.request.urlopen(request, timeout=5)

    def login(self):
        with self.request("/api/login", "POST", {"password":"SenhaSeguraTeste2026"}) as response:
            return response.headers["Set-Cookie"].split(";",1)[0], json.load(response)["csrf"]

    def test_deny_anonymous_api(self):
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.request("/api/overview")
        self.assertEqual(caught.exception.code, 401)

    def test_deny_anonymous_mutation(self):
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.request("/api/domains", "POST", {"domain":"example.org"})
        self.assertEqual(caught.exception.code, 401)

    def test_valid_login(self):
        cookie, csrf = self.login()
        with self.request("/api/overview", cookie=cookie) as response:
            self.assertIn("today", json.load(response))
        with self.request("/api/domains", "POST",
                          {"domain":"teste-interno.example","category":"Outros"},
                          cookie=cookie, csrf=csrf) as response:
            self.assertEqual(response.status, 201)

    def test_deny_missing_csrf(self):
        cookie, _ = self.login()
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.request("/api/domains", "POST", {"domain":"example.org"}, cookie=cookie)
        self.assertEqual(caught.exception.code, 403)

    def test_logout(self):
        cookie, csrf = self.login()
        with self.request("/api/logout", "POST", {}, cookie, csrf):
            pass
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.request("/api/overview", cookie=cookie)
        self.assertEqual(caught.exception.code, 401)

    def test_change_password_invalidates_sessions(self):
        cookie, csrf = self.login()
        with self.request("/api/password","POST",
                          {"current":"SenhaSeguraTeste2026", "new":"SenhaAlteradaForte2026"},
                          cookie, csrf):
            pass
        with self.assertRaises(urllib.error.HTTPError):
            self.request("/api/overview", cookie=cookie)
        self.assertTrue(self.security.verify("SenhaAlteradaForte2026"))


if __name__ == "__main__":
    unittest.main()
