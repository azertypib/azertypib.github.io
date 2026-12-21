// Devoirs partagés (Supabase) et groupes (promo, TD, TP).
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== devoirs (Supabase REST) ======== */
const HW_ON = !!(SUPA_URL && SUPA_KEY);
function hdr(extra){ const h={apikey:SUPA_KEY,"Content-Type":"application/json",...extra}; try{ if(cpt?.jeton) h["x-jeton"] = cpt.jeton; }catch{} if(!SUPA_KEY.startsWith("sb_")) h.Authorization="Bearer "+SUPA_KEY; return h; }
async function loadHw(){
  if(!HW_ON || !tp) return;
  try{
    const r = await fetch(`${SUPA_URL}/rest/v1/devoirs?tp=in.(${audiences().map(encodeURIComponent).join(",")})&deleted=is.false&due=gte.${encodeURIComponent(dayStart().toISOString())}&order=due.asc,created_at.asc`, {headers:hdr()});
    if(!r.ok) throw 0;
    const nv = await r.json(); if(pareil("hw", nv)) return;
    homework = nv; store.set("hw", homework); render(); if(sheetKey) openSheet(sheetKey,true);
  }catch{}
}
async function addHw(ev, texte){
  if(!canWrite()) return;
  // le devoir va au public du cours selon GPU : S1 = promo, S1A = groupe de TD, S1TP1 = TP seul
  const who = audiences().includes(ev.group) ? ev.group : tp;
  const tx = clean(texte,"devoir"); if(tx===null) return;   // censuré : rien n'est envoyé
  const body={tp:who, ckey:ev.key, code:ev.code, due:ev.start, texte:tx};
  const r = await fetch(`${SUPA_URL}/rest/v1/devoirs`, {method:"POST", headers:hdr({Prefer:"return=representation"}), body:JSON.stringify(body)});
  if(!r.ok){ toast("Erreur : devoir non enregistré"); return; }
  toast("Devoir ajouté pour "+audLabel(who)); await loadHw();
}
async function patchHw(id, fields, msg){
  if(!canWrite()) return;
  if(fields.texte){ fields.texte = clean(fields.texte, "devoir modifié"); if(fields.texte===null) return; }
  const r = await fetch(`${SUPA_URL}/rest/v1/devoirs?id=eq.${id}`, {method:"PATCH", headers:hdr(), body:JSON.stringify({...fields, updated_at:new Date().toISOString()})});
  if(!r.ok){ toast("Erreur : modification non enregistrée"); return; }
  if(msg) toast(msg); await loadHw();
}
// un devoir reste affiché 7 jours après sa date de rendu, puis disparait (il reste en base, mais n'est plus affiché ni téléchargé)
const dayStart = () => { const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-7); return d; };   // minuit, il y a 7 jours
const hwLive = () => homework.filter(h=>new Date(h.due)>=dayStart());
const hwFor = key => hwLive().filter(h=>h.ckey===key);
// coche et croix dessinees (pas de caracteres unicode, qui ressemblent a des emojis)
const ICO_OK = `<svg viewBox="0 0 12 12"><path d="M2.5 6.3l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICO_X  = `<svg viewBox="0 0 12 12"><path d="M3.2 3.2l5.6 5.6M8.8 3.2l-5.6 5.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`;
function hwBadge(key){
  const l = hwFor(key); if(!l.length) return "";
  const ok = l.every(h=>done[h.id]);
  return `<span class="hw ${ok?"ok":"todo"}" title="${ok?"Devoir fait":"Devoir à faire"}">${ok?ICO_OK:ICO_X}</span>`;
}
// note perso sur un cours (visible par soi seul ; suit le compte)
let notes = store.get("notes", {});
const noteBadge = key => notes[key] ? `<span class="hw me${hwFor(key).length?" sh":""}" title="Ma note">${ICO_PEN}</span>` : "";
function saveNote(v){ if(!sheetKey || !membre()) return; v = v.trim().slice(0, 1000); notes[sheetKey] = v; store.set("notes", notes); }   // "" = note effacée (se propage aux autres appareils)
function setCourseDone(v){ hwFor(sheetKey).forEach(x=>{ if(v) done[x.id]=true; else delete done[x.id]; }); store.set("done", done); render(); openSheet(sheetKey,true);
  if(!MOINS_ANIM.matches) document.querySelector("#sheet .hwbtn")?.classList.add("bloop"); }   // le bouton est redessiné : on rejoue un « bloop » sur le nouveau
// on vient de cocher : la ligne passe au vert, se barre, puis glisse avant de disparaître de la liste (sinon on croit à un bug)
function cocheVisible(el, fin){
  const row = el?.closest(".hwitem,.hwl");
  if(!row || matchMedia("(prefers-reduced-motion: reduce)").matches){ fin(); return; }
  row.classList.add("coche"); el.disabled = true; toast("Devoir fait ✓"); setTimeout(fin, 900);
}
function toggleDone(id, v, el){ if(v && el) return cocheVisible(el, ()=>toggleDone(id, v)); if(v) done[id]=true; else delete done[id]; store.set("done", done); render(); if(sheetKey) openSheet(sheetKey,true); }

/* ======== groupes ======== */
// nom court d'un groupe : S1TP3 -> TP3, S1A -> A, LPECTP1 -> TP1 ; un groupe seul (S6, LPBB, ALT) garde son nom
const tpLabel = g => g.replace(/^(S\d|LP[A-Z]{2})(?=.)/,"").replace(/(?<=[A-Z0-9])et(?=[A-Z])/g," et ");   // BATetTP1 -> BAT et TP1
const tdLabel = g => "Groupe " + tpLabel(g);
// les 2 lignes du carré « groupe » (48 px) : A / TP1 ; parcours « TP2 et RAPEBet » -> TP2 / RAPEB (le TP en gros, comme les autres groupes) ; groupe seul (LPBB) -> LPBB
function carre(t){
  const td = tdLabel(tdOf(t)).replace("Groupe ",""), p = tpLabel(t), m = p.match(/^(.*?) et (.*)$/);
  if(m){ const a = m[1], b = m[2].replace(/et$/,""); return /^TP\d/.test(a) ? [a, b] : [b, a]; }
  return !td || td === p || td.length > 4 ? [p, ""] : [td, p];
}
let PROMO = annee || "S1";   // la promo = l'année choisie (S1, S3, S5…) : devoirs et discussion restent dans l'année ; annonces, messages au créateur et dons sont communs
// publics dont on voit les devoirs : la promo, son groupe de TD, son TP
const audiences = () => [PROMO, tdOf(tp), tp].filter(Boolean);
const audLabel = g => g==="IUT" ? "tout l'IUT" : g===PROMO ? "toute la promo" : /TP/.test(g) ? "le "+tpLabel(g) : "tout le groupe "+tpLabel(g);
function tdOf(t){ for(const [td,l] of Object.entries(DATA?.groups||{})) if(l.includes(t)) return td; return ""; }
