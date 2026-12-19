# Simão Ferramentas · Portfólio

**Desenvolvimento: Felipe Damasio Lima Varjão**

[Visitar o site em produção](https://simaoferramentas.com.br/) · [Falar sobre um projeto](https://wa.me/5563992971179)

Projeto de catálogo e atendimento digital para a Simão Ferramentas, desenvolvido por **Felipe Damasio Lima Varjão**. Reúne a vitrine de produtos, a montagem de orçamentos e a gestão da loja em uma aplicação responsiva.

## O que está implementado

- Catálogo com busca, departamentos, marcas, fotos, estoque e páginas de produto.
- Carrinho de orçamento com quantidades, seleção de loja e envio pelo WhatsApp.
- Contas de clientes, favoritos, cupons e promoções.
- Painel master para produtos, clientes, banners, descontos e histórico.
- Confirmação do acesso master por código de e-mail e bloqueio após tentativas de login.
- Babi com recomendações baseadas no catálogo e regras locais.
- Cotação de frete SuperFrete com embalagens cadastradas e tratamento de itens sob consulta.

## Tecnologia

HTML e CSS; JavaScript e TypeScript; React e Next.js com Vinext/Vite; Tailwind CSS; Node.js e npm; Cloudflare Workers e Wrangler; Drizzle ORM; Cloudflare D1 e Cloudflare R2. A publicação atual é gerenciada pelo Sites.

O objetivo deste repositório é apresentar a implementação técnica. Marcas e imagens de produtos mantêm seus respectivos titulares; sua presença aqui não concede autorização de reutilização comercial.

## Executar localmente

Use Node.js **22.13 ou superior** e npm.

```sh
npm ci
npm run dev
```

Abra a URL exibida no terminal. Para compilar:

```sh
npm run build
```

Para a prévia estática da vitrine:

```sh
node build-pages.mjs
node preview.mjs
```

A prévia estática não substitui o servidor com banco. O catálogo real, as contas e as imagens enviadas pelo master permanecem nos serviços da hospedagem. Um checkout novo não contém esses dados.

## Testes

```sh
node --test tests/*.test.mjs
```

Os testes usam dados fictícios. Consulte [DATABASE.md](DATABASE.md) para esquema, migrações, proteção e backup.

## Configuração e segredos

Os bindings `DB` (D1) e `BUCKET` (R2) são declarados em `config/hosting.json`. A compilação copia essa configuração e as migrações para o formato esperado pela hospedagem. Uma hospedagem diferente exige provisionar e configurar os recursos correspondentes.

Configure as variáveis no ambiente de hospedagem ou em `.dev.vars` local, ignorado pelo Git. O código utiliza `MASTER_USER_ID`, `MASTER_LOGIN`, `MASTER_PASSWORD_HASH`, `MASTER_EMAIL`, `AUTH_RATE_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`, `SITE_ORIGIN` e `SUPERFRETE_CONFIG_KEY`. Nunca coloque valores reais no repositório.

O token SuperFrete é configurado pelo painel master e armazenado criptografado no banco. As variáveis e credenciais de produção não fazem parte desta exportação. Não reutilize os exemplos dos testes como credenciais reais.

## Conteúdo da exportação

Esta é a versão pública de portfólio do projeto, baseada no código publicado em 09/12/2026. Inclui arquivos-fonte, testes, migrações de estrutura, recursos visuais e a assinatura do desenvolvedor.

Os lotes administrativos de rebites, abraçadeiras e embalagens foram substituídos por **exemplos fictícios**. Preços, saldos e identificadores desses exemplos não representam o estoque da empresa e não devem ser usados em vendas ou cotações reais. O histórico privado de desenvolvimento não foi enviado.

Não contém o banco de clientes, hashes reais de senhas, sessões, tokens, backups de produção, dependências instaladas ou arquivos de compilação. As fotos de produtos armazenadas em R2 precisam de um backup separado; este repositório não é uma cópia integral da hospedagem.

O GitHub serve para versionar o código. Esta exportação não muda a hospedagem atual nem ativa publicação automática a cada push.

## Contato do desenvolvedor

**Felipe Damasio Lima Varjão**  
E-mail: [felipedamasio697@gmail.com](mailto:felipedamasio697@gmail.com)  
WhatsApp: [(63) 99297-1179](https://wa.me/5563992971179)

Gostou deste site? Quer um para o seu negócio? Fale comigo.
