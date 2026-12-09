// Reuse catalog photos for navigation; never change the product's own image.
import {navigationCategory} from '../storefront/category-views.mjs';
const preferredCategories={
 parafusos:['parafusos-sextavados'],manuais:['chaves-combinadas','alicates'],
 'construcao-e-escadas':['betoneiras','escadas'],'limpeza':['lavadoras'],'jardim-motores-e-bombas':['rocadeiras','motores-a-gasolina'],'motores-bombas-e-geradores':['motores-a-gasolina','motobombas'],acessorios:['brocas'],
 soldagem:['maquinas-e-acessorios-de-solda','eletrodos'],
 'epis-e-sinalizacao':['luvas-de-protecao','botinas'],
 'oficina-e-lubrificacao':['macacos-jacare'],
 'pecas-e-reparos':['pecas-para-betoneira','escovas-de-carvao'],
 'eletrica-e-iluminacao':['multimetros-e-amperimetros','lampadas'],
 'colas-fitas-e-acabamentos':['colas-e-selantes'],
 'cabos-cintas-e-mangueiras':['cintas-prontas','cabos-de-aco'],
 'tipos-de-parafusos':['parafusos-sextavados'],
 'chaves-manuais':['chaves-combinadas'],
 'medicao-e-marcacao':['trenas'],
 'medicao-e-testes':['trenas','multimetros-e-amperimetros'],
 'armazenamento-e-organizacao':['caixas-de-ferramentas'],
 'movimentacao-e-amarracao':['cintas-de-amarracao','cabos-de-aco'],
 'mangueiras-e-aplicacoes':['mangueiras-para-jardim','mangueiras-cristal'],
 'equipamentos-de-soldagem':['maquinas-de-solda'],
 'equipamentos-de-solda-a-gas':['macaricos-e-bicos'],
 'consumiveis-de-soldagem':['eletrodos'],
 'acessorios-de-soldagem':['porta-eletrodos-e-garras'],
 'acessorios-diversos-de-solda':['tochas-de-solda'],
 'jardinagem-e-poda':['tesouras-de-jardinagem'],
 discos:['discos-para-madeira','discos-diamantados'],calcados:['botinas','botas']
};
const familiarPhotos={parafusos:'/assets/parafusos.png',manuais:'/assets/alicate.png',acessorios:'/assets/brocas.png',eletricas:'/assets/furadeira.png','ferramentas-motorizadas':'/assets/furadeira.png',niveis:'/assets/departamento-niveis.jpg','tipos-de-parafusos':'/assets/parafusos.png'};
const representativeNames={'maquinas-e-acessorios-de-solda':/^inversora|^m[aá]quina de solda/i};
export function categoryPhotoResolver(products=[]){
 const photos=new Map(),sourcePhotos=new Map();
 for(const p of products){
  if(p.active===false||p.removedAt||typeof p.imageUrl!=='string'||p.imageUrl.includes('placeholder')||!/^\/(?:media\/products\/|assets\/)[a-zA-Z0-9_./-]+\.(?:png|jpe?g|webp)$/.test(p.imageUrl))continue;
  const score=(p.stock>0?4:0)+(!p.imageIllustrative?2:0)+(p.stock>0&&representativeNames[p.category]?.test(p.name)?8:0);
  for(const [map,id] of [[photos,navigationCategory(p)],[sourcePhotos,p.category]])if(!map.has(id)||score>map.get(id).score)map.set(id,{url:p.imageUrl,score});
 }
 return node=>{
  const ids=[...(preferredCategories[node.id]||[]),...(node.categoryIds||[node.id])];
  return familiarPhotos[node.id]||ids.map(id=>photos.get(id)?.url).find(Boolean)||ids.map(id=>sourcePhotos.get(id)?.url).find(Boolean)||null;
 };
}
