import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMeasure,convertMeasure,nearestSixteenth,answerMeasurement} from '../storefront/measurement-guide.mjs';

test('conversões preservam frações, vírgula e distinção entre arredondamento e encaixe',()=>{
 assert.equal(parseMeasure('1,5'),1.5);assert.equal(parseMeasure('1 1/2'),1.5);
 assert(Math.abs(convertMeasure('7/16','in').mm-11.1125)<1e-12);
 assert(Math.abs(convertMeasure('11','mm').inches-.4330708661417323)<1e-12);
 assert.equal(nearestSixteenth(11/25.4).label,'7/16');
 for(const question of ['11mm pra polegadas','11 mm são quantas polegadas?']){
  const a=answerMeasurement(question).text;assert.match(a,/0,433071/);assert.match(a,/0,1125/);assert.match(a,/não garante/);
 }
 for(const [question,result] of [['meia polegada em mm','12,7 mm'],['um quarto em mm','6,35 mm'],['três oitavos em mm','9,525 mm'],['7/16 para mm','11,1125 mm'],['1 1/2 polegada em mm','38,1 mm'],['2 cm para mm','20 mm']])assert(answerMeasurement(question).text.includes(result),question);
 for(const input of ['-1','1/0','1.000,50','1e4','Infinity','<script>','0','1000001'])assert.equal(parseMeasure(input),null,input);
 assert.match(answerMeasurement('-11mm em polegadas').text,/positiva/);
 for(const q of ['quantos mm tem 3/8','3/8 tem quantos milímetros?','qts mm tem 3/8?','quantos milímetros tem 3/8 de polegada?'])assert.match(answerMeasurement(q).text,/3\/8 de polegada equivale a 9,525 mm/);
 assert.match(answerMeasurement('quantos mm tem 3?').text,/milímetros, centímetros ou polegadas/);
 assert.match(answerMeasurement('3/8 em cm').text,/0,9525 cm/);
 const first=answerMeasurement('quantos mm tem 3/8');
 assert.match(answerMeasurement('e 1/2?',first.pending).text,/12,7 mm/);
 assert.match(answerMeasurement('agora 1 1/2',first.pending).text,/38,1 mm/);
 assert.match(answerMeasurement('e 11 mm?',first.pending).text,/0,433071/);
 assert.match(answerMeasurement('não entendi',first.pending).text,/9,525 mm/);
 assert.match(answerMeasurement('e 3/4?',answerMeasurement('obrigado',first.pending).pending).text,/19,05 mm/);
});

test('perguntas comuns não confundem 14 mm na cabeça com rosca M14',()=>{
 for(const question of ['qual chave vai no parafuso 14mm?','que soquete uso no parafuso de 14 mm?','qual cachimbo para parafuso 14 milímetros','como soltar um parafuzo de 14mm?']){
  const a=answerMeasurement(question);assert.equal(a.pending.intent,'measurement',question);assert.equal(a.pending.value,14);assert.equal(a.pending.target,'wrench');
  assert.match(a.text,/chave é de 14 mm/);assert.match(a.text,/21 ou 22 mm/);
  const head=answerMeasurement('medi a cabeça',a.pending);assert.match(head.text,/chave ou soquete de 14 mm/);assert.doesNotMatch(head.text,/21|22/);
  const body=answerMeasurement('medi a parte com rosca',a.pending);assert.match(body.text,/M14/);assert.match(body.text,/21 ou 22 mm/);assert.match(body.text,/19 mm/);
  assert.match(answerMeasurement('rosca 14 mm',a.pending).text,/M14/);
  const simpler=answerMeasurement('não entendi',a.pending);assert.equal(simpler.pending.value,14);assert.match(simpler.text,/voltinhas/);
 }
 assert.match(answerMeasurement('qual chave para parafuso de 50mm de comprimento?').text,/comprimento.*não indica/);
 assert.match(answerMeasurement('qual chave para parafuso 14?').text,/milímetros ou polegadas/);
 assert.match(answerMeasurement('cabeça 11mm').text,/chave ou soquete de 11 mm/);
 assert.match(answerMeasurement('cabeça de 1,4 cm').text,/chave ou soquete de 14 mm/);
 assert.match(answerMeasurement('cabeça de 1/2 polegada').text,/chave ou soquete de 0,5 de polegada/);
 assert.match(answerMeasurement('qual chave para rosca de 1,4 cm?').text,/M14/);
 const start=answerMeasurement('Qual chave usar?');assert.equal(answerMeasurement('14mm',start.pending).pending.intent,'measurement');
 assert.match(answerMeasurement('chave 13mm para qual parafuso').text,/não identifica a rosca/);
});

