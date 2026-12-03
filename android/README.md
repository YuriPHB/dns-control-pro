# DNS Control Ultimate — Android (cliente)

Este diretório contém um aplicativo Android **em desenvolvimento** que abre o painel do servidor pelo WebView, exigindo conexão **HTTPS com certificado válido**. Não aceita HTTP remoto, não desativa verificações de TLS e não contém credenciais fixas.

## Compilação

- Android SDK 35, JDK 17, Gradle 8.9.
- Execute na pasta `android`: `gradle assembleDebug`.
- APK: `app/build/outputs/apk/debug/app-debug.apk`.
- O workflow GitHub Actions pode gerar o APK de teste.

## Acesso

Execute um servidor DNS Control Ultimate em Windows/Linux e exponha seu painel **apenas por HTTPS atrás de VPN/reverse proxy configurado adequadamente**. Digite a URL HTTPS no aplicativo.

## Limitações

- Este APK é **cliente de administração**, não servidor DNS Android.
- Não há suporte a HTTP sem TLS para conectar a outros aparelhos.
- Não existe assinatura de distribuição nem homologação em aparelho físico.
- Em celular antigo, o painel pode ser acessado também pelo navegador.
