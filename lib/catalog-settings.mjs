import {ApiError} from './admin-security.mjs';
import {promotionFor} from '../storefront/promotions.mjs';
export async function readCatalogSettings(db){
 const row=await db.prepare('SELECT show_prices,version FROM catalog_settings WHERE id=1').first();
 return {showPrices:row?.show_prices===1,version:row?.version??0};
}
export async function updateCatalogSettings(db,actor,input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['showPrices','version'].includes(k))||typeof input.showPrices!=='boolean'||!Number.isSafeInteger(input.version)||input.version<0)throw new ApiError(400,'Confira a configuração dos preços.');
 const statement=input.version===0?db.prepare('INSERT INTO catalog_settings (id,show_prices,version,updated_at,updated_by) VALUES (1,?,1,?,?) ON CONFLICT(id) DO NOTHING').bind(input.showPrices?1:0,Date.now(),actor):db.prepare('UPDATE catalog_settings SET show_prices=?,version=version+1,updated_at=?,updated_by=? WHERE id=1 AND version=?').bind(input.showPrices?1:0,Date.now(),actor,input.version);
 const result=await statement.run();
 if(result.meta.changes!==1)throw new ApiError(409,'A configuração mudou em outra janela. Atualize a página e confira antes de salvar.');
 return readCatalogSettings(db);
}
export function publicProduct(product,settings){
 const {reviewNotes,shipping,...visible}=product;
 const promotion=promotionFor(product);
 if(promotion?.publicPrice)return {...visible,old:promotion.id&&promotion.id!=='default-csm-promotion'?visible.old:0,badge:promotion.discountPercent&&visible.old>visible.price?'-'+promotion.discountPercent+'%':'Oferta',pricesHidden:false,promotion};
 return settings.showPrices?visible:{...visible,price:null,old:0,badge:'',inStock:false,pricesHidden:true,...(Object.hasOwn(visible,'promotion')?{promotion:null}:{})};
}