test('referências de chaves continuam distinguindo variações e cabeças especiais',()=>{
 const wrench=answerMeasurement('qual chave usa no parafuso M10?');
 assert.match(wrench.text,/16 ou 17 mm/);assert.match(wrench.text,/14 mm/);
 assert.equal(answerMeasurement('e a porca?',wrench.pending).pending.thread.size,10);
 assert.match(answerMeasurement('e a chave?',answerMeasurement('porca M8').pending).text,/M8/);
 assert.match(answerMeasurement('chave para 3/8').text,/9\/16/);
 assert.match(answerMeasurement('qual chave allen para M8?').text,/furo de seis lados/);
 assert.match(answerMeasurement('qual torque para motor?').text,/fale com a equipe/);
 for(const q of ['qual chave M10','Como medir a cabeça?','Como medir a rosca?','Porca para M8'])assert.doesNotMatch(answerMeasurement(q).text,/entre dois lados planos|abertura nominal|filetes|paquímetro/);
});

test('porca depende da rosca e aceita explicações curtas sem perder contexto',()=>{
 const first=answerMeasurement('qual porca serve no M8?');assert.equal(first.pending.thread.size,8);
 assert.match(answerMeasurement('1,25',first.pending).text,/porca M8 × 1,25/);
 assert.match(answerMeasurement('é rosca grossa',first.pending).text,/porca M8 × 1,25/);
 const fine=answerMeasurement('é rosca fina',first.pending);assert.equal(fine.pending.thread.size,8);assert.match(fine.text,/variações/);
 assert.match(answerMeasurement('Passo 0,75 mm',fine.pending).text,/porca M8 × 0,75/);
 assert.equal(answerMeasurement('Não sei o tipo de rosca',first.pending).pending.thread.size,8);
 assert.match(answerMeasurement('1,25 mm em polegadas',first.pending).text,/0,049213/);
 const unclear=answerMeasurement('qual porca serve no parafuso 14 mm?');assert.equal(unclear.pending.target,'nut');
 for(const reply of ['medi a cabeça','cabeça 14 mm']){const a=answerMeasurement(reply,unclear.pending);assert.doesNotMatch(a.text,/porca M14/);assert.match(a.text,/não informa qual porca/);}
 const body=answerMeasurement('medi a parte com rosca',unclear.pending);assert.equal(body.pending.thread.size,14);
 assert.match(answerMeasurement('grossa',body.pending).text,/porca M14 × 2/);
 const imperial=answerMeasurement('porca para 3/8');assert.match(imperial.text,/16 fios/);assert.match(imperial.text,/24/);
 for(const reply of ['UNC','rosca grossa'])assert.match(answerMeasurement(reply,imperial.pending).text,/3\/8″-16 UNC/);
 for(const reply of ['24 fios','UNF','rosca fina'])assert.match(answerMeasurement(reply,imperial.pending).text,/3\/8″-24 UNF/);
 assert.match(answerMeasurement('porca 3/8-24 UNC').text,/não coincidem/);
 assert.match(answerMeasurement('porca M10,5').text,/conferida pela equipe/);
 assert.match(answerMeasurement('porca M8 x 1,7').text,/não está entre/);
 assert.match(answerMeasurement('Oi Babi').text,/Sou a Babi/);
 assert.match(answerMeasurement('valeu').text,/Por nada/);
});
