export function initHeroCarousel(){
 const carousel=document.querySelector('.hero-carousel');if(!carousel)return;
 const slides=[...carousel.querySelectorAll('.hero-slide')],dots=[...carousel.querySelectorAll('[data-hero-to]')],play=carousel.querySelector('[data-hero-play]'),stack=carousel.querySelector('.hero-stack');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let index=0,paused=reduced.matches,hovered=false,timer,touchStart;
 const schedule=()=>{clearTimeout(timer);if(!paused&&!hovered&&!carousel.contains(document.activeElement)&&!document.hidden)timer=setTimeout(()=>show(index+1),8000);};
 function sync(){play.setAttribute('aria-pressed',String(paused));play.setAttribute('aria-label',paused?'Iniciar troca automática dos banners':'Pausar troca automática dos banners');play.firstElementChild.textContent=paused?'▶':'Ⅱ';stack.setAttribute('aria-live',paused?'polite':'off');schedule();}
 function show(next,manual=false){index=(next+slides.length)%slides.length;slides.forEach((slide,i)=>{slide.classList.toggle('is-active',i===index);slide.setAttribute('aria-hidden',String(i!==index));slide.inert=i!==index;dots[i].setAttribute('aria-pressed',String(i===index));});if(manual)paused=true;sync();}
 carousel.querySelector('[data-hero-prev]').addEventListener('click',()=>show(index-1,true));
 carousel.querySelector('[data-hero-next]').addEventListener('click',()=>show(index+1,true));
 dots.forEach((dot,i)=>dot.addEventListener('click',()=>show(i,true)));
 play.addEventListener('click',()=>{paused=!paused;sync();});
 carousel.addEventListener('mouseenter',()=>{hovered=true;schedule();});carousel.addEventListener('mouseleave',()=>{hovered=false;schedule();});
 carousel.addEventListener('focusin',schedule);carousel.addEventListener('focusout',()=>setTimeout(schedule,0));
 carousel.addEventListener('keydown',event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();show(index+(event.key==='ArrowRight'?1:-1),true);}});
 carousel.addEventListener('pointerdown',event=>{touchStart=event.pointerType==='touch'?{x:event.clientX,y:event.clientY}:null;});
 carousel.addEventListener('pointerup',event=>{if(touchStart){const dx=event.clientX-touchStart.x,dy=event.clientY-touchStart.y;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)show(index+(dx<0?1:-1),true);}touchStart=null;});
 carousel.addEventListener('pointercancel',()=>touchStart=null);
 document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',()=>{if(reduced.matches)paused=true;sync();});
 sync();
}
