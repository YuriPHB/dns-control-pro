"""Regressao: primeira configuracao nao deve sair apos erro de senha."""
import unittest

from app import configure_admin_password


class FakeSecurity:
    def __init__(self):
        self.password = None

    def set_password(self, password):
        self.password = password


class InitialPasswordTests(unittest.TestCase):
    def test_senha_curta_permite_tentar_novamente(self):
        security = FakeSecurity()
        respostas = iter(["curta", "SenhaBoaTeste2026", "SenhaBoaTeste2026"])
        mensagens = []
        self.assertTrue(configure_admin_password(
            security, password_reader=lambda _: next(respostas),
            output=mensagens.append))
        self.assertEqual(security.password, "SenhaBoaTeste2026")
        self.assertTrue(any("12 caracteres" in m for m in mensagens))

    def test_confirmacao_diferente_permite_repetir(self):
        security = FakeSecurity()
        respostas = iter(["SenhaBoaTeste2026", "Diferente2026Abc",
                          "SenhaCorreta2026", "SenhaCorreta2026"])
        mensagens = []
        self.assertTrue(configure_admin_password(
            security, password_reader=lambda _: next(respostas),
            output=mensagens.append))
        self.assertEqual(security.password, "SenhaCorreta2026")
        self.assertTrue(any("diferentes" in m for m in mensagens))

    def test_tentativas_limitadas_sem_salvar(self):
        security = FakeSecurity()
        respostas = iter(["x"] * 5)
        mensagens = []
        self.assertFalse(configure_admin_password(
            security, password_reader=lambda _: next(respostas),
            output=mensagens.append))
        self.assertIsNone(security.password)

    def test_cancelamento_nao_salva(self):
        security = FakeSecurity()
        def cancel(_):
            raise KeyboardInterrupt
        self.assertFalse(configure_admin_password(
            security, password_reader=cancel, output=lambda _: None))
        self.assertIsNone(security.password)


if __name__ == "__main__":
    unittest.main()
