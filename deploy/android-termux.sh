#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
# Servidor DNS experimental no proprio aparelho, sem root e na porta alta 5353.
# Nao altera as configuracoes do Android nem abre automaticamente firewall.
command -v python >/dev/null || { echo 'Instale Python: pkg install python'; exit 1; }
cd "$(dirname "$0")/.."
exec python app.py --dns-port 5353 --web-host 127.0.0.1 --no-open
