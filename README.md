# EDT IUT La Rochelle

Appli web (PWA) d'emploi du temps pour le département Génie civil de l'IUT de La Rochelle (toutes les années publiées sur GPU : S1 à S6, alternance, licences pro) : emploi du temps, devoirs partagés, évaluations, annonces, discussion par promo, TD et TP, notifications.

Site : https://azertypib.github.io

Pas de framework ni d'étape de compilation : HTML, CSS et JavaScript simples, servis tels quels par GitHub Pages.

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page de l'appli : la structure HTML, la version (`APP_V`) et la liste des scripts à charger, dans l'ordre. |
| `css/app.css` | Tous les styles : couleurs du logo, thème clair puis sombre, téléphone puis PC. |
| `js/base.js` | Configuration (adresse Supabase, clé publique), utilitaires, état de l'appli, thème, couleurs des matières, chargement de `data.json`. |
| `js/devoirs.js` | Devoirs partagés et groupes (promo, TD, TP). |
| `js/affichage.js` | Affichage : en-tête, vues Jour et Semaine, cartouches Devoirs / Évaluations / Heures, compte à rebours des vacances. |
| `js/notifications.js` | Notifications push et leurs réglages. |
| `js/annonces.js` | Annonces : liste, publication, modification de ses propres annonces. |
| `js/messages.js` | Message au créateur (privé, réponse par mail) et discussion. |
| `js/moderation.js` | Filtre des mots et pseudos vulgaires, liens interdits, alertes au créateur. |
| `js/accueil.js` | Charte, mode observateur, choix de l'année et du TP. |
| `js/navigation.js` | Changer de jour ou de semaine, aller à un cours mis en évidence, fiche d'un cours. |
| `js/compte.js` | Compte : création, connexion, e-mail confirmé par code, pseudo, synchronisation entre appareils. |
| `js/etat-site.js` | Tirer vers le bas pour actualiser, avis « modifications en cours », site fermé, rappel d'installation. |
| `js/animations.js` | Petite pulsation au toucher et fiche d'un cours qui grandit depuis la carte touchée (désactivées si le téléphone demande moins d'animations). |
| `js/demarrage.js` | Démarrage de l'appli. Chargé en dernier. |
| `admin.html` | Page privée du créateur. Elle ne montre rien sans sa clé, qui n'est pas dans ce dépôt. |
| `data.json` | L'emploi du temps, généré automatiquement. Ne pas le modifier à la main. |
| `build.ps1` | Récupère l'emploi du temps sur GPU et écrit `data.json`. |
| `.github/workflows/update.yml` | Lance `build.ps1` une fois par jour. Les identifiants GPU sont des secrets GitHub, jamais dans le code. |
| `sw.js`, `manifest.json`, `icon.png` | Installation sur l'écran d'accueil et notifications. |

## Comment les scripts fonctionnent ensemble

Les fichiers de `js/` sont des scripts classiques, pas des modules : ils partagent les mêmes variables et fonctions globales, et les boutons de la page les appellent directement (`onclick="openSheet(...)"`). **L'ordre de chargement dans `index.html` compte** : `base.js` en premier, `demarrage.js` en dernier.

## Mettre une nouvelle version en ligne

1. Changer la version à deux endroits dans `index.html` : `const APP_V = "..."` et les `?v=...` de chaque fichier. Les `?v=` forcent les téléphones à recharger les fichiers.
2. Envoyer les fichiers modifiés, en terminant par `index.html`.
3. Les appareils déjà ouverts voient la nouvelle version au prochain chargement des données et rechargent tout seuls.

## Tester en local

Servir le dossier avec n'importe quel petit serveur web (par exemple `npx serve .` ou `python -m http.server`), puis ouvrir `http://localhost:...`. Ouvrir `index.html` directement depuis le disque ne marche pas, car `data.json` est chargé par le réseau.

## Côté serveur (Supabase)

Comptes, devoirs, annonces, discussion et notifications sont stockés dans Supabase. La clé écrite dans `js/base.js` est la clé **publique**, faite pour être dans une page web. La sécurité est assurée par le serveur lui-même (règles d'accès sur chaque table et fonctions qui vérifient le compte) :
- sans compte, on peut seulement lire ;
- on ne modifie que ses propres annonces ;
- les messages au créateur ne sont lisibles que par lui.

Le détail de la base et des fonctions serveur n'est pas publié ici.
