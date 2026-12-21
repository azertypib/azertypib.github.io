// Affichage : en-tête, vue Jour, vue Semaine, cartouches Devoirs / Évaluations / Heures, compte à rebours des vacances.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== rendu ======== */
function render(){
  now = new Date();
  const app = $("app");
  if(ferme && !estCreateur()){ app.dataset.cv = ""; app.innerHTML = `<div class="pick"><img src="icon.png" width="72" style="border-radius:16px" alt=""><h1>Application fermée</h1><p>L'emploi du temps n'est pas disponible pour le moment. Reviens un peu plus tard.</p></div>`; return; }
  // compte : appareil connecté mais appli rouverte = code ; jamais choisi = accueil (créer / se connecter / sans compte)
  if(cpt && !cptOuvert() && !["connexion","inscription","bloque","accueil"].includes(cptVue)) cptVue = "verrou";
  if(!cpt && !store.get("sansCompte") && !cptVue) cptVue = "accueil";
  const vueCpt = () => { if(app.dataset.cv===cptVue) return; app.dataset.cv = cptVue; renderCpt(); };   // pas de redessin pendant la saisie
  if(cptVue) return vueCpt();
  // charte : avec compte = signée une fois par compte (suit le compte sur tous les appareils) ; sans compte = une fois par appareil
  if(cpt ? !store.get("charteCpt") : !store.get("obsVu")){ app.dataset.cv = ""; return renderWelcome(); }
  app.dataset.cv = "";
  if(!RAW){ app.innerHTML = `<div class="skel" aria-busy="true" aria-label="Chargement"><div class="r"><i style="flex:1"></i><i class="q"></i><i class="q"></i><i class="q"></i></div><div class="r"><i style="flex:1"></i><i style="width:140px"></i></div><i class="b"></i><div class="r"><i style="flex:1"></i><i style="flex:1"></i><i style="flex:1"></i></div></div>`; return; }
  if(!annee || pickYear) return renderYear();
  if(!DATA) return renderYear("L'emploi du temps de cette année n'est pas encore disponible.");
  if(!tp || !DATA.events[tp] || pickStep){ renderPick(); return; }
  track(false);   // une fois par jour et par appareil, TP connu

  const all = events(); ALLEV = all;
  const end = new Date(week); end.setDate(end.getDate()+7);
  const wk = all.filter(e=>e.s>=week && e.s<end);
  const nDays = wk.some(e=>e.s.getDay()===6) ? 6 : 5;
  const last = new Date(week); last.setDate(last.getDate()+nDays-1);

  // ligne du haut = fonctionnalites ; ligne 2 = cartouche semaine (choix de date) a gauche, Jour/Semaine a droite
  const curD = new Date(week); if(view==="jour") curD.setDate(curD.getDate()+Math.min(dayIdx,nDays-1));
  const sub = view==="jour" ? fmtD(curD,{weekday:"short",day:"numeric",month:"short"})
                            : fmtD(week,{day:"numeric",month:"short"})+" – "+fmtD(last,{day:"numeric",month:"short"});
  let h = `<header>
      <div class="ban"><img class="lg" src="icon.png?l" alt="EDT"><div class="bars pc"><i></i><i></i><i></i></div>
        <div class="tel"><b>IUT</b><span>La Rochelle</span></div>
        <div class="pc bt"><b>EDT</b><span>· Emploi du temps · IUT La Rochelle</span></div><em class="pc">Génie civil · ${esc(YEAR_NOM[PROMO]||PROMO)}</em></div>
      ${HW_ON?`<span class="sq vide" aria-hidden="true"></span>`:""}
      ${HW_ON?`<button class="sq" onclick="openFeedback()" aria-label="Messages au créateur">${ICON_MSG}${retNew()?`<span class="cnt">${retNew()}</span>`:""}</button>`:""}
      <button class="sq" onclick="openParams()" aria-label="Paramètres">${ICON_GEAR}</button>
      ${HW_ON?`<button class="sq" onclick="openChat()" aria-label="Annonces et discussion">${ICON_CHAT}${chatBadges()}</button>`:""}
      <button class="sq${carre(tp)[0].length>2?" long":""}" onclick="startPick()" aria-label="Changer de groupe">${esc(carre(tp)[0])}<small>${esc(carre(tp)[1])}</small></button>
    </header>
    <div class="bar">
      <button class="btn nav" onclick="step(-1)" aria-label="Précédent">${ICON_PREV}</button>
      <label class="ttl" title="Choisir une date"><h1>Semaine ${isoWeek(week)}</h1><div>${sub}</div>
        <input type="date" aria-label="Choisir une date" value="${ymd(curD)}" min="${ymd(minWeek())}" onclick="try{this.showPicker()}catch{}" onchange="jumpDate(this.value)"></label>
      <button class="btn nav" onclick="step(1)" aria-label="Suivant">${ICON_NEXT}</button>
      <button class="seg ${view==="semaine"?"sem":""}" onclick="toggleView(this)" role="switch" aria-checked="${view==="semaine"}" aria-label="Vue Jour ou Semaine"><span class="${view==="jour"?"on":""}">Jour</span><span class="${view==="semaine"?"on":""}">Semaine</span></button>
    </div>`;

  h += view==="semaine" ? renderWeek(all) : renderDay(all);
  h += chronoBande();   // chrono des vacances : entre l'emploi du temps et les liens
  // liens de l'université sous l'emploi du temps (téléphone : collés au bas de l'écran, voir fitH)
  h += `<nav class="links" aria-label="Liens de l'université"><div class="lk"><a href="${LINKS.moodle}" target="_blank" rel="noopener">Moodle</a><a href="${LINKS.mail}" target="_blank" rel="noopener">Messagerie</a></div><a class="ent" href="${LINKS.ent}" target="_blank" rel="noopener">ENT</a><button class="shr" onclick="shareLink()" aria-label="Partager l'appli">${ICON_SHARE}</button></nav>`;
  h += renderTiles(all);
  h += `<footer><span>${DATA.updated?"Emploi du temps vérifié le "+fmtD(new Date(DATA.updated),{day:"numeric",month:"short"})+" à "+fmtH(new Date(DATA.updated)):""}</span>
</footer>`;
  app.innerHTML = h; bindSwipe(); seatSeg(document.querySelector(".seg")); fitLinks();
  // telephone : on mesure ou commence la bande puis on redessine une fois pour qu'elle finisse pile en bas de l'ecran
  const tr=$("dtrack");
  if(tr && phone() && !render.fit){ const t=Math.round(tr.getBoundingClientRect().top+scrollY);
    if(Math.abs(t-fitTop)>2){ fitTop=t; render.fit=1; render(); render.fit=0; } }
}

