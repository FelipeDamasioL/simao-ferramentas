import {normalizeBabi,availableProduct,familyFor} from './babi-catalog.mjs';

// This is a vocabulary for reading the shop's application labels, not a fitment
// table. A vehicle name or a matching diameter cannot certify a wheel fastener.
const makes={vw:'Volkswagen',fiat:'Fiat',gm:'Chevrolet',ford:'Ford',toyota:'Toyota',honda:'Honda',hyundai:'Hyundai',kia:'Kia',mitsubishi:'Mitsubishi',nissan:'Nissan',renault:'Renault',peugeot:'Peugeot',citroen:'Citroën'};
const makePatterns={vw:/\b(?:volkswagen|volks|vw)\b/,fiat:/\bfiat\b/,gm:/\b(?:gm|chevrolet)\b/,ford:/\bford\b/,toyota:/\btoyota\b/,honda:/\bhonda\b/,hyundai:/\b(?:hyundai|hyunday)\b/,kia:/\bkia\b/,mitsubishi:/\b(?:mitsubishi|mitsubischi)\b/,nissan:/\bnissan\b/,renault:/\brenault\b/,peugeot:/\bpeugeot\b/,citroen:/\b(?:citroen|cintroen)\b/};
const models=[
 ['vw','CrossFox','cross ?fox'],['vw','Gol','gol'],['vw','Golf','golf'],['vw','Fox','fox'],['vw','Polo','polo'],['vw','Voyage','voyage'],['vw','Saveiro','saveiro'],['vw','Parati','parati'],['vw','Santana','santana'],['vw','Passat','passat'],['vw','Jetta','jetta'],['vw','Amarok','amarok'],['vw','Kombi','kombi'],['vw','Fusca','fusca'],['vw','Brasília','brasilia'],
 ['fiat','Uno','uno'],['fiat','Palio','palio'],['fiat','Siena','siena'],['fiat','Strada','strada'],['fiat','Fiorino','fiorino'],['fiat','Stilo','stilo'],['fiat','Ducato','ducato'],['fiat','Argo','argo'],['fiat','Cronos','cronos'],['fiat','Mobi','mobi'],['fiat','Punto','punto'],['fiat','Idea','idea'],
 ['gm','Onix','onix'],['gm','Prisma','prisma'],['gm','Cobalt','cobalt'],['gm','Cruze','cruze|cruize'],['gm','Corsa','corsa'],['gm','Celta','celta'],['gm','Agile','agile'],['gm','Kadett','kadett'],['gm','Monza','monza'],['gm','Chevette','chevette|chevete'],['gm','Opala','opala'],['gm','S10','s[ -]?10'],['gm','Blazer','blazer'],['gm','D20','d[ -]?20'],['gm','Silverado','silverado'],
 ['ford','Ka','ka'],['ford','Fiesta','fiesta'],['ford','Focus','focus'],['ford','Courier','courier'],['ford','Corcel','corcel'],['ford','Belina','belina'],['ford','Pampa','pampa'],['ford','Ranger','ranger'],['ford','F1000','f[ -]?1000'],['ford','F250','f[ -]?250'],['ford','F350','f[ -]?350'],
 ['toyota','Hilux SW4','sw[ -]?4'],['toyota','Hilux','hilux'],['toyota','Corolla','corolla|corola'],['toyota','Fielder','fielder'],['toyota','Bandeirante','bandeirantes?'],['toyota','Tundra','tundra'],['toyota','Sequoia','sequoia'],
 ['honda','Civic','civic'],['honda','Fit','fit'],['honda','City','city'],['honda','HR-V','hr[ -]?v'],['honda','CR-V','cr[ -]?v'],['honda','Accord','accord'],
 ['hyundai','HB20S','hb20s'],['hyundai','HB20','hb20'],['hyundai','Tucson','tucson'],['hyundai','i30','i[ -]?30'],['hyundai','HR','hr'],['hyundai','H100','h[ -]?100'],
 ['kia','Sorento','sorento'],['kia','Sportage','sportage'],['kia','Cerato','cerato'],['kia','Soul','soul'],['kia','Besta','besta'],['kia','Bongo','bongo'],
 ['mitsubishi','L200','l[ -]?200'],['mitsubishi','L300','l[ -]?300'],['nissan','Frontier','frontier'],['nissan','Sentra','sentra'],
 ['renault','Clio','clio'],['renault','Mégane','megane'],['renault','Master','master'],
 ['peugeot','106','106'],['peugeot','206','206'],['peugeot','306','306'],['peugeot','406','406'],['citroen','C3','c[ -]?3'],['citroen','Xsara','x[ -]?sara'],['citroen','Berlingo','berlingo']
].map(([make,name,pattern])=>({make,name,pattern:new RegExp('\\b(?:'+pattern+')\\b')}));
export const wheelSource='https://mcgard.com/customer-service/installationremoval/';
export function isWheelFastener(p){const q=normalizeBabi(p?.name);return /^(?:parafuso|porca|prisioneiro)\b/.test(q)&&/\bro\b|\brodas?\b/.test(q)&&!/quinta|5[ª¦aº]?\s*roda|mesa|faca|rocadeira|coroa|pinhao|freio/.test(q);}
const vehicleModels=q=>models.filter(m=>m.pattern.test(q)).filter(m=>!(m.name==='Fox'&&/cross ?fox/.test(q))&&!(m.name==='Hilux'&&/sw[ -]?4/.test(q))&&!(m.name==='HR'&&/hr[ -]?v/.test(q)));
const vehicleName=s=>[s.make?makes[s.make]:'',s.model,s.year,s.generation].filter(Boolean).join(' ');
const productKind=p=>/^porca\b/.test(normalizeBabi(p.name))?'nut':'bolt';
function axle(q){return /\b(?:d\s*\/\s*t|diant\s*(?:e |\/)?tras|dianteir[oa]\s*(?:e|\/)\s*traseir[oa]|tras\s*diant)\b/.test(q)?'both':/\b(?:diant|dianteir[oa]|frente)\b/.test(q)?'front':/\b(?:tras|traz|traseir[oa])\b/.test(q)?'rear':null;}
function wheelMaterial(q){return /\b(?:ferro|aco)\b/.test(q)?'steel':/liga leve|aluminio/.test(q)?'alloy':null;}
function yearCompatible(name,year){
 // Only explicit four-digit limits can exclude a year. "07/...", "antigo"
 // and "todos" never become a verified year range or a generation match.
 const range=name.match(/\b((?:19|20)\d{2})\s*(?:a|ate|-)\s*((?:19|20)\d{2})\b/);
 if(range&&(year<+range[1]||year>+range[2]))return false;
 const shortRange=name.match(/\((\d{2})\s*\/\s*(\d{2})\)/);
 if(shortRange){const expand=n=>+n>=70?1900+ +n: +n<=26?2000+ +n:null,a=expand(shortRange[1]),b=expand(shortRange[2]);if(a&&b&&a<=b&&(year<a||year>b))return false;}
 const until=name.match(/(?:ate\s*|\.{2,}\s*)((?:19|20)\d{2})\b/);if(until&&year>+until[1])return false;
 const since=name.match(/\b((?:19|20)\d{2})\s*\.{2,}/);if(since&&year<+since[1])return false;
 return true;
}
const wheelIntent=q=>/\b(?:parafuso|porcas?|prisioneiros?|esparragos?|fixadores?)\b.*\b(?:roda|rodas|pneu|carro|veiculo)\b|\b(?:roda|rodas)\b.*\b(?:parafuso|porcas?|prisioneiros?)\b/.test(q);
const commands=/^(?:adiciona|adicione|adicionar|coloca|coloque|colocar|poe|quero esse|quero essa|detalhes|compare|comparar|ver meu carrinho|falar|procurar um produto)|\bcarrinho\b/;
export function answerWheel(question,previous,products,{previousResults=[]}={}){
 const q=normalizeBabi(question),found=vehicleModels(q),make=Object.keys(makePatterns).find(k=>makePatterns[k].test(q));
 if(/cabecote|motor|carter|cambio|suspensao|pin[cç]a|freio|mesa|quinta roda/.test(q)&&!wheelIntent(q))return null;
 const explicit=wheelIntent(q)||/\b(?:parafuso|porcas?|prisioneiros?)\b/.test(q)&&found.length>0;
 const follow=!!previous&&!commands.test(q);
 const selectedFit=!previous&&previousResults.length>0&&previousResults.every(isWheelFastener)&&/serve|compativel|meu carro|posso usar/.test(q);
 if(!explicit&&!follow&&!selectedFit)return null;
 if(!explicit&&commands.test(q))return null;
 const otherFamily=familyFor(q);
 if(!wheelIntent(q)&&otherFamily&&otherFamily.id!=='fixadores')return null;
 if(/^(?:oi|ola|obrigad[oa]|valeu|cancelar|cancela|nao quero|comecar de novo|menu)\b/.test(q))return null;
 if(!explicit&&follow&&/^(?:tem|buscar|procuro|mostre|mostrar)\b/.test(q)&&!found.length&&!/roda|parafuso|porca/.test(q))return null;
 const changing=found.length===1&&previous?.model&&found[0].name!==previous.model;
 const s=changing?{kind:previous.kind}:{...previous};
 if(found.length>1)return {text:'Você mencionou mais de um veículo. Vamos conferir um por vez: qual é a marca, o modelo e o ano do carro?',wheel:{},products:[],suggestions:['Falar com um vendedor']};
 if(make&&found.length===1&&make!==found[0].make)return {text:'A marca e o modelo informados não correspondem. Confirme a marca, o modelo e o ano do veículo para eu procurar a aplicação certa.',wheel:{},products:[],suggestions:['Falar com um vendedor']};
 if(make&&s.make&&make!==s.make&&!found.length){for(const key of Object.keys(s))delete s[key];}
 if(make)s.make=make;
 if(found.length){s.make=found[0].make;s.model=found[0].name;}
 const year=q.match(/\b(?:19|20)\d{2}\b/)?.[0];
 if(year&&s.year&&Number(year)!==s.year){delete s.wheel;delete s.material;delete s.spacer;delete s.axle;delete s.drive;delete s.generation;}
 if(year)s.year=Number(year);
 const generation=q.match(/\b(?:g[1-9]|triton|new fiesta|novo uno|novo onix|onix plus|mille)\b/)?.[0];if(generation)s.generation=generation;
 if(/\bporcas?\b/.test(q))s.kind='nut';else if(/\b(?:parafuso|prisioneiros?|esparragos?)\b/.test(q))s.kind='bolt';
 const material=wheelMaterial(q);if(material)s.material=material;
 if(/\b(?:adaptad[ao]s?|esportiv[ao]s?|aftermarket|paralel[ao]s?)\b|nao (?:e |sao )?origina/.test(q))s.wheel='modified';
 else if(/\borigina(?:l|is)\b/.test(q))s.wheel='original';
 if(/sem (?:espacador|adaptador)|nao (?:tem|uso|usa|utilizo|possui) (?:espacador|adaptador)/.test(q))s.spacer=false;
 else if(/\b(?:espacador|adaptador)\b/.test(q)&&!/qual|como|o que|\?/.test(q))s.spacer=true;
 if(previous?.stage==='spacer'&&/^(?:nao|nao tem|nao uso)[.!? ]*$/.test(q))s.spacer=false;
 if(previous?.stage==='spacer'&&/^(?:sim|tem|uso)[.!? ]*$/.test(q))s.spacer=true;
 const side=axle(q);if(side)s.axle=side;
 const drive=q.match(/\b4\s*x\s*[24]\b/)?.[0];if(drive)s.drive=drive.replace(/\s/g,'');
 const ask=(stage,text,suggestions=[])=>({text,products:[],wheel:{...s,stage},suggestions:[...suggestions,'Falar com um vendedor']});
 const handoff=text=>({text,products:[],wheel:{...s,stage:'handoff'},suggestions:['Falar com um vendedor'],links:[{label:'Conferir aplicação com a loja',href:'/atendimento/'}],source:wheelSource});
 if(/torque|aperto|quantos (?:nm|n m)|quantos quilos/.test(q))return handoff('O torque deve vir do manual do veículo e das instruções da roda para essa fixação. Não vou estimar um valor pelo diâmetro ou pela marca. A equipe ou o instalador precisa conferir a referência exata.');
 if(/nao sei|nao tenho|nao lembro|nao conheco/.test(q)&&previous?.stage!=='spacer')return handoff('Sem esse dado, não consigo confirmar o fixador da roda. Leve a referência ou uma peça original à equipe, com modelo e ano do veículo e os dados da roda. Podemos conferir rosca, assento e comprimento juntos.');
 if(!s.model&&s.make&&s.year)return handoff('Não consegui identificar uma aplicação desse modelo nas referências disponíveis. A equipe precisa conferir o modelo completo e o código original da peça; não vou ampliar a aplicação só pela marca.');
 if(!s.model)return ask('vehicle','Para procurar o parafuso ou a porca de roda, qual é a marca, o modelo e o ano do veículo? Se souber, informe também a versão ou geração.');
 if(!s.year)return ask('year',`Qual é o ano e a versão/geração do ${makes[s.make]} ${s.model}? O mesmo modelo pode usar fixadores diferentes conforme a versão e a roda.`);
 if(s.wheel==='modified'||s.spacer===true)return handoff(`Para ${vehicleName(s)} com roda adaptada ou espaçador, a aplicação original do carro não basta. Precisamos da referência da roda e do conjunto de fixação, incluindo rosca, assento e comprimento útil. Vou encaminhar essa escolha à equipe, sem sugerir um parafuso mais longo por aproximação.`);
 if(!s.wheel||!s.material)return ask('wheel',`No ${vehicleName(s)}, a roda é original de fábrica ou foi trocada? É de ferro/aço ou liga leve? Usa espaçador ou adaptador?`,['Original de ferro, sem espaçador','Original de liga leve, sem espaçador','Roda adaptada']);
 if(s.spacer===undefined)return ask('spacer','Essa roda usa algum espaçador ou adaptador entre a roda e o cubo?',['Sem espaçador ou adaptador','Usa espaçador']);
 const model=models.find(m=>m.name===s.model&&m.make===s.make);
 let pool=products.filter(p=>availableProduct(p)&&isWheelFastener(p)&&makePatterns[s.make].test(normalizeBabi(p.name))&&model.pattern.test(normalizeBabi(p.name)));
 // A related name is not the requested version: Golf != Gol, SW4 != Hilux,
 // New Fiesta != Fiesta, HB20S != HB20. Never extend a generic listing to Plus.
 pool=pool.filter(p=>{const n=normalizeBabi(p.name);if(s.model==='Fox'&&/cross ?fox/.test(n))return false;if(s.model==='Hilux'&&/sw4/.test(n)&&!(/hilux\s*\/\s*sw4/.test(n)))return false;if(s.generation==='onix plus'&&!/onix plus/.test(n))return false;if(s.generation==='triton'&&!/triton/.test(n))return false;if(s.generation==='new fiesta'&&!/new fiesta/.test(n))return false;return true;});
 if(!s.kind&&pool.length)return ask('kind','Você precisa do parafuso/prisioneiro que prende a roda ao cubo ou da porca que rosqueia nele?',['Parafuso de roda','Porca de roda']);
 pool=pool.filter(p=>!s.kind||productKind(p)===s.kind);
 pool=pool.filter(p=>{const n=normalizeBabi(p.name),material=wheelMaterial(n);return (!material||material===s.material)&&yearCompatible(n,s.year);});
 // Keep special long/Allen variants behind ordinary/original references; no
 // length is selected just because the customer has an original wheel.
 const priority=p=>{const n=normalizeBabi(p.name);return (/\boriginal\b/.test(n)?-2:0)+(/longo|allen|multi/.test(n)?2:0);};
 pool.sort((a,b)=>priority(a)-priority(b));
 if(!s.axle&&pool.some(p=>['front','rear'].includes(axle(normalizeBabi(p.name)))))return ask('axle','É na roda dianteira ou traseira? Há referências diferentes para cada posição nesse cadastro.',['Roda dianteira','Roda traseira']);
 if(s.axle)pool=pool.filter(p=>{const a=axle(normalizeBabi(p.name));return !a||a==='both'||a===s.axle;});
 if(!s.drive&&pool.some(p=>/\b4\s*x\s*[24]\b/.test(normalizeBabi(p.name))))return ask('drive','Qual é a tração do veículo: 4x2 ou 4x4? Há referências diferentes no catálogo.',['4x2','4x4']);
 if(s.drive)pool=pool.filter(p=>{const d=normalizeBabi(p.name).match(/\b4\s*x\s*[24]\b/)?.[0];return !d||d.replace(/\s/g,'')===s.drive;});
 if(!pool.length)return handoff(`Não encontrei ${s.kind==='nut'?'porca':'parafuso/prisioneiro'} com estoque e uma referência cadastrada que corresponda aos dados do ${vehicleName(s)}. Não vou substituir por uma peça de outro modelo só porque a medida parece igual. A loja pode conferir o código original.`);
 if(/(?:codigo|referencia|original e|\boem\b|comprimento|rosca|assento|conico|esferico|estria|recartilha|\bm\s*1[246]\b|^\d{5,})/.test(q)&&previous?.stage==='results')return handoff('Essa referência precisa ser comparada com a ficha da peça exata. Os nomes abreviados do nosso cadastro não confirmam todos os dados de rosca, assento e comprimento útil. A equipe pode comparar a peça original com as opções encontradas.');
 const page=/^(?:mostrar|ver|tem) mais/.test(q)&&previous?.stage==='results'?(previous.page||0)+1:0;
 const rows=pool.slice(page*3,page*3+3);
 if(!rows.length)return ask('results','Essas são todas as referências que encontrei para os dados informados. A equipe pode conferir o código original e o encaixe.');
 const text=`Para ${vehicleName(s)}, separei ${rows.length} ${rows.length===1?'referência que menciona':'referências que mencionam'} esse modelo no cadastro da loja, com estoque positivo. São opções para conferência, ainda sem encaixe confirmado para seu ano/versão.\n\nAntes de escolher, precisamos conferir diâmetro e passo da rosca, tipo de assento e comprimento útil; em prisioneiros, também o encaixe no cubo. A medida da chave (CH) não é o diâmetro da rosca. Você tem o código da peça original? Se não tiver, a equipe confere com você.`;
 return {text,products:rows,wheel:{...s,stage:'results',page},suggestions:[...(pool.length>(page+1)*3?['Mostrar mais']:[]),'Falar com um vendedor'],source:wheelSource,links:[{label:'Confirmar a aplicação com a loja',href:'/atendimento/'}]};
}
