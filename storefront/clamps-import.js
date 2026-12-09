import {escapeHtml as esc,money} from './ui.mjs';
import {splitClamps,publishClamps} from './clamps-import-core.mjs';
const status=document.querySelector('#status'),button=document.querySelector('#publish'),rows=document.querySelector('#rows');
let plan,busy=false;
async function request(path,options={}){
 const response=await fetch(path,{credentials:'same-origin',...options});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'Não foi possível concluir. Confira sua sessão master.');
 return data;
}
async function refresh(){
 const current=await request('/api/admin/products');
 const {pending,existing}=splitClamps(plan,current.products);
 rows.innerHTML=plan.products.map(r=>{const p=r.product,found=existing.some(e=>e.product.sku===p.sku);return `<tr><td><img src="${esc(r.imageAsset)}" alt="${esc(p.name)}"><strong>${esc(p.name)}</strong><small>${esc(p.sku)}</small></td><td>${p.stock.toLocaleString('pt-BR')} un.</td><td>${p.priceCents===null?'Sob consulta':money(p.priceCents)}</td><td>${found?'Já cadastrado — preservado':'Pronto para cadastrar'}</td></tr>`;}).join('');
 button.disabled=!pending.length;button.textContent=pending.length?`Publicar ${pending.length} abraçadeiras com foto`:'Lote concluído';
 status.textContent=`${pending.length} novos produtos. ${existing.length} códigos já cadastrados serão preservados, inclusive os removidos.`;
}
button.addEventListener('click',async()=>{
 if(busy||!plan)return;busy=true;button.disabled=true;
 try{
  const result=await publishClamps(plan,{request,upload:async asset=>{
   if(!/^\/assets\/abracadeiras-lote-20261127\/[a-z0-9-]+\.(png|jpg|webp)$/.test(asset))throw Error('Imagem do lote inválida.');
   const response=await fetch(asset,{credentials:'same-origin'});if(!response.ok)throw Error('Foto indisponível. Nenhum produto sem foto será cadastrado.');
   const contentType=asset.endsWith('.png')?'image/png':asset.endsWith('.webp')?'image/webp':'image/jpeg';
   const saved=await request('/api/admin/images',{method:'POST',headers:{'Content-Type':contentType},body:await response.blob()});return saved.imageUrl;
  },onProgress:({index,total,sku})=>{status.textContent=`Cadastrando ${index} de ${total}: ${sku}. Aguarde a conclusão.`;}});
  await refresh();status.textContent=`Concluído: ${result.created.length} novas abraçadeiras publicadas com foto. ${result.skipped.length} códigos existentes preservados.`;
 }catch(error){status.textContent=error.message+' Os itens já concluídos foram mantidos. Atualize a página para continuar sem duplicar.';}
 finally{busy=false;}
});
try{plan=await request('/api/admin/importar-abracadeiras');await refresh();}catch(error){status.textContent=error.message;}
