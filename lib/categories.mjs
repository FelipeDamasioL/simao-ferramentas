import {categories as defaults,categoryUrl} from '../storefront/products.mjs';
import {ApiError} from './admin-security.mjs';
export const categoryKey=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
export async function readCategories(db){
 const {results}=await db.prepare('SELECT id,name,description FROM categories ORDER BY name COLLATE NOCASE,id').all();
 return [...defaults.map(c=>({...c,custom:false})),...results.map(c=>({...c,icon:'grid',custom:true}))].map(c=>({...c,url:categoryUrl(c.id)}));
}
export async function createCategory(db,actor,input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['name','description'].includes(k)))throw new ApiError(400,'Confira os campos da categoria.');
 const name=typeof input.name==='string'?input.name.trim().replace(/\s+/g,' '):'',description=typeof input.description==='string'?input.description.trim():'';
 if(name.length<2||name.length>60||description.length>180||!categoryKey(name))throw new ApiError(400,'Use um nome de 2 a 60 caracteres e uma descrição de até 180 caracteres.');
 if(input.description!==undefined&&typeof input.description!=='string')throw new ApiError(400,'Confira a descrição.');
 const key=categoryKey(name),id=key.replaceAll(' ','-');
 if(['todos','ofertas'].includes(id))throw new ApiError(409,'Este nome já é usado pela loja. Escolha um nome mais específico.');
 const existing=await readCategories(db);
 if(existing.some(c=>categoryKey(c.name)===key||c.id===id||c.url===categoryUrl(id)))throw new ApiError(409,'Esta categoria já existe. Escolha-a no cadastro do produto.');
 try{await db.prepare('INSERT INTO categories (id,name,name_key,description,created_by,created_at) VALUES (?,?,?,?,?,?)').bind(id,name,key,description,actor,Date.now()).run();}
 catch(error){if(String(error).includes('UNIQUE constraint failed'))throw new ApiError(409,'Esta categoria já existe. Atualize a lista.');throw error;}
 return {id,name,description,icon:'grid',custom:true,url:categoryUrl(id)};
}
