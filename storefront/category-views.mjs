// Read-only navigation: split broad stock categories without changing records.
import {categoryRules,navigationLabels} from './category-rules.mjs';
export {navigationLabels} from './category-rules.mjs';
const view=(id,name,sources,pattern,icon='drill')=>({id,name,sources,pattern,icon});
export const categoryViews=[
 ...categoryRules,
 view('furadeiras-e-parafusadeiras','Furadeiras e parafusadeiras',['eletricas'],/^(furadeira|parafusadeira)/),
 view('serras-eletricas','Serras elétricas',['eletricas'],/^serra/),
 view('policortes','Policortes',['eletricas'],/^policorte/),
 view('esmerilhadeiras','Esmerilhadeiras',['eletricas'],/^esmerilhadeira/),
 view('marteletes','Marteletes',['eletricas'],/^martelete/),
 view('lixadeiras-e-politrizes','Lixadeiras e politrizes',['eletricas'],/^(lixadeira|politriz)/),
 view('retificadeiras-e-microrretificas','Retificadeiras e microrretíficas',['eletricas'],/^(retificadeira|microrretifica)/),
 view('plainas-e-tupias','Plainas e tupias',['eletricas'],/^(plaina|tupia)/),
 view('motoesmeris','Motoesmeris de bancada',['eletricas'],/^motoesmeril/),
 view('sopradores-termicos','Sopradores térmicos',['eletricas'],/^soprador termico/),
 view('sopradores-eletricos','Sopradores e aspiradores elétricos',['eletricas'],/^soprador(?! termico)/),
 view('impacto-pneumatico','Chaves de impacto pneumáticas',['chaves-de-impacto'],/pneumatica/),
 view('impacto-eletrico','Chaves de impacto elétricas e a bateria',['chaves-de-impacto','eletricas'],/^chave de impacto/),
 view('rocadeiras','Roçadeiras',['produtos-branco'],/^rocadeira/),
 view('motosserras','Motosserras',['produtos-branco'],/^motosserra/),
 view('perfuradores-de-solo','Perfuradores de solo',['produtos-branco'],/^perfurador/),
 view('sopradores-a-gasolina','Sopradores a gasolina',['produtos-branco'],/^soprador/),
 view('atomizadores','Atomizadores',['produtos-branco'],/^atomizador/),
 view('motores-a-gasolina','Motores a gasolina',['produtos-branco'],/^motor /),
 view('motobombas','Motobombas',['produtos-branco'],/^motobomba/),
 view('geradores','Geradores',['produtos-branco'],/^gerador/),
 view('acessorios-de-jardinagem','Lâminas, carretéis e brocas para solo',['produtos-branco'],/^(lamina|carretel|broca para solo)/,'bits'),
 view('brocas-branco','Jogos de brocas para metal Branco',['produtos-branco'],/^jogo de brocas para metal/,'bits'),
 view('outras-ferramentas-motorizadas','Outras ferramentas motorizadas',['eletricas','chaves-de-impacto'],null),
 view('outros-produtos-branco','Outros produtos Branco',['produtos-branco'],null)
];
export const categoryViewById=new Map(categoryViews.map(v=>[v.id,v]));
export function navigationCategoryLabel(product){const id=navigationCategory(product);return categoryViewById.get(id)?.name||navigationLabels[id]?.name||product.categoryLabel;}
const viewsBySource=new Map();
for(const view of categoryViews)for(const source of view.sources){if(!viewsBySource.has(source))viewsBySource.set(source,[]);viewsBySource.get(source).push(view);}
export function navigationCategory(product){
 const views=viewsBySource.get(product.category);if(!views)return product.category;
 const name=String(product.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 return views.find(v=>!v.pattern||v.pattern.test(name))?.id||product.category;
}