// la bande contient la semaine precedente (si permise), la courante et la suivante
function weekSpan(all, w){ const e=new Date(w); e.setDate(e.getDate()+7); const wk=all.filter(x=>x.s>=w && x.s<e); return {w, wk, n: wk.some(x=>x.s.getDay()===6)?6:5}; }
function nearWeeks(all){ const out=[]; for(const k of [-1,0,1]){ const w=new Date(week); w.setDate(w.getDate()+7*k); if(w>=minWeek()) out.push(weekSpan(all,w)); } return out; }
let SLOTS=[], fitTop=170, dayFit=0;
const phone = () => innerWidth < 760;
const fitH = () => Math.max(320, innerHeight - fitTop - 14 - 52 - (chrono() ? 56 : 0));   // petite marge en bas (+ barre de l'iPhone) + bandeau de liens (42 + 10)

function renderWeek(all){
  const W=nearWeeks(all);
  // chaque semaine a sa propre échelle (8h-18h, ou plus si un cours dépasse cette semaine-là) dans la même hauteur
  const grille = x => { let h0=8, h1=18;
    x.wk.forEach(e=>{ h0=Math.min(h0,e.s.getHours()); h1=Math.max(h1,Math.ceil(e.e.getHours()+e.e.getMinutes()/60)); });
    const H = (phone() ? Math.max(360, fitH()-52) : 520)/(h1-h0);   // hauteur totale fixe (PC : 520 px comme le cartouche Jour) ; une semaine jusqu'à 20h a des heures plus serrées
    return weekGrid(x.w,x.wk,x.n,h0,h1,H); };
  SLOTS=W.map(x=>({w:x.w, i:dayIdx}));
  const ci=W.findIndex(x=>+x.w===+week);
  return `<div class="dview wview" id="dview"><div class="dtrack" id="dtrack" style="--i:${ci}">`
    + W.map((x,k)=>`<div class="wpanel ${k===ci?"on":""}" style="--o:${k===ci?1:0}">${grille(x)}</div>`).join("") + `</div></div>`;
}
function weekGrid(week, wk, nDays, h0, h1, H){
  const top=d=>((d.getHours()+d.getMinutes()/60)-h0)*H;
  let h=`<div class="grid" style="--days:${nDays};--hour:${H}px"><div class="corner"></div>`;
  for(let i=0;i<nDays;i++){ const d=new Date(week); d.setDate(d.getDate()+i);
    h+=`<div class="dh ${sameDay(d,now)?"today":""}"><b>${DAYS[i].slice(0,3)}</b><span>${d.getDate()}</span></div>`; }
  h+=`<div class="times" style="height:${(h1-h0)*H}px">`;
  for(let x=h0+1;x<h1;x++) h+=`<div style="top:${(x-h0)*H}px">${x}h</div>`;
  h+=`</div>`;
  for(let i=0;i<nDays;i++){
    const d=new Date(week); d.setDate(d.getDate()+i);
    h+=`<div class="col ${dayDone(d)?"done":""}" style="height:${(h1-h0)*H}px">`;
    wk.filter(e=>sameDay(e.s,d)).forEach(e=>{
      const y=top(e.s), hg=top(e.e)-y-2;
      h+=`<div class="ev ${e.type==="DS"?"exam":""}${e.e<=now?" past":""}${e.key===vise?" vise":""}" style="top:${y+1}px;height:${hg}px;${colors(e.code)}" onclick="openSheet(${jsq(e.key)})">
        ${hg>48?`<div class="tm">${fmtH(e.s)}<span class="te"> – ${fmtH(e.e)}</span></div>`:""}<div class="t">${esc(e.code)}</div><div class="r">${esc((e.room||"").split(/[,/]/)[0].trim())}</div>
        ${hg>70?`<div class="x">${esc(typeLbl(e.type))}${e.prof?" · "+esc(e.prof):""}</div>`:""}
        ${noteBadge(e.key)}${hwBadge(e.key)}</div>`;
    });
    if(sameDay(d,now)&&now.getHours()>=Math.max(h0,8)&&now.getHours()<Math.min(h1,18)) h+=`<div class="now" style="top:${top(now)}px"></div>`;
    h+=`</div>`;
  }
  if(wk.length) return h+`</div>`;
  const fin=new Date(week); fin.setDate(fin.getDate()+7);
  return `<div class="wvide">${h}</div>${vide(week, fin, "Pas de cours cette semaine")}</div>`;
}

