// Annonces : liste, publication, modification de ses propres annonces.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== annonces : communes à tous les semestres ; public = promo, groupe de TD ou TP (étiquette) ; date facultative ======== */
let annonces = store.get("ann", []);
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const audShort = g => g==="IUT" ? "Tout l'IUT" : g===PROMO || /^S\d$/.test(g) ? "Promo "+(YEAR_NOM[g]||g) : !g.startsWith(PROMO) ? g.slice(0,2)+" "+(/TP/.test(g) ? tpLabel(g) : tdLabel(g)) : /TP/.test(g) ? tpLabel(g) : tdLabel(g);
// une couleur par public pour les pastilles de la discussion : promo orange, groupe bleu, TP vert
const AUD_COL = g => g===PROMO ? "#e8833a" : /TP/.test(g) ? "#2fbf6a" : "#2e86d4";
// sans date, une annonce disparait 1 semaine apres sa publication
const WEEK_MS = 7*864e5;
const annAlive = a => a.jour ? a.jour>=ymd(new Date()) : Date.now()-new Date(a.created_at) < WEEK_MS;
// case perso : une annonce cochee disparait (pour soi seulement) 1 minute apres ; decocher avant l'annule
let annSeen = store.get("annSeen", {});
const ANN_HIDE_MS = 60e3;
const annHidden = a => annSeen[a.id] && Date.now()-annSeen[a.id] >= ANN_HIDE_MS;
const annPourMoi = a => a.grp==="IUT" || audiences().includes(a.grp);
const annVisible = () => annonces.filter(a=>annAlive(a) && !annHidden(a) && annPourMoi(a))
  .sort((a,b)=> (a.jour||"9") < (b.jour||"9") ? -1 : (a.jour||"9") > (b.jour||"9") ? 1 : (a.created_at<b.created_at?-1:1));
