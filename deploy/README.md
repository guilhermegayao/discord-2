# Deploy (Fase 7): uma VPS só

Produção: **https://discord2-gui.duckdns.org** (VPS KingHost em São Paulo, Ubuntu 24.04, 2 vCPU, 4 GB).

Tudo roda na VPS, em Docker:

| Serviço    | O que faz                                                 | Portas públicas                               |
| ---------- | --------------------------------------------------------- | --------------------------------------------- |
| `caddy`    | Site + proxy reverso com HTTPS automático (Let's Encrypt) | 80/tcp, 443/tcp, 443/udp                      |
| `server`   | API Nest + Socket.IO                                      | — (só pela rede interna)                      |
| `migrate`  | Aplica as migrations do Prisma e sai                      | —                                             |
| `postgres` | Banco                                                     | — (só pela rede interna)                      |
| `livekit`  | Voz e tela (SFU) com TURN embutido                        | 7881/tcp, 7882/udp, 3478/udp, 30000–30099/udp |

Endereços: o site em `https://SEU-NOME.duckdns.org` e o LiveKit em `wss://livekit.SEU-NOME.duckdns.org`. Os passos abaixo servem para qualquer VPS x86 com Ubuntu; entre parênteses, como foi na KingHost.

## 1. Criar a VPS

- **Sistema**: Ubuntu 24.04, sem painel (cPanel, Plesk etc.). Na KingHost: _Ubuntu 24.04_ com a tecnologia _Docker_, que já vem instalado.
- **Acesso**: por **chave SSH**, não por senha. Gere a chave no seu PC e cole só a parte **pública** no painel:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/discord2-vps -C discord2-vps
```

- Anote o **IP público**. Entrar: `ssh -i ~/.ssh/discord2-vps root@IP`.

## 2. Segurança básica (na VPS)

Só login por chave (o arquivo `00-` vem antes do `50-cloud-init.conf`, e no `sshd` vale o primeiro valor):

```bash
cat > /etc/ssh/sshd_config.d/00-discord2.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
sshd -t && systemctl reload ssh
```

Firewall com só as portas do projeto (o SSH primeiro, para não se trancar fora):

```bash
ufw allow 22/tcp
ufw allow 80/tcp; ufw allow 443/tcp; ufw allow 443/udp
ufw allow 7881/tcp; ufw allow 7882/udp; ufw allow 3478/udp; ufw allow 30000:30099/udp
ufw --force enable
```

Se o provedor tiver um firewall próprio no painel, libere as mesmas portas lá (na KingHost não foi preciso).

## 3. Endereço (DuckDNS)

Em <https://www.duckdns.org> (login com o GitHub; ele pede reCAPTCHA), crie o subdomínio e coloque o IP da VPS. O DuckDNS já responde também `livekit.SEU-NOME.duckdns.org` com o mesmo IP. O **token** que aparece na página é segredo: não compartilhe.

## 4. Primeira subida (na VPS)

```bash
curl -fsSL https://get.docker.com | sh   # só se o Docker não veio instalado
cd /opt && git clone --depth 1 https://github.com/guilhermegayao/discord-2.git
cd discord-2/deploy
./setup-env.sh SEU-NOME.duckdns.org   # gera o .env com segredos aleatórios
docker compose pull
docker compose up -d
docker compose ps        # migrate: exited (0); os outros: running/healthy
docker compose logs caddy | grep -i "certificate obtained"
```

As imagens vêm do GitHub Container Registry (`ghcr.io/guilhermegayao/discord-2-*`, x86), publicadas pelo CI a cada push na `main`. Como o repositório é público, elas já nascem públicas: a VPS baixa sem login.

## 5. Atualizar

**Pelo GitHub (o normal):** em _Actions → Deploy → Run workflow_. O workflow entra na VPS por SSH e roda o [`deploy.sh`](deploy.sh), que faz `git pull`, baixa as imagens novas, recria só o que mudou, apaga as imagens antigas e espera o servidor ficar saudável. Espere o CI da `main` terminar antes, porque é ele que publica as imagens.

**À mão, na VPS:** `/opt/discord-2/deploy/deploy.sh`.

Para voltar a uma versão anterior, coloque `IMAGE_TAG=sha-abc1234` no `deploy/.env` (as tags aparecem na página da imagem) e rode `docker compose up -d`.

### Chave do deploy (configurar uma vez)

O botão usa uma chave SSH **só dele**, que na VPS só tem permissão para rodar o `deploy.sh`, e mais nada:

1. No PC: `ssh-keygen -t ed25519 -N "" -C github-deploy-discord2 -f ~/.ssh/discord2-deploy`.
2. Na VPS, no fim do `~/.ssh/authorized_keys`, uma linha com a chave **pública** e a trava:

   ```
   command="/opt/discord-2/deploy/deploy.sh",restrict ssh-ed25519 AAAA... github-deploy-discord2
   ```

   O `command=` força esse comando, seja qual for o pedido, e o `restrict` desliga terminal, túneis e redirecionamentos.

3. No GitHub: _Settings → Secrets and variables → Actions → New repository secret_, com o nome `DEPLOY_SSH_KEY` e o conteúdo do arquivo **privado** (`~/.ssh/discord2-deploy`, sem o `.pub`). Depois disso, apague o arquivo privado do PC: quem precisa dele é só o GitHub.

A chave pública do **servidor** SSH da VPS fica fixa no [workflow](../.github/workflows/deploy.yml) (`HOST_KEY`). Se a VPS for recriada, atualize com `ssh-keyscan -t ed25519 SEU-NOME.duckdns.org`.

## 6. Backup do banco

O [`backup.sh`](backup.sh) faz um `pg_dump` compactado em `deploy/backups/` e guarda os **7 mais recentes**. Ele roda todo dia às 3h30 pelo cron, com o arquivo `/etc/cron.d/discord2-backup`:

```
30 3 * * * root /opt/discord-2/deploy/backup.sh >> /var/log/discord2-backup.log 2>&1
```

- Backup na hora: `/opt/discord-2/deploy/backup.sh`. Histórico: `cat /var/log/discord2-backup.log`.
- **Restaurar** (substitui o banco atual; pare o servidor antes):

  ```bash
  cd /opt/discord-2/deploy
  docker compose stop server
  docker compose exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner /backups/discord2-AAAA-MM-DD-HHMM.dump'
  docker compose start server
  ```

- Os backups ficam **na própria VPS**: protegem de erro humano e de bug, não de perder a VPS. Para isso, copie de vez em quando para o PC: `scp -i ~/.ssh/discord2-vps root@IP:/opt/discord-2/deploy/backups/*.dump .`

## Problemas comuns

- **O site não abre**: confira o firewall (`ufw status`) e o do painel do provedor, e se o DuckDNS aponta para o IP certo (`nslookup SEU-NOME.duckdns.org`).
- **Entra na voz, mas ninguém se ouve**: as portas de mídia (7881/tcp, 7882/udp) estão fechadas em algum firewall.
- **O servidor reinicia em loop**: veja o motivo com `docker compose logs server --tail 30`.
- **`docker compose pull` pede login**: alguma imagem ficou privada. Em _GitHub → seu perfil → Packages → (a imagem) → Package settings → Change visibility_, deixe como _Public_.
