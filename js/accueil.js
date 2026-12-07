// Accueil : charte, mode observateur, choix de l'année et du TP.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== accueil + charte (à accepter une fois avant d'entrer ; relisible depuis la fiche Messages) ======== */
// une couleur par valeur (--c) : solidarité vert, respect rouge, saccage orange, confiance bleu, esprit critique violet, entraide canard
const CHARTE = `<ul>
    <li style="--c:#2fbf6a"><b>Solidarité</b>Ce que tu ajoutes (devoirs, annonces) sert à tout le monde. On partage, on ne garde pas les infos pour soi.</li>
    <li style="--c:#e0533d"><b>Respect</b>Aucune insulte, moquerie ou propos blessant : ni dans les devoirs, ni dans les annonces, ni dans la discussion, ni dans les messages au créateur. Dans tous les cas, les mots et les liens qui n'ont pas leur place ici sont masqués automatiquement.</li>
    <li style="--c:#e8833a"><b>On ne saccage rien</b>On ne supprime pas et on ne modifie pas les devoirs des autres pour s'amuser. Une fausse info pénalise tout le monde.</li>
    <li style="--c:#2e86d4"><b>Confiance</b>On écrit seulement ce qu'on sait vraiment : la bonne date, la bonne consigne. Les autres comptent sur toi.</li>
    <li style="--c:#8e6bd8"><b>Esprit critique</b>N'écoute pas tout le monde : en cas de doute, vérifie auprès du prof ou sur l'ENT.</li>
    <li style="--c:#12808a"><b>Entraide</b>Quelqu'un est perdu ? On l'aide. Pas de dérapage, on reste entre gens bien.</li></ul>
    <p class="info"><b>Bon à savoir</b>Ta connexion à l'appli est anonyme. Tu peux donner ton prénom si tu le souhaites dans la discussion. Tout ce qui est publié et l'activité de l'appli remontent au créateur, qui veille au respect de la charte. Sans compte, tu peux seulement regarder. Le compte demande un pseudo, un code et ton e-mail : ton e-mail n'est visible que par le créateur (pour te répondre), ton code est chiffré, personne ne peut le lire.</p>
    <p class="info essai"><b>Version d'essai</b>Cette application est expérimentale : c'est un essai, encore en cours de développement. Elle peut contenir des erreurs (horaires, salles, devoirs). Garde ta vigilance et ne t'y fie pas à 100 % : en cas de doute, la référence reste l'emploi du temps officiel de l'IUT.</p>`;
const ASTUCES = `<ul>
    <li><b>Changer de jour ou de semaine</b>Glisse à gauche ou à droite, ou utilise les flèches. Touche le cartouche « Semaine » pour aller à une date précise.</li>
    <li><b>Voir un cours et ajouter un devoir</b>Touche un cours pour voir la salle, le prof et les horaires. Tu peux y ajouter un devoir : il sera visible par tous les étudiants qui suivent ce cours (ton TP, ton groupe ou toute l'année, selon le cours).</li>
    <li><b>Cocher tes devoirs</b>Coche un devoir quand tu l'as fait : ça ne compte que pour toi, les autres ne le voient pas. Un devoir disparaît 7 jours après sa date de rendu.</li>
    <li><b>Annonces et discussion</b>Les infos importantes et un fil de discussion pour tout le monde, ton groupe et ton TP.</li>
    <li><b>L'installer comme une appli</b>Ouvre d'abord le site dans ton navigateur (Safari sur iPhone, Chrome sur Android). iPhone : bouton Partager, puis « Sur l'écran d'accueil » (laisse « Ouvrir en tant qu'app web » activé), puis ouvre toujours l'appli avec l'icône EDT. Android : menu (les trois points), puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».</li>
    <li><b>Une idée, un bug ?</b>Écris un message au créateur, il lit tout.</li></ul>`;
const GUIDE = `<div class="wcard guide"><h2>Mode d'emploi</h2><p>À lire aussi : ce n'est pas la charte, c'est ce que l'appli te permet de faire.</p>${ASTUCES}</div>`;
function renderWelcome(){
  if(!cpt){ const essai = (CHARTE.match(/<p class="info essai">[\s\S]*?<\/p>/)||[""])[0];
    $("app").innerHTML = `<div class="wel"><div class="hd"><img src="icon.png" alt=""><h1>Bonjour à tous !</h1><p>Voici votre nouvel emploi du temps, fait par un étudiant pour tous les étudiants.</p></div>
    <div class="wcard"><h2>Mode observateur</h2><p>Sans compte, tu peux tout regarder : emploi du temps, devoirs, annonces et discussion. Pour ajouter ou modifier quelque chose, écrire, prendre des notes ou recevoir des notifications, il faut un compte (pseudo, code et e-mail).</p>${essai}</div>
    ${GUIDE}
    <button class="btn dark go" onclick="store.set('obsVu',1); track(true); render(); scrollTo(0,0)">Entrer</button>
    <button class="alink" style="display:block;margin:10px auto" onclick="store.set('sansCompte', false); cptGo('accueil')">Créer un compte</button></div>`; return; }
  const ok = $("welok")?.checked;
  $("app").innerHTML = `<div class="wel"><div class="hd"><img src="icon.png" alt=""><h1>Bonjour à tous !</h1><p>Voici votre nouvel emploi du temps, fait par un étudiant pour tous les étudiants.</p></div>
  <div class="wcard"><h2>La charte</h2><p>Cette application a été créée par un étudiant pour les étudiants. C'est un objet de solidarité : elle marche seulement si chacun joue le jeu.</p>${CHARTE}</div>
  ${GUIDE}
  <label class="ok"><input type="checkbox" id="welok" ${ok?"checked":""} onchange="$('welgo').disabled=!this.checked"><span>J'ai lu la charte et l'avertissement « Version d'essai », et je m'engage à respecter la charte.</span></label>
  <button class="btn dark go" id="welgo" ${ok?"":"disabled"} onclick="acceptCharte()">J'accepte et j'entre</button></div>`;
}
// clé "charte4" (23/11 soir, avec les astuces) : tout le monde re-signe une fois ; une fois signée sur cet appareil, plus jamais redemandée
// une charte signée une fois (n'importe quelle version) sur cet appareil ne revient JAMAIS : ne plus changer de clé
const charteOk = () => ["charte","charte2","charte3","charte4"].some(k => store.get(k));
function acceptCharte(){ if(!$("welok").checked) return; store.set("charte4", 1); if(cpt) store.set("charteCpt", 1); track(true); render(); scrollTo(0,0); }
function openCharte(){
  $("sheet").innerHTML = `<div class="grab"></div><h3>La charte</h3>
    <div class="wel" style="margin:0"><p class="note" style="font-size:14px">Cette application a été créée par un étudiant pour les étudiants. C'est un objet de solidarité : elle marche seulement si chacun joue le jeu.</p>${CHARTE}
    <div style="margin-top:18px">${GUIDE}</div></div>
    <div class="row"><button class="btn" onclick="openFeedback()">Retour</button></div>`;
  $("sheet").scrollTop = 0;
}

