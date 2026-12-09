// Authorized for Black Friday 2026 only. Dates are explicit Brasília time;
// the exclusive end restores the normal catalogue at midnight on 28 November.
export const blackFridayCampaign=Object.freeze({
 id:'default-black-friday-2026',bannerId:'default-black-friday-banner-2026',percent:15,
 startsAt:Date.parse('2026-11-27T00:00:00-03:00'),
 endsAt:Date.parse('2026-11-28T00:00:00-03:00'),
 excludedProductIds:Object.freeze(['28bd297d-529b-4f04-919a-3459ab9d1409'])
});
export const blackFridayRules=[
 {id:blackFridayCampaign.id,kind:'promotion',version:0,data:{
  active:true,title:'Black Friday · 15% OFF',productIds:[],allProducts:true,preservePromotions:true,
  excludedProductIds:[...blackFridayCampaign.excludedProductIds],discountType:'percent',value:blackFridayCampaign.percent,
  publicPrice:true,paymentText:'',deliveryText:'',startsAt:blackFridayCampaign.startsAt,endsAt:blackFridayCampaign.endsAt
 }},
 {id:blackFridayCampaign.bannerId,kind:'banner',version:0,data:{
  active:true,title:'Black Friday',highlight:'15% OFF',subtitle:'Em toda a loja',
  imageUrl:'/assets/hero-ferramentas.png',mobileImageUrl:'',imageOnly:false,productId:null,href:'/ofertas/',
  buttonText:'Aproveitar os 15% OFF',note:'Válido nos preços regulares de itens em estoque. Promoções atuais mantidas. Não cumulativo.',position:0,
  startsAt:blackFridayCampaign.startsAt,endsAt:blackFridayCampaign.endsAt
 }}
];
