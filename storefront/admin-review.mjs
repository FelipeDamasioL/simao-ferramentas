import {normalize} from './ui.mjs';

export const reviewSectors=[
 {id:'fixacao',name:'Parafusos e fixação'},
 {id:'soldagem',name:'Soldagem'},
 {id:'discos',name:'Discos e abrasivos'},
 {id:'eletricas',name:'Ferramentas elétricas'},
 {id:'manuais',name:'Ferramentas manuais'},
 {id:'betoneiras',name:'Peças para betoneira'},
 {id:'outros',name:'Outros setores'}
];
export const reviewTypes=[
 {id:'price',name:'Preço sob consulta'},
 {id:'stock',name:'Estoque a confirmar'},
 {id:'unit',name:'Unidade de venda'},
 {id:'photo',name:'Foto / identificação'},
 {id:'details',name:'Outros dados'}
];
export function reviewSector(product){
 const category=product.category||'';
 if(category==='parafusos'||category.startsWith('parafusos-')||['porcas','arruelas','pregos','chumbadores-e-prisioneiros'].includes(category))return 'fixacao';
 if(['eletrodos','ferros-de-solda','soldas-e-consumiveis','macaricos-e-bicos','maquinas-e-acessorios-de-solda','protecao-para-soldagem','gases-e-reguladores'].includes(category))return 'soldagem';
 if(category==='discos-de-corte-e-desbaste')return 'discos';
 if(category==='eletricas'||category==='chaves-de-impacto')return 'eletricas';
 if(category==='pecas-para-betoneira')return 'betoneiras';
 if(['manuais','acessorios','niveis','soquetes-e-catracas','jogos-de-chaves-e-soquetes'].includes(category)||category.startsWith('chaves-'))return 'manuais';
 return 'outros';
}
export function reviewReasons(product){
 const notes=normalize(product.reviewNotes||''),reasons=[];
 if(product.price==null)reasons.push('price');
 if(product.stock==null)reasons.push('stock');
 if(/consulta|confirmar/.test(normalize(product.unit||''))||/unidade(?: de venda)?\s*:|estoque\s*\/\s*unidade/.test(notes))reasons.push('unit');
 if(!product.imageUrl||product.imageUrl.includes('product-placeholder')||/foto\s*(?:pendente|\/|:)|imagem\s*:/i.test(notes))reasons.push('photo');
 if(notes&&!reasons.length)reasons.push('details');
 return reasons;
}
export function pendingProducts(products){return products.filter(p=>p.removedAt==null&&reviewReasons(p).length);}
export function reviewRows(products,{sector='all',type='all',category='all',query=''}={}){
 const term=normalize(query);
 return pendingProducts(products).filter(p=>(sector==='all'||reviewSector(p)===sector)&&(type==='all'||reviewReasons(p).includes(type))&&(category==='all'||p.category===category)&&normalize(`${p.name} ${p.brand||''} ${p.sku} ${p.categoryLabel||''}`).includes(term)).sort((a,b)=>(a.categoryLabel||a.category).localeCompare(b.categoryLabel||b.category,'pt-BR')||a.name.localeCompare(b.name,'pt-BR'));
}
