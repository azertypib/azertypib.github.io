// Base : configuration Supabase, utilitaires, état de l'appli, thème, couleurs des matières, chargement de l'emploi du temps (data.json).
// Fichier chargé par index.html, dans l'ordre ; les fonctions sont partagées entre fichiers (pas de modules).

if(window.AbortSignal && AbortSignal.timeout){ const f0 = window.fetch.bind(window); window.fetch = (u, o={}) => f0(u, o.signal ? o : {...o, signal: AbortSignal.timeout(12000)}); }
/* ======== Configuration de la base des devoirs (Supabase) ======== */
// 3e ligne : liens directs vers les pages de connexion de l'université (ENT, messagerie, Moodle)
// adresses générales, sans rien de personnel : sans session ouverte, chacune mène à la page de connexion (vérifié le 23/11 avec un navigateur vierge)
const LINKS = {moodle:"https://moodle.univ-lr.fr/", mail:"https://bluemind-etudiant.univ-lr.fr/", ent:"https://authentification.univ-lr.fr/kc/realms/lruniv/protocol/cas/login?service=https://entfront.univ-lr.fr/uPortal/Login"};
const SUPA_URL = "https://oysfbsdpdcjpufrfpmjx.supabase.co";
const SUPA_KEY = "sb_publishable_qHE46e33ZJ-_AFLZkXG4YA_ty7QAaXx";   // cle publique, faite pour etre dans la page

/* ======== utilitaires ======== */
const $ = id => document.getElementById(id);
// valeur à mettre dans un onclick="f(…)" : chaîne JS sûre (esc seul ne suffit pas : le navigateur redécode &#39; en apostrophe avant d'exécuter)
const jsq = v => esc(JSON.stringify(String(v ?? "")));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtH = d => d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}).replace(":","h");
const fmtD = (d,o) => d.toLocaleDateString("fr-FR",o);
const DAYS = ["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
const TYPES = {DS:"Examen",PRTUT:"Projet",PRTUT1:"Projet",PRTUT2:"Projet"};
const typeLbl = t => TYPES[t] || t || "";
const sameDay = (a,b) => a.toDateString() === b.toDateString();
// journée finie = jour passé, ou aujourd'hui après 18h : on la grise (avant, seul le trait rouge de l'heure bouge)
const dayDone = d => { const f=new Date(d); f.setHours(18,0,0,0); return now>=f; };
function monday(d){ const x=new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; }
function isoWeek(d){ const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())); const n=t.getUTCDay()||7;
  t.setUTCDate(t.getUTCDate()+4-n); const y=new Date(Date.UTC(t.getUTCFullYear(),0,1)); return Math.ceil(((t-y)/864e5+1)/7); }
function toast(msg){ const t=$("toast"); t.textContent=msg; t.style.display="block"; clearTimeout(toast.h); toast.h=setTimeout(()=>t.style.display="none",2200); }
const store = {
  get(k,d){ try{ const v=localStorage.getItem("edt."+k); return v==null?d:JSON.parse(v);}catch{ return d; } },
  set(k,v){ localStorage.setItem("edt."+k, JSON.stringify(v)); window.cptHook?.(k); if(k==="tp") window.notifMaj?.(); }   // compte : envoie les changements
};
// déménagement (23/11) : l'ancienne adresse renvoie ici avec les réglages de l'appareil dans #migr=… (JSON en base64url des clés edt.*) ; on ne remplace rien d'existant
try{ const m = location.hash.match(/^#migr=([A-Za-z0-9_-]+)$/);
  if(m){ const o = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g,"+").replace(/_/g,"/")))));
    for(const [k,v] of Object.entries(o)) if(/^edt\.[A-Za-z0-9]+$/.test(k) && typeof v==="string" && localStorage.getItem(k)==null) localStorage.setItem(k, v);
    history.replaceState(null, "", location.pathname); } }catch{}

