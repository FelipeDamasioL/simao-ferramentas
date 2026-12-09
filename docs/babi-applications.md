# Recomendações por aplicação — 24/11/2026

A Babi permanece baseada em regras, sem modelo externo, aprendizado automático ou API de IA paga. O catálogo público completo é consultado no servidor; a resposta só inclui produtos ativos, não removidos e com saldo conhecido suficiente para a unidade de venda. O contexto é transitório e não autoriza compras nem modifica estoque.

## Colas e selantes

`storefront/babi-adhesives.mjs` reconhece perguntas como “queria cola para vidro, qual me recomendaria?”, “cola pro vidro”, madeira, espelho e cerâmica. Distingue vedação e colagem antes de fechar a indicação. Já mostra opções condicionais na primeira resposta, com a diferença de finalidade e acabamento, e conserva as respostas curtas sobre materiais e exposição à água.

- Vidro: silicone acético incolor Tekbond 50 g (`L2-10920`) para vedação em superfícies compatíveis; Mamut Glue branco Fortaleza (`L2-117733`) como opção de colagem conforme os dois materiais. Não tratar silicone como cola estrutural nem Mamut branco como transparente.
- Madeira com madeira em local interno seco: Cascorez Extra 500 g e 1 kg (`L2-6330`, `L2-4784`), quando disponíveis. Não indicar a cola branca para exposição à água.
- Espelhos: considerar Mamut conforme superfície, verso e apoio durante a cura; não recomendar silicone acético.
- Plástico/borracha sem composição, vidro quebrado, aquário, imersão, alimentos, para-brisa, estruturas e peças pesadas exigem identificação/avaliação. Nenhuma cola genérica é apresentada como solução garantida.
- PVC, vaso, rejunte, pneus e preenchimento com espuma conservam seus fluxos específicos. Uma nova busca encerra o contexto anterior.

As regras por SKU devem ser revistas se a referência mudar de produto. Não generalizar a aplicação para todos os itens da mesma marca.

## Outras perguntas práticas

`storefront/babi-catalog.mjs` cruza finalidade/material com evidência no nome/categoria, mantendo marca, medidas e encaixes informados. Abrange brocas para alvenaria/concreto, madeira, metal, vidro e porcelanato; discos para madeira, metal, alvenaria e revestimentos; buchas para gesso; lixas para madeira/metal; fitas de vedação, isolamento e pintura; desengripantes quando houver cadastro com estoque. Produto novo com identificação suficiente pode participar sem código individual.

Os itens apresentados são candidatos a conferir pelos dados que faltam — não uma declaração de capacidade, CA, tensão, rotação ou compatibilidade não registrada. Broca de 6 mm não corresponde a 16 mm/6,5 mm. Disco de corrente/motosserra não entra na indicação genérica de madeira, e a pergunta sobre cortar madeira com esmerilhadeira não recomenda lâmina dentada. Sem candidato, a resposta informa a ausência em vez de inventar estoque.

Adicionar continua exigindo escolha de produto, quantidade válida e confirmação explícita; o saldo é revalidado. Preços ocultos e notas do master não são expostos.

## Referências técnicas consultadas

- [Tekbond — silicone acético](https://www.tekbond.com.br/produtos/sela-e-veda/silicones/silicone-acetico).
- [Bostik/Fortaleza — ficha Mamut Glue, janeiro/2026](https://diy.bostik.com/sites/default/files/2026-03/Bostik-DIY-Brazil-Adesivo-Mamut-Glue-tds.pdf).
- [Henkel — ficha Cascorez Extra, cópia da ficha do fabricante](https://casadascolas.com.br/wp-content/uploads/2023/10/FT-CASCOREZ-EXTRA.pdf).
- [Bosch — manual GSB 16 RE: brocas e materiais](https://www.bosch-professional.com/binary/manualsmedia/o289635v21_Manual_GSB_16_RE_F000622442-_high.pdf).
- [Bosch — manual de esmerilhadeira e acessórios incompatíveis](https://www.bosch-professional.com/binary/manualsmedia/o333312v21_160992A5MY_202003.pdf).
- [Fischer — fixações para drywall](https://www.fischerbrasil.com.br/pt-br/produtos/fixacoes-para-drywall-e-placas-em-geral).
- [3M — seleção de fita isolante](https://www.3m.com.br/3M/pt_BR/construcao-manutencao-eletrica/recursos/guia-selecao-vinil/).
- [Quimatic — desengripamento de porcas e parafusos](https://www.quimatic.com.br/conteudo/dicas-tecnicas/como-soltar-porcas-e-parafusos-em-condicoes-extremas-de-desengripamento/).

As referências de categoria não transferem especificações de um modelo para outro. Ensaios: `tests/babi-applications.test.mjs`, junto dos testes existentes de catálogo, reparos, rodas, medidas e API. Incluem paráfrases, conversas em etapas, correções/negações, estoque removido/zerado, privacidade, confirmação do carrinho e consultas por material.
