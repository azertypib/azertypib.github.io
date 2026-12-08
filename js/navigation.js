// Navigation (jours, semaines, aller à un cours mis en évidence) et fiche d'un cours (devoirs, note perso).
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== navigation ======== */
// on ne remonte pas plus loin que la semaine derniere
const minWeek = () => { const m=monday(new Date()); m.setDate(m.getDate()-7); return m; };
// fleches du clavier : un cran sur la bande (jour par jour en vue Jour, semaine par semaine en vue Semaine)
function step(n){ const t=$("dtrack"); if(t) slideTo(+t.style.getPropertyValue("--i")+n); }
// toucher le cartouche semaine = choisir une date precise
function jumpDate(v){ if(!v) return; const d=new Date(v+"T12:00"); week=monday(d); dayIdx=(d.getDay()+6)%7;
  if(dayIdx>5){ week.setDate(week.getDate()+7); dayIdx=0; } if(week<minWeek()) week=minWeek(); render(); }
function goToday(){ vise = null; now=new Date(); const d=startDay(); week=monday(d); dayIdx=(d.getDay()+6)%7;
  if(dayIdx>4){ week.setDate(week.getDate()+7); dayIdx=0; } render(); }
function setView(v){ view=v; store.set("view",v); render(); }
// interrupteur : la pastille glisse d'abord (animation), puis on change de vue
// la pastille prend la largeur et la place du mot actif (Jour est plus court que Semaine)
// PC : ENT va du carré Discussion au carré du groupe, Moodle/Messagerie fait 2 fois sa largeur, calé à gauche (téléphone : tailles au plus juste)
// carré Partager = même largeur que le carré du groupe (dernier carré de l'en-tête), donc aligné dessous
function fitLinks(){ const nav=document.querySelector(".links"), ban=document.querySelector("header .ban"), sq=document.querySelectorAll("header .sq"); if(!nav||!ban||!sq.length) return;
  nav.style.setProperty("--shw", sq[sq.length-1].getBoundingClientRect().width+"px");
  if(sq.length>1) nav.style.setProperty("--hgap", (sq[1].getBoundingClientRect().left - sq[0].getBoundingClientRect().right)+"px");
  if(phone()){ nav.style.removeProperty("--lkw"); nav.style.removeProperty("--entw"); return; }
  const a=sq[0].getBoundingClientRect(), z=sq[sq.length-1].getBoundingClientRect(), w=z.right-a.left; nav.style.setProperty("--entw", w+"px"); nav.style.setProperty("--lkw", 2*w+"px"); }
