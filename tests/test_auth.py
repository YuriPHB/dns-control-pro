"""Testes das primitivas de seguranca para a integracao com NetWatch."""
import unittest

from security.auth import (
    hash_password, new_token, password_problem, token_hash, verify_password,
)


class AuthTests(unittest.TestCase):
    def test_password_policy(self):
        self.assertIsNotNone(password_problem("abc"))
        self.assertIsNotNone(password_problem("somenteletras"))
        self.assertIsNone(password_problem("MinhaSenhaForte2026"))

    def test_hash_and_verification(self):
        encoded = hash_password("MinhaSenhaForte2026")
        self.assertTrue(verify_password("MinhaSenhaForte2026", encoded))
        self.assertFalse(verify_password("senhaerrada", encoded))
        self.assertNotEqual(encoded, hash_password("MinhaSenhaForte2026"))

    def test_bad_hash_rejected(self):
        self.assertFalse(verify_password("abc", "nao-e-um-hash"))
        self.assertFalse(verify_password("abc", "scrypt$999999999$8$1$AA$AA"))

    def test_sessions_tokens(self):
        token = new_token()
        self.assertNotEqual(token, new_token())
        self.assertEqual(len(token_hash(token)), 64)
        self.assertNotEqual(token, token_hash(token))


if __name__ == "__main__":
    unittest.main()
