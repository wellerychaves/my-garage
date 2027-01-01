# Minha Garagem (`my-garage`)

Site pessoal para registrar os dados de **um** carro (só gasolina): abastecimentos, manutenções e pendências. Roda em servidor doméstico, acessado pela rede local ou VPN, usado principalmente pelo celular.

## Skills

- **ponytail**: em toda tarefa de código.
- **modern-web-guidance**: em toda tarefa de HTML, CSS ou JavaScript de cliente.

## Princípio (ponytail)

Antes de escrever código, pare no primeiro degrau que resolver:

1. Precisa existir? Se não, não faça.
2. Já existe no projeto? Reaproveite.
3. O Bun resolve?
4. A plataforma web ou o Astro resolvem?
5. Uma dependência já instalada resolve?
6. Só então escreva o mínimo que funcione.

Simplicidade não dispensa validação de entrada, proteção contra perda de dados e acessibilidade.

## Stack

- Bun 1.5 (versão fixada no projeto) e TypeScript estrito
- Astro com SSR (`@astrojs/node`, executado com `bun --bun`)
- Tailwind CSS via `@tailwindcss/vite`
- React apenas em ilha, se a interatividade exigir

Prefira sempre o nativo do Bun: `bun:sqlite`, `Bun.Image`, `Bun.file`/`Bun.write`, `Bun.randomUUIDv7`, `bun test`. Não adicione ORM, sharp, Vitest, ESLint ou Prettier.

## Comandos

```sh
bun install
bun --bun astro dev --background   # servidor de desenvolvimento, sempre em segundo plano
bun --bun astro dev status
bun --bun astro dev logs
bun --bun astro dev stop
bun --bun run build
bun check        # tipos
bun lint
bun fmt
bun test
```

O `bun check` não cobre arquivos `.astro`: mantenha a lógica em arquivos `.ts`.
`bun lint` e `bun fmt` também não processam arquivos `.astro`; valide neles só a marcação e mantenha a lógica tipada em `.ts`.

## Documentação

Documentação do Astro: https://docs.astro.build. Consulte o guia antes de trabalhar no assunto:

- [Páginas, rotas dinâmicas e middleware](https://docs.astro.build/en/guides/routing/)
- [Componentes Astro](https://docs.astro.build/en/basics/astro-components/)
- [Componentes React em ilhas](https://docs.astro.build/en/guides/framework-components/)
- [Estilos e Tailwind](https://docs.astro.build/en/guides/styling/)

## Privacidade

- A pasta persistente `appdata/` do host (montada em `/app/data` no container), bancos SQLite e arquivos `.env` ficam fora do Git e da imagem Docker (`.gitignore` e `.dockerignore`).
- Testes e exemplos usam somente dados fictícios.

## Fora do escopo

Vários veículos, login e usuários, flex/etanol, IPVA, app nativo, OBD, API REST separada.

## Funcionalidades

- **Abastecimentos:** data, km, tipo de gasolina (comum/aditivada), litros, valor total e registro anterior esquecido.
- **Manutenções:** cadastro, edição e exclusão com confirmação; data, km, descrição, valor, oficina opcional e próxima troca por km e/ou data opcionais. O histórico é do mais recente ao mais antigo. Avisos ficam vencidos quando o km atual ou a data ultrapassam o limite e ficam em breve quando faltam até 1.000 km ou 30 dias. O botão "Feita" abre outro cadastro com a descrição preenchida e encerra o aviso anterior ao salvar.
- **Pendências:** checklist com texto e prioridade urgente, normal ou sem pressa. Itens abertos ordenados por prioridade e depois do mais antigo ao mais recente; concluídos ficam em um disclosure. Permite editar, concluir/reabrir e excluir com confirmação. Não tem custo, prazo nem vínculo com manutenções.
- **Anexos:** fotos ligadas a qualquer um dos três registros.
- **Início:** km atual, último consumo, gasto do mês, próximas manutenções, pendências urgentes.

## Regras de dados

- Dinheiro em centavos, volume em mililitros, km inteiro. Nunca float para armazenar.
- Datas em texto `YYYY-MM-DD`.
- Preço por litro e consumo são calculados, não armazenados.
- O tanque tem capacidade nominal de 46 L, definida como constante; recusar abastecimentos acima de 50 L.
- Tipo de gasolina é obrigatório e aceita apenas `comum` ou `aditivada`. Não separar nem calcular o consumo por tipo.
- Média geral aproximada (km/L) = soma das distâncias dos trechos contínuos dividida pelos litros depois do primeiro registro de cada trecho. Custo por km = soma dos valores depois do primeiro registro de cada trecho dividida pela distância total.
- `previous_missed` inicia um novo trecho. Trechos com menos de dois registros não entram nas médias. Os indicadores são preliminares enquanto o volume contado for menor que 460 L; sem trecho válido, não mostrar média.
- O km atual é o maior valor registrado entre abastecimentos e manutenções. A próxima quilometragem e a próxima data de uma manutenção, quando informadas, precisam ser maiores que os valores do registro atual.
- Pendências têm texto não vazio, prioridade obrigatória (`urgente`, `normal` ou `sem_pressa`) e estado concluído. Não armazenar custo, prazo ou vínculo com manutenção.
- Consultas sempre parametrizadas. `PRAGMA foreign_keys = ON` e `journal_mode = WAL`.
- Schema em SQL puro. Enquanto não houver dados reais, alterar o schema inicial e recriar o banco sem criar migração nova. Depois que houver dados reais, usar migrações numeradas controladas por `PRAGMA user_version`.

## Fotos

- Arquivos em `data/uploads/AAAA/MM/`, nunca como BLOB. O banco guarda o caminho relativo.
- Aceitar JPEG, PNG e WebP (HEIC não funciona no Bun.Image em Linux).
- Validar o conteúdo e o tamanho no servidor. Nome gerado pelo servidor.
- Processar com `Bun.Image`: lado maior até 2000 px, sem ampliar, JPEG qualidade 80.
- Excluir um registro também exclui seus anexos, no banco e no disco.

## Backup

Tudo que é persistente fica em `data/`. O backup diário gera a cópia do banco com `VACUUM INTO` e leva junto `uploads/`, para fora do servidor.

## Código

- Interface em português (pt-BR); formatação com `Intl`.
- Formulários HTML nativos, funcionando sem JavaScript sempre que possível.
- Layout pensado primeiro para o celular.
- Todo cálculo (consumo, próximas manutenções) tem teste em `bun test`.
