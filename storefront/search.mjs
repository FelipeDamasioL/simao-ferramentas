export const normalizeSearch=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const tokens=value=>normalizeSearch(value).split(' ').filter(Boolean);
const stopWords=new Set(['de','da','do','das','dos','e','para','com']);
// Restrict typo tolerance to brand words of at least four letters.
function oneEdit(a,b){
 if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1)return false;
 let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue;}if(++edits>1)return false;if(a.length>=b.length)i++;if(b.length>=a.length)j++;}
 return edits+(i<a.length||j<b.length?1:0)<=1;
}
function match(term,words){if(words.includes(term))return 3;if(term.length>=2&&words.some(w=>w.startsWith(term)))return 2;if(term.endsWith('s')&&term.length>3&&words.includes(term.slice(0,-1)))return 2;return 0;}
export function searchProducts(products,query){
 const phrase=normalizeSearch(String(query??'').slice(0,200)),terms=[...new Set(tokens(phrase).filter(t=>!stopWords.has(t)))];
 const visible=products.filter(p=>p.active!==false&&p.removedAt==null);
 if(!terms.length)return visible;
 return visible.map((product,index)=>{
  const brand=tokens(product.brand),name=tokens(product.name),category=tokens(product.categoryLabel),sku=tokens(product.sku),details=tokens(product.description);
  let score=0;
  for(const term of terms){const strength=Math.max(match(term,brand)*12,match(term,sku)*10,match(term,name)*6,match(term,category)*4,match(term,details),brand.some(w=>oneEdit(term,w))?5:0);if(!strength)return null;score+=strength;}
  if(normalizeSearch(product.brand)===phrase)score+=100;if(normalizeSearch(product.sku)===phrase)score+=100;
  if(normalizeSearch(product.name).includes(phrase))score+=20;
  return {product,score,index};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.index-b.index).map(row=>row.product);
}
