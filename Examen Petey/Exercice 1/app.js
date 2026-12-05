/* ==========================================================================
   SCRIPT PRINCIPAL : Carte interactive des lieux utiles à Abidjan
   Matière : JavaScript et jQuery (Licence 2 MIAGE - IUA)
   Auteur  : Étudiant L2 MIAGE (Exercice 1)
   ========================================================================== */

'use strict';

/* --------------------------------------------------------------------------
   1. CONSTANTES DE CONFIGURATION
   -------------------------------------------------------------------------- */

/** Coordonnées initiales centrées entre Cocody et Yopougon (Abidjan) */
const COORDONNEES_ABIDJAN = [5.348, -4.035];
const ZOOM_INITIAL = 12;
const ZOOM_FOCUS_LIEU = 15;

/** Correspondance entre chaque catégorie et sa classe CSS de couleur */
const CLASSES_CATEGORIES = {
  Enseignement: {
    texte: 'lieu-categorie-enseignement',
    marqueur: 'marqueur-enseignement',
  },
  Bibliothèque: {
    texte: 'lieu-categorie-bibliotheque',
    marqueur: 'marqueur-bibliotheque',
  },
  Santé: {
    texte: 'lieu-categorie-sante',
    marqueur: 'marqueur-sante',
  },
  Gare: {
    texte: 'lieu-categorie-gare',
    marqueur: 'marqueur-gare',
  },
};

/* --------------------------------------------------------------------------
   2. ÉTAT GLOBAL DE L'APPLICATION ET RÉFÉRENCES DOM
   -------------------------------------------------------------------------- */

const etatApplication = {
  tousLesLieux: [],
  recherche: '',
  commune: '',
  categorie: '',
  lieuSelectionneId: null,
  marqueursParId: new Map(),
};

/** Variables Leaflet (initialisées au chargement de la page) */
let carte = null;
let groupeMarqueurs = null;

/** Références vers les éléments HTML manipulés par le script */
const elementsDom = {
  champRecherche: document.getElementById('champ-recherche'),
  filtreCommune: document.getElementById('filtre-commune'),
  filtreCategorie: document.getElementById('filtre-categorie'),
  btnReinitialiser: document.getElementById('btn-reinitialiser'),
  btnReinitialiserVide: document.getElementById('btn-reinitialiser-vide'),
  compteurResultats: document.getElementById('compteur-resultats'),
  sousCompteurListe: document.getElementById('sous-compteur-liste'),
  zoneMessageEtat: document.getElementById('zone-message-etat'),
  listeLieux: document.getElementById('liste-lieux'),
  etatVide: document.getElementById('etat-vide'),
  texteEtatVide: document.getElementById('texte-etat-vide'),
};

/* --------------------------------------------------------------------------
   3. INITIALISATION DE LA CARTE LEAFLET
   -------------------------------------------------------------------------- */

/**
 * Crée la carte Leaflet centrée sur Abidjan, ajoute le fond OpenStreetMap
 * et prépare la couche qui recevra les marqueurs des lieux.
 */
function initialiserCarte() {
  carte = L.map('carte', {
    center: COORDONNEES_ABIDJAN,
    zoom: ZOOM_INITIAL,
    zoomControl: true,
  });

  // Fond de carte OpenStreetMap avec attribution visible obligatoire
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributeurs',
  }).addTo(carte);

  // Couche regroupant les marqueurs des lieux filtrés
  groupeMarqueurs = L.layerGroup().addTo(carte);
}

/* --------------------------------------------------------------------------
   4. CHARGEMENT ET VALIDATION SÉCURISÉE DES DONNÉES JSON
   -------------------------------------------------------------------------- */

/**
 * Vérifie qu'un objet issu du JSON contient tous les champs attendus
 * avec les bons types (protection contre des données corrompues).
 * @param {unknown} element
 * @returns {boolean}
 */
function validerLieu(element) {
  if (typeof element !== 'object' || element === null) {
    return false;
  }

  const idValide = typeof element.id === 'number' && Number.isFinite(element.id);
  const nomValide =
    typeof element.nom === 'string' && element.nom.trim().length > 0;
  const categorieValide =
    typeof element.categorie === 'string' && element.categorie.trim().length > 0;
  const communeValide =
    typeof element.commune === 'string' && element.commune.trim().length > 0;
  const latValide =
    typeof element.latitude === 'number' && Number.isFinite(element.latitude);
  const lngValide =
    typeof element.longitude === 'number' && Number.isFinite(element.longitude);

  return (
    idValide &&
    nomValide &&
    categorieValide &&
    communeValide &&
    latValide &&
    lngValide
  );
}

