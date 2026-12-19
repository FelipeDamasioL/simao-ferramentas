import {listing,pagination} from '../storefront/catalog-listing.mjs';
import {registrationPage,accountPage,masterLoginPage,recoverPage,verifyPage,unlockPage} from './account-pages.mjs';
import {homeSections} from './home.mjs';
import {promotionHero} from './promotion-hero.mjs';
import {managedBanners} from './managed-banners.mjs';
import {productDetail} from '../storefront/product-detail.mjs';
import {categories as defaultCategories,categoryUrl,productUrl} from '../storefront/products.mjs';
import {icon} from '../storefront/icons.mjs';
import {productCard,pageHeading,priceMarkup,breadcrumb} from '../storefront/ui.mjs';
import {storeLocations,cnpj} from './business.mjs';
import {contactProductSummary} from '../storefront/store-contact.mjs';
import {emptyCatalog} from '../storefront/ui.mjs';
import {categoryTree,flattenCategories,categoryTrail,legacyDepartmentDefinitions} from '../storefront/category-tree.mjs';
import {categoryBrowse,departmentDirectory,relatedCategories} from './category-navigation.mjs';
export function getPages(products=[],{categories=defaultCategories,path=null,searchParams='',showPrices=true,banners=null}={}){
const tree=categoryTree(categories,products),navigation=flattenCategories(categoryTree(categories)),navigationById=new Map(flattenCategories(tree).map(c=>[c.id,c]));
navigationById.set('maquinas-e-equipamentos',{id:'maquinas-e-equipamentos',name:'Ferramentas, máquinas e escadas',description:'Explore as linhas de ferramentas, construção, limpeza e jardim.',children:tree.filter(c=>['ferramentas-motorizadas','construcao-e-escadas','limpeza','jardinagem-e-poda','motores-bombas-e-geradores'].includes(c.id))});
for(const legacy of legacyDepartmentDefinitions)navigationById.set(legacy.id,{...legacy,children:tree.filter(c=>legacy.children.includes(c.id))});
const inquiryId=new URLSearchParams(searchParams).get('produto');
const inquiryProduct=products.find(p=>p.id===inquiryId&&p.active!==false&&p.removedAt==null)??null;
const sortControl='<label class="sort-label">Ordenar por <select id="sort"><option value="featured">Destaques</option>'+(showPrices?'<option value="low">Menor preço</option><option value="high">Maior preço</option>':'')+'<option value="name">Nome</option></select></label>';
function home(){
 return (banners===null?(promotionHero(products)||'<h1 class="sr-only">Simão Ferramentas</h1>'):managedBanners(banners,products))+homeSections(products,categories);
}
function catalog(id='todos'){
 const cat=navigationById.get(id)||navigation.find(c=>c.id===id)||categories.find(c=>c.id===id);
 const title=cat?.name??(id==='ofertas'?'Boas oportunidades':'Todos os produtos');
 const params=new URLSearchParams(searchParams),result=listing(products,{category:id,categories,page:params.get('pagina')||1,sort:params.get('ordem')||'featured'}),selected=result.items;
 return pageHeading({title,kicker:id==='ofertas'?'OFERTAS DA VITRINE':'ENCONTRE A PEÇA CERTA',description:cat?.description??'Explore ferramentas, parafusos e acessórios para seu próximo projeto.',symbol:cat?.icon??'grid',parents:[{name:'Departamentos',url:'/departamentos/'},...categoryTrail(id,categories)]})+categoryBrowse(id==='todos'?tree:cat?.children||[],products,{title:id==='todos'?'Explore por categoria':'Escolha uma subcategoria',current:cat})+`<section class="container listing-page"><div class="listing-toolbar"><p id="result-count">${result.total} ${result.total===1?'produto':'produtos'}</p>${sortControl}</div><div id="products" class="product-grid">${selected.length?selected.map(p=>productCard(p)).join(''):emptyCatalog(products.length?'category':'catalog')}</div><nav class="catalog-pagination" id="catalog-pagination" aria-label="Páginas dos produtos">${pagination(result,searchParams)}</nav><div class="listing-bottom"><span>Seu projeto precisa de mais alguma coisa?</span><a class="text-link" href="/produtos/">Explorar todos os produtos ${icon('arrow')}</a></div></section>`+relatedCategories(id,navigationById);
}
function detail(p){return productDetail(p,{categories,products});}
function favorites(){return pageHeading({title:'Meus favoritos',kicker:'GUARDE SUAS PRÓXIMAS ESCOLHAS',description:'As ferramentas que você quer ter por perto.',symbol:'heart'})+`<section class="container saved-page"><div id="favorites-grid" class="product-grid"></div><noscript>Ative o JavaScript para consultar os favoritos salvos neste navegador.</noscript></section>`;}
function quoteCart(){return `<section class="container cart-heading">${breadcrumb('Meu carrinho')}<div class="cart-heading-row"><div><span class="eyebrow">SEU PROJETO COMEÇA NA SIMÃO</span><h1>Meu carrinho<span>.</span></h1><p>Junte o que precisa. A nossa equipe cuida do orçamento.</p></div><a class="cart-continue" href="/produtos/">Continuar comprando ${icon('arrow')}</a></div><ol class="cart-steps" aria-label="Como pedir seu orçamento"><li><span>1</span> Confira os itens</li><li><span>2</span> Escolha a loja</li><li><span>3</span> Envie pelo WhatsApp</li></ol></section><section class="container cart-page" id="cart-page"><div id="cart-items"></div><aside id="cart-footer" aria-label="Resumo do orçamento"></aside><noscript>Ative o JavaScript para conferir os itens salvos neste navegador.</noscript></section>`;}
function search(){const params=new URLSearchParams(searchParams),query=params.get('q')||'',result=listing(products,{query,sort:params.get('ordem')||'featured',page:params.get('pagina')||1});return pageHeading({title:'Encontre sua ferramenta',kicker:'BUSCA NA LOJA',description:'Pesquise por produto, marca, código ou categoria.',symbol:'search'})+`<section class="container listing-page"><form class="page-search" action="/buscar/" method="get"><input type="search" name="q" id="page-search" placeholder="Ex.: nível Starret, eletrodo Welding…" aria-label="Pesquisar no catálogo"><button class="button primary" type="submit">Buscar ${icon('search')}</button></form><div class="listing-toolbar"><p id="result-count" aria-live="polite">${result.total} produtos encontrados</p>${sortControl}</div><div id="products" class="product-grid">${result.items.length?result.items.map(p=>productCard(p)).join(''):(products.length?'<div class="empty-state">'+icon('search')+'<h2>Não encontramos esse produto</h2><p>Confira a marca, o nome ou o código e tente novamente.</p><a class="button dark" href="/produtos/">Explorar todos os produtos</a></div>':emptyCatalog())}</div><nav class="catalog-pagination" id="catalog-pagination" aria-label="Páginas dos produtos">${pagination(result,searchParams)}</nav></section>`;}
function contact(){return pageHeading({title:'Fale conosco',kicker:'ATENDIMENTO SIMÃO',description:'Fale com a nossa equipe pelo WhatsApp.',symbol:'chat'})+`<section class="container contact-page store-contact"><div class="contact-intro"><h2>Escolha sua loja.</h2>${contactProductSummary(inquiryProduct)}<p>Tire dúvidas, consulte preços e disponibilidade ou combine sua compra diretamente com a equipe de cada unidade.</p><p>Você também pode abrir o mapa para planejar sua visita.</p><p class="contact-cnpj">CNPJ: ${cnpj}</p></div><div class="store-locations">${storeLocations(inquiryProduct)}</div></section>`;}
function about(){return pageHeading({title:'Para quem faz acontecer.',kicker:'SIMÃO FERRAMENTAS',description:'Do reparo de casa ao próximo grande projeto.',symbol:'wrench'})+`<section class="container about-page"><img src="/assets/hero-ferramentas.png" alt="Ferramentas sobre uma bancada de trabalho"><div><span class="eyebrow">FERRAMENTAS · PARAFUSOS · SOLUÇÕES</span><h2>A ferramenta certa<br>para a sua ideia.</h2><p>Tem quem olhe e veja um reparo. Tem quem veja uma ideia saindo do papel. Seja qual for o seu próximo passo, ele começa com a ferramenta certa.</p><p>Ferramentas, parafusos e acessórios reunidos em um só lugar, para você encontrar o que precisa e seguir em frente.</p><a href="/produtos/" class="button primary">Explore a loja ${icon('arrow')}</a></div></section><section class="container site-technology" aria-labelledby="site-technology-title"><div><span class="eyebrow">DESENVOLVIMENTO DO SITE</span><h2 id="site-technology-title">Tecnologias usadas neste projeto</h2><p>Desenvolvido por Felipe Damasio Lima Varjão com:</p><ul class="site-technology-list" aria-label="Tecnologias usadas neste site"><li>HTML</li><li>CSS</li><li>JavaScript</li><li>TypeScript</li><li>React</li><li>Next.js</li><li>Vinext</li><li>Vite</li><li>Tailwind CSS</li><li>Node.js e npm</li><li>Cloudflare Workers</li><li>Wrangler</li><li>Drizzle ORM</li><li>Cloudflare D1</li><li>Cloudflare R2</li></ul><a class="site-technology-link" href="https://github.com/FelipeDamasioL/simao-ferramentas" target="_blank" rel="noopener noreferrer">Ver o código no GitHub</a></div></section>`;}
return [
 {path:'/',type:'home',title:'Seu próximo projeto começa aqui',content:()=>home()},
 {path:'/departamentos/',type:'departments',title:'Departamentos',content:()=>pageHeading({title:'O que você procura?',kicker:'EXPLORE A LOJA',description:'Escolha um departamento e encontre os produtos por tipo e aplicação.',symbol:'grid'})+departmentDirectory(tree,products)},
 {path:'/produtos/',type:'catalog',category:'todos',title:'Todos os produtos',content:()=>catalog()},
 ...categories.map(c=>({path:categoryUrl(c.id),type:'catalog',category:c.id,title:navigationById.get(c.id)?.name||c.name,content:()=>catalog(c.id)})),
 ...navigation.filter(c=>c.url.startsWith('/departamentos/')).map(c=>({path:c.url,type:'catalog',category:c.id,title:c.name,content:()=>catalog(c.id)})),
 ...legacyDepartmentDefinitions.map(c=>({path:'/departamentos/'+c.id+'/',type:'catalog',category:c.id,title:c.name,content:()=>catalog(c.id)})),
 {path:'/departamentos/maquinas-e-equipamentos/',type:'catalog',category:'maquinas-e-equipamentos',title:'Ferramentas, máquinas e escadas',content:()=>catalog('maquinas-e-equipamentos')},
 {path:'/ofertas/',type:'catalog',category:'ofertas',title:'Ofertas',content:()=>catalog('ofertas')},
 ...products.map(p=>({path:productUrl(p.id),type:'product',product:p.id,title:p.name,content:()=>detail(p)})),
 {path:'/buscar/',type:'search',title:'Busca',content:()=>search()},
 {path:'/favoritos/',type:'favorites',title:'Meus favoritos',content:()=>favorites()},
 {path:'/carrinho/',type:'cart',title:'Carrinho de orçamento',content:()=>quoteCart()},
 {path:'/minha-conta/',type:'account',title:'Minha conta',content:()=>accountPage()},
 {path:'/criar-conta/',type:'register',title:'Criar conta',content:()=>registrationPage()},
 {path:'/acesso-master/',type:'master-login',title:'Acesso master',content:()=>masterLoginPage()},
 {path:'/desbloquear-conta/',type:'unlock',title:'Desbloquear conta',content:()=>unlockPage()},
 {path:'/recuperar-senha/',type:'recover',title:'Recuperar senha',content:()=>recoverPage()},
 {path:'/confirmar-email/',type:'verify',title:'Confirmar e-mail',content:()=>verifyPage()},
 {path:'/atendimento/',type:'contact',title:'Atendimento',content:()=>contact()},
 {path:'/sobre/',type:'about',title:'Sobre a Simão',content:()=>about()},
 {path:'/finalizar/',type:'contact',title:'Fale conosco',content:()=>contact()}
].filter(page=>!path||page.path===path).map(page=>({...page,...(page.type==='contact'&&inquiryProduct?{product:inquiryProduct.id}:{}),content:page.content()}));}
