// Compte : création, connexion, e-mail confirmé par code, pseudo, synchronisation entre appareils.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== compte : pseudo + code + e-mail confirmé par code ; sans compte = observateur (lecture seule) ; suit coches, notes, annonces vues, année, TP, thème ======== */
// session ouverte = sessionStorage : survit au rechargement (F5, tirer vers le bas), disparaît quand on ferme l'appli -> le code est redemandé
const CPT_SYNC = ["done","annSeen","theme","view","pseudo","charteCpt","notes"];
let cpt = store.get("cpt", null);
let cptMail = store.get("cptMail", null);   // {email, ok, actif}
const membre = () => !!cpt?.jeton && !!cptMail?.email && (cptMail.ok || !cptMail.actif) && !cptMail.pseudoRefuse && !cptMail.attente;
const OBS_MSG = "Mode observateur : crée un compte avec ton e-mail pour participer";                 // {ps, jeton, n (longueur du code), h (empreinte locale, hors ligne), face (id Face ID)}
let cptVue = sessionStorage.getItem("edt.cptVue"); sessionStorage.removeItem("edt.cptVue");
let cptPin = "", cptErr = "", cptTimer = null, cptBusy = false, cptPush = 0;
const cptOuvert = () => !!cpt?.jeton && sessionStorage.getItem("edt.ouvert")===cpt.jeton;
let createur = store.get("createur", false);
const estCreateur = () => createur && !!cpt?.jeton;
async function createurMaj(){ if(!cpt?.jeton){ if(createur){ createur = false; store.set("createur", false); } return; }
  try{ const v = !!(await rpc("createur_moi", {p_jeton:cpt.jeton})); if(v!==createur){ createur = v; store.set("createur", v); if(chatOpen) openChat(); } }catch{} }
