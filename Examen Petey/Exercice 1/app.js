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
const RAYON_PROXIMITE_KM = 2;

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
  filtreProximiteActif: false,
  positionUtilisateur: null,
  lieuSelectionneId: null,
  marqueursParId: new Map(),
};

/** Variables Leaflet (initialisées au chargement de la page) */
let carte = null;
let groupeMarqueurs = null;
let groupeGeolocalisation = null;

/** Références vers les éléments HTML manipulés par le script */
const elementsDom = {
  champRecherche: document.getElementById('champ-recherche'),
  filtreCommune: document.getElementById('filtre-commune'),
  filtreCategorie: document.getElementById('filtre-categorie'),
  btnAutourDeMoi: document.getElementById('btn-autour-de-moi'),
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
 * et prépare les deux couches de marqueurs (lieux + géolocalisation).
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

  // Couche séparée pour le marqueur utilisateur et le cercle de 2 km
  groupeGeolocalisation = L.layerGroup().addTo(carte);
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
   5. OUTILS DE TEXTE ET CALCUL DE DISTANCE (HAVERSINE)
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
 * Calcule la distance en kilomètres entre deux points GPS
 * grâce à la formule trigonométrique de Haversine.
 * @returns {number} Distance en km
 */
function calculerDistanceKm(lat1, lon1, lat2, lon2) {
  const rayonTerreKm = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return rayonTerreKm * c;
}

/* --------------------------------------------------------------------------
   6. FILTRAGE COMBINÉ ET SYNCHRONISATION CARTE / LISTE
   -------------------------------------------------------------------------- */

/**
 * Filtre le tableau de lieux selon la recherche textuelle, la commune,
 * la catégorie et l'option "Autour de moi", puis met à jour la carte et la liste.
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

    // 4) Filtre facultatif de proximité (<= 2 km autour de l'utilisateur)
    let correspondProximite = true;
    if (etatApplication.filtreProximiteActif && etatApplication.positionUtilisateur) {
      const distance = calculerDistanceKm(
        etatApplication.positionUtilisateur.latitude,
        etatApplication.positionUtilisateur.longitude,
        lieu.latitude,
        lieu.longitude
      );
      correspondProximite = distance <= RAYON_PROXIMITE_KM;
    }

    return (
      correspondNom &&
      correspondCommune &&
      correspondCategorie &&
      correspondProximite
    );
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

  // Afficher aussi la distance si la géolocalisation est active
  if (etatApplication.positionUtilisateur) {
    const distance = calculerDistanceKm(
      etatApplication.positionUtilisateur.latitude,
      etatApplication.positionUtilisateur.longitude,
      lieu.latitude,
      lieu.longitude
    );
    const infoDistance = document.createElement('p');
    infoDistance.className = 'popup-details';
    infoDistance.textContent = `Distance estimée : ${distance.toFixed(2)} km`;
    conteneur.appendChild(infoDistance);
  }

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
    elementsDom.texteEtatVide.textContent = etatApplication.filtreProximiteActif
      ? 'Aucun lieu trouvé dans un rayon de 2 km avec vos filtres actuels.'
      : 'Aucun lieu ne correspond à votre recherche ou aux filtres sélectionnés.';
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

    // Si la position utilisateur est connue, afficher la distance à côté
    if (etatApplication.positionUtilisateur) {
      const distance = calculerDistanceKm(
        etatApplication.positionUtilisateur.latitude,
        etatApplication.positionUtilisateur.longitude,
        lieu.latitude,
        lieu.longitude
      );
      const sepDistance = document.createElement('span');
      sepDistance.setAttribute('aria-hidden', 'true');
      sepDistance.textContent = '·';

      const spanDistance = document.createElement('span');
      spanDistance.textContent = `${distance.toFixed(1)} km`;

      meta.appendChild(sepDistance);
      meta.appendChild(spanDistance);
    }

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
      // Défilement limité au conteneur de la liste pour afficher le lieu sans déplacer la carte
      const conteneurListe = elementsDom.listeLieux;
      if (conteneurListe.scrollHeight > conteneurListe.clientHeight) {
        const rectListe = conteneurListe.getBoundingClientRect();
        const rectBouton = btn.getBoundingClientRect();
        const decalageCentre =
          rectBouton.top - rectListe.top - (rectListe.height - rectBouton.height) / 2;

        conteneurListe.scrollTo({
          top: Math.max(0, (conteneurListe.scrollTop || 0) + decalageCentre),
          behavior: 'smooth',
        });
      }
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
   9. EXTENSION FACULTATIVE : GÉOLOCALISATION "AUTOUR DE MOI" (2 KM)
   -------------------------------------------------------------------------- */

/**
 * Affiche un message d'information, de succès ou d'erreur dans le panneau.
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

/**
 * Dessine le repère de l'utilisateur et le cercle de 2 km sur la carte.
 */
function afficherCercleProximite(latitude, longitude) {
  groupeGeolocalisation.clearLayers();

  const cercle = L.circle([latitude, longitude], {
    radius: RAYON_PROXIMITE_KM * 1000,
    color: '#c6f432',
    weight: 2,
    fillColor: '#c6f432',
    fillOpacity: 0.14,
  });

  const marqueurPosition = L.circleMarker([latitude, longitude], {
    radius: 7,
    color: '#0b0b0c',
    weight: 2.5,
    fillColor: '#c6f432',
    fillOpacity: 1,
  });

  const popupPosition = document.createElement('div');
  popupPosition.className = 'popup-fiche';
  const titre = document.createElement('strong');
  titre.className = 'popup-titre';
  titre.textContent = 'Votre position actuelle';
  const sousTitre = document.createElement('span');
  sousTitre.className = 'popup-details';
  sousTitre.textContent = `Rayon de recherche : ${RAYON_PROXIMITE_KM} km`;
  popupPosition.appendChild(titre);
  popupPosition.appendChild(sousTitre);

  marqueurPosition.bindPopup(popupPosition);

  cercle.addTo(groupeGeolocalisation);
  marqueurPosition.addTo(groupeGeolocalisation);

  carte.fitBounds(cercle.getBounds(), { padding: [24, 24] });
}

/**
 * Gère le clic sur le bouton "Autour de moi (2 km)".
 * En cas de refus de permission ou d'erreur, informe l'utilisateur tout en
 * laissant la recherche et les filtres pleinement fonctionnels.
 */
function gererAutourDeMoi() {
  // Si le mode proximité est déjà actif, un second clic le désactive simplement
  if (etatApplication.filtreProximiteActif) {
    etatApplication.filtreProximiteActif = false;
    elementsDom.btnAutourDeMoi.setAttribute('aria-pressed', 'false');
    groupeGeolocalisation.clearLayers();
    afficherMessageEtat('');
    appliquerFiltres();
    return;
  }

  if (!('geolocation' in navigator)) {
    afficherMessageEtat(
      'La géolocalisation n’est pas prise en charge par ce navigateur. La recherche et les filtres restent disponibles.',
      'erreur'
    );
    return;
  }

  elementsDom.btnAutourDeMoi.disabled = true;
  elementsDom.btnAutourDeMoi.textContent = 'Localisation...';
  afficherMessageEtat('Demande de localisation GPS en cours...');

  navigator.geolocation.getCurrentPosition(
    (position) => {
      elementsDom.btnAutourDeMoi.disabled = false;
      elementsDom.btnAutourDeMoi.textContent = 'Autour de moi (2 km)';

      const { latitude, longitude } = position.coords;
      etatApplication.positionUtilisateur = { latitude, longitude };
      etatApplication.filtreProximiteActif = true;
      elementsDom.btnAutourDeMoi.setAttribute('aria-pressed', 'true');

      afficherCercleProximite(latitude, longitude);
      appliquerFiltres();

      const nbTrouves = elementsDom.listeLieux.children.length;
      afficherMessageEtat(
        `Position détectée : ${nbTrouves} lieu(x) dans un rayon de ${RAYON_PROXIMITE_KM} km.`,
        'succes'
      );
    },
    (erreur) => {
      elementsDom.btnAutourDeMoi.disabled = false;
      elementsDom.btnAutourDeMoi.textContent = 'Autour de moi (2 km)';
      elementsDom.btnAutourDeMoi.setAttribute('aria-pressed', 'false');
      etatApplication.filtreProximiteActif = false;

      let message =
        'Impossible d’obtenir votre position. Vous pouvez continuer à utiliser la recherche et les filtres.';
      if (erreur.code === erreur.PERMISSION_DENIED) {
        message =
          'Autorisation de géolocalisation refusée. La recherche par nom et les filtres par commune/catégorie restent utilisables.';
      } else if (erreur.code === erreur.TIMEOUT) {
        message =
          'Délai de géolocalisation dépassé. La recherche et les filtres restent utilisables.';
      }

      afficherMessageEtat(message, 'erreur');
    },
    {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 60000,
    }
  );
}

/* --------------------------------------------------------------------------
   10. RÉINITIALISATION COMPLÈTE
   -------------------------------------------------------------------------- */

/**
 * Vide la recherche et les filtres, rétablit tous les marqueurs
 * et replace la carte sur sa vue initiale centrée sur Abidjan.
 */
function reinitialiserApplication() {
  etatApplication.recherche = '';
  etatApplication.commune = '';
  etatApplication.categorie = '';
  etatApplication.filtreProximiteActif = false;
  etatApplication.lieuSelectionneId = null;

  elementsDom.champRecherche.value = '';
  elementsDom.filtreCommune.value = '';
  elementsDom.filtreCategorie.value = '';
  elementsDom.btnAutourDeMoi.setAttribute('aria-pressed', 'false');
  elementsDom.btnAutourDeMoi.textContent = 'Autour de moi (2 km)';

  groupeGeolocalisation.clearLayers();
  afficherMessageEtat('');

  appliquerFiltres();
  carte.setView(COORDONNEES_ABIDJAN, ZOOM_INITIAL, { animate: true });
}

/* --------------------------------------------------------------------------
   11. BRANCHEMENT DES ÉVÉNEMENTS ET DÉMARRAGE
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

  // Extension facultative : rayon de 2 km autour de l'utilisateur
  elementsDom.btnAutourDeMoi.addEventListener('click', gererAutourDeMoi);

  // Réinitialisation depuis la barre d'actions ou l'état vide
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
