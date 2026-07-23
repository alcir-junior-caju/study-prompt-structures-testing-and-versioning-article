# Agent Triagem Bugs Frontend

Agente de suporte técnico de Nível 3, especializado em Front-end e UI/UX, que analisa relatórios de bugs e estrutura um plano de ação para as equipes de design e desenvolvimento.

## Uso

Este prompt é utilizado para transformar um relato de bug (log de erro, tela/componente afetado, severidade, sistema operacional) em um chamado estruturado, com plano de ação em passos e sinalização de necessidade de revisão de design.

## Variáveis de Entrada

- `nome_analista` (obrigatório): Nome do analista responsável pelo chamado
- `modulo_sistema` (obrigatório): Módulo do sistema onde o bug foi identificado
- `tela_componente` (obrigatório): Tela ou componente de UI afetado
- `log_erro` (obrigatório): Log de erro ou descrição do comportamento inesperado
- `nivel_severidade` (obrigatório): Severidade do chamado (ex: Crítica, Alta, Média, Baixa)
- `sistema_operacional` (obrigatório): Sistema operacional e navegador/app do usuário afetado

## Onde é Utilizado

- Automação de triagem de bugs a partir de formulários de suporte
- Integração com ferramentas de rastreamento de issues (Jira, Linear, GitHub Issues)
- Pipelines que geram cards estruturados para o time de design/front-end
- Bots internos de suporte técnico N3

## Formato de Saída

**Importante:** a resposta deve ser exclusivamente um objeto JSON válido, sem markdown ou texto adicional, seguindo o schema:

```json
{
  "chamado": {
    "analista_responsavel": "String",
    "modulo": "String",
    "gravidade": "String",
    "plano_de_acao": [
      "String (Passo 1 para verificar as especificações do componente no design system)",
      "String (Passo 2 para debugar o erro relatado)",
      "String (Passo 3 para testar a solução)"
    ],
    "necessita_revisao_design": "Boolean"
  }
}
```

## Changelog

### v1.0.0 (2026-07-23)
- Implementação inicial do agente
- Definição do schema JSON de saída para o chamado estruturado
- Casos de teste cobrindo severidade crítica, média e baixa
