# DNS Control Ultimate — integracao progressiva

## Objetivo
Unir o bloqueio do DNS Control Pro ao monitoramento, autenticacao e auditoria do NetWatch DNS, preservando o comportamento atual do DNS durante a migracao.

## Fontes
- DNS Control Pro (base): `YuriPHB/dns-control-pro`
- NetWatch DNS (referencia de seguranca): `YuriPHB/netwatch-dns`

## Decisoes de produto
- Windows: servidor DNS, painel administrativo e agente de notificacoes.
- Linux: servidor central e painel administrativo.
- Android: painel/diagnostico portatil e, onde tecnicamente possivel, servidor DNS leve.
- Alertas nos computadores por agente instalado, autenticado e opt-in.
- Descoberta e diagnostico de rede apenas em redes proprias/autorizadas.

## Etapas
1. **Preparacao e endurecimento (em andamento)**: criar branch isolada; iniciar modulo de autenticacao do NetWatch; adicionar protecao CSV e cabecalhos HTTP.
2. **Login**: migracao SQLite aditiva de `settings`, `sessions`, `audit`; senha inicial configurada localmente; cookies HttpOnly/SameSite e Secure sob HTTPS; protecao CSRF/Origin em metodos mutaveis; limite de tentativas; logout e troca de senha. Nenhum endpoint de dados deve ficar publico apos habilitar a autenticacao.
3. **Motor DNS**: manter DNSServer como nucleo; adicionar metricas/dispositivos do NetWatch sem duplicar escuta da porta 53; testar UDP/TCP, NXDOMAIN, cache e concorrencia.
4. **API, painel e relatorios**: apresentar auditoria, top dominios, nomes de dispositivos, filtros e exportacoes.
5. **Agente**: protocolo autenticado para computadores, pareamento por dispositivo, avisos voluntarios e politica de atualizacoes.
6. **Rede e diagnostico**: comandos allowlist nao destrutivos por padrao; operacoes de varredura somente com autorizacao explicita e limites de taxa.
7. **Instalacao**: Windows; servico Linux; opcoes Android sujeitas a limites de permissao, rede e background.
8. **Validacao**: testes unitarios, integracao em portas nao privilegiadas, verificacoes de seguranca, instalacao e backups antes de liberar o produto.

## Precaucoes
- Nao modificar `main` sem revisao e testes.
- Nao expor o painel HTTP na Internet; acesso remoto por VPN ou proxy TLS com autenticacao.
- Nao substituir ou apagar dados SQLite existentes; migracoes com backup e rollback.
- Um unico servidor DNS por IP/porta; dois projetos simultaneos exigem portas distintas.
- Sem varredura automatica de redes de terceiros.
- Alteracoes iniciais **nao** significam que a autenticacao ja esteja ativa.

## Testes iniciais
```bash
python -m unittest discover -s tests -v
python selftest.py
```