/**
 * Charge le fichier lieux.json via fetch(), contrôle la réponse HTTP
 * et valide chaque entrée avant d'afficher l'interface.
 */
async function chargerLieux() {
  try {
    const reponse = await fetch('./lieux.json');

    if (!reponse.ok) {
      throw new Error(`Erreur HTTP ${reponse.status} lors du chargement de lieux.json`);
    }

    const donnees = await reponse.json();

    if (!Array.isArray(donnees)) {
      throw new Error('Le fichier lieux.json doit contenir un tableau JSON.');
    }

    // Ne conserver que les fiches valides
    const lieuxValides = donnees.filter(validerLieu);

    if (lieuxValides.length === 0) {
      throw new Error('Aucun lieu valide trouvé dans le fichier lieux.json.');
    }

    etatApplication.tousLesLieux = lieuxValides;
    appliquerFiltres();
  } catch (erreur) {
    console.error('Échec du chargement des lieux :', erreur);
    afficherMessageEtat(
      'Impossible de charger les données (lieux.json). Vérifiez que l’application est ouverte via un serveur HTTP local.',
      'erreur'
    );
    elementsDom.compteurResultats.textContent = 'Erreur de chargement';
    elementsDom.texteEtatVide.textContent =
      'Les données n’ont pas pu être chargées depuis le serveur local.';
    elementsDom.etatVide.hidden = false;
  }
}

/* --------------------------------------------------------------------------
   5. OUTILS DE TEXTE ET AFFICHAGE DES MESSAGES D'ÉTAT
   -------------------------------------------------------------------------- */

/**
 * Met un texte en minuscules et retire les accents pour faciliter
 * la recherche par mot-clé (ex : "sante" trouve "Santé").
 * @param {string} texte
 * @returns {string}
 */
function normaliserTexte(texte) {
  return texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Affiche un message d'information ou d'erreur dans le panneau latéral.
 */
function afficherMessageEtat(texte, type = 'info') {
  if (!texte) {
    elementsDom.zoneMessageEtat.hidden = true;
    elementsDom.zoneMessageEtat.textContent = '';
    elementsDom.zoneMessageEtat.className = 'message-etat';
    return;
  }

  elementsDom.zoneMessageEtat.textContent = texte;
  elementsDom.zoneMessageEtat.className = `message-etat ${type}`;
  elementsDom.zoneMessageEtat.hidden = false;
}

/* --------------------------------------------------------------------------
   6. FILTRAGE COMBINÉ ET SYNCHRONISATION CARTE / LISTE
   -------------------------------------------------------------------------- */

/**
 * Filtre le tableau de lieux selon la recherche textuelle, la commune
 * et la catégorie, puis met à jour la carte et la liste.
 */
function appliquerFiltres() {
  const motCle = normaliserTexte(etatApplication.recherche);

  const lieuxFiltres = etatApplication.tousLesLieux.filter((lieu) => {
    // 1) Recherche par nom (partielle, insensible à la casse et aux accents)
    const correspondNom =
      motCle === '' || normaliserTexte(lieu.nom).includes(motCle);

    // 2) Filtre par commune
    const correspondCommune =
      etatApplication.commune === '' ||
      lieu.commune === etatApplication.commune;

    // 3) Filtre par catégorie
    const correspondCategorie =
      etatApplication.categorie === '' ||
      lieu.categorie === etatApplication.categorie;

    return correspondNom && correspondCommune && correspondCategorie;
  });

  // Si le lieu précédemment sélectionné n'est plus dans les résultats, on le désélectionne
  const selectionToujoursVisible = lieuxFiltres.some(
    (lieu) => lieu.id === etatApplication.lieuSelectionneId
  );
  if (!selectionToujoursVisible) {
    etatApplication.lieuSelectionneId = null;
  }

  mettreAJourCompteurs(lieuxFiltres.length, etatApplication.tousLesLieux.length);
  afficherMarqueurs(lieuxFiltres);
  afficherListe(lieuxFiltres);
}

/**
 * Met à jour les compteurs de résultats dans l'en-tête et au-dessus de la liste.
 */
function mettreAJourCompteurs(nombreAffiches, nombreTotal) {
  const libelle = nombreAffiches <= 1 ? 'lieu affiché' : 'lieux affichés';
  elementsDom.compteurResultats.textContent = `${nombreAffiches} ${libelle}`;
  elementsDom.sousCompteurListe.textContent = `${nombreAffiches} / ${nombreTotal}`;
}

/* --------------------------------------------------------------------------
   7. CONSTRUCTION SÉCURISÉE DES MARQUEURS ET POPUPS (ANTI-XSS)
   -------------------------------------------------------------------------- */

/**
 * Construit un nœud DOM sécurisé (textContent uniquement) pour la popup Leaflet.
 * Cela garantit qu'aucun code HTML malveillant ne peut être injecté.
 */
function creerContenuPopup(lieu) {
  const conteneur = document.createElement('div');
  conteneur.className = 'popup-fiche';

  const titre = document.createElement('h3');
  titre.className = 'popup-titre';
  titre.textContent = lieu.nom;

  const details = document.createElement('p');
  details.className = 'popup-details';
  details.textContent = `${lieu.categorie} · ${lieu.commune}`;

  const coords = document.createElement('p');
  coords.className = 'popup-coords';
  coords.textContent = `${lieu.latitude.toFixed(5)}, ${lieu.longitude.toFixed(5)}`;

  conteneur.appendChild(titre);
  conteneur.appendChild(details);
  conteneur.appendChild(coords);

  return conteneur;
}

/**
 * Crée une icône Leaflet personnalisée aux couleurs de la catégorie du lieu.
 */
function creerIconeMarqueur(lieu, estActif) {
  const styleCategorie = CLASSES_CATEGORIES[lieu.categorie] || {
    marqueur: 'marqueur-enseignement',
  };

  const enveloppe = document.createElement('div');
  enveloppe.className = 'marqueur-personnalise';

  const point = document.createElement('span');
  point.className = `marqueur-point ${styleCategorie.marqueur}`;
  if (estActif) {
    point.classList.add('est-actif');
  }
  enveloppe.appendChild(point);

  return L.divIcon({
    className: '',
    html: enveloppe.outerHTML,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -10],
  });
}

