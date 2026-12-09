const DAY=86400000;
const eligibleStatuses=new Set(['paid','fulfilled','partially_refunded']);
const timestamp=value=>typeof value==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)?Date.parse(value):NaN;

/** Pure ranking function. Input contains product IDs and sale totals only, never customer data. */
export function rankBestSellers({orders,products,days=7,now=new Date(),limit=4}){
 const end=now instanceof Date?now.getTime():new Date(now).getTime();
 if(!Number.isFinite(end)||![7,30].includes(days)||!Number.isInteger(limit)||limit<1)throw new TypeError('Invalid ranking period or limit');
 const start=end-days*DAY;
 const available=new Map(products.filter(p=>p.active!==false&&p.inStock!==false).map(p=>[p.id,p]));
 const latestOrders=new Map();
 for(const order of orders){
  if(!order||typeof order.id!=='string'||!order.id)continue;
  const revision=timestamp(order.updatedAt??order.paidAt);
  if(!Number.isFinite(revision))continue;
  const existing=latestOrders.get(order.id);
  if(!existing||revision>=existing.revision)latestOrders.set(order.id,{order,revision});
 }
 const totals=new Map();
 for(const {order} of latestOrders.values()){
  const soldAt=timestamp(order.paidAt);
  if(!eligibleStatuses.has(order.status)||!Number.isFinite(soldAt)||soldAt<start||soldAt>end||!Array.isArray(order.items))continue;
  for(const line of order.items){
   if(!line||!available.has(line.productId)||!Number.isInteger(line.quantity)||line.quantity<=0)continue;
   const refunded=line.refundedQuantity??0;
   if(!Number.isInteger(refunded)||refunded<0)continue;
   const netQuantity=Math.max(0,line.quantity-refunded);
   if(netQuantity===0)continue;
   const unitPrice=Number.isSafeInteger(line.unitPriceCents)&&line.unitPriceCents>=0?line.unitPriceCents:0;
   const refundedValue=Number.isSafeInteger(line.refundedTotalCents)&&line.refundedTotalCents>=0?line.refundedTotalCents:Math.min(refunded,line.quantity)*unitPrice;
   const netRevenue=Math.max(0,line.quantity*unitPrice-refundedValue);
   const total=totals.get(line.productId)??{productId:line.productId,quantity:0,revenueCents:0,lastSoldAt:0};
   total.quantity+=netQuantity;total.revenueCents+=netRevenue;total.lastSoldAt=Math.max(total.lastSoldAt,soldAt);
   totals.set(line.productId,total);
  }
 }
 return [...totals.values()].sort((a,b)=>b.quantity-a.quantity||b.revenueCents-a.revenueCents||b.lastSoldAt-a.lastSoldAt||a.productId.localeCompare(b.productId,'en')).slice(0,limit).map((row,index)=>({...row,rank:index+1}));
}