function renderDay(all){
  const W=nearWeeks(all); SLOTS=[]; let ci=0, h="";
  dayFit = phone() ? fitH() : 0;
  // meme cadre pour tous les jours : hauteur fixe (telephone = jusqu'en bas de l'ecran, PC = 520 px pour tout le monde)
  // même échelle 8h-12h15 et 13h45-18h (B px chacun) ; la pause de midi (L px) est plus serrée ; cadre de même hauteur
  const Hc = dayFit ? Math.max(300, dayFit-60) : 520, L=32, B=(Hc-L)/2;
  W.forEach(x=>{ const cw=+x.w===+week; if(cw && dayIdx>=x.n) dayIdx=x.n-1;
    for(let i=0;i<x.n;i++){ const d=new Date(x.w); d.setDate(d.getDate()+i); const on=cw && i===dayIdx;
      if(on) ci=SLOTS.length; SLOTS.push({w:x.w, i});
      const de=x.wk.filter(e=>sameDay(e.s,d)).sort((a,b)=>a.s-b.s);
      const rc = recapSoir() && sameDay(d, new Date());
      h+=`<div class="dpanel ${on?"on":""} ${dayDone(d)&&!rc?"done":""}" style="--o:${on?1:0}"><h3>${DAYS[i]} ${d.getDate()}${rc?`<button class="rcj" onclick="finRecap()">Revoir les cours</button>`:""}</h3>${rc ? recap(all, d, Hc) : dayList(d, de, Hc, B, L)}</div>`; } });
  return `<div class="dview" id="dview"><div class="dtrack" id="dtrack" style="--i:${ci}">${h}</div></div>`;
}
// jour ou semaine sans cours : les 3 barres du logo + la reprise (prochain cours connu) ; « Bonnes vacances » pendant les vacances scolaires
// vacances scolaires zone A (académie de Poitiers) : [premier jour sans cours, jour de la reprise]
const VACANCES = [["2026-10-17","2026-11-02","Toussaint","feuilles"],["2026-12-19","2027-01-04","de Noël","flocons"],["2027-02-13","2027-03-01","d'hiver","neige"],["2027-04-10","2027-04-26","de Pâques","oeufs"]];
let ALLEV = [];
const LOGO3 = '<svg viewBox="0 0 86 70" aria-hidden="true"><rect x="6" y="26" width="18" height="40" rx="5" fill="#2e86d4"/><rect x="34" y="6" width="18" height="60" rx="5" fill="#12808a"/><rect x="62" y="18" width="18" height="48" rx="5" fill="#2fbf6a"/></svg>';
// la bande : chrono jusqu'au vendredi 18h avant les vacances ; pendant les vacances, rien, sauf les 7 derniers jours : « La reprise approche »
function chrono(){
  const n = new Date();
  for(const [a,b,nom,deco] of VACANCES){
    const fin = new Date(a+"T00:00"); fin.setDate(fin.getDate()-1); fin.setHours(18,0,0,0);   // vendredi 18h
    const rep = new Date(b+"T00:00");
    if(n < fin) return {nom, deco, fin, rep};
    if(n < rep){
      // l'heure de la reprise = premier cours connu de la semaine de reprise, sinon lundi 8h
      const pc = ALLEV.reduce((m,e) => e.s>=rep && (!m || e.s<m.s) ? e : m, null);
      const r = pc && pc.s - rep < 5*864e5 ? pc.s : new Date(b+"T08:00");
      return r - n <= 7*864e5 ? {reprise:true, nom, deco:"reveil", fin:r, rep} : {vac:true, nom, deco, fin:r, rep};   // vacances : la bande reste
    }
  }
  return null;   // shortcut: pas de dates après avril 2027 ; ajouter les vacances suivantes dans VACANCES
}
const p2 = x => String(x).padStart(2,"0");
const reste = (ms, sec) => { ms = Math.max(0, ms); const j = Math.floor(ms/864e5), hh = Math.floor(ms/36e5)%24, mm = Math.floor(ms/6e4)%60, ss = Math.floor(ms/1e3)%60;
  return (j ? j+"<em>j</em>" : "") + p2(hh)+"<em>h</em>"+p2(mm)+"<em>min</em>" + (sec ? p2(ss)+"<em>s</em>" : ""); };