/**
 * Retire tous les marqueurs précédents et affiche uniquement ceux des lieux filtrés.
 */
function afficherMarqueurs(lieux) {
  groupeMarqueurs.clearLayers();
  etatApplication.marqueursParId.clear();

  if (lieux.length === 0) {
    return;
  }

  lieux.forEach((lieu) => {
    const estActif = lieu.id === etatApplication.lieuSelectionneId;
    const marqueur = L.marker([lieu.latitude, lieu.longitude], {
      icon: creerIconeMarqueur(lieu, estActif),
      title: lieu.nom,
    });

    // Liaison d'une popup construite via DOM sécurisé
    marqueur.bindPopup(creerContenuPopup(lieu));

    // Synchronisation inverse : clic sur marqueur -> surbrillance dans la liste
    marqueur.on('click', () => {
      selectionnerLieu(lieu.id, false);
    });

    marqueur.addTo(groupeMarqueurs);
    etatApplication.marqueursParId.set(lieu.id, marqueur);
  });
}

/* --------------------------------------------------------------------------
   8. CONSTRUCTION SÉCURISÉE DE LA LISTE DES RÉSULTATS (ANTI-XSS)
   -------------------------------------------------------------------------- */

/**
 * Remplit la liste latérale avec exactement les mêmes lieux que sur la carte.
 * Affiche un message explicite lorsque la liste est vide.
 */
function afficherListe(lieux) {
  // Nettoyage complet de la liste précédente
  elementsDom.listeLieux.textContent = '';

  if (lieux.length === 0) {
    elementsDom.texteEtatVide.textContent =
      'Aucun lieu ne correspond à votre recherche ou aux filtres sélectionnés.';
    elementsDom.etatVide.hidden = false;
    return;
  }

  elementsDom.etatVide.hidden = true;

  lieux.forEach((lieu) => {
    const item = document.createElement('li');

    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'element-lieu';
    bouton.dataset.lieuId = String(lieu.id);

    if (lieu.id === etatApplication.lieuSelectionneId) {
      bouton.classList.add('est-selectionne');
    }

    const nom = document.createElement('span');
    nom.className = 'lieu-nom';
    nom.textContent = lieu.nom;

    const meta = document.createElement('span');
    meta.className = 'lieu-meta';

    const spanCategorie = document.createElement('span');
    const styleCategorie = CLASSES_CATEGORIES[lieu.categorie];
    spanCategorie.className = `lieu-categorie ${
      styleCategorie ? styleCategorie.texte : ''
    }`;
    spanCategorie.textContent = lieu.categorie;

    const separateur = document.createElement('span');
    separateur.setAttribute('aria-hidden', 'true');
    separateur.textContent = '·';

    const spanCommune = document.createElement('span');
    spanCommune.textContent = lieu.commune;

    meta.appendChild(spanCategorie);
    meta.appendChild(separateur);
    meta.appendChild(spanCommune);

    const coords = document.createElement('span');
    coords.className = 'lieu-coordonnees';
    const dirLat = lieu.latitude >= 0 ? 'N' : 'S';
    const dirLng = lieu.longitude >= 0 ? 'E' : 'O';
    coords.textContent = `${Math.abs(lieu.latitude).toFixed(4)}° ${dirLat}, ${Math.abs(lieu.longitude).toFixed(4)}° ${dirLng}`;

    bouton.appendChild(nom);
    bouton.appendChild(meta);
    bouton.appendChild(coords);

    // Clic sur un élément de la liste : centrer la carte et ouvrir la popup
    bouton.addEventListener('click', () => {
      selectionnerLieu(lieu.id, true);
    });

    item.appendChild(bouton);
    elementsDom.listeLieux.appendChild(item);
  });
}

