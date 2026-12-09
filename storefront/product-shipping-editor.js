const $=id=>document.getElementById(id);
export function openProductShipping(product){
 const s=product?.shipping||{mode:'consult'};
 for(const name of ['mode','weightKg','heightCm','widthCm','lengthCm','sourceUrl','notes','basis','packaging'])$('ship-'+name).value=s[name]??({mode:'consult',basis:'estimated',packaging:'protective'}[name]||'');
 toggle();
}
export function readProductShipping(){
 const mode=$('ship-mode').value,notes=$('ship-notes').value;
 if(mode!=='carrier')return {mode,notes};
 return {mode,notes,...Object.fromEntries(['weightKg','heightCm','widthCm','lengthCm'].map(k=>[k,Number($('ship-'+k).value)])),basis:$('ship-basis').value,packaging:$('ship-packaging').value,sourceUrl:$('ship-sourceUrl').value};
}
function toggle(){const active=$('ship-mode').value==='carrier';$('ship-parcel-fields').hidden=!active;for(const el of $('ship-parcel-fields').querySelectorAll('input,select')){el.disabled=!active;el.required=active&&el.type==='number';}}
$('ship-mode')?.addEventListener('change',toggle);
