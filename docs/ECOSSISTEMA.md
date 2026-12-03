# Ecossistema de projetos

## DNS Control Ultimate

**Repositório principal:** https://github.com/YuriPHB/dns-control-pro

Aplicação central para filtragem e monitoramento de consultas DNS, administração e diagnóstico autorizado. A evolução **Ultimate** está sendo desenvolvida em ramificação específica, com revisão antes da incorporação à versão principal.

## NetWatch DNS

**Repositório complementar:** https://github.com/YuriPHB/netwatch-dns

Projeto especializado em observação de consultas DNS, auditoria, registro de dispositivos e autenticação. Mantido separadamente como referência técnica e aplicação independente.

## Padrão de nomes recomendado

- **Produto:** DNS Control Ultimate
- **Repositório existente:** `dns-control-pro` (mantido para não quebrar links e automações)
- **Módulo independente:** NetWatch DNS
- **Aplicativo de avisos:** DNS Control Agent

Não renomear o repositório principal antes de revisar links de clone, scripts, releases e integração contínua. Não juntar bancos SQLite diretamente: migrar dados somente após backup e testes.

## Escopo real

**Windows:** painel e servidor em Python, geração de executáveis de desenvolvimento.
**Linux:** servidor Python, serviço systemd e Docker.
**Android:** painel web responsivo, ainda sem aplicativo nativo nem servidor DNS Android homologado.

## Limitações de observação

DNS registra nomes de domínio consultados, e não páginas ou URLs completas. Dispositivos que usam resolutores externos/DoH podem não aparecer no histórico.
