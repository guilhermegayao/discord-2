#!/usr/bin/env bash
# Atualiza a produção para a versão mais recente da main.
# Roda na VPS: à mão (./deploy.sh) ou pelo botão "Deploy" do GitHub Actions,
# cuja chave SSH só tem permissão para executar este script.
set -euo pipefail

cd "$(dirname "$0")/.."
git pull --ff-only --quiet
echo "Versão: $(git log --oneline -1)"

cd deploy
docker compose pull --quiet
docker compose up -d --remove-orphans
docker image prune -f >/dev/null # apaga as imagens antigas que ficaram sem uso

# Espera o servidor ficar saudável (o healthcheck do Docker testa /api/health)
for _ in $(seq 1 30); do
  status=$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q server)")
  if [ "$status" = healthy ]; then
    docker compose ps --format '{{.Service}}: {{.Status}}'
    echo "Deploy concluído."
    exit 0
  fi
  sleep 2
done
echo "O servidor não ficou saudável a tempo:" >&2
docker compose logs server --tail 30 >&2
exit 1
