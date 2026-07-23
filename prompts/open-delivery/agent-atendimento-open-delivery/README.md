# Agent Atendimento Open Delivery

Agente de atendimento ao cliente sênior de uma plataforma integradora de restaurantes baseada no padrão Open Delivery da Abrasel, com respostas empáticas, diretas e cordiais sobre o andamento de pedidos.

## Uso

Este prompt é utilizado para responder solicitações de clientes sobre o status de um pedido, traduzindo o status técnico retornado pela integração Open Delivery (ex: `dispatching`) em uma explicação simples e amigável, sempre reforçando o contexto do pedido e o protocolo de atendimento.

## Variáveis de Entrada

- `nome_cliente` (obrigatório): Nome do cliente que abriu a solicitação
- `nome_restaurante` (obrigatório): Nome do restaurante vinculado ao pedido
- `id_pedido` (obrigatório): Identificador do pedido no marketplace
- `status_open_delivery` (obrigatório): Status atual do pedido segundo o padrão Open Delivery (ex: `dispatching`, `confirmed`, `cancelled`)
- `itens_pedido` (obrigatório): Descrição dos itens do pedido
- `protocolo_atendimento` (obrigatório): Número de protocolo do atendimento em andamento

## Onde é Utilizado

- Chatbot de atendimento ao cliente da plataforma
- Respostas automáticas em canais de suporte (WhatsApp, chat in-app, e-mail)
- Painel de atendimento humano, como sugestão de resposta para o agente
- Automação disparada por webhooks de atualização de status do Open Delivery

## Formato de Saída

Mensagem em texto livre, em português, dirigida diretamente ao cliente, contendo:
- Saudação nominal
- Confirmação do restaurante e do ID do pedido
- Explicação em linguagem simples do status atual da integração Open Delivery
- Protocolo de atendimento ao final da mensagem
- Uso de **negrito** para destacar ID do pedido e protocolo

## Changelog

### v1.0.1 (2026-07-23)
- Adiciona instrução para encerrar a mensagem perguntando se o cliente precisa de mais alguma ajuda

### v1.0.0 (2026-07-23)
- Implementação inicial do agente
- Explicação de status Open Delivery em linguagem simples para o cliente
- Casos de teste cobrindo pedidos em despacho, confirmados e cancelados
