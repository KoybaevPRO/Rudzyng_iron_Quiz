const portrait=matchMedia('(max-width:600px) and (min-aspect-ratio:1/3) and (max-aspect-ratio:4/5)');
const $ = (s, root=document) => root.querySelector(s);
let busy=false, audio, muted=false, drag, moved=false;
try { muted=localStorage.foxMute==='1'; } catch {}
function soundIcon(){
  $('#soundBtn use').setAttribute('href',muted?'#mute':'#sound');
  $('#soundBtn').ariaLabel=muted?'Включить звук':'Выключить звук';
}
function tone(notes){
  if(muted || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
    notes.forEach((hz,i)=>{
      const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime+i*.105;
      o.frequency.value=hz;
      g.gain.setValueAtTime(.001,t);
      g.gain.exponentialRampToValueAtTime(.065,t+.014);
      g.gain.exponentialRampToValueAtTime(.001,t+.28);
      o.connect(g).connect(audio.destination);
      o.start(t);o.stop(t+.29);
    });
  } catch {}
}
function reveal(){
  const el=$('.ring');
  if(el && $('.zoom')) el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
}
function modal(id){
  $('dialog[open]')?.close();
  $('#'+id).showModal();
}
function zoom(on){
  $('.window').classList.toggle('zoom',on);
  const b=$('#zoomBtn');
  b.ariaLabel=on?'Уменьшить картинку':'Увеличить картинку';
  b.setAttribute('aria-pressed',String(on));
  $('#zoomBtn use').setAttribute('href',on?'#minus':'#zoom');
  if(on){
    const sc=$('.scroll');
    sc.scrollLeft=(sc.scrollWidth-sc.clientWidth)/2;
    sc.scrollTop=(sc.scrollHeight-sc.clientHeight)/2;
    reveal();
  }
}
async function send(form,btn,point){
  if(busy) return;
  busy=true;
  const body=new FormData(form);
  if(btn?.name) body.set(btn.name,btn.value);
  if(point){body.set('action','pick');body.set('x',point.x);body.set('y',point.y)}
  const old=$('main'), sc=$('.scroll'), z=$('.zoom'), left=sc.scrollLeft, top=sc.scrollTop;
  try{
    const res=await fetch(form.getAttribute('action'),{method:'POST',body,signal:AbortSignal.timeout(15000)});
    if(res.status===400 || res.status===409){location.reload();return}
    if(!res.ok) throw Error();
    const next=new DOMParser().parseFromString(await res.text(),'text/html').querySelector('main');
    if(!next) throw Error();
    old.replaceWith(next);
    soundIcon();
    if(z && next.dataset.scene===old.dataset.scene && body.get('action')!=='replay'){
      zoom(true);
      const sc2=$('.scroll');
      sc2.scrollLeft=left;sc2.scrollTop=top;reveal();
    }else if(portrait.matches && (next.dataset.scene!==old.dataset.scene || body.get('action')==='replay')){
      zoom(true);
    }
    const status=next.dataset.status;
    if(status==='done'){modal('result');tone([523,659,784,1046]);}
    else if(status==='yes'){tone([587,784,988]);$('.next').focus({preventScroll:true})}
    else if(status==='miss') tone([270,200]);
    if(!point && body.get('action')==='hint') $('.action button').focus({preventScroll:true});
  }catch{
    if(document.querySelector('.network-error'))return;
    const alert=document.createElement('button');
    alert.type='button';alert.className='pill network-error';alert.textContent='Связь прервалась. Обновить';
    alert.onclick=()=>location.reload();
    ($('dialog[open]') || $('main')).append(alert);
  }finally{busy=false}
}
document.addEventListener('submit',e=>{e.preventDefault();send(e.target,e.submitter)});
document.addEventListener('pointerdown',e=>{
  moved=false;
  if(!e.target.closest('#field') || !$('.zoom') || busy)return;
  const sc=$('.scroll');
  drag=[e.clientX,e.clientY,sc.scrollLeft,sc.scrollTop];
  $('#field').setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove',e=>{
  if(!drag)return;
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
  if(Math.abs(dx)+Math.abs(dy)>6)moved=true;
  if(moved){$('.scroll').scrollLeft=drag[2]-dx;$('.scroll').scrollTop=drag[3]-dy}
});
for(const type of ['pointercancel','pointerup'])document.addEventListener(type,()=>drag=null);
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b?.dataset.open)modal(b.dataset.open);
  if(b?.matches('.close,.closeRules'))b.closest('dialog').close();
  if(b?.id==='zoomBtn')zoom(!$('.zoom'));
  if(b?.id==='soundBtn'){
    muted=!muted;
    try{localStorage.foxMute=muted?'1':'0'}catch{}
    soundIcon();tone([660]);
  }
  if(e.target.closest('#field') && !moved && !$('.win')){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('#field').getScreenCTM().inverse());
    send($('#game'),null,p);
  }
});
document.addEventListener('keydown',e=>{
  if(e.repeat || $('dialog[open]'))return;
  if(e.key==='Escape')zoom(false);
  if(e.target.matches('.focus') && ['Enter',' '].includes(e.key)){
    e.preventDefault();
    const r=e.target.getBBox();
    send($('#game'),null,{x:r.x+r.width/2,y:r.y+r.height/2});
  }else if(e.key===' ' && $('.next') && !e.target.matches('button')){
    e.preventDefault();$('.next').click();
  }
});
soundIcon();
if(portrait.matches)zoom(true);
portrait.addEventListener('change',()=>zoom(portrait.matches));
if($('#result'))modal('result');
