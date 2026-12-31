# Minha Garagem

## Sobre o projeto

Minha Garagem é um site pessoal para acompanhar os registros de um carro a gasolina. A proposta é facilitar, principalmente pelo celular, o histórico de abastecimentos e manutenções, além de ajudar a lembrar pendências e custos.

O projeto está na fase de base técnica: as telas e o registro desses dados ainda não foram implementados. A intenção é rodá-lo em um servidor doméstico e acessá-lo pela rede local ou por VPN.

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
mkdir -p appdata
sudo chown -R 1000:1000 appdata
docker compose up --build -d
```

Acesse `http://IP-DO-SERVIDOR:4321`, substituindo pelo endereço local do servidor. Para ver os logs ou parar o serviço:

```sh
docker compose logs -f
docker compose down
```

Se usar Git Sync do Arcane, habilite **Sync Files**. Como a imagem é construída com `build: .`, o Arcane precisa sincronizar o `Dockerfile` e os arquivos do projeto junto com o Compose. A pasta `appdata/` fica no host e não é sincronizada pelo Git.
