# DNS Control Pro

> Console de controle e monitoramento de DNS para redes locais — gestão de usuários, bloqueio de domínios por categoria e acompanhamento de tráfego em tempo real.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Electron](https://img.shields.io/badge/Desktop-Electron-47848F?logo=electron&logoColor=white)
![Capacitor](https://img.shields.io/badge/Mobile-Capacitor-119EFF?logo=capacitor&logoColor=white)

## Visão geral

O **DNS Control Pro** é um console administrativo para quem precisa saber **quem está acessando o quê** em uma rede local. A interface reúne, em um único painel, a gestão dos usuários da rede, a lista de domínios filtrados por categoria e o volume de tráfego — com atualização contínua e leitura rápida de indicadores.

O projeto foi pensado para rodar em três formatos a partir da mesma base de código: **web** (deploy na Vercel), **desktop** (Electron para Windows) e **mobile** (Android e iOS via Capacitor).

## Status atual

> **Este repositório contém a camada de interface (front-end).**

- Os dados de usuários, domínios e categorias vêm de *mocks* declarados em `src/pages/Index.tsx`.
- O gráfico de tráfego é **simulado** (valores aleatórios gerados a cada 3 segundos).
- Ainda não existe backend, banco de dados, autenticação ou integração com um servidor DNS real.
- As alterações (criar/remover usuário, bloquear domínio) vivem apenas no estado da aplicação e são perdidas ao recarregar a página.

## Funcionalidades

### Dashboard

- Indicadores de topo: usuários ativos, tráfego do dia, domínios bloqueados e status do sistema.
- **Tráfego em tempo real**: gráfico de área com a janela das últimas 24 horas, atualizado automaticamente a cada 3 segundos.
- **Distribuição por categoria**: gráfico de pizza com o total de requisições agrupadas por categoria de domínio.
- **Atividade recente** e **Configurações rápidas** (notificações, logs detalhados, modo turbo e exportação de relatório).

### Gestão de usuários

- Cadastro de usuário com nome e e-mail, gerando automaticamente um link de acesso no formato `dns://nome-identificador`.
- Cópia do link de acesso para a área de transferência.
- Ativação/desativação do acesso e remoção do usuário.
- Busca instantânea por nome ou e-mail.
- Exibição de dispositivos conectados, volume de tráfego e último acesso de cada usuário.

### Filtros de domínio

- Lista de domínios com categoria e volume de requisições.
- Alternância de bloqueio/liberação por domínio, refletida no indicador de domínios bloqueados.

### Experiência

- Tema escuro com destaque em ciano, sidebar fixa no desktop e navegação compacta no mobile.
- Feedback de ações por *toasts* (shadcn/ui + Sonner).
- Interface em português do Brasil.

## Stack técnica

| Camada | Tecnologia |
| --- | --- |
| UI | React 19 + TypeScript |
| Build | Vite |
| Estilo | Tailwind CSS + shadcn/ui (Radix UI) |
| Gráficos | Recharts |
| Roteamento | React Router |
| Formulários e validação | React Hook Form + Zod |
| Ícones | Lucide React |
| Desktop | Electron + electron-builder |
| Mobile | Capacitor 7 (Android e iOS) |
| CI | GitHub Actions (APK Android) |

## Estrutura do projeto

```
.
├── src/
│   ├── pages/Index.tsx        # Console principal (dashboard, usuários, domínios)
│   ├── components/ui/         # Componentes shadcn/ui
│   ├── hooks/                 # Hooks (toast, mobile)
│   ├── electron/              # Processo principal e preload do Electron
│   ├── App.tsx                # Providers e rotas
│   └── main.tsx               # Ponto de entrada
├── android/                   # Projeto Android (Capacitor)
├── ios/                       # Projeto iOS (Capacitor)
├── .github/workflows/         # Build automatizado do APK
├── capacitor.config.ts
├── vercel.json                # Rewrites de SPA para deploy na Vercel
└── vite.config.ts
```

## Como rodar

**Pré-requisitos:** Node.js 22+ e npm (ou pnpm).

```bash
# clonar
git clone https://github.com/YuriPHB/dns-control-pro.git
cd dns-control-pro

# instalar dependências
npm install --legacy-peer-deps

# ambiente de desenvolvimento (http://localhost:5173)
npm run dev
```

### Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera o build de produção em `dist/` |
| `npm run preview` | Pré-visualiza o build de produção |
| `npm run lint` | Executa o ESLint |
| `npm run electron` | Abre o app no Electron (requer build) |
| `npm run electron:build` | Build + empacotamento do desktop |
| `npm run win` | Gera o instalador para Windows |

## Desktop (Electron)

O processo principal do Electron está em `src/electron/main.js`, com janela de 1200×800, `contextIsolation` habilitado e integração desabilitada por padrão.

```bash
npm run build
npm run electron        # abre o app
npm run electron:build  # empacota o instalador
```

## Android e iOS (Capacitor)

O projeto já está configurado com o app id `com.example.dnscontrolpro` e o diretório web `dist`. O workflow `.github/workflows/android-apk.yml` gera um **APK de debug** a cada push na `main` (ou manualmente), publicado como artefato `dns-control-pro-apk` por 14 dias.

```bash
# build local do APK
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

> Para iOS é necessário macOS com Xcode: `npx cap sync ios && npx cap open ios`.

## Deploy web (Vercel)

O arquivo `vercel.json` redireciona todas as rotas para `index.html`, permitindo o funcionamento do React Router em produção. Basta importar o repositório na Vercel e publicar.

## Modelo de dados

```ts
interface DNSUser {
  id: string;
  name: string;
  email: string;
  link: string;            // dns://nome-identificador
  isActive: boolean;
  domainsBlocked: string[];
  lastSeen: string;
  traffic: number;         // requisições
  devices: number;
}

interface DomainEntry {
  id: string;
  domain: string;
  category: string;        // Social, Gaming, Ads, Analytics...
  isBlocked: boolean;
  requests: number;
}

interface TrafficPoint {
  time: string;
  value: number;
  blocked: number;
}
```

## Roadmap

- [ ] Backend/API para persistir usuários, domínios e logs
- [ ] Banco de dados (SQLite/PostgreSQL) e histórico de consultas
- [ ] Integração real com servidor DNS (resolução e bloqueio)
- [ ] Autenticação e controle de acesso ao console
- [ ] Exportação real de relatórios (CSV/PDF)
- [ ] Testes automatizados e pipeline de CI para o desktop

## Contribuindo

1. Faça um fork do projeto.
2. Crie uma branch: `git checkout -b feat/minha-feature`.
3. Commit suas alterações: `git commit -m \"feat: minha feature\"`.
4. Abra um Pull Request descrevendo a mudança.

## Licença

Nenhuma licença definida até o momento. Entre em contato com o autor antes de reutilizar o código.

---

Desenvolvido por [Yuri Gomes Junior](https://github.com/YuriPHB).
