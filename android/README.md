# DNS Control Ultimate — Android (versão experimental)

## Duas funções no mesmo aplicativo

1. **Cliente administrativo:** abre o painel do servidor Windows/Linux por HTTPS, exigindo certificado válido, sem liberar conexão HTTP insegura.
2. **Servidor DNS LAN opcional:** serviço foreground local em **UDP 5300**, iniciado pelo usuário, com lista de domínios configurável, bloqueio NXDOMAIN e encaminhamento das consultas permitidas para 1.1.1.1.

O servidor DNS de Android é independente do banco central: **as regras ainda não se sincronizam automaticamente** com Windows/Linux. Não fornece DNS-over-TLS, DNS-over-HTTPS ou VPNService.

## Construção do APK de desenvolvimento

- JDK 17, Android SDK 35 e Gradle 8.9
- `cd android && gradle assembleDebug`
- APK local: `android/app/build/outputs/apk/debug/app-debug.apk`
- O GitHub Actions gera o pacote `DNS-Control-Ultimate-Android-Debug` quando a compilação é bem-sucedida.

O APK de desenvolvimento é assinado com chave debug, não é uma versão de loja e precisa ser testado em aparelho físico. O projeto mira Android 6.0+ (API 23).

## Servidor local no telefone

1. Instale o APK e abra o aplicativo.
2. Ajuste a lista de domínios, separados por vírgula.
3. Toque em **Ativar servidor DNS LAN (porta 5300)** e confirme.
4. Verifique a notificação do serviço e, nas configurações de energia, permita o funcionamento enquanto a tela estiver desligada (a disponibilidade varia por fabricante).
5. Para terminar, toque **Parar servidor DNS**.

**Limitação importante:** aparelhos, roteadores e clientes DNS tradicionais usam **porta 53**, que o aplicativo não pode abrir sem privilégios elevados. Para usar o telefone como DNS de outros aparelhos, é preciso que o roteador faça o redirecionamento **UDP 53 → IP do telefone:5300**, ou que os clientes suportem configurar uma porta DNS personalizada. Nem todo roteador oferece isso. Reserve um IP fixo para o telefone e não exponha a porta 5300 na Internet. O serviço não suporta TCP DNS.

O servidor atende apenas origens de rede privada ou loopback e nunca inicia automaticamente ao abrir o app.

## Acesso ao painel central

No campo de endereço, informe **HTTPS** de um servidor com certificado confiável, acessível pela rede local/VPN. O aplicativo bloqueia URLs fora da origem conectada; ele não desabilita validação TLS.

## Execução alternativa no Termux

`deploy/android-termux.sh` inicia o servidor DNS Python do projeto na porta 5353, quando houver Termux com Python instalado. Essa alternativa também não recebe DNS comum na porta 53 sem redirecionamento/restrições especiais.

## Ainda pendente antes de chamar de produção

- Testes reais em Android 6 a versões recentes, diferentes redes e restrições de bateria.
- Sincronização segura das regras centralizadas, descoberta segura e configuração guiada do roteador.
- Assinatura de distribuição, testes de regressão e instalação/desinstalação.
