# DNS Control Ultimate — guia de teste beta

**Estado:** BETA EXPERIMENTAL (03/12/2026). **Não é a versão 1.0 nem está homologada para produção.**

Este guia corresponde à ramificação `integracao-profissional`. A ramificação `main` permanece preservada.

## 1. Teste no Windows (primeiro)

1. Entre na conta GitHub e abra [a execução CI aprovada #139](https://github.com/YuriPHB/dns-control-pro/actions/runs/47222715857).
2. Desça até **Artifacts / Artefatos** e baixe **DNS-Control-Ultimate-Windows**. O artefato tem prazo de retenção e poderá expirar.
3. Extraia o ZIP completo para uma pasta de teste. **Não execute diretamente de dentro do ZIP**.
4. Antes de iniciar, faça backup da configuração/banco se já utiliza outra edição do DNS Control. Preferencialmente, teste em máquina separada ou ambiente de laboratório.
5. Abra `DNS-Control-Ultimate.exe`; para DNS na porta 53 pode ser necessário executar como administrador. Não desative antivírus ou mecanismos de segurança para conseguir executar.
6. Cadastre uma senha forte (mínimo de 12 caracteres com maiúscula, minúscula e número) quando solicitado. Abra **http://127.0.0.1:8080** no mesmo computador.
7. Teste login/logout, interface, bloqueio e liberação de domínio **em dispositivo seu e autorizado**, diagnósticos locais, persistência após reiniciar e geração/restauração de backup. Evite trocar o DNS do roteador principal antes de validar tudo num dispositivo de teste.

**Segurança:** o painel administrativo deve permanecer em `127.0.0.1` no teste local. Não exponha a porta HTTP 8080 na Internet. Para uso remoto, configure VPN/HTTPS e autenticação de forma apropriada.

## 2. Teste no Android (experimental e separado)

1. Abra a [compilação Android de desenvolvimento](https://github.com/YuriPHB/dns-control-pro/actions/runs/47222528566).
2. Faça login no GitHub; em **Artifacts**, baixe o APK de desenvolvimento, se ainda estiver disponível.
3. Confira [as limitações e requisitos Android](../android/README.md) antes de instalar. Use **aparelho de teste**, preferencialmente, e confira os alertas de segurança.
4. Este aplicativo **ainda não substitui o DNS do Android**: o serviço DNS experimental usa UDP **5300**, não a porta padrão 53; regras locais **ainda não sincronizam com o servidor central**.
5. Não utilize APK experimental como serviço DNS de produção, nem desative verificações de segurança do aparelho.

## 3. Registro do resultado do teste

Copie e preencha este modelo ao informar o resultado em [pendências de homologação (#3)](https://github.com/YuriPHB/dns-control-pro/issues/3) ou [Android (#4)](https://github.com/YuriPHB/dns-control-pro/issues/4).

```text
Plataforma: Windows / Android
Versão do sistema: 
Pacote e link da compilação:
Instalou? sim/não
Abriu a interface? sim/não
Login funcionou? sim/não/não se aplica
DNS testado em ambiente autorizado? sim/não
Bloqueio e liberação funcionaram? sim/não/não se aplica
Após reiniciar, os dados permaneceram? sim/não
Backup/restauração: aprovado/falhou/não testado
Mensagem de erro (sem senhas, tokens, IPs públicos ou dados pessoais):
Passos para reproduzir:
```

## 4. Critérios antes da versão estável 1.0

- Testar Windows em hardware real, incluindo persistência, backup/restauração e efeitos de reiniciar.
- Verificar o DNS UDP/TCP, restrições para redes autorizadas e ausência de resolvedor aberto.
- Validar segurança de sessão, autenticação, auditoria e uso de HTTPS/VPN remoto.
- Testar Android em dispositivo real e documentar limitações; não prometer integração com porta 53 ou sincronização até serem implementadas.
- Preparar pacote de distribuição e documentação de instalação/atualização, com licença aplicável.

**Importante:** testes automáticos aprovados não significam homologação em dispositivos reais. Não integrar a ramificação beta à `main` até a revisão dos resultados.