/* ======== choix de l'année (S1 = 1re année, S3 = 2e année...) : chaque année a son espace (devoirs, annonces, discussion, messages) ======== */
const YEAR_LBL = {S1:"1re année", S2:"1re année", S3:"2e année", S4:"2e année", S5:"3e année", S6:"3e année", ALT3:"2e année, alternance", ALT4:"2e année, alternance", LPBB:"Licence pro Bois", LPEC:"Licence pro EC", LPTP:"Licence pro TP"};
const YEAR_NOM = {ALT3:"Alt S3", ALT4:"Alt S4"};   // clé de data.json -> nom affiché
const lg = t => t.length > 4 ? "long" : "";   // bouton au nom long (Parcours, TP2 et RAPEBet) : texte plus petit pour rester dans la case
function renderYear(msg){
  const ys = ["S1", ...Object.keys(RAW?.years||{})];
  let h = `<div class="pick"><img src="icon.png" width="72" style="border-radius:16px"><h1>Ton année ?</h1><p>${msg?esc(msg):"On s'en souviendra sur ce téléphone."}</p><div class="opts">`;
  for(const y of ys) h += `<button class="${lg(YEAR_NOM[y]||y)}" onclick="setYear(${jsq(y)})">${esc(YEAR_NOM[y]||y)}<small style="display:block;font-size:12px;font-weight:600;color:var(--muted);margin-top:4px">${esc(YEAR_LBL[y]||"")}</small></button>`;
  h += `</div>`;
  if(tp && annee && DATA?.events?.[tp]) h += `<div><button class="back" onclick="cancelPick()">Annuler</button></div>`;
  $("app").innerHTML = h + `</div>`;
}
function setYear(y){
  if(y!==annee){   // autre année = autre espace : on oublie le TP et les listes de l'ancienne année
    annee=y; PROMO=y; store.set("annee",y); DATA=yearData();
    tp=null; store.set("tp",null); homework=[]; store.set("hw",[]); chatMsgs=[];
  }
  pickYear=false; pickStep=1; pickTd=null; render();
}

/* ======== choix du groupe ======== */
function renderPick(){
  const groups = DATA.groups || {}, ks = Object.keys(groups);
  if(ks.length===1 && groups[ks[0]].length===1) return pickTp(groups[ks[0]][0]);   // un seul groupe (S6, licence pro…) : rien à choisir
  let h=`<div class="pick"><img src="icon.png" width="72" style="border-radius:16px">`;
  if(!pickTd){
    h+=`<h1>Ton groupe ?</h1><p>${esc(YEAR_NOM[PROMO]||PROMO)} · ${esc(YEAR_LBL[PROMO]||"")}</p><div class="opts">`;
    for(const td of Object.keys(groups)) h+=`<button class="${lg(tdLabel(td).replace("Groupe ",""))}" onclick="pickGroup(${jsq(td)})">${esc(tdLabel(td).replace("Groupe ",""))}</button>`;
    h+=`</div><button class="back" onclick="pickYear=true;render()">‹ Changer d'année</button>`;
  }else{
    h+=`<h1>Ton TP ?</h1><p>${esc(tdLabel(pickTd))}</p><div class="opts">`;
    for(const t of groups[pickTd]) h+=`<button class="${lg(tpLabel(t))}" onclick="pickTp(${jsq(t)})">${esc(tpLabel(t))}</button>`;
    h+=`</div><button class="back" onclick="pickGroup(null)">‹ Changer de groupe</button>`;
  }
  if(tp && DATA.events[tp]) h+=`<div><button class="back" onclick="cancelPick()">Annuler</button></div>`;
  $("app").innerHTML = h+`</div>`;
}
function startPick(){ pickYear=true; pickStep=1; pickTd=null; render(); }
function pickGroup(td){ pickTd=td; const l=DATA.groups[td]; if(td && l.length===1) return pickTp(l[0]); render(); }
function pickTp(t){ tp=t; store.set("tp",t); pickStep=null; pickTd=null; homework=[]; store.set("hw",[]); annonces=[]; store.set("ann",[]); chatMsgs=[]; render(); loadHw(); loadAnn(); loadChat(); }
function cancelPick(){ pickYear=false; pickStep=null; pickTd=null; render(); }
