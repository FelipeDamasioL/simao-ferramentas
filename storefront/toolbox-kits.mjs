// Store-assembled kits share their components' stock; they have no independent stock.
const common=['L2-23748','L2-5949','L2-212781','L2-210524','L2-715','L2-13132','L2-216382','L2-21937','L2-27967'];
export const toolboxKits={
 'SIMAO-KIT-ESSENCIAL':{label:'Essencial',skus:['L2-211100',...common]},
 'SIMAO-KIT-OFICINA':{label:'Oficina completa',skus:['L2-458',...common,'L2-217971','L2-218210','L2-1024','L2-22532','L2-640','1653','L2-3534','L2-27740']},
};
export function kitComponentSkus(products){return [...new Set(products.flatMap(p=>toolboxKits[p.sku]?.skus||[]))];}
export function resolveToolboxKits(products){
 const bySku=new Map(products.map(p=>[p.sku,p]));
 return products.map(p=>{
  const kit=toolboxKits[p.sku];if(!kit)return p;
  const components=kit.skus.map(sku=>bySku.get(sku));
  const complete=components.every(c=>c&&c.active!==false&&c.removedAt==null&&Number.isFinite(c.stock)&&c.stock>=1);
  const stock=complete?Math.min(...components.map(c=>Math.floor(c.stock))):0;
  const kitItems=components.filter(Boolean).map(c=>({id:c.id,sku:c.sku,name:c.name,quantity:1,imageUrl:c.imageUrl}));
  return {...p,stock,inStock:stock>0&&p.price!==null,kitVariant:kit.label,kitItems,stockFromComponents:true};
 });
}
export function kitCartConflict(cart,products){
 const byId=new Map(products.map(p=>[p.id,p])),bySku=new Map(products.map(p=>[p.sku,p]));
 if(!Object.keys(cart).some(id=>toolboxKits[byId.get(id)?.sku]))return null;
 const demand=new Map();
 for(const [id,quantity] of Object.entries(cart)){
  const p=byId.get(id);if(!p||!Number.isFinite(quantity)||quantity<=0)continue;
  for(const sku of toolboxKits[p.sku]?.skus||[p.sku])demand.set(sku,(demand.get(sku)||0)+quantity);
 }
 for(const [sku,quantity] of demand){const p=bySku.get(sku);if(!p||p.active===false||p.removedAt!=null||!Number.isFinite(p.stock)||quantity>p.stock)return {sku,name:p?.name||sku,stock:p?.stock??0,quantity};}
 return null;
}
export function assertKitCart(cart,products){
 const conflict=kitCartConflict(cart,products);
 if(conflict)throw Error('As caixas e os itens avulsos compartilham o estoque. Reduza a quantidade: '+conflict.name+'.');
}
