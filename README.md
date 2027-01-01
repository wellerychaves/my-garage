# Minha Garagem

## Sobre o projeto

Minha Garagem é um site pessoal para acompanhar os registros de um carro a gasolina. A proposta é facilitar, principalmente pelo celular, o histórico de abastecimentos e manutenções, além de ajudar a lembrar pendências e custos.

A tela de abastecimentos já registra e lista os abastecimentos do carro. O projeto é pensado para rodar em um servidor doméstico e ser acessado pela rede local ou por VPN.

## Para executar

### Requisitos

- Bun 1.5.0 para desenvolvimento
- Docker com Docker Compose para executar o serviço em container

### Desenvolvimento

Na raiz do projeto:

```sh
bun install
bun --bun astro dev --background
```

O servidor local fica em `http://localhost:4321`. Para consultar o processo em segundo plano:

```sh
bun --bun astro dev status
bun --bun astro dev logs
bun --bun astro dev stop
```

Verificações e build:

```sh
bun fmt
bun lint
bun check
bun --bun run build
```

### Docker

O Compose publica a porta `4321` em todas as interfaces do host. Deixe o acesso restrito à rede local e à VPN; não encaminhe essa porta pela internet.

Os dados persistentes ficam em `appdata/`, ao lado do `compose.yml`, e não entram no Git nem na imagem Docker. O container roda como UID 1000, então prepare a pasta com permissão de escrita:

```sh
mkdir -p appdata backups
sudo chown -R 1000:1000 appdata backups
docker compose pull
docker compose up -d
```

O GitHub Actions constrói a imagem em cada push para `main` e publica `ghcr.io/wellerychaves/my-garage:latest` no GitHub Container Registry. O servidor só baixa e executa essa imagem; não precisa receber o código-fonte nem compilar o Astro. Tags Git iniciadas por `v` também publicam uma imagem com essa tag, e cada build recebe uma tag com o SHA do commit.

O pacote do GHCR pode ficar privado. Nesse caso, autentique o Docker no servidor com um token pessoal clássico do GitHub que tenha `read:packages`:

```sh
docker login ghcr.io --username wellerychaves
```

O Docker solicitará o token. Não o coloque no repositório nem no `.env`. Como alternativa, torne o pacote público nas configurações do pacote no GitHub para permitir o pull sem autenticação.

Acesse `http://IP-DO-SERVIDOR:4321`, substituindo pelo endereço local do servidor. Para ver os logs ou parar o serviço:

```sh
docker compose logs -f
docker compose down
```

### Backup e restauração

O serviço grava backups em `/app/backups`, montado no host em `./backups` por padrão. Para manter cópias fora do servidor, escolha em `BACKUP_DIR` um disco externo ou armazenamento de rede montado no host. Defina o caminho no `.env` ao lado do `compose.yml`, por exemplo:

```sh
BACKUP_DIR=/mnt/backups/minha-garagem
```

Crie a pasta e dê permissão ao UID 1000 do container:

```sh
sudo mkdir -p /mnt/backups/minha-garagem
sudo chown 1000:1000 /mnt/backups/minha-garagem
```

Gere um backup manualmente com o container em execução:

```sh
docker compose exec -T garage bun /app/scripts/backup.ts
```

Cada backup fica numa pasta com data e hora UTC, contendo `garage.sqlite` criado com `VACUUM INTO` e `uploads/` quando existir. O script confere a integridade do banco copiado e mantém os 30 backups mais recentes. Backups antigos só são removidos depois que a nova cópia do banco e dos anexos terminar.

Para agendar diariamente às 03:00 no host, abra o crontab com `crontab -e` e adicione a linha, ajustando o caminho do projeto:

```cron
0 3 * * * cd /caminho/absoluto/my-garage && docker compose exec -T garage bun /app/scripts/backup.ts >> /caminho/absoluto/my-garage-backup.log 2>&1
```

Para restaurar um backup, pare o serviço, preserve o banco atual, copie o banco e os anexos escolhidos e inicie o serviço:

```sh
docker compose stop garage
cp appdata/garage.sqlite appdata/garage.sqlite.before-restore
cp /caminho/do/backup/garage.sqlite appdata/garage.sqlite
rm -f appdata/garage.sqlite-wal appdata/garage.sqlite-shm
rm -rf appdata/uploads
if [ -d /caminho/do/backup/uploads ]; then cp -a /caminho/do/backup/uploads appdata/uploads; fi
docker compose up -d garage
```

Se usar Git Sync do Arcane, sincronize o `compose.yml` e configure as credenciais do GHCR no Arcane quando o pacote for privado. O Arcane não precisa sincronizar o `Dockerfile` nem os arquivos do projeto. A pasta `appdata/` fica no host e não é sincronizada pelo Git.