const CREA = '<span class="crea">Créateur</span>';
async function rpc(f, body){ const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${f}`, {method:"POST", headers:hdr(), body:JSON.stringify(body)}); if(!r.ok) throw new Error(r.status); return r.json(); }
async function pinHash(ps, pin){ try{ const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ps.toLowerCase()+":"+pin)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join(""); }catch{ return null; } }
// cet appareil -> compte (1,5 s après le dernier changement)
function cptSave(){ if(!cptOuvert()) return; clearTimeout(cptPush);
  cptPush = setTimeout(()=>{ const etat = {}; CPT_SYNC.forEach(k=>{ const v = store.get(k); if(v!==undefined) etat[k] = v; });
    rpc("compte_ecrire", {p_jeton:cpt.jeton, p_annee:annee, p_tp:tp, p_etat:etat}).catch(()=>{}); }, 1500); }
window.cptHook = k => { if(CPT_SYNC.includes(k) || k==="annee" || k==="tp") cptSave(); };
// compte -> cet appareil. union = 1re connexion sur l'appareil (on garde aussi ses coches) ; sinon le compte fait foi
function cptAppliquer(s, union){
  const e = s.etat || {};
  for(const k of CPT_SYNC) if(e[k]!==undefined){ const loc = store.get(k);
    localStorage.setItem("edt."+k, JSON.stringify(union && (k==="done"||k==="annSeen"||k==="notes") && loc && typeof loc==="object" ? {...loc, ...e[k]} : e[k])); }
  if(s.annee) localStorage.setItem("edt.annee", JSON.stringify(s.annee));
  if(s.tp) localStorage.setItem("edt.tp", JSON.stringify(s.tp));
}
function cptOuvrir(s, union){ cpt = {...cpt, ps:s.pseudo, jeton:s.jeton || cpt.jeton}; store.set("cpt", cpt); sessionStorage.setItem("edt.ouvert", cpt.jeton); cptAppliquer(s, union); location.reload(); }
// retour sur l'appli (ou tirer vers le bas) : coches et annonces vues des autres appareils
async function cptTirer(tout){ if(!cptOuvert()) return; try{ const s = await rpc("compte_lire", {p_jeton:cpt.jeton});
  if(!s.ok){ if(s.err==="jeton") cptPerdu(); return; }   // compte supprimé ou déconnecté ailleurs
  if(tout){ if(s.annee && s.annee!==annee){ annee = PROMO = s.annee; localStorage.setItem("edt.annee", JSON.stringify(annee)); DATA = yearData(); }
    if(s.tp && s.tp!==tp){ tp = s.tp; localStorage.setItem("edt.tp", JSON.stringify(tp)); }
    if(s.etat?.charteCpt) localStorage.setItem("edt.charteCpt", "1"); }
  if(s.etat?.done){ done = s.etat.done; localStorage.setItem("edt.done", JSON.stringify(done)); }
  if(s.etat?.annSeen){ annSeen = s.etat.annSeen; localStorage.setItem("edt.annSeen", JSON.stringify(annSeen)); }
  { const loc = store.get("notes", {}), srv = s.etat?.notes || {}, tout = {...loc, ...srv};   // notes : celles du compte + celles restées seulement sur cet appareil
    notes = tout; localStorage.setItem("edt.notes", JSON.stringify(tout)); if(Object.keys(loc).some(k => !(k in srv))) cptSave(); }
  if(!sheetKey && !annOpen) render(); }catch{} }
function cptGo(v){ $("app").dataset.cv = ""; cptVue = v; cptPin = ""; cptErr = ""; clearInterval(cptTimer); render(); scrollTo(0,0); }
function sansCompte(){ store.set("sansCompte", true); cptGo(null); }
// changer de compte / se déconnecter : on vide ce qui appartient au compte sur cet appareil
function cptOubli(vers){ if(cpt?.jeton) rpc("compte_sortir", {p_jeton:cpt.jeton}).catch(()=>{});
  ["cpt","tp","annee","done","annSeen","pseudo","hw","ann","chat","sansCompte","charteCpt","cptMail","retMes"].forEach(k=>localStorage.removeItem("edt."+k));
  sessionStorage.removeItem("edt.ouvert"); if(vers) sessionStorage.setItem("edt.cptVue", vers); location.reload(); }
// ouverture directe : avoir l'appareil suffit (connecté une fois dessus) ; on ne redemande rien
const cptDirect = () => !!cpt?.jeton;   // connecté une fois sur cet appareil = l'appli s'ouvre directement (le code ne sert qu'à se connecter sur un nouvel appareil)
// compte supprimé (remise à zéro du 24/11) : retour à l'accueil (créer / se connecter / sans compte) en gardant année et TP
function cptPerdu(){ ["cpt","charteCpt","sansCompte"].forEach(k=>localStorage.removeItem("edt."+k)); sessionStorage.removeItem("edt.ouvert"); sessionStorage.setItem("edt.cptVue","accueil"); location.reload(); }
if(cpt?.jeton && cptDirect() && !cptOuvert()){ sessionStorage.setItem("edt.ouvert", cpt.jeton); setTimeout(()=>cptTirer(true)); }
if(cpt?.jeton) setTimeout(()=>cptMailMaj());
else if(cpt?.jeton && !cptOuvert()) rpc("compte_lire", {p_jeton:cpt.jeton}).then(s=>{ if(s.ok===false && s.err==="jeton") cptPerdu(); }).catch(()=>{});   // écran du code : vérifie que le compte existe encore
// après inscription : compte neuf = rattaché à aucun groupe -> l'appli demande l'année puis le TP
function cptFin(){ cptVue = null; cptSave(); render(); }
async function cptInscrire(){
  const ps = $("cps").value.trim(), a = $("cp1").value, b = $("cp2").value;
  if(!/^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$/.test(ps)){ cptErr = "Pseudo : 3 à 20 caractères (lettres, chiffres, . _ -), sans espace."; return cptMaj(); }
  const em0 = $("cem0").value.trim().toLowerCase();
  if(!MAIL_RE.test(em0)){ cptErr = "Adresse e-mail incorrecte."; return cptMaj(); }
  if(sonneVulgaire(ps)){ cptErr = "Ce pseudo n'est pas accepté, choisis-en un autre."; return cptMaj(); }
  if(!/^\d{4,6}$/.test(a)){ cptErr = "Le code doit faire 4 à 6 chiffres."; return cptMaj(); }
  if(a!==b){ cptErr = "Les deux codes ne sont pas pareils."; return cptMaj(); }
  let s; try{ s = await rpc("compte_creer", {p_pseudo:ps, p_pin:a}); }catch{ cptErr = "Pas de connexion internet."; return cptMaj(); }
  if(!s.ok){ cptErr = {pris:"Ce pseudo est déjà pris, choisis-en un autre.", pseudo:"Ce pseudo n'est pas accepté, choisis-en un autre.", pin:"Le code doit faire 4 à 6 chiffres.", trop:"Trop d'inscriptions en ce moment : réessaie dans une minute."}[s.err] || "Erreur, réessaie."; return cptMaj(); }
  cpt = {ps:s.pseudo, jeton:s.jeton, n:a.length, h:await pinHash(s.pseudo, a)}; store.set("cpt", cpt); sessionStorage.setItem("edt.ouvert", cpt.jeton);
  store.set("sansCompte", false); annee = null; tp = null; ["annee","tp","charteCpt"].forEach(k=>localStorage.removeItem("edt."+k));   // compte neuf : charte à signer, aucun groupe
  toast("Compte créé !"); cptSave(); cptMailSaisi = em0; cptGo("email"); cptEmail();   // puis e-mail, charte, année et TP
}
async function cptConnecter(){
  const ps = $("cps").value.trim(), p = $("cp1").value;
  if(!ps || !/^\d{4,6}$/.test(p)){ cptErr = "Entre ton pseudo et ton code (4 à 6 chiffres)."; return cptMaj(); }
  let s; try{ s = await rpc("compte_connexion", {p_pseudo:ps, p_pin:p}); }catch{ cptErr = "Pas de connexion internet."; return cptMaj(); }
  if(!s.ok) return cptRefus(s, ps);
  cpt = {ps:s.pseudo, jeton:s.jeton, n:p.length, h:await pinHash(s.pseudo, p)};
  store.set("sansCompte", false);
  cptOuvrir(s, true);
}
function cptRefus(s, ps){
  if(s.err==="bloque"){ cptBloque = {ps, fin:Date.now()+s.secondes*1000}; return cptGo("bloque"); }
  cptErr = s.err==="trop" ? "Trop d'essais en ce moment : réessaie dans une minute." : s.reste ? `Code incorrect (${s.reste} essai${s.reste>1?"s":""} restant${s.reste>1?"s":""})` : cpt && cptVue==="verrou" ? "Code incorrect" : "Pseudo ou code incorrect.";
  cptPin = ""; cptMaj(true);
}
let cptBloque = null;
// déverrouillage par code (appareil déjà connecté) : vérifié par le serveur (5 erreurs = bloqué 5 min) ; hors ligne, par le hachage du code gardé sur l'appareil
async function cptTape(ch){
  if(cptBusy) return;
  if(ch==="<") cptPin = cptPin.slice(0,-1); else if(cptPin.length < (cpt.n||4)) cptPin += ch;
  cptErr = ""; cptMaj();
  if(cptPin.length < (cpt.n||4)) return;
  cptBusy = true; let s = null;
  try{ s = await rpc("compte_connexion", {p_pseudo:cpt.ps, p_pin:cptPin, p_ancien:cpt.jeton}); }catch{}
  cptBusy = false;
  if(s?.ok) return cptOuvrir(s, false);
  if(s) return cptRefus(s, cpt.ps);
  if(cpt.h && await pinHash(cpt.ps, cptPin)===cpt.h){ sessionStorage.setItem("edt.ouvert", cpt.jeton); return cptGo(null); }
  cptErr = "Pas de connexion internet, ou code incorrect."; cptPin = ""; cptMaj(true);
}
const ICO_DEL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5-6z"/><path d="M12 10l4 4M16 10l-4 4"/></svg>`;
const ICO_LOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
// met à jour seulement les points et le message (pas de redessin : le clavier ne saute pas)
function cptMaj(secoue){
  const e = $("cerr"); if(e) e.textContent = cptErr;
  const d = $("cdots"); if(d){ d.innerHTML = Array.from({length:cpt?.n||4}, (_,i)=>`<i class="${i<cptPin.length?"f":""}"></i>`).join("");
    if(secoue){ d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake"); } }
}
const MAIL_RE = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i;
const MAIL_ERR = {format:"Adresse e-mail incorrecte.", pris:"Cette adresse est déjà utilisée par un autre compte.", attends:"Attends une minute avant de redemander un code.",
  code:"Code incorrect.", expire:"Code expiré : redemande un code.", essais:"Trop d'essais : redemande un code.", jeton:"Compte introuvable : reconnecte-toi.", envoi:"Le mail n'a pas pu partir : réessaie plus tard."};
let cptCodeEnvoye = false, cptMailSaisi = "";
// compte sans e-mail (ou e-mail pas confirmé) : on le demande ; « Plus tard » = observateur jusqu'à la prochaine ouverture
async function cptMailMaj(){ if(!cptOuvert()) return;
  try{ const s = await rpc("compte_email", {p_jeton:cpt.jeton}); if(!s.ok) return;
    const refus = cptMail?.attente && !s.email;   // le créateur a refusé l'adresse
    cptMail = {id:s.id, email:s.email, ok:!!s.email_ok, actif:!!s.mail_actif, pseudoRefuse:!!s.pseudo_refuse, attente:!!s.email_attente}; store.set("cptMail", cptMail);
    if(!membre() && !cptMail.attente && !cptVue && (refus || !sessionStorage.getItem("edt.mailPlusTard"))){ closeSheet(); cptGo(cptMail.pseudoRefuse ? "pseudo" : "email");
      if(refus){ cptErr = "Ton adresse e-mail a été refusée par le créateur. Donne ta vraie adresse."; cptMaj(); } } }catch{} }
async function cptRenommer(){
  const ps = ($("cpsn")?.value || "").trim();
  if(!/^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$/.test(ps)){ cptErr = "Pseudo : 3 à 20 caractères (lettres, chiffres, . _ -), sans espace."; return cptMaj(); }
  if(sonneVulgaire(ps)){ cptErr = "Ce pseudo n'est pas accepté, choisis-en un autre."; return cptMaj(); }
  try{ const s = await rpc("compte_renommer", {p_jeton:cpt.jeton, p_pseudo:ps});
    if(!s.ok){ cptErr = s.err==="pris" ? "Ce pseudo est déjà pris, choisis-en un autre." : "Ce pseudo n'est pas accepté, choisis-en un autre."; return cptMaj(); }
    cpt = {...cpt, ps:s.pseudo}; store.set("cpt", cpt); cptMail = {...cptMail, pseudoRefuse:false}; store.set("cptMail", cptMail);
    toast("Pseudo changé"); cptGo(null); cptMailMaj();
  }catch{ cptErr = "Pas de connexion internet."; cptMaj(); }
}
async function cptEmail(){
  const em = ($("cem")?.value || "").trim().toLowerCase();
  if(!MAIL_RE.test(em)){ cptErr = MAIL_ERR.format; return cptMaj(); }
  try{
    const st = await rpc("compte_email", {p_jeton:cpt.jeton}), actif = !!st.mail_actif; let s;
    if(actif){ const r = await fetch(`${SUPA_URL}/functions/v1/mail`, {method:"POST", headers:hdr(), body:JSON.stringify({action:"code", jeton:cpt.jeton, email:em})}); s = await r.json(); }
    else s = await rpc("email_definir", {p_jeton:cpt.jeton, p_email:em});
    if(!s.ok){ cptErr = MAIL_ERR[s.err] || "Erreur, réessaie."; return cptMaj(); }
    cptMail = {email:em, ok:false, actif}; store.set("cptMail", cptMail); cptMailSaisi = em;
    if(actif){ cptCodeEnvoye = true; cptErr = ""; $("app").dataset.cv = ""; renderCpt(); toast("Code envoyé à " + em); }
    else { toast("E-mail enregistré"); cptGo(null); }
  }catch{ cptErr = "Pas de connexion internet."; cptMaj(); }
}
async function cptCode(){
  const c = ($("ccode")?.value || "").trim();
  if(!/^\d{6}$/.test(c)){ cptErr = "Le code fait 6 chiffres."; return cptMaj(); }
  try{ const s = await rpc("email_valider", {p_jeton:cpt.jeton, p_code:c});
    if(!s.ok){ cptErr = (MAIL_ERR[s.err] || "Erreur, réessaie.") + (s.reste>0 ? ` (${s.reste} essai${s.reste>1?"s":""} restant${s.reste>1?"s":""})` : ""); return cptMaj(); }
    cptMail = {...cptMail, ok:true, attente:!!s.attente}; store.set("cptMail", cptMail); cptCodeEnvoye = false; toast(s.attente ? "Code bon. Le créateur doit encore valider ton adresse." : "E-mail confirmé"); cptGo(null);
  }catch{ cptErr = "Pas de connexion internet."; cptMaj(); }
}
function cptPlusTard(){ sessionStorage.setItem("edt.mailPlusTard", "1"); cptCodeEnvoye = false; cptGo(null); }
function renderCpt(){
  const top = `<div class="acc"><img src="icon.png" width="64" style="border-radius:15px" alt="">`;
  let h = "";
  if(cptVue==="accueil") h = `${top}<h1>Bienvenue !</h1><p class="sub">Ton emploi du temps, tes devoirs et ceux de ton TP.</p>
    <div class="arow"><button class="abtn dark" onclick="cptGo('inscription')">Créer un compte</button><button class="abtn" onclick="cptGo('connexion')">Se connecter</button></div>
    <button class="abtn big" onclick="sansCompte()">Utiliser l'appli sans compte</button>
    <p class="small"><em>Le compte est facultatif. Il relie tes appareils : tes devoirs cochés, tes annonces vues, ton année et ton TP sont les mêmes sur ton téléphone et ton ordinateur. Il demande un pseudo, un code et ton e-mail (visible seulement par le créateur). Sans compte, tu peux tout regarder, mais pas participer.</em></p></div>`;
  else if(cptVue==="inscription") h = `${top}<h1>Créer mon compte</h1><p class="sub">Choisis un pseudo et un code.</p>
    <label>Pseudo</label><input id="cps" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ex : Tom17">
    <label>Adresse e-mail <small>(visible seulement par le créateur)</small></label><input id="cem0" type="email" maxlength="200" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="prenom.nom@etudiant.univ-lr.fr">
    <label>Code (4 à 6 chiffres)</label><input id="cp1" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password">
    <label>Retape le code</label><input id="cp2" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" onkeydown="if(event.key==='Enter') cptInscrire()">
    <p class="cerr" id="cerr">${esc(cptErr)}</p>
    <button class="abtn dark" onclick="cptInscrire()">Créer mon compte</button>
    <button class="alink" onclick="cptGo('connexion')">J'ai déjà un compte</button>
    <button class="alink" onclick="cptGo('accueil')">Retour</button></div>`;
  else if(cptVue==="connexion") h = `${top}<h1>Connexion</h1><p class="sub">À faire une seule fois sur cet appareil.</p>
    <label>Pseudo</label><input id="cps" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false">
    <label>Code</label><input id="cp1" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" onkeydown="if(event.key==='Enter') cptConnecter()">
    <p class="cerr" id="cerr">${esc(cptErr)}</p>
    <button class="abtn dark" onclick="cptConnecter()">Me connecter</button>
    <button class="alink" onclick="cptGo('inscription')">Pas de compte ? Inscris-toi</button>
    <button class="alink" onclick="cptGo('accueil')">Retour</button></div>`;
  else if(cptVue==="bloque"){
    h = `${top}<div class="ring warn">${ICO_LOCK}</div><h1>Trop d'essais</h1><p class="sub">5 mauvais codes pour ${esc(cptBloque?.ps||"ce compte")}. Par sécurité, le compte est bloqué.</p>
    <div class="acd" id="ccd"></div><p class="sub">avant de pouvoir réessayer</p>
    <p class="small">Code oublié ? Continue sans compte et écris un message au créateur avec ton pseudo.</p>
    <button class="abtn" onclick="cptOubli('accueil')">Continuer sans compte</button></div>`;
    const tick = () => { const s = Math.max(0, Math.ceil(((cptBloque?.fin||0)-Date.now())/1000)); const c = $("ccd"); if(c) c.textContent = `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; if(!s){ clearInterval(cptTimer); cptGo(cpt ? "verrou" : "connexion"); } };
    clearInterval(cptTimer); cptTimer = setInterval(tick, 1000); setTimeout(tick);
  }
  else if(cptVue==="pseudo") h = `${top}<h1>Change de pseudo</h1><p class="sub">Ton pseudo <b>« ${esc(cpt?.ps||"")} »</b> n'est pas accepté : il n'a pas sa place dans une appli faite pour les étudiants. Choisis-en un autre pour continuer à participer.</p>
    <label>Nouveau pseudo</label><input id="cpsn" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" onkeydown="if(event.key==='Enter') cptRenommer()">
    <p class="small">C'est aussi avec ce pseudo que tu te connecteras sur un autre appareil.</p>
    <p class="cerr" id="cerr">${esc(cptErr)}</p>
    <button class="abtn dark" onclick="cptRenommer()">Valider</button>
    <button class="alink" onclick="cptPlusTard()">Plus tard : seulement regarder (observateur)</button></div>`;
  else if(cptVue==="email") h = `${top}<h1>Ton adresse e-mail</h1><p class="sub">Pour participer (devoirs, discussion, annonces, notes, notifications), ton compte <b>${esc(cpt?.ps||"")}</b> a besoin d'une adresse e-mail. Elle n'est visible que par le créateur, pour pouvoir te répondre.</p>
    <label>Adresse e-mail</label><input id="cem" type="email" maxlength="200" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(cptMailSaisi || cptMail?.email || "")}" ${cptCodeEnvoye?"readonly":""} onkeydown="if(event.key==='Enter') cptEmail()">
    ${cptCodeEnvoye ? `<label>Code reçu par mail (6 chiffres)</label><input id="ccode" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" onkeydown="if(event.key==='Enter') cptCode()">
    <p class="small">Regarde aussi dans les courriers indésirables.</p>` : ""}
    <p class="cerr" id="cerr">${esc(cptErr)}</p>
    <button class="abtn dark" onclick="${cptCodeEnvoye ? "cptCode()" : "cptEmail()"}">${cptCodeEnvoye ? "Valider le code" : "Continuer"}</button>
    ${cptCodeEnvoye ? `<button class="alink" onclick="cptCodeEnvoye=false; $('app').dataset.cv=''; renderCpt()">Changer d'adresse ou renvoyer le code</button>` : ""}
    <button class="alink" onclick="cptPlusTard()">Plus tard : seulement regarder (observateur)</button></div>`;
  else {   // verrou : appareil déjà connecté
    cptVue = "verrou";
    h = `<div class="acc lockscr"><div class="av">${esc((cpt.ps[0]||"?").toUpperCase())}</div><h1>Bonjour ${esc(cpt.ps)} !</h1><p class="sub">Entre ton code</p>
    <div class="cdots" id="cdots"></div><p class="cerr" id="cerr">${esc(cptErr)}</p>
    <div class="pad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button onclick="cptTape('${n}')">${n}</button>`).join("")}
      <span></span><button onclick="cptTape('0')">0</button><button class="t" onclick="cptTape('<')" aria-label="Effacer">${ICO_DEL}</button></div>
    <button class="alink" onclick="cptOubli('connexion')">Ce n'est pas toi ? Changer de compte</button>
    <button class="alink" onclick="cptOubli('inscription')">Pas de compte ? Inscris-toi</button></div>`;
  }
  $("app").innerHTML = h; cptMaj();
}
// clavier du PC sur l'écran du code
addEventListener("keydown", e=>{ if(cptVue!=="verrou" || !cpt) return; if(/^[0-9]$/.test(e.key)) cptTape(e.key); else if(e.key==="Backspace") cptTape("<"); });
// bloc « Mon compte » de la fiche Messages
async function cptBloc(){
  if(!cpt) return `<div class="psec"><h4>Ton compte</h4><p>Sans compte, tu peux seulement regarder. Avec un compte (pseudo, code et e-mail), tu peux ajouter des devoirs, écrire, publier des annonces, prendre des notes, recevoir les notifications, et tes appareils sont reliés.</p>
    <button class="btn" onclick="closeSheet(); store.set('sansCompte', false); cptGo('accueil')">Créer un compte ou me connecter</button></div>`;
  return `<div class="psec"><h4>Ton compte · ${esc(cpt.ps)}</h4><p>À quoi il sert :</p>
    <ul class="cptuse"><li>tes devoirs cochés, les mêmes sur tous tes appareils</li><li>les annonces que tu as déjà vues</li><li>ton année et ton TP, retrouvés en te connectant ailleurs</li><li>ton thème et ton pseudo de discussion</li></ul>
    <p>E-mail : <b>${esc(cptMail?.email || "pas encore donné")}</b>${cptMail?.attente ? " (en attente de validation par le créateur)" : cptMail?.email && cptMail.actif && !cptMail.ok ? " (à confirmer)" : ""}</p>
    <button class="btn" onclick="closeSheet(); sessionStorage.removeItem('edt.mailPlusTard'); cptGo('email')">${cptMail?.email ? "Changer d'e-mail" : "Ajouter mon e-mail"}</button>
    <button class="btn" onclick="if(confirm('Te déconnecter de cet appareil ?')) cptOubli('accueil')">Me déconnecter de cet appareil</button></div>`;
}
