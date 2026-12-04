(() => {
  'use strict';
  const modal=document.getElementById('pp3dModal');
  if(!modal)return;
  const close=document.getElementById('pp3dCloseBtn'), dismiss=document.getElementById('pp3dDismissBtn'), cta=document.getElementById('pp3dCtaBtn');
  const art=document.getElementById('pp3dArt');
  const seenKey='pp_3d_popup_seen_v1', waKey='pp_nov_dic_whatsapp_clicked';
  const read=key=>{try{return sessionStorage.getItem(key)==='1'}catch{return false}};
  const save=key=>{try{sessionStorage.setItem(key,'1')}catch{}};
  let opened=false, clicked=read(waKey), previous=null, timer;
  const start=performance.now();
  const force=new URLSearchParams(location.search).get('preview_popup')==='1';
  const menuOpen=()=>{const m=document.getElementById('mobileMenu');return !!m&&!m.classList.contains('hidden')};
  const videoPlaying=()=>Array.from(document.querySelectorAll('video')).some(v=>!v.paused&&!v.ended);
  function cleanup(){clearInterval(timer);window.removeEventListener('scroll',check)}
  function show(){
    if(!art?.complete||!art.naturalWidth)return;
    if(opened||(!force&&(clicked||read(seenKey)))){cleanup();return}
    if(!force&&(menuOpen()||videoPlaying()||document.hidden))return;
    opened=true;cleanup();if(!force)save(seenKey);
    previous=document.activeElement;modal.hidden=false;modal.setAttribute('aria-hidden','false');document.body.classList.add('pp3d-open');
    close.focus({preventScroll:true});
  }
  function hide(){
    if(modal.hidden)return;
    modal.hidden=true;modal.setAttribute('aria-hidden','true');document.body.classList.remove('pp3d-open');
    if(previous&&previous.focus)previous.focus({preventScroll:true});
  }
  function check(){
    const age=performance.now()-start;
    const max=document.documentElement.scrollHeight-innerHeight;
    if(age>=16000||(age>=10000&&max>0&&scrollY/max>=.4))show();
  }
  close.addEventListener('click',hide);dismiss.addEventListener('click',hide);
  modal.addEventListener('click',e=>{if(e.target===modal)hide()});
  document.addEventListener('keydown',e=>{
    if(modal.hidden)return;
    if(e.key==='Escape'){e.preventDefault();hide()}
    if(e.key==='Tab'){
      const items=[close,cta,dismiss];const i=items.indexOf(document.activeElement);
      if(e.shiftKey&&i<=0){e.preventDefault();dismiss.focus()}
      else if(!e.shiftKey&&(i===-1||i===items.length-1)){e.preventDefault();close.focus()}
    }
  });
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a[data-wa-intent]');
    if(!a)return;
    clicked=true;save(waKey);save(seenKey);cleanup();
    if(a===cta)setTimeout(hide,250);
  },true);
  if(force){if(art?.complete)setTimeout(show,350);else art?.addEventListener('load',()=>setTimeout(show,350),{once:true});return}
  if(!clicked&&!read(seenKey)){timer=setInterval(check,500);window.addEventListener('scroll',check,{passive:true})}
})();
