// Démarrage : écouteurs, mises à jour régulières, premier affichage. Chargé en dernier.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== demarrage ======== */
addEventListener("keydown",e=>{ if(["TEXTAREA","INPUT","SELECT"].includes(e.target.tagName)) return; if(e.key==="ArrowLeft") step(-1); if(e.key==="ArrowRight") step(1); if(e.key==="Escape") closeSheet(); });
document.addEventListener("visibilitychange",()=>{ if(!document.hidden && vise && !sheetKey && !annOpen) goToday();   // retour sur l'appli : on revient à aujourd'hui
  if(!document.hidden){ loadData(); loadHw(); loadAnn(); loadFb(); loadChat(); loadSupport(); } });
setInterval(()=>{ if(!sheetKey && !annOpen) render(); }, 60000);
// appli rouverte un autre jour (iPhone : elle ne se recharge pas toute seule) : on revient sur aujourd'hui
let openDay = ymd(startDay());   // change aussi à 18h
document.addEventListener("visibilitychange", ()=>{ if(document.hidden || ymd(startDay())===openDay) return; openDay = ymd(startDay()); if(!sheetKey && !annOpen) goToday(); });
setInterval(()=>{ if(!document.hidden){ loadHw(); loadAnn(); loadFb(); loadChat(); loadSupport(); } }, 90000);
// premier affichage et premiers chargements
const uneFois = fn => { let p = null; return (...a) => p || (p = fn(...a).finally(()=>{ p = null; })); };
loadData = uneFois(loadData); loadHw = uneFois(loadHw); loadAnn = uneFois(loadAnn); loadFb = uneFois(loadFb); loadChat = uneFois(loadChat); loadSupport = uneFois(loadSupport); loadEtat = uneFois(loadEtat);
setTimeout(()=>document.documentElement.classList.add("calme"), 1500);   // les apparitions animées ne jouent qu'à l'ouverture, pas à chaque redessin
render(); loadData(); loadHw(); loadAnn(); loadFb(); loadChat(); loadSupport(); loadEtat(); createurMaj();
{ let n = 0; const t = setInterval(()=>{ if(++n > 24 || notifDemande()) clearInterval(t); }, 5000); setTimeout(notifDemande, 3000); }
// l'affiche arrive 1,5 s après l'ouverture (on la voit apparaître), avant la question des notifications (3 s)
{ let n = 0; const t = setInterval(()=>{ if(++n > 60 || pubDemande()) clearInterval(t); }, 5000); setTimeout(()=>{ if(pubDemande()) clearInterval(t); }, 1500); }
