# Prompts Registry

Repositório de exemplo, criado como material de apoio ao artigo **"Estrutura, Versionamento e Testes para Prompts"**.

Contém uma estrutura de gerenciamento e versionamento de prompts (`prompts/`) — registry central, versionamento semver por agente e casos de teste por prompt — validada por uma suíte Vitest.

## Estrutura

```
prompts/
├── registry.yaml                    # índice: agente -> descrição, versão atual, path
└── <agent-id>/
    ├── README.md                    # uso, variáveis de entrada, changelog
    └── v<semver>/
        ├── prompt.yaml               # template ({{var}}) + input_variables
        └── prompt.tests.yaml         # casos: inputs -> expect_contains
```

## Stack

- Node.js >= 20
- Yarn 4 (Berry) — gerenciador de pacotes, via Corepack
- TypeScript 5.9
- Vitest — testes
- Biome — lint e formatação
- yaml — parsing dos arquivos de prompt

## Comandos

```bash
corepack enable              # uma vez por máquina, se ainda não estiver habilitado
yarn install                 # instala as deps (usa a versão do Yarn fixada em package.json)
yarn test                    # valida prompts/ (registry, sintaxe YAML, templates, casos de teste)
yarn test:watch              # Vitest em modo watch
yarn test:coverage           # Vitest + relatório de cobertura v8
yarn typecheck                # tsc --noEmit
yarn lint                     # biome check .
yarn lint:fix                 # biome check --write .
yarn format                   # biome format --write .
```
