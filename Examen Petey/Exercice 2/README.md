# QCM Interactif en Informatique — Questionnaire Licence 2 MIAGE

Projet web réalisé dans le cadre de **l'Exercice 2** du cours **JavaScript et jQuery** (Licence 2 MIAGE · **Institut Universitaire d'Abidjan — IUA**).  
L'application permet aux étudiants de tester leurs connaissances en **Algorithmique** et en **Réseaux informatiques** à travers des séries aléatoires de 10 questions avec corrigé détaillé et historique local.

---

## Stack technique

- **HTML5** : structure sémantique et accessible sur 3 écrans (`Accueil`, `Questionnaire`, `Résultat`)
- **CSS3** : thème sombre *Cyber-Émeraude*, mise en page Flexbox / Grid, boutons radio personnalisés et adaptation responsive
- **JavaScript pur (ES6+)** : manipulation sécurisée du DOM, `fetch()`, mélange aléatoire **Fisher-Yates**, navigation et gestion d'état
- **JSON** : stockage structuré de la banque de 30 questions dans `questions.json`
- **Web Storage (`localStorage`)** : enregistrement automatique de l'historique des tentatives dans le navigateur

---

## Fonctionnalités

- **Choix du thème à l'accueil** : sélection entre **Algorithmique** et **Réseaux informatiques** puis lancement via **Commencer**.
- **30 questions répertoriées dans `questions.json`** (15 en Algorithmique et 15 en Réseaux informatiques, incluant le rôle du DNS), avec énoncé, 4 propositions, indice de bonne réponse et explication.
- **Tirage aléatoire sans doublon** : à chaque tentative, exactement **10 questions uniques** sont tirées au sort via l'algorithme de **Fisher-Yates**.
- **Questionnaire une question à la fois** : 4 propositions présentées sous forme de boutons radio (`<input type="radio">`) accessibles au clavier.
- **Navigation complète et conservation des choix** : boutons **Précédent** et **Suivant**, complétés par des puces numérotées cliquables (`1` à `10`) pour relire ou modifier une réponse à tout moment.
- **Suivi de progression en direct** : affichage sous la forme `Question X sur 10. Y réponse(s) donnée(s)` accompagné d'une barre de progression visuelle.
- **Boîte modale de confirmation** : au clic sur **Terminer**, si des questions restent sans réponse, une fenêtre indique leur nombre exact et propose **Revenir au QCM** ou **Confirmer la remise**.
- **Résultat et corrigé détaillé** : calcul du score sur 10 (`1` point par bonne réponse, `0` sinon), filtre interactif (**Toutes** / **Erreurs uniquement**), comparaison entre réponse donnée (ou *Aucune réponse*) et bonne réponse avec explication.
- **Relance et réinitialisation** : boutons **Recommencer le thème** (nouveau tirage de 10 questions) et **Changer de thème** avec remise à zéro complète.
- **Historique persistant (`localStorage`)** : tableau récapitulatif sur l'accueil (`Date`, `Thème`, `Score`) conservé après fermeture du navigateur, avec bouton **Effacer l'historique**.

---

## Structure du projet

```text
.
├── index.html       # Structure HTML5 sémantique (accueil, questionnaire, résultat, modale)
├── style.css        # Thème Cyber-Émeraude, boutons radio stylisés et responsive mobile
├── app.js           # Logique JavaScript pure (ES6+, fetch, Fisher-Yates, score, localStorage)
└── questions.json   # Banque de données JSON des 30 questions (Algorithmique & Réseaux)
```

---

## Banque de questions (`questions.json`)

### Algorithmique (15 questions)
1. Complexité de la recherche dichotomique, du tri fusion, du tri par sélection et notation Grand O.
2. Structures de données : pile (LIFO), file (BFS), liste simplement chaînée, table de hachage et arbre binaire de recherche (parcours infixe).
3. Techniques algorithmiques : récursivité (cas de base), programmation dynamique, stabilité des tris, algorithme de Dijkstra et mélange de Fisher-Yates.

### Réseaux informatiques (15 questions)
1. Protocoles et services : rôle du **DNS**, **DHCP**, **ARP**, **ICMP** (`ping`), **NAT** et différence **TCP / UDP**.
2. Architecture et adressage : modèle OSI (couche Réseau / IP), encapsulation TCP/IP, plages privées RFC 1918, calcul d'hôtes sur un masque `/24` et taille d'adresse IPv6 (`128` bits).
3. Équipements et sécurité : port par défaut **HTTPS (`443`)**, commutateur (Switch niveau 2), segmentation par **VLAN** et notion de latence (RTT).

---

## Lancer le projet avec Live Server

> L'application charge `questions.json` via `fetch()` : elle doit donc être lancée avec **Live Server** (et non ouverte directement en `file://`).

1. Ouvrir le dossier du projet dans **Visual Studio Code**.
2. Installer l'extension **Live Server** (si ce n'est pas déjà fait).
3. Faire un clic droit sur `index.html` puis cliquer sur **Open with Live Server** (ou cliquer sur **Go Live** en bas à droite de VS Code).
4. Le navigateur s'ouvre automatiquement sur l'adresse locale fournie par Live Server (par exemple `http://127.0.0.1:5500`).

---

## Déroulé de la démonstration orale (5 minutes)

1. **Accueil et lancement (0:00 – 1:00)** : ouvrir le projet avec **Live Server**, présenter les deux thèmes et l'historique `localStorage`, choisir un thème puis cliquer sur **Commencer**.
2. **Modifier une réponse en revenant en arrière (1:00 – 2:30)** : répondre à la Question 1, passer à la Question 2, cliquer sur **Précédent**, constater que le choix précédent est conservé puis sélectionner une autre proposition.
3. **Terminer avec une question sans réponse (2:30 – 3:30)** : laisser volontairement au moins une question vide puis cliquer sur **Terminer** pour afficher la modale indiquant le nombre exact d'omissions, puis cliquer sur **Confirmer la remise**.
4. **Vérifier le score et le corrigé (3:30 – 4:30)** : contrôler le score sur 10, vérifier la mention *« Aucune réponse »* sur la question laissée vide, la réponse modifiée et utiliser le filtre **Erreurs uniquement**.
5. **Historique et réinitialisation (4:30 – 5:00)** : revenir à l'accueil via **Changer de thème**, actualiser la page (`F5`) pour prouver la persistance dans `localStorage`, puis montrer **Recommencer le thème** ou **Effacer l'historique**.