const quand = d => fmtD(d,{weekday:"long",day:"numeric",month:"short"});
function chronoIn(){
  const c = chrono(); if(!c) return "";
  const BAR = '<div class="bars"><i></i><i></i><i></i></div>';
  if(c.vac) return `${BAR}<div class="lbl"><b>Vacances ${c.nom}</b><small>reprise ${quand(c.fin)}</small></div><div class="t">C'est maintenant</div>`;
  if(c.reprise) return `${BAR}<div class="lbl"><b>La reprise approche</b><small>${quand(c.fin)} à ${fmtH(c.fin)}</small></div><div class="t">${reste(c.fin - new Date(), true)}</div>`;
  const dernier = sameDay(c.fin, new Date());
  return `${BAR}<div class="lbl"><b>${dernier ? "Dernier jour avant les vacances" : "Vacances "+c.nom}</b><small>${dernier ? "fin des cours à 18h" : quand(c.fin)+" à 18h"}</small></div>
    <div class="t">${reste(c.fin - new Date(), true)}</div>`;
}
// décor de la bande : formes blanches très transparentes, derrière le texte, tirées au hasard une fois par ouverture
const FORME = {
  flocons: '<svg viewBox="-10 -10 20 20"><g stroke="#fff" stroke-width="1.3" stroke-linecap="round" fill="none">' + [0,60,120,180,240,300].map(k=>`<path transform="rotate(${k})" d="M0 0V-9M0-5.5l-2.6-2.4M0-5.5l2.6-2.4M0-2.6l-1.6-1.5M0-2.6l1.6-1.5"/>`).join("") + '</g></svg>',
  feuilles: '<svg viewBox="0 0 20 24"><path d="M10 1C3 6 2 14 10 22C18 14 17 6 10 1Z" fill="#fff"/><path d="M10 4V23M10 9L6.5 6.5M10 9L13.5 6.5M10 13.5L5.5 10.5M10 13.5L14.5 10.5M10 18L6.5 15.5M10 18L13.5 15.5" stroke="#0d2a47" stroke-width="1.1" stroke-linecap="round" opacity=".55"/></svg>',
  oeufs: '<svg viewBox="0 0 20 26"><path d="M10 1C4 1 1 10 1 16C1 22 5 25 10 25C15 25 19 22 19 16C19 10 16 1 10 1Z" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M2 14L5.5 11L9 14L12.5 11L16 14L18.5 12" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><circle cx="7" cy="19.5" r="1.3" fill="#fff"/><circle cx="13" cy="19.5" r="1.3" fill="#fff"/></svg>',
  grain: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff"/></svg>',
  reveil: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 5.5l3-2.5M20 5.5l-3-2.5M7.5 19.5L6 21.5M16.5 19.5l1.5 2"/></svg>',
};
const hasard = (a, b) => a + Math.random()*(b-a);
const tombent = (forme, n, taille, op) => Array.from({length:n}, () => { const t = hasard(...taille).toFixed(1);
  return `<i style="left:${hasard(-2,98).toFixed(1)}%;width:${t}px;height:${(forme==="oeufs"?t*1.3:t)}px;opacity:${hasard(...op).toFixed(2)};animation-duration:${hasard(7,14).toFixed(1)}s;animation-delay:-${hasard(0,14).toFixed(1)}s;--dx:${hasard(-14,14).toFixed(0)}px;--rot:${hasard(-200,200).toFixed(0)}deg;--y0:${hasard(4,40).toFixed(0)}px">${FORME[forme]}</i>`; }).join("");
const DECOR = {};
function decor(k){
  if(!DECOR[k]) DECOR[k] = '<div class="noel" aria-hidden="true"><div class="flocons">' + (
    k==="neige" ? Array.from({length:26}, () => { const t = hasard(2.5,5).toFixed(1); return `<i class="vent" style="left:${hasard(0,130).toFixed(0)}%;width:${t}px;height:${t}px;opacity:${hasard(.18,.4).toFixed(2)};animation-duration:${hasard(2.2,4).toFixed(1)}s;animation-delay:-${hasard(0,4).toFixed(1)}s;--y0:${hasard(4,40).toFixed(0)}px">${FORME.grain}</i>`; }).join("") + tombent("flocons", 4, [8,12], [.12,.22])
    : k==="reveil" ? `<i class="tic" style="right:38%;width:30px;height:30px;opacity:.16">${FORME.reveil}</i>`
    : tombent(k, k==="oeufs" ? 10 : 12, k==="oeufs" ? [8,12] : [7,15], [.14,.32])
  ) + '</div></div>';
  return DECOR[k];
}
const chronoBande = () => { const c = chrono(); return c ? `<div class="chrono" id="chrono" role="timer" aria-label="${c.vac ? "Vacances en cours" : c.reprise ? "Compte à rebours jusqu'à la reprise des cours" : "Compte à rebours jusqu'aux vacances"}">${decor(c.deco)}<div class="ci" id="chronoci">${chronoIn()}</div></div>` : ""; };
// chaque seconde : le texte du chrono (et l'encart de reprise) ; si l'état change (18h passé, reprise qui approche), on redessine tout
const cleChrono = () => { const c = chrono(); return c ? (c.vac ? "c" : c.reprise ? "r" : "v") + c.nom : "-"; };
let chronoCle = cleChrono();
setInterval(()=>{ if(document.hidden) return; const k = cleChrono(); if(k !== chronoCle){ chronoCle = k; render(); return; }
  const b = $("chronoci"); if(b) b.innerHTML = chronoIn();
  const c = chrono(); if(c?.reprise) document.querySelectorAll(".repct").forEach(e => e.innerHTML = reste(c.fin - new Date(), false)); }, 1000);   // 18h passé : on redessine sans la bande
