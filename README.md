# Optiquea — version web (PWA)

App d'entraînement aux tracés d'optique géométrique : 12 niveaux, tracé des rayons au doigt ou à l'Apple Pencil, validation géométrique, conclusion chiffrée, étoiles et déverrouillage progressif. Convention de signes du cours (distances algébriques, OA < 0 objet réel, f' > 0 convergente).

Zéro dépendance, HTML/CSS/JS vanilla :

- `index.html` — structure des deux écrans (niveaux, construction)
- `style.css` — planche de géométrie imprimée (papier crème, encre noire, couleurs franches)
- `levels.js` — les 12 niveaux et la fabrique des trois rayons particuliers, portés depuis la version Swift (`~/workspace/optiquea/`)
- `app.js` — validation des tracés, rendu canvas, interface, progression en `localStorage`
- `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` — PWA installable et hors-ligne

Lancer en local : servir le dossier en HTTP (le service worker exige http(s), pas `file://`), par exemple `python3 -m http.server`. Sur iPad : ouvrir l'URL dans Safari, Partager → « Sur l'écran d'accueil ».