addEventListener("resize", fitLinks);
function seatSeg(el){ const s=el?.querySelector("span.on"); if(!s) return; el.style.setProperty("--x", s.offsetLeft+"px"); el.style.setProperty("--w", s.offsetWidth+"px"); requestAnimationFrame(()=>el.classList.add("ready")); }
function toggleView(el){ el.classList.toggle("sem"); el.querySelectorAll("span").forEach(s=>s.classList.toggle("on")); seatSeg(el); setTimeout(()=>setView(view==="jour"?"semaine":"jour"), 200); }
// glisser (doigt ou souris) sur la bande Jour ou Semaine : la bande suit le doigt et le voisin apparait peu a peu (--o de 0 a 1).
// Au lacher elle finit de glisser ; on peut enchainer les glisser sans attendre. On ne redessine (recentrage) qu'une fois le doigt au repos.
let swipe=null, swiped=false, recentre=0;
const setO = (P, pos) => P.forEach((p,k)=>p.style.setProperty("--o", Math.max(0, 1-Math.abs(k-pos)).toFixed(3)));
// titre du cartouche mis a jour tout de suite pendant les glisser
function setTitle(s){
  const h=document.querySelector(".ttl h1"), sub=document.querySelector(".ttl div"); if(!h || !s) return;
  const d=new Date(s.w); if(view==="jour") d.setDate(d.getDate()+s.i);
  const l=new Date(s.w); l.setDate(l.getDate()+4);
  h.textContent="Semaine "+isoWeek(s.w);
  sub.textContent = view==="jour" ? fmtD(d,{weekday:"short",day:"numeric",month:"short"}) : fmtD(s.w,{day:"numeric",month:"short"})+" – "+fmtD(l,{day:"numeric",month:"short"});
}
function slideTo(k){
  const t=$("dtrack"); if(!t) return;
  const P=[...t.children], cur=+t.style.getPropertyValue("--i");
  if(k<0 || k>=P.length) k=cur;
  t.classList.remove("drag"); t.style.setProperty("--dx","0px"); t.style.setProperty("--i", k);
  setO(P, k); P.forEach((p,j)=>p.classList.toggle("on", j===k));
  const s=SLOTS[k]; week=new Date(s.w); dayIdx=s.i; setTitle(s);
  const hr=document.querySelector(".tl.hrs");   // cartouche Heures : suit tout de suite la semaine affichée
  if(hr){ hr.querySelector(".st").textContent=hLbl(); hr.querySelector(".num").textContent=hFmt(heuresSemaine(events()).reduce((a,x)=>a+x[1],0)); }
  clearTimeout(recentre); if(String(k)!==t.dataset.i0) recentre=setTimeout(()=>{ if(!swipe) render(); }, 700);
}
function bindSwipe(){
  const v=$("dview"), t=$("dtrack"); if(!v || !t) return;
  const P=[...t.children]; t.dataset.i0=t.style.getPropertyValue("--i");
  const start=(x,y)=>{ clearTimeout(recentre);
    const cur=+t.style.getPropertyValue("--i");
    // si la bande est encore en train de glisser, on repart de la ou elle est (pas de saut)
    const m=new DOMMatrix(getComputedStyle(t).transform), base=m.m41 + (P[cur].offsetLeft - P[0].offsetLeft);
    swipe={x, y, dx:0, base, cur, lock:null, t0:Date.now()}; swiped=false; };
  // renvoie true si le geste est horizontal (alors la page ne defile pas)
  const move=(x,y)=>{ if(!swipe) return false;
    const fx=x-swipe.x, dy=y-swipe.y;
    if(swipe.lock===null){ if(Math.abs(fx)+Math.abs(dy)<6) return false;   // on attend de connaitre la direction
      swipe.lock = Math.abs(fx) > Math.abs(dy);                              // soit on glisse, soit on monte/descend : jamais les deux
      if(swipe.lock){ swiped=true; t.classList.add("drag"); document.documentElement.style.overflow="hidden"; } }
    if(!swipe.lock) return false;
    const {cur}=swipe; let dx=swipe.base+fx; if((cur===0 && dx>0) || (cur===P.length-1 && dx<0)) dx/=3;   // bout de la bande : on freine
    swipe.dx=dx; t.style.setProperty("--dx", dx+"px"); setO(P, cur - dx/(P[0].offsetWidth+12)); return true; };
  const end=()=>{ if(!swipe) return; const {dx,lock,t0,cur,x}=swipe; document.documentElement.style.overflow="";
    if(!lock){ swipe=null; if(String(cur)!==t.dataset.i0) recentre=setTimeout(()=>{ if(!swipe) render(); }, 700); return; }
    const fx=dx-swipe.base, step=P[0].offsetWidth+12; swipe=null;
    const flick=Math.abs(fx)>12 && Math.abs(fx)/Math.max(1,Date.now()-t0)>.3;   // petit coup rapide = on change aussi
    let k=Math.round(cur - dx/step); if(k===cur && flick) k=cur+(fx<0?1:-1);
    slideTo(k); };
  // doigt : evenements tactiles
  v.addEventListener("touchstart", e=>{ if(e.touches.length===1) start(e.touches[0].clientX, e.touches[0].clientY); else swipe=null; }, {passive:true});
  v.addEventListener("touchmove", e=>{ if(swipe && move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, {passive:false});
  v.addEventListener("touchend", end); v.addEventListener("touchcancel", end);
  // souris (PC)
  // capture seulement une fois le glisser commencé : capturer dès l'appui envoyait le clic à la bande, pas au cours (plus de fiche sur PC)
  v.addEventListener("pointerdown", e=>{ if(e.pointerType!=="mouse" || e.button) return; start(e.clientX, e.clientY); });
  v.addEventListener("pointermove", e=>{ if(e.pointerType==="mouse" && move(e.clientX, e.clientY) && !v.hasPointerCapture(e.pointerId)) try{ v.setPointerCapture(e.pointerId); }catch{} });
  v.addEventListener("pointerup", e=>{ if(e.pointerType==="mouse") end(); });
  // toucher le jour (ou la semaine) voisin à moitié visible = y aller, comme les flèches ; ses cours ne s'ouvrent pas tant qu'il n'est pas au centre
  v.addEventListener("click", e=>{ if(swiped){ e.stopPropagation(); e.preventDefault(); swiped=false; return; }
    const p=e.target.closest(".dpanel,.wpanel"); if(!p || p.classList.contains("on")) return;
    e.stopPropagation(); e.preventDefault(); slideTo(P.indexOf(p)); }, true);
}
// iPhone : on empeche le pincement pour zoomer
addEventListener("gesturestart", e=>e.preventDefault());
function setHwTab(t){ hwTab=t; render(); }
let vise = null;   // cours mis en évidence après avoir touché un devoir
function allerA(key){ const e = events().find(x=>x.key===key); if(!e){ toast("Ce cours n'est plus dans l'emploi du temps"); return; }
  week = monday(e.s); dayIdx = (e.s.getDay()+6)%7; vise = key; render();
  scrollTo({top:0, behavior:"smooth"}); }   // écran de base (jour ou semaine en haut), le cours reste encadré sans être centré
function jumpTo(key){ const e=events().find(x=>x.key===key); if(!e) return; week=monday(e.s); dayIdx=(e.s.getDay()+6)%7; render(); openSheet(key); }
async function shareLink(){
  const url=location.href.split("?")[0].split("#")[0];
  if(navigator.share){ try{ await navigator.share({title:"EDT",text:"Notre emploi du temps + devoirs",url}); }catch{} }
  else { await navigator.clipboard?.writeText(url); toast("Lien copié"); }
}

/* ======== fenêtre « Fais-moi voyager » : l'affiche, montrée une seule fois à chacun ======== */
// renvoie true quand c'est réglé (affichée ou déjà vue) ; false = réessayer plus tard (accueil, autre fenêtre ouverte…)
function pubDemande(){
  if(store.get("pubVue") || $("pub").classList.contains("on")) return true;
  if(!tp || cptVue || (ferme && !estCreateur()) || $("app").querySelector(".wel,.pick") || document.querySelector("#inst.on,#maint.on,#warn.on,#ntf.on,.sheet.open")) return false;
  $("pub").classList.add("on"); const im=$("pub").querySelector("img"); im.complete ? pubTaille() : im.onload=pubTaille;
  // « J'ai lu » bloqué 5 s : on prend le temps de lire au lieu de fermer sans regarder
  const b=$("pubok"); let s=5; b.disabled=true; b.textContent=`J'ai lu (${s})`;
  const t=setInterval(()=>{ if(--s>0) b.textContent=`J'ai lu (${s})`; else { clearInterval(t); b.disabled=false; b.textContent="J'ai lu"; } }, 1000);
  return true;
}
// écran peu haut (PC) : l'affiche rétrécit ; la fenêtre se resserre à sa largeur pour garder 20 px tout autour (offset* : mesure non faussée par le bloop)
function pubTaille(){ const D=$("pub").firstElementChild, im=D.querySelector("img"); if(!$("pub").classList.contains("on")) return; D.style.width="";
  for(let i=0;i<3;i++){ const w=im.offsetHeight*im.naturalWidth/im.naturalHeight; if(!im.naturalWidth || w>=im.offsetWidth-1) break; D.style.width=Math.floor(w+40)+"px"; } }
addEventListener("resize", pubTaille);
// rouverte depuis Paramètres : sans attente
function pubVoir(){ closeSheet(); $("pub").classList.add("on"); const b=$("pubok"); b.disabled=false; b.textContent="J'ai lu"; pubTaille(); }
function pubFin(){ $("pub").classList.remove("on"); store.set("pubVue", 1); }
// partage l'image elle-même quand le téléphone sait le faire, sinon le lien
async function pubPartager(){
  try{ const f=new File([await (await fetch($("pub").querySelector("img").src)).blob()], "edt-iut.png", {type:"image/png"});
    if(navigator.canShare?.({files:[f]})){ await navigator.share({files:[f], text:"L'emploi du temps du Génie civil : "+location.href.split("?")[0].split("#")[0]}); return; } }catch(e){ if(e?.name==="AbortError") return; }
  shareLink();
}

/* ======== fiche d'un cours ======== */
// toutes les infos connues sur un cours, en liste "libelle : valeur"
function facts(e){
  const mins = Math.round((e.e-e.s)/6e4), dur = (mins>=60?Math.floor(mins/60)+"h":"")+(mins%60?String(mins%60).padStart(mins>=60?2:1,"0")+(mins<60?" min":""):"");
  const profs = (e.prof||"").split(" / ").filter(Boolean).map(c=>DATA.profs?.[c] ? `${DATA.profs[c]} (${c})` : c).join(", ");
  const rows = [
    ["Date", fmtD(e.s,{weekday:"long",day:"numeric",month:"long"})],
    ["Horaires", `${fmtH(e.s)} – ${fmtH(e.e)} (${dur})`],
    ["Salle", e.room],
    [(e.prof||"").includes("/")?"Enseignants":"Enseignant", profs],
    ["Type", typeLbl(e.type)!==e.type ? `${typeLbl(e.type)} (${e.type})` : e.type],
    ["Groupe", e.group],
    ["Module", [e.code, e.ue].filter(Boolean).join(" · ")],
    ["Séance", e.num ? "n° "+e.num : ""],
  ];
  return rows.filter(r=>r[1]).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
}
function openSheet(key, keep){
  if(vise && key===vise){ vise = null; document.querySelectorAll(".vise").forEach(x=>x.classList.remove("vise")); }   // cours touché : plus en évidence
  const e=events().find(x=>x.key===key); if(!e) return;
  const dejaOuverte = $("sheet").classList.contains("open");
  sheetKey=key; if(!keep) editing=null;
  const l=hwFor(key);
  let h=`<div class="grab"></div>
    <h3 style="${colors(e.code)}">${esc(e.code)} ${e.type?`<span class="badge">${esc(typeLbl(e.type))}</span>`:""}
      ${l.length?(()=>{const ok=l.every(x=>done[x.id]);return `<button class="hwbtn ${ok?"ok":"todo"}" onclick="setCourseDone(${!ok})" aria-label="${ok?"Devoir fait, toucher pour annuler":"Marquer le devoir comme fait"}">${ok?ICO_OK:ICO_X}</button>`;})():""}</h3>
    <div style="font-weight:600;margin-top:2px">${esc(e.name)}</div>
    <dl class="facts">${facts(e)}</dl>
    ${e.memo?`<div class="memo">${esc(e.memo)}</div>`:""}`;
  if(!HW_ON){ h+=`<p class="note">Les devoirs ne sont pas encore activés.</p>`; }
  else{
    h+=`<h4>Devoir${l.length>1?"s":""} <small>visible${l.length>1?"s":""} par ${esc(audLabel(audiences().includes(e.group)?e.group:tp))}</small></h4>`;
    l.forEach(x=>{
      if(editing===x.id){
        h+=`<div class="hwbig"><textarea id="edtx" maxlength="1000">${esc(x.texte)}</textarea>
          <div class="act"><button onclick="editing=null;openSheet(sheetKey,true)">Annuler</button>
          <button class="on" onclick="saveEdit(${x.id})">Enregistrer</button></div></div>`;
      }else{
        h+=`<div class="hwbig"><div class="tx">${esc(x.texte)}</div>
          ${membre() ? `<div class="act"><button onclick="editing=${x.id};openSheet(sheetKey,true)">Modifier</button><button onclick="delHw(${x.id})">Supprimer</button></div>` : ""}</div>`;
      }
    });
    if(editing==="new") h+=`<div class="hwbig"><textarea id="newhw" maxlength="1000" placeholder="Le devoir… (ex : exercices 3 à 5 p. 42)"></textarea>
        <div class="act"><button onclick="editing=null;openSheet(sheetKey,true)">Annuler</button><button class="on" onclick="saveNew()">Enregistrer</button></div></div>`;
    else if(membre()) h+=`<button class="addhw" onclick="if(!canWrite()) return; editing='new';openSheet(sheetKey,true);$('newhw').focus()">+ ${l.length?"Ajouter un autre devoir":"Ajouter un devoir"}</button>`;
  }
  if(membre()) h+=`<h4>Ma note perso <small>visible par toi seul</small></h4><textarea class="mynote" maxlength="1000" ${membre() ? 'placeholder="Ex : ramener le compas…"' : 'readonly placeholder="Mode observateur : crée un compte pour prendre des notes" onclick="canWrite()"'} oninput="saveNote(this.value);grandir(this)" onblur="render()">${esc(notes[key]||"")}</textarea>`;
  $("sheet").innerHTML=h; if(!dejaOuverte) grandirDepuisCarte(); $("sheet").classList.add("open"); $("veil").style.display="block";
  document.querySelectorAll("#sheet textarea.mynote").forEach(grandir);   // note déjà longue : case à la bonne taille dès l'ouverture
}
function closeSheet(){ const wasPanel=annOpen; sheetKey=null; editing=null; annOpen=false; chatOpen=false;  $("sheet").classList.remove("open"); $("veil").style.display="none"; if(wasPanel) render(); }
async function saveNew(){
  const t=$("newhw").value.trim(); if(!t) return;
  const e=events().find(x=>x.key===sheetKey); if(!e) return;
  $("newhw").value=""; await addHw(e,t);
}
async function saveEdit(id){ const t=$("edtx").value.trim(); if(!t) return; editing=null; await patchHw(id,{texte:t},"Devoir modifié"); }
async function delHw(id){ if(!confirm("Supprimer ce devoir pour tout le TP ?")) return; await patchHw(id,{deleted:true},"Devoir supprimé"); }
$("veil").onclick=closeSheet;
// téléphone : glisser vers le bas pour fermer la fiche, depuis la fiche (remontée tout en haut) ou depuis le fond flou
(() => { const sh=$("sheet"), veil=$("veil"); let y0=null, dy=0, t0=0;
  const debut = (e, flou) => { y0 = innerWidth<760 && e.touches.length===1 && (flou || sh.scrollTop<=0) && !e.target.closest("textarea,select") ? e.touches[0].clientY : null; dy=0; t0=Date.now(); };
  sh.addEventListener("touchstart", e=>debut(e, false), {passive:true});
  veil.addEventListener("touchstart", e=>debut(e, true), {passive:true});
  const glisse = e=>{ if(y0===null) return; dy = e.touches[0].clientY-y0;
    if(dy<=0){ y0=null; sh.style.transition=""; sh.style.transform=""; return; }   // vers le haut = on fait défiler la fiche normalement
    if(e.cancelable) e.preventDefault(); sh.style.transition="none"; sh.style.transform=`translateY(${dy}px)`; };
  sh.addEventListener("touchmove", glisse, {passive:false});
  const fin = () => { if(y0===null) return; y0=null; sh.style.transition="";
    if(dy>100 || (dy>40 && Date.now()-t0<250)){ sh.style.transform="translateY(105%)"; closeSheet(); setTimeout(()=>{ sh.style.transform=""; }, 260); }
    else sh.style.transform=""; dy=0; };
  sh.addEventListener("touchend", fin); sh.addEventListener("touchcancel", fin);
  veil.addEventListener("touchmove", e=>{ if(e.cancelable) e.preventDefault(); glisse(e); }, {passive:false});   // le fond ne fait jamais défiler la page
  veil.addEventListener("touchend", fin); veil.addEventListener("touchcancel", fin);
})();
// fenêtres posées devant l'écran (affiche, avis, alerte, installation) : on contrôle la fenêtre, jamais la page floue derrière.
// Glisser vers le bas n'importe où (fenêtre ou fond flou) ou toucher le fond = fermer ; l'affiche reste fermée pendant son décompte de 5 s.
(() => {
  const fermer = id => id==="pub" ? pubFin() : $(id).classList.remove("on");
  const bloque = id => id==="pub" && $("pubok").disabled;
  ["pub","maint","warn","inst"].forEach(id => { const o=$(id), box=o.firstElementChild; let y0=null, dy=0, t0=0;
    // à chaque ouverture, on efface les traces d'un glisser précédent (sinon plus de boum)
    new MutationObserver(()=>{ if(o.classList.contains("on")) box.style.animation=box.style.transition=box.style.transform=box.style.opacity=""; }).observe(o, {attributes:true, attributeFilter:["class"]});
    o.addEventListener("click", e=>{ if(e.target===o && !bloque(id)) fermer(id); });
    o.addEventListener("touchstart", e=>{ y0 = e.touches.length===1 ? e.touches[0].clientY : null; dy=0; t0=Date.now(); }, {passive:true});
    o.addEventListener("touchmove", e=>{ if(e.cancelable) e.preventDefault(); if(y0===null) return;   // le fond ne défile jamais
      dy=Math.max(0, e.touches[0].clientY-y0); box.style.animation="none"; box.style.transition="none"; box.style.transform=`translateY(${bloque(id) ? dy/4 : dy}px)`; }, {passive:false});
    const fin = () => { if(y0===null) return; y0=null; box.style.transition="transform .25s ease-out, opacity .25s";
      if(!bloque(id) && (dy>100 || (dy>40 && Date.now()-t0<250))){ box.style.transform="translateY(60vh)"; box.style.opacity="0";
        setTimeout(()=>{ fermer(id); box.style.animation=box.style.transition=box.style.transform=box.style.opacity=""; }, 250); }
      else box.style.transform=""; dy=0; };
    o.addEventListener("touchend", fin); o.addEventListener("touchcancel", fin);
  });
})();
