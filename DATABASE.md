# Banco de dados da Simão Ferramentas

## Infraestrutura

O projeto declara um banco Cloudflare D1 gerenciado pelo Sites, com o nome lógico `DB` em `config/hosting.json`. A compilação prepara a configuração e as migrações no formato esperado pela hospedagem. O banco hospedado é independente do banco de desenvolvimento local.

O banco possui catálogo, histórico, contas de clientes, sessões, marketing, orçamentos e tabelas de segurança do master, declaradas em `db/schema.ts`. As migrações criam apenas a estrutura, sem dados. Fotos enviadas pelo painel ficam no armazenamento R2, pelo binding `BUCKET`. Recursos locais e hospedados são independentes.

## Acesso

- O banco fica acessível pelo servidor através do binding `DB`. Nenhuma chave de banco é enviada ao navegador.
- A vitrine está pública por autorização do proprietário. A administração continua restrita à conta master e é validada em cada operação.
- `GET /api/database/status` exige identidade autenticada fornecida pela plataforma e executa somente `SELECT 1`. A resposta não revela nomes de tabelas, conteúdo, credenciais ou erros internos e usa `Cache-Control: no-store`.
- `/admin/` e `/api/admin/*` exigem sessão master criada após senha e código de e-mail. Identidade do proprietário fornecida pela plataforma, sozinha, não autoriza o painel. Códigos têm 8 dígitos, duração de 10 minutos, limite de 5 tentativas e uso único vinculado ao navegador; o banco guarda somente hashes. Falha de envio mantém o acesso fechado. O primeiro acesso após esta atualização exige trocar a senha anterior; até a troca, as APIs administrativas ficam bloqueadas. `master_credentials` guarda o hash da senha nova; `MASTER_PASSWORD_HASH` serve apenas como credencial inicial. Alterar o segredo inicial também revoga sessões existentes.
- Toda gravação exige a mesma origem. Produtos têm validação de campos permitidos, preços inteiros em centavos, estoque não negativo, SKU único e consultas parametrizadas. A atualização e seu histórico são atômicos. A versão do produto impede sobrescrever silenciosamente uma edição feita em outra janela.
- Fotos aceitam somente PNG, JPEG e WebP de até 5 MB, com verificação de assinatura e nomes gerados pelo servidor. SVG e endereços externos não são aceitos pelo formulário.
- A vitrine lê os produtos ativos do banco em cada visita. Usa somente o catálogo real, inclusive quando está vazio ou quando todos os itens estão ocultos. Não existe importação de produtos de exemplo.
- O painel permite adicionar, editar, publicar, ocultar e remover produtos, além de consultar as últimas 50 alterações. A remoção grava `removed_at`, tira o produto da vitrine e da lista principal, e mantém fotos, preço, estoque e histórico. Em Removidos é possível restaurá-lo como oculto. Remover e restaurar exigem identidade master, mesma origem e versão atual, com histórico atômico. Não existe exclusão definitiva pela interface. Contas de clientes, autenticação por senha, promoções e orçamentos estão implementados. O orçamento não confirma envio pelo WhatsApp, pagamento ou venda.
- Dados de clientes são autorizados por conta no servidor. Nenhuma operação administrativa confia apenas na presença de um usuário autenticado.

## Evolução

O esquema ficará em `db/schema.ts`. Gerar novas migrações com `npm run db:generate`, revisar os arquivos em `drizzle/` e versioná-los antes de publicar. Não alterar migrações já aplicadas. Testar mudanças no banco local antes da nuvem; manter dados de teste fora das migrações.

Desenvolvimento usa dados fictícios em D1 local e `.dev.vars` ignorado pelo Git. Não usar credenciais ou códigos reais em testes. Os testes de e-mail substituem o transporte por uma implementação local. Não existe rota pública de teste nem bypass de código em produção. A senha do master pode ser alterada em `/acesso-master/?senha=1`, com senha atual e confirmação por e-mail realizada nos últimos 10 minutos; a troca encerra todas as sessões master.

A conta master aceita novas senhas de 8 a 128 caracteres, com validação exclusiva no servidor e no formulário. Contas de clientes continuam exigindo de 12 a 128 caracteres, inclusive nas redefinições feitas pelo painel. A exceção do master não altera a confirmação obrigatória por e-mail nem o bloqueio após cinco erros de login.

Verificação: `node --test tests/*.test.mjs`. Os testes cobrem autorização, origem, limites de corpo, validação, SQL real, conflitos de edição, histórico atômico e escape de conteúdo.

## Proteção e recuperação

A Cloudflare documenta Time Travel, automático no D1 de produção, com retenção de 7 ou 30 dias conforme o plano. O Sites gerencia a infraestrutura e não disponibiliza nesta integração os comandos de restauração; o prazo efetivo e uma restauração nativa de produção ainda precisam ser confirmados com a hospedagem. Não executar Time Travel no banco ativo para um teste: a operação substitui os dados.

O painel oferece **Baixar backup do banco**, por `POST /api/admin/backup`. Exige mesma origem, master com senha atualizada e confirmação por e-mail nos últimos 10 minutos. Um batch D1 lê as tabelas em uma transação. A exportação contém catálogo, clientes, compras, regras, orçamentos, histórico e hashes de senhas. Não exporta sessões, códigos de login ou tokens transitórios de redefinição/confirmação. O bloqueio por tentativas é preservado. Guardar o arquivo fora do site em local protegido.

Para verificar uma cópia: `node scripts/verify-database-backup.mjs /caminho/backup.json`. O verificador usa o esquema versionado, verifica tabelas, contagens e SHA-256, restaura em SQLite isolado em memória e executa `integrity_check` e `foreign_key_check`. Não executa SQL fornecido pelo arquivo e não grava na produção. `tests/database-backup.test.mjs` cobre restauração com relações, texto especial, corrupção e controle de acesso. Hashes de conteúdo detectam corrupção; não são assinatura de autenticidade.

**Escopo:** esta cópia cobre o banco D1. As fotos do R2 e os segredos de ambiente permanecem separados; não é uma cópia integral de toda a hospedagem. Não há rotina automática de exportação configurada. A restauração testada automaticamente usa dados fictícios; o teste de uma exportação real deve ser registrado separadamente após baixar o arquivo.

O servidor e os assets enviam HSTS `max-age=31536000` para manter HTTPS. Não são usados `includeSubDomains` ou `preload`, pois não foi auditada a operação de outros subdomínios.

Referências oficiais:
- https://developers.cloudflare.com/d1/reference/data-security/
- https://developers.cloudflare.com/d1/reference/time-travel/
- https://developers.cloudflare.com/d1/platform/limits/

## Marcas, busca e categorias

Os produtos possuem marca própria, editável no painel master. A busca e suas sugestões usam marca, nome, código, categoria e descrição, combinando todas as palavras da consulta sem distinguir acentos/maiúsculas. Marca e código exatos têm prioridade; erros de uma letra são tolerados somente em marcas com quatro ou mais letras. Não há consulta externa nem envio dos termos a terceiros.

Categorias adicionais são criadas em /admin/ e persistidas na tabela categories. As quatro categorias originais mantêm os endereços existentes. Cada nova categoria tem um endereço estável, aparece no menu e pode ser escolhida no editor de produtos. O servidor exige master, mesma origem, campos permitidos e nome único normalizado. Criações guardam autor e data. Marcas e reclassificações preservam preços, estoque e histórico dos produtos. A migração adiciona apenas estrutura; nenhuma reclassificação ou marca é inserida pela migração.