function vide(d, fin, titre){
  const vac = VACANCES.find(([a,b]) => d >= new Date(a+"T00:00") && d < new Date(b+"T00:00"));
  const nx = ALLEV.reduce((m,e) => e.s>=fin && (!m || e.s<m.s) ? e : m, null);
  const r = nx ? `Reprise ${fmtD(nx.s,{weekday:"long",day:"numeric",month:"short"})} à ${fmtH(nx.s)}` : vac ? "Reprise " + fmtD(new Date(vac[1]+"T00:00"),{weekday:"long",day:"numeric",month:"short"}) : "Pas encore publié par l'IUT";
  const c = vac && chrono(), enc = c?.reprise ? `<div class="repenc"><span class="rv">${FORME.reveil.replace('stroke="#fff"','stroke="currentColor"')}</span><div><b>La reprise approche</b><small>${quand(c.fin)} à ${fmtH(c.fin)}</small></div><div class="t2 repct">${reste(c.fin - new Date(), false)}</div></div>` : "";
  return `<div class="vide">${LOGO3}<b>${vac?"Bonnes vacances":titre}</b><span>${r}</span>${enc}</div>`;
}
// echelle universelle : 8h-12h15 = B px, 12h15-13h45 = L px (midi tasse), 13h45-18h = B px (symetrique du matin)
const dayY = (t, B, L) => { const m=t.getHours()*60+t.getMinutes();
  return m<=735 ? Math.max(0,(m-480)/255*B) : m<=825 ? B+(m-735)/90*L : B+L+(m-825)/255*B; };
// 8h-18h sur Hc px ; le trou entre deux cours, pris entre 12h et 14h, est serré à L px (s'il fait 30 min ou plus) ; sans trou à midi, rien n'est serré
function echelle(de, Hc, L){
  const m=t=>t.getHours()*60+t.getMinutes(); let a=0, b=0;
  for(let i=1;i<de.length;i++){
    const g0=Math.max(720, ...de.slice(0,i).map(e=>m(e.e))), g1=Math.min(840, m(de[i].s));
    if(g1-g0>=30 && g1-g0>b-a){ a=g0; b=g1; } }
  if(b-a<30){ a=b=735; L=0; }
  // journée plus longue que 8h-18h (fin à 20h, début à 7h) : même hauteur Hc, échelle resserrée
  const S=Math.min(480, m(de[0].s)), E=Math.max(1080, ...de.map(e=>m(e.e))), k=(Hc-L)/(E-S-(b-a));
  return t=>{ const x=m(t); return x<=a ? Math.max(0,(x-S)*k) : x<=b ? (a-S)*k + (x-a)/(b-a)*L : (a-S)*k + L + (x-b)*k; };
}
function dayList(d, de, Hc, B, L){
  if(!de.length){ const fin=new Date(d); fin.setDate(fin.getDate()+1); return `<div class="dbody" style="height:${Hc}px">${vide(d, fin, sameDay(d,now)?"Pas de cours aujourd'hui":"Pas de cours ce jour-là")}</div>`; }
  const Y=echelle(de,Hc,L), mins=t=>t.getHours()*60+t.getMinutes();
  const H=Math.max(Hc, ...de.map(e=>Y(e.e)));
  let full="", sum="", prev=null;
  if(mins(de[0].s)>=520) full+=`<div class="brk lead" style="top:0;height:${Y(de[0].s)}px"><span>Début des cours à ${fmtH(de[0].s)}</span><i></i></div>`;
  // écart entre deux cours : "brk" = vraie pause (horaires affichés), "recre" = 15-25 min (petit trait, écart serré pour ne pas ressembler à midi)
  const kind=(a,b)=>{ const g=(b-a)/6e4, px=Y(b)-Y(a); return g>25 && (px>=34 || px>=L) ? "brk" : g>=15 ? "recre" : ""; };
  // chaque carte commence 2 px sous son heure et finit 2 px au-dessus : même distance (5 px) entre un trait de pause et les cartes au-dessus et au-dessous
  de.forEach((e,i)=>{
    if(prev){ const k=kind(prev,e.s), y1=Y(prev), px=Y(e.s)-y1;
      if(k==="brk") full+=`<div class="brk" style="top:${y1}px;height:${px}px"><i></i><span>${fmtH(prev)} – ${fmtH(e.s)}</span><i></i></div>`;
      else if(k==="recre") full+=`<div class="dash" style="top:${Y(e.s)-10}px"></div>`; }   // trait seulement à partir de 15 min
    const end=prev && prev>e.e ? prev : e.e, nx=de[i+1];
    // avant une récré, la carte descend jusqu'à 8 px de la suivante (écart visible 10 px) ; l'heure de début de chaque carte reste exacte
    const bot = nx && e.e>=end && kind(end,nx.s)==="recre" ? Y(nx.s)-8 : Y(e.e)-2;
    const y=Y(e.s)+2, hh=Math.max(18, bot-y), sz=hh<50?"s1":hh<70?"s2":"";      // cours courts : carte compacte
    full+=`<div class="dc ${sz}${e.e<=now?" past":""}${e.key===vise?" vise":""}" style="top:${y}px;height:${hh}px;${colors(e.code)}" onclick="openSheet(${jsq(e.key)})">
        <div class="tm">${fmtH(e.s)}${sz==="s1"?"":` – ${fmtH(e.e)}`}</div><div class="rm">${esc((e.room||"").split(/[,/]/)[0].trim())}</div>
        <div class="cd">${esc(e.code)}${e.type?`<span class="badge">${esc(typeLbl(e.type))}</span>`:""}</div>
        <div class="nm">${esc(e.name)}${e.prof?` · ${esc(e.prof)}`:""}</div>${noteBadge(e.key)}${hwBadge(e.key)}</div>`;
    // resume (jour voisin) : memes positions, heure de debut + module
    sum+=`<div class="sm ${hh<44?"s1":""}${e.e<=now?" past":""}" style="top:${y}px;height:${hh}px;${colors(e.code)}"><b>${fmtH(e.s)}</b>${esc(e.code)}</div>`;
    prev = end;
  });
  if(mins(prev)<=1040){ const y=Y(prev); full+=`<div class="brk tail" style="top:${y}px;height:${H-y}px"><i></i><span>Fin des cours à ${fmtH(prev)}</span></div>`; }
  // trait rouge de l'heure actuelle, comme en vue Semaine
  if(sameDay(d,now) && mins(now)>=480 && mins(now)<1080) full+=`<div class="now" style="top:${Y(now)}px"></div>`;
  return `<div class="dbody" style="height:${H}px"><div class="full">${full}</div><div class="sum">${sum}</div></div>`;
}

