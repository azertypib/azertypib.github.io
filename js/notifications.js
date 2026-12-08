// Notifications push (rappels à 18h, annonces) et réglages.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== notifications : rappels à 18h (devoirs la veille, évaluations 2 jours avant) et nouvelles annonces ; envoyées par le service « notifs » de Supabase ======== */
const NOTIF_URL = `${SUPA_URL}/functions/v1/notifs`;
const notifOk = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const iosHorsAppli = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !(matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);
let notifPrefs = store.get("notifPrefs", {devoirs:true, evals:true, annonces:false});
let swReg = null;
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then(r=>{ swReg = r; notifMaj(); }).catch(()=>{});
const b64u = x => Uint8Array.from(atob(x.replace(/-/g,"+").replace(/_/g,"/") + "===".slice((x.length+3)%4)), c=>c.charCodeAt(0));
async function notifAbonnement(creer){
  if(!notifOk()) return null;
  swReg ||= await navigator.serviceWorker.ready;
  let sub = await swReg.pushManager.getSubscription();
  if(!sub && creer){ const { cle } = await (await fetch(NOTIF_URL)).json(); sub = await swReg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:b64u(cle) }); }
  return sub;
}
const notifEnvoyer = sub => { const j = sub.toJSON(); return rpc("notif_abonner", {p_endpoint:j.endpoint, p_p256dh:j.keys.p256dh, p_auth:j.keys.auth, p_tp:tp, p_annee:annee, p_prefs:notifPrefs}); };
// à chaque ouverture et à chaque changement de TP : le serveur garde le bon TP
async function notifMaj(){ try{ if(!notifOk() || Notification.permission!=="granted" || !store.get("notifOn")) return; const sub = await notifAbonnement(false); if(sub) await notifEnvoyer(sub); }catch{} }
// toujours après un toucher (obligatoire sur iPhone)
async function notifActiver(){
  if(!membre()){ toast(OBS_MSG); return false; }
  if(iosHorsAppli()){ toast("Installe d'abord l'appli sur l'écran d'accueil"); return false; }
  if(!notifOk()){ toast("Ce navigateur ne gère pas les notifications"); return false; }
  const p = await Notification.requestPermission();
  if(p!=="granted"){ toast("Notifications refusées : tu peux les autoriser dans les réglages du téléphone"); return false; }
  try{ const sub = await notifAbonnement(true); const r = await notifEnvoyer(sub); if(!r.ok) throw 0; store.set("notifOn", true); return true; }
  catch{ toast("Erreur : notifications pas activées, réessaie"); return false; }
}
const notifToggles = () => [["devoirs","Devoirs","la veille à 18h"],["evals","Évaluations","2 jours avant à 18h"],["annonces","Nouvelles annonces","dès qu'une annonce est publiée"]]
  .map(([k,t,d])=>`<label class="swl"><span>${t}<small>${d}</small></span><input type="checkbox" ${notifPrefs[k]?"checked":""} onchange="notifPref('${k}', this.checked)"><i class="tog"></i></label>`).join("");
async function notifPref(k, v){ notifPrefs[k] = v; store.set("notifPrefs", notifPrefs); try{ const sub = await notifAbonnement(false); if(sub) await notifEnvoyer(sub); }catch{} }
function openNotifChoix(){ sheetOpen(`<h3>Quelles notifications ?</h3>${notifToggles()}`, "C'est bon"); }
// demande au démarrage : une seule fois, et seulement là où ça peut marcher (iPhone : appli installée)
// renvoie true quand c'est réglé (affichée, ou rien à demander) ; false = réessayer plus tard
function notifDemande(){
  if(!membre() || $("ntf").classList.contains("on") || store.get("notifDemande") || !notifOk() || iosHorsAppli() || Notification.permission!=="default") return true;
  if(!tp || cptVue || ferme || $("app").querySelector(".wel") || document.querySelector("#inst.on,#maint.on,#warn.on,#pub.on,.sheet.open")) return false;
  $("ntf").classList.add("on"); return true;
}
async function notifOui(){ $("ntf").classList.remove("on"); store.set("notifDemande", 1); if(await notifActiver()) openNotifChoix(); }
function notifNon(){ $("ntf").classList.remove("on"); store.set("notifDemande", 1); }
function setTheme(t){ theme=t; store.set("theme", theme); applyTheme(); render(); openParams(); }
function renderHwSection(all){
  if(!HW_ON) return "";
  const byKey={}; all.forEach(e=>byKey[e.key]=e);
  const live=hwLive(), todo=live.filter(h=>!done[h.id]), fin=live.filter(h=>done[h.id]);
  const list = hwTab==="todo" ? todo : fin.slice().reverse();
  let h=`<div class="sect"><h2>Devoirs <span class="chip" style="font-size:12px">${esc(tdLabel(tdOf(tp)).replace("Groupe ",""))} · ${esc(tpLabel(tp))}</span></h2>
    <div class="tabs"><button class="${hwTab==="todo"?"on":""}" onclick="setHwTab('todo')"><span class="hw todo">${ICO_X}</span> À faire (${todo.length})</button>
    <button class="${hwTab==="done"?"on":""}" onclick="setHwTab('done')"><span class="hw ok">${ICO_OK}</span> Faits (${fin.length})</button></div>`;
  if(!list.length) h+=`<div class="empty">${hwTab==="todo"?"Rien à faire. Appuie sur un cours pour ajouter un devoir.":"Aucun devoir coché pour l'instant."}</div>`;
  list.forEach(x=>{
    const ev=byKey[x.ckey], due=new Date(x.due);
    h+=`<div class="hwitem" style="${colors(x.code)}">
      <input type="checkbox" class="ck" ${done[x.id]?"checked":""} onclick="toggleDone(${x.id},this.checked,this)">
      <div class="tx" onclick="${ev?`jumpTo(${jsq(x.ckey)})`:""}">${esc(x.texte)}
        <div class="meta">${esc(x.code)} · pour le ${fmtD(due,{weekday:"short",day:"numeric",month:"short"})}</div></div></div>`;
  });
  return h+`</div>`;
}
