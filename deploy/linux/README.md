# Servidor Linux e Docker

## Docker Compose

Pre-requisitos: Docker e Compose recentes, portas 53 UDP/TCP livres no host.

1. Configure a senha **antes** de iniciar o DNS, usando terminal interativo:
   `docker compose run --rm dns-control python app.py --set-password --db /data/dns-control.db`.
2. Execute `docker compose up -d --build`.
3. Abra `http://127.0.0.1:8080` no proprio host e entre com a senha.
4. Aponte DNS dos aparelhos autorizados para o IP do host (porta 53).

**Seguranca:** o painel HTTP e publicado somente em loopback do host;
para outro computador ou celular, use proxy HTTPS ou VPN autenticada.
Nunca publique porta 8080 diretamente na Internet.

O volume `dns-data` preserva banco, sessoes e senhas em reinicializacoes.
Para backup, pare ou mantenha o servico e use `backup.py` via volume com
permissoes adequadas. Evite copiar diretamente um SQLite em atividade.

## Systemd sem Docker

Use `deploy/linux/dns-control-ultimate.service`. Prepare usuario
`dnscontrol`, codigo em `/opt/dns-control-ultimate`, diretorio
`/var/lib/dns-control-ultimate` gravavel por esse usuario,
e configure a senha antes de ligar o servico. O exemplo usa
`CAP_NET_BIND_SERVICE` somente para a porta DNS.
