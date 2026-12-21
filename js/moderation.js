// Modération : filtre des mots et pseudos vulgaires, liens interdits, alertes au créateur.
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

/* ======== mots vulgaires : remplacés par des étoiles + alerte à l'auteur ======== */
// même filtre côté serveur (public.filtre_texte, public.pseudo_vulgaire) : l'appli prévient l'auteur, le serveur masque quoi qu'il arrive
// pas de préfixes trop courts : batardeau, salopette, branlant, niquel, cul-de-sac sont des mots normaux
const BAD_W = new Set(("con cons conne connes pd pds fdp ntm tg ptn nique niquer niquez niques bite bites chatte merde merdes putain putains pute putes "+
  "salope salopes salaud salauds salopard batard batards batarde enfoire enfoires encule encules bouffon bouffons abruti abrutis abrutie "+
  "debile debiles cretin cretins cretine imbecile imbeciles gogol gogols mongol triso chier chiant chiante chiasse foutre suce teub zob "+
  "tapette tapettes gouine gouines tafiole fiotte negro negros negre negres bougnoule youpin bicot branleur branleurs branlette pouffiasse petasse "+
  "fuck fucking shit bitch bitches dick cunt whore asshole nigga nigger").split(" "));
const BAD_P = ["connard","connass","encul","enfoir","putain","merde","merdi","fuck","bitch","couill","bougnoul","pouffias","petass","trouducul"];
const LEET = {0:"o",1:"i",3:"e",4:"a",5:"s",7:"t","@":"a","$":"s"};
const isBad = n => BAD_W.has(n) || BAD_P.some(p=>n.startsWith(p));
function phon(t){ let s = String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[013457@$]/g,c=>LEET[c]).replace(/[^a-z]/g,"");
  s = s.replace(/ph/g,"f").replace(/qu/g,"k").replace(/ck/g,"k").replace(/ch/g,"X").replace(/c([aoulr])/g,"k$1").replace(/c/g,"s").replace(/q/g,"k")
       .replace(/y/g,"i").replace(/h/g,"").replace(/X/g,"ch").replace(/eau/g,"o").replace(/au/g,"o").replace(/[ae]i/g,"e");
  return s.replace(/(.)\1+/g,"$1"); }
const VULG_RE = /(bit|teub|zeub|zob|zizi|zgeg|chibr|kekete|kouil|chate|nike[rz]|niktam|ntm|fdp|^pute|putes?$|puten|salop|enkul|ankul|kul$|konar|konas|merd|batar|tapet|gouin|fiot|branl|suse|sukmoi|susmoi|foutr|negr|niga|niger|fuk|shit|dik|kunt|penis|vagin|nichon|nibar|porn|sodo|troudu|^pd|pd$|sex|nazi|itler)/;   // même liste que pseudo_vulgaire (serveur/historique/vigilance-2026-12-13.sql)
const sonneVulgaire = t => !!t && (VULG_RE.test(phon(t)) || String(t).split(/[^\p{L}\p{N}@$]+/u).some(w => w && rude(w)));
console.assert(sonneVulgaire("bitalhair") && sonneVulgaire("Bitalaire") && sonneVulgaire("GrossBit") && sonneVulgaire("SuceMoi") && !sonneVulgaire("Nicolas") && !sonneVulgaire("Chateau") && !sonneVulgaire("Computer"), "pseudos vulgaires");
function rude(w){
  const n = w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[013457@$]/g,c=>LEET[c]);
  return isBad(n) || isBad(n.replace(/(.)\1{2,}/g,"$1")) || isBad(n.replace(/(.)\1{2,}/g,"$1$1"));   // merdeeee, connnnard
}
// liens autorisés : l'université (ENT, Moodle, IUT…), le gouvernement et des sites du bâtiment ; même liste côté serveur (public.filtre_texte)
const OK_HOSTS = ["univ-lr.fr","univ-larochelle.fr","gouv.fr","cerema.fr","cstb.fr","afnor.org","ademe.fr","ffbatiment.fr","batiweb.com","lemoniteur.fr","qualiteconstruction.com","azertypib.github.io"];
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b(?:[a-z0-9-]+\.)+(?:com|fr|net|org|io|ly|gg|xyz|be|tv|app|link|info|ru|cn|site|shop|top|online|eu|uk)\b(?:\/\S*)?/gi;
function linkOk(l){
  const host = l.replace(/^https?:\/\//i,"").split(/[/?#:]/)[0].toLowerCase();
  return OK_HOSTS.some(h => host===h || host.endsWith("."+h));
}
function clean(s, lieu){
  if(!s) return s; let rudeW = false, link = false;
  const crea = typeof estCreateur === "function" && estCreateur();   // le créateur peut partager tous les liens
  const out = s.replace(LINK, l => crea || linkOk(l) ? l : (link=true, "[lien retiré]"))
               .replace(/[\p{L}\p{N}@$]+/gu, w => rude(w) ? (rudeW=true, "*".repeat(w.length)) : w);
  if(rudeW || link){
    $("warnp").textContent = "Ton message n'a pas été envoyé : " + (rudeW && link ? "il contient des mots vulgaires et un lien sans rapport avec l'IUT ou le bâtiment."
      : rudeW ? "il contient des mots vulgaires ou insultants. Arrête ça tout de suite, ce n'est pas bien."
      : "il contient un lien sans rapport avec l'IUT ou le bâtiment.")
      + " Reste vigilant : cette appli sert aux cours et aux devoirs, elle appartient aux étudiants.";
    $("warn").classList.add("on"); setTimeout(()=>$("warn").querySelector("button").focus(),50);
    if(lieu) report(lieu, s);
    return null;   // message censuré : rien n'est envoyé (pas d'annonce vide pour tout le monde)
  }
  return out;
}

/* ======== notifications au créateur (via Supabase -> ntfy) : nouvelles personnes, connexions du jour, mots limites ======== */
// appareil anonyme : seul moyen de compter les personnes sans compte ; tables en ajout seul (illisibles avec la clé publique)
const DEV = store.get("dev") || (()=>{ const d = crypto.randomUUID(); store.set("dev", d); return d; })();
// un 2e envoi le même jour est refusé (409, clé device+jour) : voulu, sans droit de lecture pour anon
function track(nouveau){
  if(nouveau) store.set("nouv", 1);
  if(!tp) return;   // la charte vient avant le choix du TP : on attend le TP, sinon la ligne du jour part en « TP ? » (non modifiable)
  const jour = ymd(new Date());
  if(store.get("ping")===jour) return;
  store.set("ping", jour);
  const n = !!store.get("nouv"); store.set("nouv", 0);
  fetch(`${SUPA_URL}/rest/v1/connexions`, {method:"POST", headers:hdr({Prefer:"return=minimal"}),
    body:JSON.stringify({device:DEV, jour, tp, nouveau:n})}).catch(()=>{});
}
function report(lieu, texte){
  fetch(`${SUPA_URL}/rest/v1/alertes`, {method:"POST", headers:hdr({Prefer:"return=minimal"}),
    body:JSON.stringify({device:DEV, tp:tp||null, pseudo:store.get("pseudo","")||null, lieu, texte:texte.slice(0,2000)})}).catch(()=>{});
}
console.assert(clean("TP béton, cône d'Abrams, batardeau, salopette, niquel")==="TP béton, cône d'Abrams, batardeau, salopette, niquel" && clean("t'es un c0nnard, merdeee")===null, "filtre mots vulgaires");
$("warn").classList.remove("on");
