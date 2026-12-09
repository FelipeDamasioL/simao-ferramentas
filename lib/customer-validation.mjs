import {ApiError} from './admin-security.mjs';
export function strictObject(input,keys){if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw new ApiError(400,'Confira os campos do formulário.');}
function text(value,label,max,min=0){if(typeof value!=='string'||value.trim().length<min||value.trim().length>max||/[\u0000-\u001f<>]/.test(value))throw new ApiError(400,`Confira o campo ${label}.`);return value.trim();}
export function emailAddress(value){const email=text(value,'e-mail',254,5).toLowerCase();if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email))throw new ApiError(400,'Informe um e-mail válido.');return email;}
export function newPassword(value){if(typeof value!=='string'||value.length<12||value.length>128)throw new ApiError(400,'Use uma senha de 12 a 128 caracteres.');return value;}
export function loginPassword(value){if(typeof value!=='string'||!value.length||value.length>128)throw new ApiError(400,'Informe sua senha.');return value;}
export function validDocument(value,type){
 if(type==='PF'){
  if(!/^\d{11}$/.test(value)||/^(\d)\1+$/.test(value))return false;
  for(let len=9;len<11;len++){let sum=0;for(let i=0;i<len;i++)sum+=Number(value[i])*(len+1-i);let digit=(sum*10)%11;if(digit===10)digit=0;if(digit!==Number(value[len]))return false;}return true;
 }
 if(!/^[A-Z0-9]{12}\d{2}$/.test(value)||/^(.)\1+$/.test(value))return false;
 for(let len=12;len<14;len++){let sum=0,weight=2;for(let i=len-1;i>=0;i--){sum+=(value.charCodeAt(i)-48)*weight;weight=weight===9?2:weight+1;}const remainder=sum%11;if(Number(value[len])!==(remainder<2?0:11-remainder))return false;}return true;
}
export function validateProfile(input){
 strictObject(input,['type','name','document','tradeName','stateRegistration','contactName','phone','postalCode','street','number','complement','district','city','state']);
 if(!['PF','PJ'].includes(input.type))throw new ApiError(400,'Escolha pessoa física ou pessoa jurídica.');
 const type=input.type,document=text(input.document,type==='PF'?'CPF':'CNPJ',18,11).replace(/[.\-/\s]/g,'').toUpperCase();
 if(!validDocument(document,type))throw new ApiError(400,type==='PF'?'Confira os dígitos do CPF.':'Confira os caracteres do CNPJ.');
 const phone=text(input.phone,'telefone',22,10).replace(/[()+\-\s]/g,'');
 if(!/^(?:55)?[1-9]\d{9,10}$/.test(phone))throw new ApiError(400,'Informe o telefone com DDD.');
 const postalCode=text(input.postalCode,'CEP',9,8).replace('-','');if(!/^\d{8}$/.test(postalCode))throw new ApiError(400,'Informe um CEP com 8 dígitos.');
 const state=text(input.state,'estado',2,2).toUpperCase();if(!'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').includes(state))throw new ApiError(400,'Selecione o estado.');
 return {type,name:text(input.name,type==='PF'?'nome completo':'razão social',160,3),document,
  tradeName:type==='PJ'?text(input.tradeName??'','nome fantasia',160):'',stateRegistration:type==='PJ'?text(input.stateRegistration,'inscrição estadual (ou ISENTO)',30,2):'',contactName:type==='PJ'?text(input.contactName,'nome do responsável',100,3):'',phone,postalCode,
  street:text(input.street,'logradouro',160,3),number:text(input.number,'número (ou S/N)',20,1),complement:text(input.complement??'','complemento',100),district:text(input.district,'bairro',100,2),city:text(input.city,'cidade',100,2),state};
}
