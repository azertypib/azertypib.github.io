// Actualiser (tirer vers le bas), avis « modifications en cours », site fermé, rappel d'installation sur l'écran d'accueil.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== tirer vers le bas (tout en haut de la page) = actualiser, sans redemander le code ; doigt ou souris ======== */
async function actualiser(){
  if(!sheetKey && !annOpen) goToday(); else vise = null;   // actualiser = retour à aujourd'hui, sans cours mis en évidence
  const p = $("ptr"); p.classList.add("spin"); p.style.transform = "translate(-50%,14px)"; p.style.opacity = 1;
  await Promise.allSettled([loadData(), loadHw(), loadAnn(), loadFb(), loadChat(), loadSupport(), loadEtat(), cptTirer()]);
  setTimeout(()=>{ p.classList.remove("spin","go"); p.style.transform = ""; p.style.opacity = 0; toast("À jour"); }, 400);
}
(function(){
  const p = document.createElement("div"); p.id = "ptr"; p.className = "ptr";
  p.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/></svg>`;
  document.body.appendChild(p);
  let y0 = null, x0 = 0, d = 0;
  const peut = t => scrollY<=0 && !cptVue && !$("sheet").classList.contains("open") && !t.closest("input,textarea,select,button,a,.sheet,.links");
  const start = (x,y,t) => { y0 = peut(t) ? y : null; x0 = x; d = 0; };
  const move = (x,y) => { if(y0===null) return; d = y-y0;
    if(Math.abs(x-x0) > Math.max(12, d)){ y0 = null; p.style.opacity = 0; return; }   // geste horizontal = changer de jour, pas actualiser
    const q = Math.max(0, Math.min(d/2, 80)); p.style.transform = `translate(-50%,${q-46}px) rotate(${q*4}deg)`; p.style.opacity = Math.min(1, q/50); p.classList.toggle("go", q>=60); };
  const end = () => { if(y0===null) return; y0 = null; if(d/2>=60) actualiser(); else { p.style.transform = ""; p.style.opacity = 0; } };
  addEventListener("touchstart", e=>{ if(e.touches.length===1) start(e.touches[0].clientX, e.touches[0].clientY, e.target); else y0 = null; }, {passive:true});
  addEventListener("touchmove", e=>move(e.touches[0].clientX, e.touches[0].clientY), {passive:true});
  addEventListener("touchend", end); addEventListener("touchcancel", end);
  addEventListener("pointerdown", e=>{ if(e.pointerType==="mouse" && !e.button) start(e.clientX, e.clientY, e.target); });
  addEventListener("pointermove", e=>{ if(e.pointerType==="mouse" && y0!==null){ move(e.clientX, e.clientY); if(d>8) e.preventDefault(); } });
  addEventListener("pointerup", e=>{ if(e.pointerType==="mouse") end(); });
})();

/* ======== avis « modifications en cours » et fermeture du site : interrupteurs de la page perso (table etat), jamais automatiques ======== */
// avis : ne bloque rien, montré une fois quand il s'allume et une fois quand il s'éteint ; fermé : écran « Application fermée », plus rien ne marche (le serveur refuse aussi)
let maint = false, ferme = store.get("ferme", false);
function canWrite(){ if(ferme && !estCreateur()){ toast("L'application est fermée pour le moment"); return false; } if(!membre()){ toast(OBS_MSG); return false; } return true; }
function showMaint(on){ $("mainth").textContent = on ? "Modifications en cours" : "Modifications terminées";
  $("maintp").textContent = on ? "Le créateur est en train d'améliorer l'appli. Si quelque chose bug ou s'affiche bizarrement, pas d'inquiétude : c'est temporaire. Tu peux continuer à tout utiliser normalement." : "L'appli est à jour. Merci de ta patience !";
  $("maint").classList.add("on"); }
async function loadEtat(){
  try{ const r = await fetch(`${SUPA_URL}/rest/v1/etat?select=maintenance,depuis,ferme&id=eq.1`, {headers:hdr()}); if(!r.ok) return;
    const [e] = await r.json(); if(!e) return;
    if(!!e.ferme !== ferme){ ferme = !!e.ferme; store.set("ferme", ferme); $("app").dataset.cv = ""; render(); }
    maint = !!e.maintenance;
    if(maint && store.get("maintVu")!==e.depuis){ store.set("maintVu", e.depuis); showMaint(true); }
    else if(!maint && store.get("maintVu") && store.get("maintFin")!==store.get("maintVu")){ store.set("maintFin", store.get("maintVu")); showMaint(false); }
  }catch{}
}
setInterval(()=>{ if(!document.hidden) loadEtat(); }, 60000);
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) loadEtat(); });
/* ======== rappel : appli ouverte dans Safari / Chrome (barres du navigateur visibles) au lieu de l'icône de l'écran d'accueil ======== */
// une fois par jour au plus, seulement sur téléphone ; installée en plein écran = jamais
(function(){
  const installee = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if(installee || !matchMedia("(pointer:coarse)").matches || innerWidth >= 760 || window.top !== window) return;
  const jour = ymd(new Date()); if(store.get("instVu") === jour) return;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  $("instp").innerHTML = `Tu utilises l'emploi du temps dans ${ios ? "Safari" : "ton navigateur"}, avec la barre d'adresse et les onglets. Pour l'avoir en vraie appli, en plein écran :</p><ol>${ios
    ? "<li>touche <b>Partager</b> (le carré avec la flèche) ;</li><li>choisis <b>Sur l'écran d'accueil</b> et laisse <b>Ouvrir en tant qu'app web</b> activé ;</li><li>ouvre ensuite l'appli avec l'icône <b>EDT</b>, plus depuis Safari.</li>"
    : "<li>touche le menu (les trois points) ;</li><li>choisis <b>Installer l'application</b> ou <b>Ajouter à l'écran d'accueil</b> ;</li><li>ouvre ensuite l'appli avec l'icône <b>EDT</b>.</li>"}</ol><p>Tu as déjà l'icône mais tu vois encore les barres ? Supprime-la et refais ces étapes.`;
  setTimeout(()=>{ if(!$("maint").classList.contains("on")){ store.set("instVu", jour); $("inst").classList.add("on"); } }, 1800);
})();
