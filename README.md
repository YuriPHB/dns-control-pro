# DNS Control Ultimate

[![CI Windows e Linux](https://github.com/YuriPHB/dns-control-pro/actions/workflows/ultimate-ci.yml/badge.svg?branch=integracao-profissional)](https://github.com/YuriPHB/dns-control-pro/actions/workflows/ultimate-ci.yml)
![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-3776ab)
![Plataformas](https://img.shields.io/badge/Windows%20%7C%20Linux%20%7C%20Web-mobile-0e7490)

**Servidor DNS com filtros, monitoramento, painel administrativo e ferramentas de rede autorizadas.**

**Situação:** versão integrada em desenvolvimento; recursos novos devem ser aprovados por testes e revisão antes de publicação estável.

> A versão clássica continua preservada na ramificação principal. O APK Android disponível é experimental; o produto ainda não foi homologado em equipamentos reais.

**Navegação:** [Guia de contribuição](CONTRIBUTING.md) · [Segurança](SECURITY.md) · [Histórico](CHANGELOG.md) · [Ecossistema](docs/ECOSSISTEMA.md) · [Servidor Linux](deploy/linux/README.md)


> Integração do DNS Control Pro com funcionalidades de segurança e monitoramento do NetWatch DNS.
> Esta ramificação esta em teste: nao e ainda uma versao de producao pronta para toda plataforma.

## Comece aqui — Windows

1. Instale Python 3.10+.
2. Execute `iniciar-dns-control.bat` como administrador.
3. Na primeira execucao, digite e confirme a senha do painel (minimo 12 caracteres, maiuscula, minuscula e numero).
4. Abra `http://127.0.0.1:8080` e entre com a senha criada.
5. Para trocar a senha, execute `configurar-senha.bat` ou `python app.py --set-password`.

O servidor DNS fica disponivel na porta 53 para os clientes configurados para usá-lo. O **painel administrativo**, por seguranca, usa somente `127.0.0.1:8080` inicialmente. Para acesso em outro aparelho (inclusive Android), use VPN ou reverse proxy HTTPS configurado pelo administrador. Nao encaminhe a porta HTTP 8080 diretamente para a Internet.

## Executavel para Windows (sem instalar Python)

A rotina `CI DNS Control Ultimate` no GitHub Actions cria o pacote
`DNS-Control-Ultimate-Windows` depois que os testes Windows passam.
Acesse a aba **Actions**, abra a execucao verde mais recente da ramificacao
`integracao-profissional` e baixe o artefato ZIP em **Artifacts**.
Extraia a pasta inteira e execute `DNS-Control-Ultimate.exe`. No Windows,
a porta DNS 53 solicita privilegios de administrador. O ZIP inclui tambem
o executavel do agente de avisos, que usa `DNS_AGENT_TOKEN`.

O executavel empacotado grava dados em `%LOCALAPPDATA%/DNSControlUltimate`, separados dos arquivos internos. Esses executaveis sao compilações de desenvolvimento, nao um instalador
assinado/validado em hardware real. Se o antivirus alertar, verifique
a origem no proprio GitHub; nao desative o antivirus por conta disso.

## Redes autorizadas e HTTPS

`config.json` inclui `allowed_networks`: por padrao aceita redes
RFC1918, loopback e CGNAT, negando consultas DNS de IPs externos com REFUSED.
Para redes de laboratorio autorizadas, ajuste a lista explicitamente.
O painel web continua limitado ao localhost por padrao.

Se configurar um proxy HTTPS para acesso remoto, defina
`"external_https": true` em `config.json` **e use sempre a URL HTTPS**
para login; isso marca o cookie de sessao como Secure. Caso use HTTP
localhost para desenvolvimento, deixe essa configuracao falsa.
Nao confie apenas em HTTPS sem autenticar acesso e restringir rede.

## Recursos já integrados nesta ramificação

- DNS UDP/TCP, bloqueio por dominio e subdominio, cache e log SQLite do DNS Control Pro.
- Painel responsivo, login com senha scrypt, sessoes, CSRF, logout e auditoria de acesso.
- Exportacao CSV neutralizada para formulas e cabecalhos HTTP de seguranca.
- Diagnosticos sob demanda: ping e traceroute de IP privado autorizado, consulta DNS, conexoes locais e vizinhos conhecidos pela tabela ARP (sem varredura ativa).
- Agente opt-in para Windows/Linux: avisos de dominios bloqueados por credencial revogavel.
- Nomeacao de aparelhos e auditoria/trilha de acesso no painel.
- Web app responsivo e APK Android experimental (cliente HTTPS e servidor DNS LAN UDP na porta 5300, sem root).
- Bloqueio por horários e dias da semana no fuso local do servidor.
- Backup SQLite consistente, servico Linux systemd e Docker Compose com volume persistente.
- Testes de seguranca e regressao no GitHub Actions (Linux e Windows).

## Agente de avisos nos computadores

No computador servidor, com um terminal aberto:

```bash
python app.py --issue-agent-token
```

Informe a senha administrativa e guarde o token exibido. No computador com agente, configure a variavel de ambiente `DNS_AGENT_TOKEN` com esse token e execute:

```bash
python agent.py --server http://127.0.0.1:8080
```

Esse exemplo so funciona quando agente e servidor estao no **mesmo computador**. Para agente remoto, configure uma URL HTTPS valida e rode `python agent.py --server https://seu-servidor`. HTTP fora do localhost e recusado. O agente mostra uma janela quando detecta novos bloqueios (pode usar `--console` para nao abrir janelas). Revoque todas as credenciais com `python app.py --revoke-agents`.

## Linux

Prepare Python 3.10+, usuario de servico `dnscontrol`, diretorio `/opt/dns-control-ultimate` com codigo e diretorio de dados `/var/lib/dns-control-ultimate` gravavel por `dnscontrol`. Configure a senha uma vez com:

```bash
sudo -u dnscontrol python3 /opt/dns-control-ultimate/app.py --set-password --db /var/lib/dns-control-ultimate/dns-control.db
```

Depois instale `deploy/linux/dns-control-ultimate.service` como unidade systemd, confira caminhos, execute `sudo systemctl daemon-reload`, `sudo systemctl enable --now dns-control-ultimate`. A porta 53 exige capacidade de bind, configurada na unidade de exemplo.

## Backup

```bash
python backup.py --db dns-control.db
```

Guarde os backups em local privado: incluem historico de rede, usuarios e hashes de credenciais.

## Android

O painel web é responsivo e um APK Android **de desenvolvimento** pode ser baixado nos artefatos do workflow **Android APK (cliente do painel)**. Esse app inclui cliente HTTPS e serviço DNS local UDP **porta 5300**, com lista de bloqueio independente. A porta convencional **53** só poderá ser atendida por meio de redirecionamento de rede ou privilégios adequados. O APK não foi testado em aparelho físico e **não sincroniza ainda as regras com o servidor central**. Consulte [instruções e limitações Android](android/README.md).

## Testes

```bash
python -m unittest discover -s tests -v
python selftest.py
```

---

# DNS Control Pro — documentação histórica da base original

> **Atenção:** o conteúdo abaixo descreve o projeto antigo, antes do login obrigatório, do servidor DNS restrito e do APK Android. Para instalar a edição Ultimate, use as instruções acima.

[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-3776ab.svg)](https://www.python.org/)
[![Windows](https://img.shields.io/badge/Windows-pronto%20para%20usar-0078d4.svg)](#in%C3%ADcio-r%C3%A1pido)
[![Sem dependências](https://img.shields.io/badge/depend%C3%AAncias-biblioteca%20padr%C3%A3o-3da639.svg)](#requisitos)
[![SQLite](https://img.shields.io/badge/dados-SQLite%20local-003b57.svg)](#dados-e-privacidade)

Filtro de DNS com painel de controle para a rede de casa: **bloqueie domínios por categoria** e veja, em tempo real, **o que cada aparelho está acessando**.

Tudo roda em um único PC com Windows, sem nuvem, sem conta e **sem instalar bibliotecas**: só Python 3.10+.

> Esta versão substitui a antiga interface em React/Electron, que era apenas uma maquete com dados fictícios. Agora o bloqueio é real, os dados são gravados em SQLite e o painel abre com um duplo clique no `.bat`.

## O que ele faz

- **Bloqueia de verdade**: o PC passa a ser o DNS da rede; domínios da lista respondem *NXDOMAIN* (o site “não existe”) e **todos os subdomínios** caem junto.
- **Repassa o resto**: consultas permitidas vão para Cloudflare/Google e voltam normalmente, sem lentidão perceptível.
- **Mostra quem acessa o quê**: IP do aparelho, domínio, categoria, horário e se foi bloqueado.
- **Organiza por usuário**: cada perfil tem um link de acesso e pode ter aparelhos vinculados por IP, com contagem própria de consultas.
- **Painel ao vivo**: indicadores, gráfico das últimas 24 horas, distribuição por categoria, atividade recente e exportação em CSV.

## Como funciona

1. O PC roda um servidor DNS na porta 53 (`dns_server.py`).
2. Um aparelho da rede pergunta “onde fica `www.instagram.com`?”.
3. O Pro verifica a lista de bloqueio:
   - **bloqueado** → devolve *NXDOMAIN* e registra a tentativa;
   - **liberado** → repassa ao DNS upstream, devolve a resposta e registra a consulta.
4. O painel (`http://IP-DO-PC:8080`) atualiza sozinho a cada 3 segundos.

## Início rápido

**Requisito:** Windows com [Python 3.10 ou superior](https://www.python.org/downloads/) — na instalação, marque **“Add Python to PATH”**.

1. Dê **duplo clique em `iniciar-dns-control.bat`**.
   O arquivo pede permissão de administrador automaticamente (a porta 53 exige isso), inicia o DNS e abre o painel no navegador.
2. No console aparece:

   ```
   DNS Control Pro
   ==========================================================
   Painel:     http://192.168.0.10:8080
   DNS local:  192.168.0.10:53   (bloqueio ativo)
   Banco:      dns-control.db
   ==========================================================
   ```

3. Aponte o DNS do roteador (ou dos aparelhos) para o IP mostrado e navegue.

### Sem configurar nada (modo demonstração)

```bat
iniciar-dns-control.bat --demo
```

Gera usuários, aparelhos e consultas de exemplo para você conhecer o painel, usando um banco separado (`dns-control-demo.db`).

### Sem permissão de administrador

```bat
python app.py --dns-port 5353
```

O painel continua funcionando; só o DNS fica em outra porta (útil para testar sem mexer na rede).

### Só o painel

```bat
python app.py --no-dns
```

## Apontar a rede para este DNS

### Opção A — no roteador (recomendado, vale para todos os aparelhos)

No painel do roteador, procure **DHCP / LAN → DNS primário** e coloque o IP do PC (ex.: `192.168.0.10`). Reinicie o Wi‑Fi dos aparelhos ou aguarde a renovação do DHCP.

> Dica: deixe o IP do PC fixo (reserva de DHCP) para ele não mudar.

### Opção B — aparelho por aparelho

- **Android**: Wi‑Fi → rede → *Configurações avançadas* → DNS 1 = IP do PC (modo “Estático”).
- **iPhone/iPad**: Wi‑Fi → ⓘ da rede → *Configurar DNS* → Manual → adicione o IP do PC.
- **Windows**: Configurações → Rede → Propriedades → DNS → Manual → IP do PC.

### Firewall do Windows

Se o painel não abrir no celular ou o DNS não responder, libere as portas em um **PowerShell como administrador**:

```powershell
netsh advfirewall firewall add rule name="DNS Control Pro DNS" dir=in action=allow protocol=UDP localport=53
netsh advfirewall firewall add rule name="DNS Control Pro DNS TCP" dir=in action=allow protocol=TCP localport=53
netsh advfirewall firewall add rule name="DNS Control Pro Painel" dir=in action=allow protocol=TCP localport=8080
```

## O painel

| Seção | O que mostra |
| --- | --- |
| **Dashboard** | Usuários ativos, tráfego de hoje, domínios bloqueados, status do DNS, gráfico das últimas 24 h e pizza por categoria |
| **Usuários** | Criar, ativar/desativar, remover, copiar link `dns://…` e abrir detalhes com aparelhos vinculados |
| **Domínios** | Lista de bloqueio com categoria, consultas do dia e chave para bloquear/liberar na hora |
| **Monitoramento** | Atividade recente (domínio, IP, categoria, horário) e aparelhos que consultaram o DNS |
| **Configurações** | Notificações, logs detalhados, modo turbo e download do relatório CSV |

## Bloqueio de domínios

- A comparação é **exata + subdomínios**: bloquear `instagram.com` também bloqueia `www.instagram.com` e `scontent.cdninstagram.com`.
- Já vêm bloqueados de fábrica: `doubleclick.net`, `googlesyndication.com`, `google-analytics.com` e `hotjar.com` (anúncios e rastreio).
- O restante da lista inicial (redes sociais, jogos, streaming, notícias, nuvem) entra **liberado** — você decide o que bloquear.
- Ao adicionar um domínio pela interface, ele entra bloqueado e a regra vale imediatamente, sem reiniciar.

### Por que um site bloqueado ainda abre às vezes?

O aparelho ou o navegador pode ter a resposta em cache. Saída: desligar e ligar o Wi‑Fi do aparelho, fechar e abrir o navegador, ou limpar o cache de DNS (`ipconfig /flushdns` no Windows).

## Usuários e aparelhos

- Cada usuário recebe um **link de acesso** (`dns://nome-identificador`) que pode ser copiado no painel.
- Para medir o tráfego por pessoa, **vincule o IP do aparelho** ao usuário (botão de detalhes → “Vincular aparelho por IP”). Os IPs que já consultaram o DNS aparecem como sugestão.
- O painel soma as consultas de todos os aparelhos vinculados e mostra o último acesso.

## Configurações

| Ajuste | Efeito |
| --- | --- |
| **Notificações** | Mostra um aviso no painel sempre que novas consultas forem bloqueadas |
| **Logs detalhados** | Atividade mostra todas as consultas; desligado, mostra só os bloqueios |
| **Modo Turbo** | Guarda as respostas DNS por 60 segundos em memória (menos idas ao upstream) |
| **Exportar relatório** | Baixa todo o histórico em CSV (separador `;`, abre direto no Excel) |

As configurações de porta, upstream e retenção ficam em `config.json`:

```json
{
  "dns_port": 53,
  "web_port": 8080,
  "upstreams": ["1.1.1.1", "8.8.8.8"],
  "dedupe_seconds": 45,
  "retention_days": 30,
  "turbo_ttl": 60,
  "open_browser": true
}
```

## Estrutura do projeto

```
.
├── app.py                    # inicialização, console, modo demo
├── dns_server.py             # servidor DNS (UDP + TCP), bloqueio e cache
├── db.py                     # SQLite: usuários, aparelhos, domínios, consultas
├── web_server.py             # API JSON e entrega do painel
├── static/
│   ├── index.html            # painel
│   ├── styles.css            # tema escuro
│   └── app.js                # gráficos, listas e ações
├── config.json               # portas, upstreams, retenção
├── selftest.py               # teste automático (não precisa de admin)
└── iniciar-dns-control.bat   # atalho com elevação para administrador
```

## Dados e privacidade

- Tudo fica em `dns-control.db` (SQLite), na mesma pasta do projeto. Nenhum dado sai do PC.
- O histórico é limpo automaticamente após **30 dias** (`retention_days`).
- Consultas repetidas do mesmo aparelho ao mesmo domínio são agrupadas por **45 segundos** (`dedupe_seconds`) para o log ficar legível.
- As únicas conexões externas são as consultas DNS repassadas aos upstreams (Cloudflare/Google).

> Na ramificacao Ultimate, o painel exige senha e escuta localhost por padrao; o texto acima refere-se a versao Pro original.

## Teste automático

```bat
python selftest.py
```

Sobe DNS e painel em portas alternativas (5353/8099), envia consultas falsas e valida bloqueio, subdomínios, liberação, API, banco, CSV e entrega do painel — **23 verificações, sem precisar de administrador**.

## Solução de problemas

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| “Nao foi possivel abrir o DNS na porta 53” | Falta administrador ou porta ocupada | Use o `.bat` (eleva sozinho) ou `--dns-port 5353` |
| Painel abre no PC, mas não no celular | Firewall do Windows | Rode os comandos de `netsh` acima |
| Consultas não aparecem | Aparelho ainda usa outro DNS | Confira o DNS no roteador/aparelho e renove o Wi‑Fi |
| Site bloqueado continua abrindo | Cache de DNS no aparelho/navegador | Reinicie o Wi‑Fi, feche o navegador, `ipconfig /flushdns` |
| Navegação lenta | Upstream indisponível | Troque `upstreams` em `config.json` |
| “Python nao encontrado” | Python fora do PATH | Reinstale marcando “Add Python to PATH” |

## Relação com o NetWatch

O [NetWatch](https://github.com/YuriPHB/netwatch-dns) **monitora** o que a rede acessa. O DNS Control Pro vai além: além de monitorar, **bloqueia** domínios, organiza a lista por categoria e agrupa o tráfego por usuário/aparelho. Os dois usam a mesma base técnica (Python puro, SQLite e painel local), então só um pode ocupar a porta 53 por vez.

## Roadmap

- [x] Login com senha no painel (na ramificacao Ultimate)
- [ ] Bloqueio por categoria inteira e por horário (ex.: jogos só à noite)
- [ ] Agendamento de perfis (pausar internet de um aparelho)
- [ ] Gráfico de top domínios por usuário
- [ ] Instalador `.exe` (sem exigir Python instalado)

## Licença

Projeto pessoal, sem licença definida. Fale com o autor antes de reutilizar o código.

---

Feito por [Yuri Gomes Junior](https://github.com/YuriPHB).
