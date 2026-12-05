# Stack Technique & Architecture — Exercice 2 : QCM Interactif (L2 MIAGE · IUA)

Ce document présente uniquement la **pile technologique** et l'**architecture des fichiers essentiels** de l'application **QCM Interactif** (*Algorithmique* & *Réseaux informatiques*).

---

## 1. Vue d'ensemble des fichiers essentiels

Pour fonctionner, l'application s'appuie uniquement sur **4 fichiers d'exécution** (accompagnés de `README.md` pour la documentation) :

1. **`index.html`** : définit la structure de la page et les 3 écrans (`Accueil`, `Questionnaire`, `Résultat`).
2. **`style.css`** : gère le thème sombre *Cyber-Émeraude*, la mise en page responsive et les boutons radio personnalisés.
3. **`questions.json`** : stocke les 30 questions (15 en *Algorithmique* et 15 en *Réseaux informatiques*).
4. **`app.js`** : contient toute la logique interactive (chargement `fetch()`, tirage aléatoire Fisher-Yates, navigation, modale, calcul du score, corrigé et `localStorage`).

---

## 2. Stack technique détaillée

L'exercice a été conçu en **architecture front-end 100 % native (Vanilla Web)**, sans framework lourd, sans compilateur et sans base de données distante :

| Couche | Technologie / Outil utilisé | Fichier concerné | Rôle dans l'application |
| :--- | :--- | :--- | :--- |
| **Structure & Sémantique** | **HTML5** + attributs **ARIA** | `index.html` | Squelette des 3 vues, formulaires radio accessibles, modale de confirmation (`role="dialog"`). |
| **Style & Mise en page** | **CSS3 natif** (Variables `:root`, Flexbox, CSS Grid, `@media`, `:has()`) | `style.css` | Thème *Cyber-Émeraude*, alignement des chiffres (`tabular-nums`), responsive mobile/PC et animations douces. |
| **Typographie** | **Google Fonts** (*Space Grotesk*, *Plus Jakarta Sans*, *JetBrains Mono*) | `index.html` / `style.css` | Lisibilité des titres, des énoncés et des compteurs/scores. |
| **Logique applicative** | **JavaScript ES6+ natif** (`"use strict"`, `async/await`) | `app.js` | Gestion d'état, navigation, calcul de score, filtre du corrigé et algorithme de mélange **Fisher-Yates**. |
| **Données du QCM** | **JSON** + API **`Fetch`** | `questions.json` / `app.js` | Stockage structuré des 30 questions chargé de façon asynchrone avec validation stricte du schéma. |
| **Persistance locale** | API navigateur **`localStorage`** | `app.js` | Sauvegarde automatique de l'historique des tentatives (date, thème, score) dans le navigateur. |
| **Exécution locale** | Serveur HTTP statique (**Live Server** ou **`python -m http.server`**) | Tous | Indispensable pour autoriser `fetch("questions.json")` sans blocage CORS du navigateur (`file://`). |

---

## 3. Schéma de fonctionnement entre les fichiers essentiels

```text
  Navigateur (Serveur HTTP local : Live Server ou Python http.server)
        │
        ▼
  ┌─────────────┐     met en forme      ┌─────────────┐
  │ index.html  │ ◄──────────────────── │  style.css  │
  └──────┬──────┘                       └─────────────┘
         │ charge avec defer
         ▼
  ┌─────────────┐   fetch() + JSON      ┌────────────────┐
  │   app.js    │ ◄───────────────────► │ questions.json │
  └──────┬──────┘                       └────────────────┘
         │ lit / écrit (try...catch)
         ▼
  [ localStorage du navigateur ]
```