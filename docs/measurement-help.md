# Babi — produtos, aplicações e medidas

A Babi continua sem serviço externo de IA, sem API paga e sem aprendizado automático. O atendimento combina busca no catálogo, regras de intenção, referências técnicas conferidas e contexto em memória na página. Perguntas e histórico não são enviados a terceiros nem armazenados. O usuário optou por manter esta abordagem em 06/11/2026; horários, pagamento, frete, trocas e garantia devem ser encaminhados à equipe até que as regras sejam fornecidas.

Busca produtos ativos, não removidos, com saldo conhecido e positivo. Distingue fenda de Phillips pelo nome da ferramenta, sem confundir a categoria compartilhada, e aceita abreviações, variantes de escrita e perguntas de preço/estoque. As comparações exibem os dados cadastrados; preço oculto e notas administrativas nunca são usados. O índice de busca é reutilizado por objeto de produto e reconstruído quando o catálogo muda.

Aplicações de banheiro pedem serviço e materiais antes de indicar um SKU. As referências específicas de silicone Tekbond, adesivo PVC Tigre e Mamut estão em `storefront/babi-guide.mjs`. Fixação de vaso, vedação, colagem e rejunte são intenções diferentes. Sem produto correspondente e estoque conhecido, a resposta encaminha à equipe.

O carrinho é uma lista de orçamento local, inclusive quando os preços estão ocultos. A Babi pede uma confirmação explícita do produto e quantidade; uma nova pergunta cancela a confirmação pendente. A inclusão consulta novamente o catálogo e valida o total, impedindo saldo negativo, produto removido ou quantidade inválida. A página `/carrinho/` permite revisar/remover itens e abrir a lista no WhatsApp da loja escolhida; não efetua pagamento nem reserva estoque. A atualização de estoque antes de abrir a lista exige nova revisão se alguma quantidade tiver mudado.

`GET /api/catalog` retorna somente o mesmo catálogo público da vitrine, sem as palavras-chave duplicadas, com preços filtrados pela configuração atual e sem notas de revisão. Não dá acesso ao painel, clientes, auditoria ou custos. A interface reutiliza a leitura por até 30 segundos e força nova consulta antes de adicionar ou consultar a lista no WhatsApp.

Verificação automatizada: `tests/babi.test.mjs` cobre busca, contexto, comparação, preço oculto, aplicações, confirmação, cancelamento, mudança de estoque e carrinho; os testes existentes de medidas e segurança permanecem aplicáveis.

## Ajuda de medidas preservada

Assistente local por regras e tabelas, sem modelo de linguagem ou envio de perguntas a terceiros. Não identifica peças por fotografia. Não presume compatibilidade de roscas apenas pelo diâmetro nem troca mm por uma fração imperial aproximada como indicação de chave.

O X oculta o avatar apenas na página atual. Ao atualizar ou navegar, ele reaparece; o botão “Ajuda com medidas” no rodapé permite reabri-lo imediatamente. Não se persiste a preferência de ocultação, inclusive se existir a chave de sessão de versões antigas.

Perguntas em linguagem cotidiana (por exemplo, “qual chave vai no parafuso de 14 mm?”) distinguem a medida da cabeça e a da rosca antes de concluir. A conversa acompanha respostas como “medi a cabeça”, “medi a rosca”, “rosca grossa”, “rosca fina” e “não sei”, preservando a medida informada. Explicações usam termos comuns, sem exigir conhecimento de nomes de normas ou instrumentos. A regra continua limitada às referências documentadas; não garante encaixe apenas por aproximação, comprimento ou número da chave.

Conversões aceitam perguntas como “quantos mm tem 3/8”, “meia polegada em mm” e continuações como “e 1/2?”. O contexto da conversa fica apenas na memória da página. Quando a rosca já é conhecida, “e a porca?” ou “e a chave?” reutiliza essa informação; uma medida apenas da cabeça nunca é tratada como rosca. Não há modelo generativo, envio das conversas a terceiros ou respostas técnicas fora das referências.

Referências consultadas em 04/11/2026:

- [Bolt Depot — cabeça métrica e chave](https://boltdepot.com/Fastener-Information/Bolts/Metric-Bolt-Head-Size): ISO, DIN e JIS são referências diferentes. Valores ausentes não são inferidos.
- [Intafast — ISO 4017](https://www.intafast.com/wp-content/uploads/2019/08/DIN933_ISO_4017_HEX_SET_SCREW.pdf): cabeça sextavada, M18 e M24.
- [Fasteners Direct — chave imperial](https://www.fastenersdirect.com/images/pdf/US_BOLT_HEAD_WRENCH_SIZE.pdf): sextavado comum; exclui sextavado pesado.
- [TES — passos métricos](https://thurrockengineering.com/resources/metric-thread-pitch-guide) e [Bolt Depot — passos imperiais](https://boltdepot.com/Fastener-Information/Measuring/US-TPI).
- [TR Fastenings — passos finos métricos](https://www.trfastenings.com/knowledge-base/thread-geometries/metric-fine), incluindo M4 × 0,5, M5 × 0,5 e M8 × 0,75.

Conversão exata: 1 polegada = 25,4 mm. Exibição arredondada a seis casas. A fração próxima é arredondada em passos de 1/16 e mostra a diferença em mm. A ajuda não cobre todas as normas, tolerâncias, materiais, classes de resistência ou aplicação.

Avatar: imagem fornecida pelo usuário, fundo removido pela ferramenta integrada de imagem. Arquivo público `storefront/assets/avatar-simao.png`, preservando canal alfa. Prompt: remover apenas fundo e contaminação das bordas; preservar personagem, pose, roupa, cores e logos; saída PNG transparente.