/**
 * Met en surbrillance le lieu choisi dans la liste, met à jour son icône
 * et centre la carte si demandé (clic depuis la liste).
 */
function selectionnerLieu(lieuId, centrerSurCarte) {
  etatApplication.lieuSelectionneId = lieuId;

  // Mettre à jour la surbrillance dans la liste sans tout reconstruire
  const boutons = elementsDom.listeLieux.querySelectorAll('.element-lieu');
  boutons.forEach((btn) => {
    const estCible = Number(btn.dataset.lieuId) === lieuId;
    btn.classList.toggle('est-selectionne', estCible);
    if (estCible && !centrerSurCarte) {
      btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });

  // Mettre à jour le style actif des marqueurs
  etatApplication.tousLesLieux.forEach((lieu) => {
    const marqueur = etatApplication.marqueursParId.get(lieu.id);
    if (marqueur) {
      marqueur.setIcon(creerIconeMarqueur(lieu, lieu.id === lieuId));
    }
  });

  if (centrerSurCarte) {
    const marqueurCible = etatApplication.marqueursParId.get(lieuId);
    const lieuCible = etatApplication.tousLesLieux.find((l) => l.id === lieuId);
    if (marqueurCible && lieuCible) {
      carte.setView([lieuCible.latitude, lieuCible.longitude], ZOOM_FOCUS_LIEU, {
        animate: true,
      });
      marqueurCible.openPopup();
    }
  }
}

/* --------------------------------------------------------------------------
   9. RÉINITIALISATION COMPLÈTE
   -------------------------------------------------------------------------- */

/**
 * Vide la recherche et les filtres, rétablit tous les marqueurs
 * et replace la carte sur sa vue initiale centrée sur Abidjan.
 */
function reinitialiserApplication() {
  etatApplication.recherche = '';
  etatApplication.commune = '';
  etatApplication.categorie = '';
  etatApplication.lieuSelectionneId = null;

  elementsDom.champRecherche.value = '';
  elementsDom.filtreCommune.value = '';
  elementsDom.filtreCategorie.value = '';

  afficherMessageEtat('');
  appliquerFiltres();
  carte.setView(COORDONNEES_ABIDJAN, ZOOM_INITIAL, { animate: true });
}

/* --------------------------------------------------------------------------
   10. BRANCHEMENT DES ÉVÉNEMENTS ET DÉMARRAGE
   -------------------------------------------------------------------------- */

function initialiserEvenements() {
  // Filtrage en direct lors de la saisie dans le champ de recherche
  elementsDom.champRecherche.addEventListener('input', (evenement) => {
    etatApplication.recherche = evenement.target.value;
    appliquerFiltres();
  });

  // Filtrage combiné lors du changement de commune
  elementsDom.filtreCommune.addEventListener('change', (evenement) => {
    etatApplication.commune = evenement.target.value;
    appliquerFiltres();
  });

  // Filtrage combiné lors du changement de catégorie
  elementsDom.filtreCategorie.addEventListener('change', (evenement) => {
    etatApplication.categorie = evenement.target.value;
    appliquerFiltres();
  });

  // Réinitialisation depuis la barre d'action ou l'état vide
  elementsDom.btnReinitialiser.addEventListener('click', reinitialiserApplication);
  elementsDom.btnReinitialiserVide.addEventListener(
    'click',
    reinitialiserApplication
  );
}

// Point d'entrée exécuté une fois le DOM entièrement prêt
document.addEventListener('DOMContentLoaded', () => {
  initialiserCarte();
  initialiserEvenements();
  chargerLieux();
});
