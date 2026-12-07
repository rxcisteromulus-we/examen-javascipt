# Abidjan Campus Map — Carte interactive des lieux utiles à Abidjan

Projet web réalisé dans le cadre de **l'Exercice 1** du cours **JavaScript** (Licence 2 MIAGE · **Institut Universitaire d'Abidjan — IUA**).  
L'application permet de localiser, rechercher et filtrer des lieux utiles pour les étudiants dans les communes de **Cocody** et **Yopougon**.

---

## Stack technique

- **HTML5** : structure sémantique et accessible
- **CSS3** : mise en page Flexbox / Grid et adaptation responsive
- **JavaScript pur (ES6+)** : manipulation sécurisée du DOM, `fetch()`, filtrage combiné et API Géolocalisation
- **JSON** : stockage structuré des lieux dans `lieux.json`
- **Leaflet & OpenStreetMap** : carte interactive, marqueurs personnalisés et popups

---

## Fonctionnalités

- **Carte interactive Leaflet + OpenStreetMap** centrée sur Abidjan avec contrôles de zoom, légende par catégorie et attribution OpenStreetMap visible.
- **12 lieux répertoriés dans `lieux.json`** (6 à Cocody et 6 à Yopougon), répartis en 4 catégories distinctes :
  - **Enseignement** (vert citron)
  - **Bibliothèque** (cyan)
  - **Santé** (corail)
  - **Gare** (ambre)
- **Recherche par nom en direct**, insensible à la casse et aux accents (ex. `sante` trouve `Santé`).
- **Filtres combinés** : recherche textuelle + filtre par **Commune** (`Cocody`, `Yopougon`) + filtre par **Catégorie**.
- **Synchronisation bidirectionnelle liste ↔ carte** :
  - Les marqueurs visibles sur la carte correspondent toujours exactement aux résultats de la liste.
  - Cliquer sur un lieu dans la liste centre la carte dessus et ouvre sa fiche popup.
  - Cliquer sur un marqueur de la carte met le lieu correspondant en surbrillance dans la liste.
- **Extension « Autour de moi (2 km) »** : utilise l'API `navigator.geolocation` et la formule de Haversine pour filtrer les lieux situés dans un rayon de 2 km et afficher un cercle sur la carte (avec gestion propre du refus ou d'indisponibilité GPS sans bloquer la recherche ni les filtres).
- **Gestion de l'état vide & réinitialisation** : message explicite avec suppression des marqueurs lorsqu'aucun lieu ne correspond, et bouton **Réinitialiser** restaurant tous les marqueurs et la vue initiale.

---

## Structure du projet

```text
.
├── index.html     # Structure HTML5 sémantique (en-tête, panneau filtres/liste, carte)
├── style.css      # Styles du thème sombre, couleurs des catégories et mise en page responsive
├── app.js         # Logique JavaScript pure (ES6+, Leaflet, filtres, géolocalisation)
└── lieux.json     # Base de données JSON des 12 lieux (Cocody & Yopougon)
```

---

## Lieux inclus (`lieux.json`)

### Cocody (6 lieux)
1. **IUA Campus Corniche** — Enseignement (`5.34151, -4.01512`)
2. **Université Félix Houphouët-Boigny** — Enseignement (`5.34252, -3.98739`)
3. **Bibliothèque Centrale de l'UFHB** — Bibliothèque (`5.35100, -3.98400`)
4. **Bibliothèque du Lycée Technique d'Abidjan** — Bibliothèque (`5.35161, -4.00941`)
5. **CHU de Cocody** — Santé (`5.34647, -3.99467`)
6. **Gare Campus Cocody (Saint-Jean)** — Gare (`5.34610, -3.99307`)

### Yopougon (6 lieux)
7. **Lycée Technique de Yopougon** — Enseignement (`5.35713, -4.08207`)
8. **Lycée Municipal Pierre Gadié** — Enseignement (`5.32650, -4.07256`)
9. **Bibliothèque Municipale de Yopougon** — Bibliothèque (`5.34370, -4.06070`)
10. **Pharmacie de la Cité Verte** — Santé (`5.32772, -4.11003`)
11. **CHU de Yopougon** — Santé (`5.35842, -4.08984`)
12. **Gare de Yopougon Siporex (Gabriel Gare)** — Gare (`5.35610, -4.07136`)

---

## Sécurité et bonnes pratiques

- **Protection anti-XSS** : toute génération dynamique de contenu (liste des résultats, popups Leaflet, messages d'état) utilise exclusivement `document.createElement()` et `textContent` (aucune injection via `innerHTML`).
- **Validation des données JSON** : chaque objet issu de `lieux.json` est contrôlé (`validerLieu`) pour vérifier le type des champs (`id`, `nom`, `categorie`, `commune`, `latitude`, `longitude`).
- **Gestion robuste des erreurs** : vérification de `response.ok` et capture `try...catch` autour de `fetch('./lieux.json')`, ainsi que gestion des erreurs `PERMISSION_DENIED` et `TIMEOUT` pour la géolocalisation.

---

## Lancer le projet avec Live Server

> L'application charge `lieux.json` via `fetch()` : elle doit donc être lancée avec **Live Server** (et non ouverte directement en `file://`).

1. Ouvrir le dossier du projet dans **Visual Studio Code**.
2. Installer l'extension **Live Server** (si ce n'est pas déjà fait).
3. Faire un clic droit sur `index.html` puis cliquer sur **Open with Live Server** (ou cliquer sur **Go Live** en bas à droite de VS Code).
4. Le navigateur s'ouvre automatiquement sur l'adresse locale fournie par Live Server (par exemple `http://127.0.0.1:5500`).
