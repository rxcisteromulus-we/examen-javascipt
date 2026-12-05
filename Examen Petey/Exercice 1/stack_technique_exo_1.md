# Stack Technique & Architecture — Exercice 1 (L2 MIAGE · IUA)

Ce document présente uniquement la **pile technologique** et l'**architecture des fichiers essentiels** de l'application **Carte interactive des lieux utiles à Abidjan** (*Cocody et Yopougon*).

---

## 1. Vue d'ensemble des fichiers essentiels

| Fichier | Rôle principal |
| --- | --- |
| `index.html` | Point d'entrée HTML5 : définit la structure de la page (en-tête, filtres, liste synchronisée, conteneur de carte) et charge Leaflet et `app.js`. |
| `style.css` | Feuille de style CSS3 : thème sombre *Cyber-Émeraude*, mise en page Flexbox / CSS Grid, assombrissement des tuiles OpenStreetMap et responsive mobile. |
| `app.js` | Cœur logique en JavaScript ES6+ : initialise Leaflet, charge et valide `lieux.json` via `fetch()`, filtre les lieux, synchronise la liste et les marqueurs et protège contre les failles XSS. |
| `lieux.json` | Base de données statique au format JSON contenant 12 lieux étudiants réels (6 à Cocody, 6 à Yopougon). |
| `README.md` | Documentation de lancement sur serveur HTTP local (`python3 -m http.server` / Live Server) et plan de soutenance de 5 minutes. |

---

## 2. Stack technique détaillée

| Couche | Technologie / Outil utilisé | Fichier concerné | Rôle dans l'application |
| --- | --- | --- | --- |
| Structure & Sémantique | HTML5 + attributs ARIA (`hidden`, `role`, `aria-label`) | `index.html` | Définit l'en-tête, le formulaire de recherche, les sélecteurs, la liste vide et la zone de carte. |
| Mise en forme & Responsive | CSS3 natif (`:root`, Flexbox, CSS Grid, `@media`, `filter`) | `style.css` | Applique la palette sombre `#070B0E` / `#00F5A0`, adapte la mise en page sur mobile et assombrit les tuiles OSM. |
| Typographie | Google Fonts (*Space Grotesk*, *Plus Jakarta Sans*, *JetBrains Mono*) | `index.html`, `style.css` | Distingue les titres, le texte courant et les coordonnées / compteurs tabulaires. |
| Logique & Manipulation DOM | JavaScript ES6+ (`'use strict'`, `async/await`, `fetch()`, `Map`, `createElement`, `textContent`) | `app.js` | Gère l'état global, valide le JSON, applique les filtres combinés et met à jour le DOM sans risque XSS. |
| Cartographie interactive | Leaflet v1.9.4 + tuiles OpenStreetMap (CDN) | `index.html`, `app.js`, `style.css` | Affiche la carte centrée sur Abidjan, les marqueurs colorés par catégorie et les fiches popup. |
| Données structurées | JSON (tableau de 12 objets géolocalisés) | `lieux.json` | Stocke les fiches (`id`, `nom`, `categorie`, `commune`, `latitude`, `longitude`) chargées par `fetch()`. |
| Documentation & Exécution | Serveur HTTP local (`python3 -m http.server` / Live Server) | `README.md` | Permet l'exécution de `fetch('./lieux.json')` côté navigateur sans blocage `file://`. |

---

## 3. Schéma d'architecture et flux entre les fichiers

```text
                       ┌────────────────────────────────────┐
                       │          SERVEUR HTTP LOCAL        │
                       │ (python -m http.server / LiveServ) │
                       └─────────────────┬──────────────────┘
                                         │ sert
          ┌──────────────────────────────┼──────────────────────────────┐
          ▼                              ▼                              ▼
┌───────────────────┐          ┌───────────────────┐          ┌───────────────────┐
│    index.html     │─────────►│     style.css     │          │    lieux.json     │
│ Structure HTML5   │ charge   │ Thème sombre +    │          │ 12 fiches GPS     │
│ + CSS/JS Leaflet  │          │ Flexbox / Grid +  │          │ Cocody & Yopougon │
└─────────┬─────────┘          │ filtre tuiles OSM │          └─────────▲─────────┘
          │                    └───────────────────┘                    │
          │ charge avec defer                                           │ fetch('./lieux.json')
          ▼                                                             │ + validation schéma
┌───────────────────────────────────────────────────────────────────────┴─────────┐
│                                     app.js                                      │
│  ┌──────────────────────┐    ┌──────────────────────┐    ┌───────────────────┐  │
│  │ etatApplication      │───►│ appliquerFiltres()   │───►│ afficherMarqueurs │  │
│  │ (recherche, commune, │    │ (.filter combiné)    │    │ + afficherListe() │  │
│  │  categorie, id actif)│    └──────────────────────┘    │ (DOM sécurisé)    │  │
│  └──────────────────────┘                                └───────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┘
```