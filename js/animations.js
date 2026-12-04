// Animations : retour au toucher (petite pulsation) et fiche d'un cours qui grandit depuis la carte touchée.
// Rien ne bouge si le téléphone demande moins d'animations (réglage d'accessibilité).
const MOINS_ANIM = matchMedia("(prefers-reduced-motion: reduce)");
const TOUCHABLE = "button,.dc,.ev,.tl,.annbox,.hwl .tx,.dsr,.btn,a.sq";
let dernierToucher = null, dernierToucherT = 0;

// pulsation : la classe « presse » joue une courte animation sur l'élément touché
addEventListener("pointerdown", e => {
  const el = e.target.closest?.(TOUCHABLE); if(!el) return;
  dernierToucher = el; dernierToucherT = Date.now();
  if(MOINS_ANIM.matches || el.disabled) return;
  el.classList.remove("presse"); void el.offsetWidth; el.classList.add("presse");
}, {passive:true, capture:true});
addEventListener("animationend", e => { if(e.animationName === "presse") e.target.classList.remove("presse"); }, true);

// la fiche part de la carte du cours touchée et s'agrandit jusqu'à sa place (on suit le mouvement des yeux)
function grandirDepuisCarte(){
  const sh = $("sheet"), carte = dernierToucher?.closest?.(".dc,.ev");
  if(MOINS_ANIM.matches || !carte || Date.now() - dernierToucherT > 800 || !sh.animate) return;
  const a = carte.getBoundingClientRect();
  sh.style.transition = "none"; sh.classList.add("open");
  const b = sh.getBoundingClientRect(); if(!b.width || !b.height){ sh.style.transition = ""; return; }
  const dx = (a.left + a.width/2) - (b.left + b.width/2), dy = (a.top + a.height/2) - (b.top + b.height/2);
  sh.animate([
    {translate:`${dx}px ${dy}px`, scale:`${a.width/b.width} ${a.height/b.height}`, opacity:.5, borderRadius:"14px"},
    {translate:"0 0", scale:"1 1", opacity:1}
  ], {duration:260, easing:"cubic-bezier(.2,.8,.2,1)"}).finished.finally(() => { sh.style.transition = ""; });
}
