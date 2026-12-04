// Message au créateur (privé, réponse par mail) et discussion par promo / TD / TP.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== messages au créateur : privés (seul le créateur les lit) ; il répond depuis sa page perso, la réponse arrive ici et par mail ======== */
const retNew = () => 0;   // plus de pastille : les réponses arrivent par mail
async function loadFb(){}
// dons Ko-fi : la fonction Supabase "kofi-webhook" enregistre seulement les montants (table "soutiens")
let soutiens = store.get("sout", []);
async function loadSupport(){
  if(!HW_ON) return;
  try{ const r = await fetch(`${SUPA_URL}/rest/v1/soutiens?select=montant`, {headers:hdr()}); if(!r.ok) throw 0; soutiens = await r.json(); store.set("sout", soutiens); }catch{}
}
const supCount = v => soutiens.filter(s=>Number(s.montant)===v).length;
const supLbl = n => n ? `<em>${n} personne${n>1?"s ont":" a"} fait ce geste</em>` : "";
function openFeedback(){
  sheetKey = null; annOpen = true;
  const KOFI = "https://ko-fi.com/azertyip";
  let h = `<div class="grab"></div><h3>Message au créateur</h3>
    <p class="note" style="font-size:14px">Un bug, une erreur dans l'emploi du temps, une idée pour l'appli ? Écris au créateur : <b>lui seul lit ton message</b>, et il te répond par mail.</p>`;
  if(membre()) h += `<p class="note" style="margin:6px 0 10px">Il te répondra par mail, dans ta boîte de réception.</p>
    <div class="chatsend"><div class="chatrow"><textarea id="fbtx" maxlength="2000" rows="2" placeholder="Ton message au créateur…" oninput="$('fbsend').disabled=!this.value.trim()"></textarea>
    <button class="btn dark" id="fbsend" disabled onclick="sendFeedback()">Envoyer</button></div></div>`;
  else h += `<p class="note" style="margin:6px 0 12px">Mode observateur : crée un compte pour écrire au créateur.</p>
    <button class="btn" style="width:100%;margin-bottom:14px" onclick="closeSheet(); store.set('sansCompte', false); cptGo(cpt ? 'email' : 'accueil')">${cpt ? "Ajouter mon e-mail" : "Créer un compte ou me connecter"}</button>`;
  h += `<div class="support"><b>Envie de soutenir l'appli ?</b><p>Rien d'obligatoire, mais ça fait toujours plaisir.</p>
      <a class="btn" href="${KOFI}" target="_blank" rel="noopener"><b>1 €</b><span>Un repas au resto U</span>${supLbl(supCount(1))}</a>
      <a class="btn" href="${KOFI}" target="_blank" rel="noopener"><b>3 €</b><span>T'es vraiment le GOAT</span>${supLbl(supCount(3))}</a>${(()=>{const o=soutiens.length-supCount(1)-supCount(3); return o?`<p style="grid-column:1/-1;margin:0;font-size:12.5px;color:var(--muted)">+ ${o} autre${o>1?"s":""} don${o>1?"s":""}, merci !</p>`:"";})()}</div>`;
  $("sheet").innerHTML=h; $("sheet").classList.add("open"); $("veil").style.display="block";
}
async function sendFeedback(){
  if(!canWrite()) return;
  const texte = clean($("fbtx").value.trim(), "message au créateur"); if(!texte) return;
  $("fbsend").disabled = true;
  try{ const s = await rpc("retour_envoyer", {p_jeton:cpt.jeton, p_texte:texte});
    if(!s.ok){ toast(s.err==="trop" ? "Trop de messages d'un coup : réessaie plus tard" : s.err==="email" ? OBS_MSG : "Erreur : message non envoyé"); $("fbsend").disabled = false; return; }
    $("fbtx").value = ""; $("fbsend").disabled = true; toast("Message envoyé : le créateur te répondra par mail");
  }catch{ toast("Erreur : message non envoyé"); $("fbsend").disabled = false; }
}

/* ======== discussion ouverte : un fil pour la promo, un par groupe de TD, un par TP ; chaque message est efface 1 semaine apres (purge Supabase) ======== */
let chatMsgs = store.get("chat", []), chatSeen = store.get("chatSeen", {}), myMsgs = store.get("myMsgs", {});
let chatGrp = null, chatOpen = false;
const chatOf = g => chatMsgs.filter(m=>m.grp===g && Date.now()-new Date(m.created_at) < WEEK_MS);
const chatNew = g => chatOf(g).filter(m=>!myMsgs[m.id] && (!chatSeen[g] || m.created_at > chatSeen[g])).length;
const chatUnread = () => audiences().reduce((n,g)=>n+chatNew(g), 0);
// pastilles en quinconce en haut a droite : une par public qui a des messages non lus, a sa couleur
const chatBadges = () => [...(annCount()?[[annCount(),"#2e86d4"]]:[]), ...audiences().filter(g=>chatNew(g)).map(g=>[chatNew(g),AUD_COL(g)])]
  .map(([n,c],i)=>`<span class="cnt" style="background:${c};right:${-6+i*9}px;top:-6px;z-index:${4-i}">${n}</span>`).join("");
