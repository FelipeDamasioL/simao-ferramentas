const slideDuration=8000;
const fillDuration=7800;

export function initManagedBanners(){
 const root=document.querySelector('.managed-banners');
 if(!root||root.dataset.carouselReady)return;
 const slides=[...root.querySelectorAll('.managed-slide')];
 const dots=[...root.querySelectorAll('[data-banner-to]')];
 const play=root.querySelector('[data-banner-play]');
 const stack=root.querySelector('.managed-slides');
 const status=root.querySelector('[data-banner-status]');
 if(slides.length<2||dots.length!==slides.length||!play||!stack)return;
 root.dataset.carouselReady='true';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let current=0,paused=reduced.matches,hovered=false,elapsed=0,lastTime=null,frame=null,touchStart=null;
 const canRun=()=>!paused&&!hovered&&!document.hidden;
 const paint=()=>dots[current].style.setProperty('--banner-progress',String(Math.min(elapsed/fillDuration,1)));

 function select(next){
  current=(next+slides.length)%slides.length;
  elapsed=0;
  slides.forEach((slide,i)=>{
   const active=i===current;
   slide.classList.toggle('is-active',active);
   slide.setAttribute('aria-hidden',String(!active));
   slide.inert=!active;
   dots[i].classList.toggle('is-active',active);
   dots[i].setAttribute('aria-pressed',String(active));
   dots[i].style.setProperty('--banner-progress','0');
  });
  status.textContent=`Banner ${current+1} de ${slides.length}`;
 }

 function tick(now){
  frame=null;
  if(!canRun()){lastTime=null;return;}
  if(lastTime!==null)elapsed+=Math.max(0,now-lastTime);
  lastTime=now;
  if(elapsed>=slideDuration)select(current+1);
  paint();
  frame=requestAnimationFrame(tick);
 }

 function sync(){
  if(frame!==null)cancelAnimationFrame(frame);
  frame=null;
  lastTime=null;
  play.setAttribute('aria-pressed',String(paused));
  play.setAttribute('aria-label',paused?'Continuar troca automática dos banners':'Pausar troca automática dos banners');
  play.querySelector('[data-banner-play-label]').textContent=paused?'Continuar':'Pausar';
  status.setAttribute('aria-live',paused?'polite':'off');
  if(canRun()){lastTime=performance.now();frame=requestAnimationFrame(tick);}
 }

 function manual(next){select(next);sync();}
 dots.forEach((dot,i)=>dot.addEventListener('click',()=>manual(i)));
 play.addEventListener('click',()=>{paused=!paused;sync();});
 // Hover is temporary. Keyboard focus in the content pauses until Continue.
 stack.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){hovered=true;sync();}});
 stack.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'){hovered=false;sync();}});
 stack.addEventListener('focusin',()=>{paused=true;sync();});
 root.addEventListener('keydown',event=>{
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();paused=true;
  manual(current+(event.key==='ArrowRight'?1:-1));dots[current].focus();
 });
 stack.addEventListener('pointerdown',event=>{touchStart=event.pointerType==='touch'?{x:event.clientX,y:event.clientY}:null;});
 stack.addEventListener('pointerup',event=>{
  if(touchStart){const dx=event.clientX-touchStart.x,dy=event.clientY-touchStart.y;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)manual(current+(dx<0?1:-1));}
  touchStart=null;
 });
 stack.addEventListener('pointercancel',()=>{touchStart=null;});
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',()=>{if(reduced.matches)paused=true;sync();});
 sync();
}