/* ======== récap du vendredi soir (18h - minuit), à la place des cours du vendredi en vue Jour ======== */
// devoirs ajoutés depuis lundi pour soi (promo, groupe, TP) : anonyme, juste un nombre
const partagesSemaine = () => { const l=monday(new Date()); return homework.filter(h=>new Date(h.created_at)>=l).length; };
const devoirsTxt = n => `${n} devoir${n>1?"s":""}`;
function recap(all, d, Hc){
  const lun=monday(d), sam=new Date(lun); sam.setDate(sam.getDate()+5);
  const wk=all.filter(e=>e.s>=lun && e.s<sam), dur=e=>(e.e-e.s)/36e5;
  const hj=[0,1,2,3,4].map(i=>wk.filter(e=>(e.s.getDay()+6)%7===i).reduce((a,e)=>a+dur(e),0)), max=Math.max(...hj), tot=hj.reduce((a,b)=>a+b,0);
  const faits=hwLive().filter(h=>done[h.id] && new Date(h.due)>=lun && new Date(h.due)<sam).length, n=partagesSemaine();
  const fin=new Date(d); fin.setDate(fin.getDate()+1);
  const nx=all.filter(e=>e.s>=fin).sort((a,b)=>a.s-b.s)[0];
  const lunSuiv=new Date(lun); lunSuiv.setDate(lunSuiv.getDate()+7);
  let suite="Pas encore publiée par l'IUT", det="", lbl="Semaine prochaine";
  if(nx){ const l2=monday(nx.s), s2=new Date(l2); s2.setDate(s2.getDate()+5);
    const w2=all.filter(e=>e.s>=l2 && e.s<s2), ev=w2.filter(e=>e.type==="DS" || EVAL_RE.test(e.name||"")).length;
    if(!sameDay(l2, lunSuiv)) lbl="Reprise";   // vacances : le prochain cours n'est pas la semaine d'après
    suite=fmtD(nx.s,{weekday:"long",day:"numeric",month:"short"}).replace(/^./,c=>c.toUpperCase())+" à "+fmtH(nx.s).replace(/^0/,"");
    det=hFmt(w2.reduce((a,e)=>a+dur(e),0))+" de cours"+(ev?` · ${ev} évaluation${ev>1?"s":""}`:""); }
  const J=["Lun","Mar","Mer","Jeu","Ven"];
  return `<div class="dbody" style="height:${Hc}px"><div class="recap">
    <div class="hd">${LOGO3}<div><b>Semaine ${isoWeek(lun)} terminée</b><span>Bon week-end !</span></div></div>
    <div class="nums"><div style="--c:#2e86d4"><b>${hFmt(tot).replace(" h","")}</b><span>heures<br>de cours</span></div>
      <div style="--c:#12808a"><b>${wk.length}</b><span>cours<br>&nbsp;</span></div>
      <div style="--c:#2fbf6a"><b>${faits}</b><span>devoir${faits>1?"s":""}<br>coché${faits>1?"s":""}</span></div></div>
    <div class="days">${hj.map((h,i)=>`<div class="${h&&h===max?"top":""}"><small>${h?hFmt(h):""}</small><i style="height:${Math.max(4,h/(max||1)*100)}%"></i><em>${J[i]}</em></div>`).join("")}</div>
    ${n?`<p class="ent"><span>Ton groupe a partagé <b>${devoirsTxt(n)}</b> cette semaine. Merci à eux.</span></p>`:""}
    <button class="next" onclick="finRecap(${jsq(ymd(nx ? nx.s : lunSuiv))})"><div><small>${lbl}</small><b>${esc(suite)}</b>${det?`<span>${det}</span>`:""}</div><i>Voir</i></button>
  </div></div>`;
}
// on quitte le récap (bandeau = jour du prochain cours, lien = cours du vendredi) : il ne revient plus ce soir
function finRecap(date){ store.set("recapVu", new Date().toDateString()); if(date) jumpDate(date); else render(); }