async function loadChat(){
  if(!HW_ON || !tp) return;
  try{
    const since = encodeURIComponent(new Date(Date.now()-WEEK_MS).toISOString());
    const r = await fetch(`${SUPA_URL}/rest/v1/messages?grp=in.(${audiences().map(encodeURIComponent).join(",")})&created_at=gte.${since}&order=created_at.asc&limit=1000`, {headers:hdr()});
    if(!r.ok) throw 0;
    const nv = await r.json(); if(pareil("chat", nv) && !chatMsgs.some(m=>String(m.id).startsWith("tmp"))) return;
    chatMsgs = nv; store.set("chat", chatMsgs);
    if(chatOpen) renderChatList(); else if(!sheetKey && !annOpen) render();
  }catch{}
}
function openChat(g){
  createurMaj();
  sheetKey = null; annOpen = true; chatOpen = true;
  chatGrp = g || chatGrp || tdOf(tp) || tp;
  const al = annVisible(), last = al.slice().sort((a,b)=>a.created_at<b.created_at?1:-1)[0];
  $("sheet").innerHTML = `<div class="grab"></div>
    <div class="ann chatann"><div class="head"><b>Annonces</b>${membre() ? '<button onclick="openAnn()">+ Annonce</button>' : ""}</div>
      ${last ? `<div class="annbox ${annSeen[last.id]?"seen":""}" onclick="openAnnList()"><div class="d">${esc(audShort(last.grp))}<span>${esc(fmtD(new Date(last.created_at),{day:"numeric",month:"short"}))}</span>${last.createur?CREA:""}</div><div class="tx">${esc(last.texte)}</div></div><span class="tout" onclick="openAnnList()">Voir ${al.length>1?"les "+al.length+" annonces":"l'annonce"}</span>` : `<div class="note" style="margin:0 2px">Aucune annonce pour l'instant.</div>`}</div>
    <hr class="chatsep">
    <div class="chathead"><b>Discussion</b><small>Ouverte à tous · chaque message s'efface 1 semaine après</small></div>
    <div class="chattabs" id="chattabs"></div>
    <div class="chatlist" id="chatlist"></div>
    <div class="chatsend" ${membre()?"":"hidden"}>
      ${estCreateur() ? `<div class="moicrea">Tu écris en tant que ${CREA}</div>` : `<input id="chatwho" class="field" maxlength="40" placeholder="Ton prénom (facultatif)" value="${esc(store.get("pseudo",""))}">`}
      <div class="chatrow"><textarea id="chattx" maxlength="1000" rows="1" placeholder="Écrire un message…" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&matchMedia('(pointer:fine)').matches){event.preventDefault();sendChat();}" oninput="$('chatgo').disabled=!this.value.trim()"></textarea>
      <button class="btn dark" id="chatgo" disabled onclick="sendChat()">Envoyer</button></div>
    </div>`;
  $("sheet").classList.add("open"); $("veil").style.display="block";
  renderChatList(true); loadChat();
}
function renderChatList(toBottom){
  const box = $("chatlist"); if(!box) return;
  const nearBottom = toBottom || box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  const l = chatOf(chatGrp);
  if(l.length){ chatSeen[chatGrp] = l[l.length-1].created_at; store.set("chatSeen", chatSeen); }
  $("chattabs").innerHTML = audiences().map(g=>{ const n=chatNew(g);
    return `<button class="${g===chatGrp?"on":""}" style="box-shadow:inset 0 -3px 0 ${AUD_COL(g)}" onclick="openChat('${esc(g)}')">${esc(audShort(g))}${n?`<span class="cnt" style="background:${AUD_COL(g)}">${n}</span>`:""}</button>`; }).join("");
  box.innerHTML = l.length ? l.map(m=>{ const d=new Date(m.created_at), mine=!!myMsgs[m.id];
    return `<div class="msg ${mine?"me":""}${m.createur?" mcrea":""}"><div class="who">${m.createur ? CREA : esc(m.pseudo||"Anonyme")} <span>${esc(fmtD(d,{weekday:"short"}))} ${hm(d)}</span></div><div class="tx">${esc(m.texte)}</div></div>`; }).join("")
    : `<div class="note" style="text-align:center;margin:30px 0">Aucun message cette semaine.<br>Lance la discussion !</div>`;
  if(nearBottom) box.scrollTop = box.scrollHeight;
}
async function sendChat(){
  if(!canWrite()) return;
  const crea = estCreateur();
  let pseudo = crea ? "Créateur" : clean($("chatwho").value.trim(), "pseudo") || null;
  if(!crea && sonneVulgaire(pseudo)){ toast("Ce prénom n'est pas accepté : message envoyé en Anonyme"); report("pseudo", pseudo); pseudo = null; $("chatwho").value = ""; }
  if(!crea) store.set("pseudo", pseudo||"");   // avant le texte : l'alerte au créateur donne le pseudo actuel
  const texte = clean($("chattx").value.trim(), "discussion");
  if(!texte) return;
  $("chatgo").disabled = true;
  const tmp = {id:"tmp"+Date.now(), grp:chatGrp, pseudo, texte, createur:crea, created_at:new Date().toISOString()};
  chatMsgs.push(tmp); myMsgs[tmp.id] = 1; $("chattx").value = ""; renderChatList(true);
  try{
    let m;
    if(crea){ m = await rpc("createur_message", {p_jeton:cpt.jeton, p_grp:chatGrp, p_texte:texte}); if(!m.ok) throw 0; }
    else { const r = await fetch(`${SUPA_URL}/rest/v1/messages`, {method:"POST", headers:hdr({Prefer:"return=representation"}), body:JSON.stringify({grp:chatGrp, pseudo, texte})});
      if(!r.ok) throw 0; [m] = await r.json(); } myMsgs[m.id] = 1; delete myMsgs[tmp.id]; store.set("myMsgs", myMsgs);
    await loadChat(); renderChatList(true);
  }catch{ chatMsgs = chatMsgs.filter(x=>x!==tmp); delete myMsgs[tmp.id]; renderChatList(true); if($("chattx")){ $("chattx").value = texte; $("chatgo").disabled = false; } toast("Erreur : message non envoyé"); }
}
setInterval(()=>{ if(chatOpen && !document.hidden) loadChat(); }, 8000);