/* ======== etat ======== */
// data.json = S1 (racine) + autres années dans "years" (ex. years.S3) ; DATA = la partie de l'année choisie
let RAW = store.get("data", null);
let annee = store.get("annee", null) || (String(store.get("tp","")).startsWith("S3") ? "S3" : store.get("tp") ? "S1" : null);
const yearData = () => !RAW ? null : (!annee || annee==="S1") ? RAW : (RAW.years?.[annee] || null);
let DATA = yearData();
let tp = store.get("tp", null);
let view = store.get("view", innerWidth < 800 ? "jour" : "semaine");
let hwTab = "todo";
let homework = store.get("hw", []);           // devoirs partages du TP (cache local)
let done = store.get("done", {});              // coches personnelles : { idDevoir: true }
let now = new Date();
// jour affiché à l'ouverture : aujourd'hui, ou le jour de cours suivant après 18h (vendredi 18h, samedi, dimanche → lundi)
// sauf le vendredi de 18h à minuit : on reste sur vendredi, qui affiche le récap de la semaine (tant qu'on ne l'a pas quitté)
const recapSoir = () => { const n=new Date(); return n.getDay()===5 && n.getHours()>=18 && store.get("recapVu")!==n.toDateString(); };
function startDay(){ const d=new Date(); d.setHours(12,0,0,0); if(new Date().getHours()>=18 && !recapSoir()) d.setDate(d.getDate()+1); while(d.getDay()===0||d.getDay()===6) d.setDate(d.getDate()+1); return d; }
let week = monday(startDay());
let dayIdx = (startDay().getDay()+6)%7;
let pickStep = null, pickTd = null, pickYear = false;
let sheetKey = null, editing = null;

/* ======== theme clair / sombre (par defaut : celui du telephone) ======== */
const svg = p => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON_ANN  = svg('<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>');
const ICON_SUN  = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const ICON_MOON = svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>');
const ICON_MSG  = svg('<path d="M20 15.5a2 2 0 0 1-2 2H8l-4 3.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 12.5h5"/>');
const ICON_CHAT = svg('<path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.6A8.4 8.4 0 1 1 21 11.5z"/><path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01" stroke-width="3"/>');
const ICON_GEAR = svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>');
const ICON_SHARE = svg('<path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');
const ICO_PEN = `<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const TI = { hw:'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>', ds:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  room:'<path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><path d="M14 12h.01"/>', hours:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>' };
const ICON_PREV = svg('<path d="m15 5-7 7 7 7"/>');
const ICON_NEXT = svg('<path d="m9 5 7 7-7 7"/>');
let theme = store.get("theme", matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");
function applyTheme(){ document.documentElement.dataset.theme = theme; document.querySelector('meta[name="theme-color"]').content = theme==="dark" ? "#141312" : "#f4f2ee"; }
function toggleTheme(){ theme = theme==="dark" ? "light" : "dark"; store.set("theme", theme); applyTheme(); render(); }
applyTheme();

/* ======== couleurs par matiere ======== */
const PALETTE=[8,200,145,280,35,330,175,240,95,15,260,55,120,300];
const hue={};
function colors(code){
  if(!(code in hue)){ let h=0; for(const ch of code) h=(h*31+ch.charCodeAt(0))>>>0; hue[code]=PALETTE[h%PALETTE.length]; }
  const h=hue[code], dark=theme==="dark";
  // couleurs des maquettes (Graphite vif) : fond plein du module, plus lumineux
  return dark ? `--c:hsl(${h} 62% 50%);--bgc:hsl(${h} 45% 25%);--fg:hsl(${h} 40% 95%)`
              : `--c:hsl(${h} 62% 50%);--bgc:hsl(${h} 85% 90%);--fg:hsl(${h} 40% 20%)`;
}

/* ======== donnees ======== */
function events(){
  if(!DATA || !tp || !DATA.events[tp]) return [];
  return DATA.events[tp].map(e=>({...e, s:new Date(e.start), e:new Date(e.end), key:e.code+"|"+e.start, name:DATA.names?.[e.code]||""}));
}
// Pages garde la page 10 min en cache : on compare avec la version en ligne (APP_V, écrite dans index.html) et on recharge si elle a changé.
async function checkUpdate(){
  try{
    const t = await (await fetch(location.pathname+"?check="+Date.now(), {cache:"no-store"})).text();
    const v = (t.match(/const APP_V = "([^"]+)"/)||[])[1];
    if(v && v!==APP_V) location.replace(location.pathname+"?v="+v);
  }catch{}
}
const pareil = (k, v) => localStorage.getItem("edt."+k) === JSON.stringify(v);
async function loadData(){
  checkUpdate();
  try{
    const r = await fetch("data.json?t="+Date.now(), {cache:"no-store"});
    if(!r.ok) throw 0;
    const nv = await r.json(); if(RAW && pareil("data", nv)) return;   // même emploi du temps : rien à redessiner
    RAW = nv; store.set("data", RAW); DATA = yearData();
  }catch{ if(!DATA) toast("Pas de connexion"); }
  render();
}