/* ======== cartouches sous l'emploi du temps : Devoirs, Évaluations, Heures ; on touche pour le détail ======== */
const dayDiff = d => { const a=new Date(); a.setHours(0,0,0,0); const b=new Date(d); b.setHours(0,0,0,0); return Math.round((b-a)/864e5); };
const whenLbl = d => { const n=dayDiff(d); return n===0 ? "auj." : n===1 ? "demain" : n>1 && n<7 ? fmtD(new Date(d),{weekday:"short"}) : fmtD(new Date(d),{day:"numeric",month:"short"}); };
const EVAL_RE = /(^|[^a-zà-ÿ])[ée]val|(^|[^a-z])ds([^a-z]|$)|contr[oô]le|interro|partiel|examen|qcm/i;
// évaluations à venir : cours de type DS de son TP + devoirs qui parlent d'évaluation
function evalsAVenir(all){
  const t0=new Date(); t0.setHours(0,0,0,0); const l=[];
  all.filter(e=>(e.type==="DS" || EVAL_RE.test(e.name||"")) && e.s>=t0).forEach(e=>l.push({d:e.s, t:(e.type==="DS"?"DS ":"")+(e.name||e.code), c:e.code, sub:`${fmtH(e.s)} · ${(e.room||"").split(/[,/]/)[0].trim()}`, key:e.key}));
  hwLive().filter(h=>EVAL_RE.test(h.texte) && new Date(h.due)>=t0 && !l.some(x=>x.key===h.ckey)).forEach(h=>l.push({d:new Date(h.due), t:"Évaluation "+h.code, c:h.code, sub:h.texte.split("\n")[0].slice(0,70), key:h.ckey}));
  return l.sort((a,b)=>a.d-b.d);
}
const hLbl = () => +week===+monday(new Date()) ? "cette semaine" : "semaine "+isoWeek(week);
function heuresSemaine(all){
  const lun=new Date(week), dim=new Date(lun); dim.setDate(dim.getDate()+7); const par={};
  all.filter(e=>e.s>=lun && e.s<dim).forEach(e=>{ par[e.code]=(par[e.code]||0)+(e.e-e.s)/36e5; });
  return Object.entries(par).sort((a,b)=>b[1]-a[1]);
}
const hFmt = h => (Math.round(h*2)/2).toString().replace(".",",")+" h";
function renderTiles(all){
  const live=hwLive(), todo=live.filter(h=>!done[h.id] && new Date(h.due) > new Date()), soir=new Date().getHours()>=18;
  const demain=todo.filter(h=>dayDiff(h.due)===1).length;
  const ev=evalsAVenir(all)[0], tot=heuresSemaine(all).reduce((a,x)=>a+x[1],0);
  const tile=(c,ico,t,sub,num,fn,wide)=>`<button class="tl${wide?" wide":""}" onclick="${fn}" style="--tc:${c}"><span class="ico">${svg(ico)}</span><b>${t}</b><span class="st">${esc(sub)}</span><span class="num">${esc(num)}</span></button>`;
  const evTxt = !ev ? "aucune prévue" : dayDiff(ev.d)===0 ? ev.c+" aujourd'hui" : dayDiff(ev.d)===1 ? ev.c+" demain" : `${ev.c} dans ${dayDiff(ev.d)} jours`;
  let h = `<div class="tiles" style="--n:${HW_ON?3:2}">`;
  if(HW_ON) h += tile("#2e86d4", TI.hw, "Devoirs", soir && demain ? `${demain} pour demain` : todo.length ? `${todo.length} à faire` : "rien à faire", String(todo.length), "openHwList()");
  h += tile("#0d2a47", TI.ds, "Évaluations", evTxt, ev ? "J-"+dayDiff(ev.d) : "–", "openEvals()").replace('class="tl', 'class="tl sal');
  h += tile("#12808a", TI.hours, "Heures", hLbl(), hFmt(tot), "openHeures()").replace('class="tl', 'class="tl hrs');
  return h + `</div>`;
}
let hwTabL = "todo";
function sheetOpen(h, fin){ sheetKey=null; annOpen=true; $("sheet").innerHTML=`<div class="grab"></div>${h}${fin?`<div class="row"><button class="btn dark" onclick="closeSheet()">${fin}</button></div>`:""}`; $("sheet").classList.add("open"); $("veil").style.display="block"; }
function hwCoche(id, v, el){ if(v && el) return cocheVisible(el, ()=>hwCoche(id, v)); if(v) done[id]=true; else delete done[id]; store.set("done", done); render(); openHwList(); }
function openHwList(t){
  if(t) hwTabL=t;
  const live=hwLive().slice().sort((a,b)=>new Date(a.due)-new Date(b.due)), todo=live.filter(h=>!done[h.id] && new Date(h.due) > new Date()), fin=live.filter(h=>done[h.id]);
  const l = hwTabL==="todo" ? todo : fin;
  let h=`<h3>Devoirs</h3><div class="sseg"><button class="${hwTabL==="todo"?"on":""}" onclick="openHwList('todo')">À faire (${todo.length})</button><button class="${hwTabL==="done"?"on":""}" onclick="openHwList('done')">Faits (${fin.length})</button></div>`;
  const n=partagesSemaine(); if(n) h+=`<p class="hw-ent"><span><b>${devoirsTxt(n)}</b> partagé${n>1?"s":""} par ton groupe cette semaine. Merci à eux.</span></p>`;
  if(!l.length) h+=`<div class="empty">${hwTabL==="todo"?"Rien à faire. Touche un cours pour ajouter un devoir.":"Aucun devoir coché pour l'instant."}</div>`;
  l.forEach(x=>{ h+=`<div class="hwl${done[x.id]?" fait":""}" style="${colors(x.code)}"><input type="checkbox" class="ck" ${done[x.id]?"checked":""} onclick="hwCoche(${x.id}, this.checked, this)" aria-label="Fait">
    <div class="tx" onclick="closeSheet(); allerA(${jsq(x.ckey)})"><b>${esc(x.code)}</b><p>${esc(x.texte)}</p></div><span class="when">${esc(whenLbl(x.due))}</span></div>`; });
  sheetOpen(h);
}
function openEvals(){
  const l=evalsAVenir(events());
  let h=`<h3>Évaluations à venir</h3>`;
  if(!l.length) h+=`<div class="empty">Aucune évaluation prévue pour l'instant.</div>`;
  l.forEach(x=>{ const n=dayDiff(x.d); h+=`<div class="dsr" onclick="closeSheet(); allerA(${jsq(x.key)})"><span class="j ${n<=3?"r":n<=9?"o":""}">J-${n}<small>${esc(fmtD(x.d,{weekday:"short"}))}</small></span><div><b>${esc(x.t)}</b><small>${esc(x.sub)}</small></div></div>`; });
  sheetOpen(h);
}
function openHeures(){
  const hs=heuresSemaine(events()), tot=hs.reduce((a,x)=>a+x[1],0), max=Math.max(1,...hs.map(x=>x[1]));
  let h=`<h3>Heures ${hLbl()} · ${hFmt(tot)}</h3>`;
  h += hs.length ? hs.map(([c,n])=>`<div class="hbar" style="${colors(c)}"><span>${esc(c)}</span><i style="width:${Math.round(n/max*60)}%"></i><em>${hFmt(n)}</em></div>`).join("") : `<div class="empty">Pas de cours cette semaine.</div>`;
  sheetOpen(h);
}
// Paramètres (remplace le carré soleil / lune) : thème ; les notifications viendront ici
function openParams(){
  const actif = notifOk() && store.get("notifOn") && Notification.permission==="granted";
  const nt = iosHorsAppli() ? `<p class="note" style="margin:0"><b>Tu es dans Safari.</b> Installe l'appli sur l'écran d'accueil (Partager, puis « Sur l'écran d'accueil »), ouvre-la par son icône, puis reviens ici.</p>`
    : !notifOk() ? `<p class="note" style="margin:0">Ce navigateur ne gère pas les notifications.</p>`
    : actif ? notifToggles()
    : `<button class="btn dark" style="width:100%;height:44px" onclick="notifActiver().then(ok=>ok?openNotifChoix():openParams())">Activer les notifications</button>`;
  sheetOpen(`<h3>Paramètres</h3><div class="psec"><h4>Me partager</h4><button class="btn dark" onclick="pubVoir()">Revoir l'affiche</button></div><div class="psec"><h4>Thème</h4><div class="themes"><button class="${theme==="dark"?"on":""}" onclick="setTheme('dark')">Sombre</button><button class="${theme!=="dark"?"on":""}" onclick="setTheme('light')">Clair</button></div></div>
    <div class="psec" ${membre() ? "" : "hidden"}><h4>Notifications</h4>${nt}<p class="note" style="margin:8px 0 0">Sur iPhone, les notifications marchent seulement dans l'appli installée sur l'écran d'accueil (iOS 16.4 ou plus récent), pas dans le site ouvert dans Safari.</p></div>
    <div id="cptbloc" class="psec"><h4>Ton compte</h4></div>
    <div class="psec"><h4>La charte</h4><p>Les règles de l'appli et ce que tu peux faire avec.</p>
      <button class="btn" onclick="openCharte()">Relire la charte</button></div>`);
  cptBloc().then(x=>{ const b=$("cptbloc"); if(b) b.outerHTML=x; });
}
