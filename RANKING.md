# Mais vendidos da Simão

O cálculo está implementado e testado; a conexão com pedidos reais ainda depende do backend. A vitrine exibe até quatro produtos reais como destaques. Não usa vendas fictícias nem apresenta um ranking antes de conectar os pedidos.

## Regras

- Semana = últimos 7 dias corridos; mês = últimos 30 dias corridos. Esses períodos serão exibidos ao conectar pedidos reais.
- A data usada é a confirmação de pagamento (`paidAt`), com fuso horário explícito. Os limites são inclusivos; vendas futuras e datas inválidas são excluídas.
- Só entram pedidos pagos, concluídos ou parcialmente reembolsados (`paid`, `fulfilled`, `partially_refunded`). Pedidos pendentes, cancelados e totalmente reembolsados ficam de fora.
- Ordenação pela quantidade líquida vendida: quantidade comprada menos unidades devolvidas. Uma embalagem/kit cadastrado como um produto conta como uma unidade desse produto.
- Em empate, considerar receita líquida em centavos, venda mais recente e identificador estável do produto.
- Cada ID de pedido conta uma única vez, utilizando a revisão mais recente (`updatedAt`).
- Produtos removidos, inativos e indisponíveis não são destacados. Se não houver vendas, a vitrine muda para uma seleção de produtos, sem chamá-los de mais vendidos.
- Até quatro produtos por período. Ao integrar os pedidos, renovar o cálculo no servidor conforme as vendas forem confirmadas.

## Arquivos

- `storefront/sales-ranking.mjs`: função pura reutilizável no servidor.
- `tests/ranking.test.mjs`: verificação de períodos, limites, status, devoluções, duplicatas e desempate.

## Integração futura

O servidor deve consultar os pedidos da empresa e executar o cálculo. A página deverá receber somente os IDs/ranks e o período, sem dados pessoais ou pedidos individuais. Não enviar registros de clientes ao navegador.

Contrato de pedido usado pela função: `id`, `status`, `paidAt`, `updatedAt` e `items`. Cada item contém `productId`, `quantity`, `refundedQuantity`, `unitPriceCents` (preço unitário líquido de descontos) e, opcionalmente, `refundedTotalCents`. Valores monetários são inteiros em centavos. As devoluções corrigem a quantidade da venda original dentro da janela em que ela foi paga.

Ao conectar os pedidos, manter os testes e exibir os períodos e rankings apenas com vendas reais.