const annCount = () => annVisible().filter(a=>!annSeen[a.id]).length;
let annTimer = null;
function toggleSeen(id, ev){
  ev.stopPropagation();
  if(annSeen[id]) delete annSeen[id]; else annSeen[id] = Date.now();  // recocher relance la minute
  store.set("annSeen", annSeen); render(); openAnnList();
  clearTimeout(annTimer);
  annTimer = setTimeout(()=>{ render(); if(annOpen && $("annlist")) openAnnList(); }, ANN_HIDE_MS+500);
}
async function loadAnn(){
  if(!HW_ON || !tp) return;
  try{
    const r = await fetch(`${SUPA_URL}/rest/v1/annonces?deleted=is.false&or=(jour.gte.${ymd(new Date())},and(jour.is.null,created_at.gte.${encodeURIComponent(new Date(Date.now()-WEEK_MS).toISOString())}))&order=jour.asc.nullslast,created_at.asc`, {headers:hdr()});
    if(!r.ok) throw 0;
    const nv = await r.json(); if(pareil("ann", nv)) return;
    annonces = nv; store.set("ann", annonces); if(!sheetKey && !annOpen) render();
  }catch{}
}
// cours proposes selon le public : TP = tout son emploi du temps, groupe = ses cours de groupe (TD), promo = ses cours communs (amphi, DS...)
function annCourses(g){
  const seen = {}, out = [], nowT = Date.now();
  for(const [t, evs] of Object.entries(DATA?.events||{})){
    if(PROMO!==g && t!==g && !(DATA.groups?.[g]||[]).includes(t)) continue;
    for(const e of evs){
      if(t!==g && e.group!==g) continue;
      const key = e.code+"|"+e.start;
      if(seen[key] || new Date(e.end) < nowT) continue;
      seen[key] = 1; out.push({...e, key});
    }
  }
  return out.sort((a,b)=>a.start<b.start?-1:1);
}
const hm = d => `${d.getHours()}h${String(d.getMinutes()).padStart(2,"0")}`;
const courseLbl = (code, start) => { const s=new Date(start); return `${code} · ${fmtD(s,{weekday:"short",day:"numeric",month:"short"})}, ${hm(s)}`; };
let annCkey = null;
function renderAnnMod(){
  const w = $("annmodw"); if(!w) return;
  // la case Cours n'apparait qu'avec un public ET une date : elle ne propose que les cours de ce public ce jour-la
  const day = $("anndate")?.value;
  if(!annWho || !day){ annCkey = null; w.innerHTML = ""; return; }
  const l = annCourses(annWho).filter(e=>ymd(new Date(e.start))===day);
  if(annCkey && !l.some(e=>e.key===annCkey)) annCkey = null;
  w.innerHTML = `<label class="lbl">Cours <small>(facultatif)</small></label>
    <select id="annmod" onchange="pickAnnMod(this.value)"><option value="">${l.length?"Aucun cours en particulier":"Pas de cours ce jour-là"}</option>${l.map(e=>
      `<option value="${esc(e.key)}" ${e.key===annCkey?"selected":""}>${hm(new Date(e.start))} · ${esc(e.code)}${e.type?" ("+esc(typeLbl(e.type))+")":""}${DATA.names?.[e.code]?" – "+esc(DATA.names[e.code]):""}</option>`).join("")}</select>`;
}
// cours lie a l'annonce (facultatif)
function pickAnnMod(k){ annCkey = k || null; }
function openAnnList(){
  sheetKey = null; annOpen = true; chatOpen = false;
  const l = annVisible(), today = ymd(new Date());
  let h = `<div class="grab"></div><div class="ann" id="annlist"><div class="head"><b>Annonces</b>${membre() ? '<button onclick="openAnn()">+ Annonce</button>' : ""}</div>`;
  if(!l.length) h += `<div class="note" style="margin:0 2px 4px">Aucune annonce pour l'instant.</div>`;
  l.forEach(a=>{
    const d = a.jour && new Date(a.jour+"T12:00:00"), seen = !!annSeen[a.id];
    const mienne = membre() && a.compte_id && a.compte_id === cptMail?.id;
    h += `<div class="annbox ${seen?"seen":""}" style="cursor:default">
      <div class="d">${!d?"":a.jour===today?"Aujourd'hui":esc(fmtD(d,{weekday:"short"}))}<span>${d?esc(fmtD(d,{day:"numeric",month:"short"})):""}</span><em>${esc(audShort(a.grp))}</em>${a.createur?CREA:""}</div>
      <div class="tx">${a.ckey?`<span class="annmod" style="${colors(a.ckey.split("|")[0])}">${esc(courseLbl(...a.ckey.split("|")))}</span>`:""}${esc(a.texte)}
        ${a.ckey || mienne ? `<span class="annact">${a.ckey ? `<button onclick="closeSheet(); allerA(${jsq(a.ckey)})">Voir le cours ›</button>` : ""}${mienne ? `<button onclick="openAnn(${a.id})">Modifier</button>` : ""}</span>` : ""}</div>
      <button class="annck ${seen?"on":""}" onclick="toggleSeen(${a.id},event)" aria-label="${seen?"Garder l'annonce":"Masquer l'annonce pour moi"}">${seen?ICO_OK:""}</button></div>`;
  });
  h += `</div>${l.length?`<p class="note">Coche une annonce pour la masquer chez toi : elle disparaît au bout d'1 minute (décoche avant pour la garder).</p>`:""}<div class="row"><button class="btn" onclick="openChat()">Retour</button></div>`;
  $("sheet").innerHTML=h; $("sheet").classList.add("open"); $("veil").style.display="block";
  document.querySelectorAll("#sheet textarea.mynote").forEach(grandir);
}
function grandir(t){ t.style.height = "auto"; t.style.height = (t.scrollHeight + 2) + "px"; }
let annOpen = false, annWho = null;
function setAnnWho(g){ if(g!==annWho) annCkey=null; annWho=g; document.querySelectorAll(".who button").forEach(b=>b.classList.toggle("on", b.dataset.g===g)); renderAnnMod(); annCheck(); }
// Publier reste grise tant que le public et le texte ne sont pas remplis
function annCheck(){ const b=$("annpub"); if(b) b.disabled = !annWho || !$("anntx").value.trim(); }
function openAnn(id){
  if(!canWrite()) return;
  sheetKey = null; annOpen = true; chatOpen = false;
  const a = id ? annonces.find(x=>x.id===id) : null, today = ymd(new Date());
  annWho = a ? a.grp : null; annCkey = a?.ckey || null;  // formulaire remis a zero a chaque nouvelle annonce
  // on peut viser n'importe quel public : toute la promo, un groupe de TD, ou un TP
  const all = [...new Set([...(estCreateur() ? ["IUT"] : []), PROMO, ...Object.keys(DATA?.groups||{}), ...Object.values(DATA?.groups||{}).flat()])];   // sans doublon (S6 : promo = groupe = TP)
  const who = all.map(g=>`<button data-g="${esc(g)}" class="${g==="IUT"||g===PROMO?"all ":""}${g===annWho?"on":""}" onclick="setAnnWho(${jsq(g)})">${esc(audShort(g))}</button>`).join("");
  let h = `<div class="grab"></div><h3>${a?"Annonce":"Nouvelle annonce"}</h3>
    <label class="lbl">Pour qui ?</label><div class="who">${who}</div>
    <label class="lbl">Date <small>(facultatif : l'annonce disparaît après ce jour. Sans date, elle disparaît 1 semaine après sa publication)</small></label>
    <input type="date" id="anndate" min="${today}" value="${a?.jour||""}" onchange="renderAnnMod()" oninput="renderAnnMod()">
    <div id="annmodw"></div>
    <label class="lbl">Information</label>
    <textarea id="anntx" maxlength="2000" style="min-height:110px" oninput="annCheck()" placeholder="Ex : réunion d'info Québec mardi 12h, amphi B (facultatif)">${a?esc(a.texte):""}</textarea>
    <div class="row">${a?`<button class="btn" onclick="delAnn(${a.id})">Supprimer</button><button class="btn dark" id="annpub" onclick="saveAnn(${a.id})">Enregistrer</button>`
      :`<button class="btn" onclick="openAnnList()">Annuler</button><button class="btn dark" id="annpub" disabled onclick="saveAnn()">Publier</button>`}</div>`;
  $("sheet").innerHTML=h; $("sheet").classList.add("open"); $("veil").style.display="block"; renderAnnMod();
}
async function annReq(method, query, body){
  const r = await fetch(`${SUPA_URL}/rest/v1/annonces${query}`, {method, headers:hdr(), body:JSON.stringify(body)});
  if(!r.ok) throw 0;
}
async function saveAnn(id){
  if(!canWrite()) return;
  const jour = $("anndate").value || null, t = clean($("anntx").value.trim(), "annonce");
  if(t===null) return;   // censurée : rien n'est envoyé
  if(!annWho){ toast("Choisis à qui s'adresse l'annonce"); return; }
  if(!t){ toast("Écris l'information"); return; }
  if(jour && jour < ymd(new Date())){ toast("Choisis aujourd'hui ou plus tard"); return; }
  try{
    if(id) await annReq("PATCH", `?id=eq.${id}`, {grp:annWho, jour, ckey:annCkey, texte:t, updated_at:new Date().toISOString()});
    else if(estCreateur()){ const r = await rpc("createur_annonce", {p_jeton:cpt.jeton, p_grp:annWho, p_jour:jour, p_ckey:annCkey, p_texte:t}); if(!r.ok) throw 0; }
    else await annReq("POST", "", {grp:annWho, jour, ckey:annCkey, texte:t});
    toast(id ? "Annonce modifiée" : "Annonce publiée pour "+audLabel(annWho));
    await loadAnn(); render(); openAnnList();
  }catch{ toast("Erreur : annonce non enregistrée"); }
}
async function delAnn(id){
  if(!canWrite()) return;
  if(!confirm("Supprimer cette annonce pour tout le monde ?")) return;
  try{ await annReq("PATCH", `?id=eq.${id}`, {deleted:true, updated_at:new Date().toISOString()}); toast("Annonce supprimée"); await loadAnn(); render(); openAnnList(); }
  catch{ toast("Erreur"); }
}
