import {escapeHtml as esc,money} from './ui.mjs';
import {splitRivets,publishRivets} from './rivets-import-core.mjs';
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
 const {pending,existing}=splitRivets(plan,current.products);
 rows.innerHTML=plan.products.map(r=>{const p=r.product,found=existing.some(e=>e.product.sku===p.sku);return `<tr><td><img src="${esc(r.imageAsset)}" alt="Foto ilustrativa do rebite"><strong>${esc(p.name)}</strong><small>${esc(p.sku)}</small></td><td>${p.stock.toLocaleString('pt-BR')} ${p.saleUnit==='kg'?'kg':'un.'}</td><td>${p.priceCents===null?'Sob consulta':money(p.priceCents)}</td><td>${found?'Já cadastrado — preservado':'Pronto para cadastrar'}</td></tr>`;}).join('');
 button.disabled=!pending.length;button.textContent=pending.length?`Publicar ${pending.length} rebites com foto`:'Lote concluído';
 status.textContent=`${pending.length} novos produtos. ${existing.length} códigos já cadastrados serão preservados, inclusive os removidos.`;
}
button.addEventListener('click',async()=>{
 if(busy||!plan)return;busy=true;button.disabled=true;
 try{
  const result=await publishRivets(plan,{request,upload:async asset=>{
   if(!/^\/assets\/rebites-lote-20261116\/(natural|preto|aco)\.png$/.test(asset))throw Error('Imagem do lote inválida.');
   const response=await fetch(asset,{credentials:'same-origin'});if(!response.ok)throw Error('Foto indisponível. Nenhum produto sem foto será cadastrado.');
   const saved=await request('/api/admin/images',{method:'POST',headers:{'Content-Type':'image/png'},body:await response.blob()});return saved.imageUrl;
  },onProgress:({index,total,sku})=>{status.textContent=`Cadastrando ${index} de ${total}: ${sku}. Aguarde a conclusão.`;}});
  await refresh();status.textContent=`Concluído: ${result.created.length} novos produtos publicados com foto. ${result.skipped.length} códigos existentes preservados.`;
 }catch(error){status.textContent=error.message+' Os itens já concluídos foram mantidos. Atualize a página para continuar sem duplicar.';}
 finally{busy=false;}
});
try{plan=await request('/api/admin/importar-rebites');await refresh();}catch(error){status.textContent=error.message;}
