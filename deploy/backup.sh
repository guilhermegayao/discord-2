#!/usr/bin/env bash
# Backup do banco: um pg_dump compactado em deploy/backups/, guardando os mais
# recentes. Roda todo dia pelo cron da VPS (/etc/cron.d/discord2-backup).
# Restaurar: ver "Backup do banco" em deploy/README.md.
set -euo pipefail

KEEP=${KEEP:-7} # quantos backups manter

cd "$(dirname "$0")"
install -m 700 -d backups
name="discord2-$(date +%F-%H%M).dump"

# -Fc: formato próprio do Postgres, já compactado e restaurável por tabela.
# Escreve num .tmp e só renomeia no fim: um backup pela metade nunca parece pronto.
docker compose exec -T postgres sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f "/backups/$1.tmp" && mv "/backups/$1.tmp" "/backups/$1"' \
  _ "$name"
chmod 600 "backups/$name"

# Apaga os antigos, mantendo os $KEEP mais recentes
ls -1t backups/discord2-*.dump | tail -n +$((KEEP + 1)) | xargs -r rm --

echo "$(date -Is) backup ok: $name ($(du -h "backups/$name" | cut -f1))"
