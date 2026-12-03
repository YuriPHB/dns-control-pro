# Como contribuir

Obrigado por ajudar a melhorar este projeto.

## Preparação

- Use Python 3.10 ou superior.
- Crie uma ramificação a partir da versão apropriada do projeto.
- Mantenha as alterações pequenas, focadas e acompanhadas de documentação.

## Testes antes de abrir um PR

```bash
python -m compileall -q .
python selftest.py
```

Se o projeto incluir a pasta `tests/`, execute também:

```bash
python -m unittest discover -s tests -v
```

Os testes DNS usam portas locais alternativas; se houver conflito de portas ou indisponibilidade de rede, informe isso na descrição do PR.

## Diretrizes

- Preserve o banco SQLite e a compatibilidade com instalações existentes.
- Nunca inclua credenciais, tokens, arquivos de banco ou dados reais dos usuários.
- Para funcionalidades de descoberta, limite a execução a redes autorizadas e operações documentadas.
- Use textos de interface e instruções em português claro.
- Documente mudanças de comportamento e de configuração.
- Descreva como testar e como reverter a alteração.

## Pull requests

Abra PR para revisão e preencha o modelo fornecido no repositório. Evite mudanças destrutivas ou renomeação de caminhos públicos sem plano de migração.
