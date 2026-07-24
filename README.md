# Prompts Registry

Repositório de exemplo, criado como material de apoio ao artigo **"Estrutura, Versionamento e Testes para Prompts"**.

Contém uma estrutura de gerenciamento e versionamento de prompts (`prompts/`) — registry central, versionamento semver por agente e casos de teste por prompt — validada por uma suíte Vitest.

## Estrutura

```
prompts/
├── registry.yaml                    # índice: agente -> descrição, versão atual, path
└── <project>/
    └── <agent-id>/
        ├── README.md                    # uso, variáveis de entrada, changelog
        └── v<semver>/
            ├── prompt.yaml               # template ({{var}}) + input_variables
            └── prompt.tests.yaml         # casos: inputs -> expect_contains
```

## Prompts

- **open-delivery**
  - [agent-atendimento-open-delivery](prompts/open-delivery/agent-atendimento-open-delivery/README.md) — Agente de atendimento ao cliente sobre status de pedidos via Open Delivery
- **frontendly**
  - [agent-triagem-bugs-frontend](prompts/frontendly/agent-triagem-bugs-frontend/README.md) — Agente N3 de triagem de bugs de Front-end/UI-UX com saída estruturada em JSON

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
yarn vitest run tests/prompts.test.ts -t "agent-code-reviewer"   # roda os checks de um agente específico, por nome
yarn typecheck                # tsc --noEmit
yarn lint                     # biome check .
yarn lint:fix                 # biome check --write .
yarn format                   # biome format --write .

yarn export-prompt <agent-id>  # exporta a versão atual do agente para exports/<agent-id>.md
yarn export-prompt             # sem id: abre um seletor interativo (@clack/prompts), exige um TTY real
```
