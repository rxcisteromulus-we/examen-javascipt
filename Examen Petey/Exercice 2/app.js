"use strict";

/* ============================================================================
   APPLICATION QCM INTERACTIF - LICENCE 2 MIAGE (IUA)
   Matière : JavaScript et jQuery - Exercice 2
   Fonctionnalités :
   - Chargement asynchrone et validation stricte de questions.json (fetch)
   - Tirage aléatoire de 10 questions sans doublon (Fisher-Yates)
   - Navigation complète (Précédent, Suivant, puces 1 à 10) avec sauvegarde
   - Confirmation modale si des questions restent sans réponse
   - Calcul du score, corrigé détaillé filtrable (Toutes / Erreurs)
   - Historique persistant sécurisé dans localStorage
   ============================================================================ */

/* --------------------------------------------------------------------------
   1. CONSTANTES ET ÉTAT GLOBAL DE L'APPLICATION
   -------------------------------------------------------------------------- */
const NOMBRE_QUESTIONS_TENTATIVE = 10;
const CLE_HISTORIQUE_STORAGE = "iua_l2_miage_qcm_historique";
const THEMES_VALIDES = ["Algorithmique", "Réseaux informatiques"];
const LETTRES_PROPOSITIONS = ["A", "B", "C", "D"];

/**
 * Objet centralisant l'état courant de l'application.
 * Toutes les vues s'appuient sur ces données pour rester synchronisées.
 */
const etatApplication = {
  banqueQuestions: [],
  chargementReussi: false,
  themeSelectionne: null,
  questionsTentative: [],
  indexQuestionCourante: 0,
  reponsesUtilisateur: [],
  filtreCorrige: "tout",
  dernierResultat: null,
  elementAvantModale: null,
};

/**
 * Références vers les éléments du DOM récupérés une seule fois au démarrage.
 */
const dom = {
  blocErreur: document.getElementById("bloc-erreur"),
  messageErreur: document.getElementById("message-erreur"),

  ecranAccueil: document.getElementById("ecran-accueil"),
  ecranQuestionnaire: document.getElementById("ecran-questionnaire"),
  ecranResultat: document.getElementById("ecran-resultat"),

  cartesTheme: document.querySelectorAll(".carte-theme"),
  compteurAlgo: document.getElementById("compteur-algo"),
  compteurReseaux: document.getElementById("compteur-reseaux"),
  indicationTheme: document.getElementById("indication-theme"),
  btnCommencer: document.getElementById("btn-commencer"),

  btnEffacerHistorique: document.getElementById("btn-effacer-historique"),
  historiqueVide: document.getElementById("historique-vide"),
  conteneurTableauHistorique: document.getElementById("conteneur-tableau-historique"),
  corpsHistorique: document.getElementById("corps-historique"),

  titreThemeActif: document.getElementById("titre-theme-actif"),
  texteProgression: document.getElementById("texte-progression"),
  barreProgression: document.getElementById("barre-progression"),
  barreProgressionRemplissage: document.getElementById("barre-progression-remplissage"),
  navigationPuces: document.getElementById("navigation-puces"),
  numeroQuestionCourante: document.getElementById("numero-question-courante"),
  enonceQuestion: document.getElementById("enonce-question"),
  listePropositions: document.getElementById("liste-propositions"),
  btnPrecedent: document.getElementById("btn-precedent"),
  btnSuivant: document.getElementById("btn-suivant"),
  btnTerminer: document.getElementById("btn-terminer"),

  modaleConfirmation: document.getElementById("modale-confirmation"),
  messageModale: document.getElementById("message-modale"),
  btnRevenirQcm: document.getElementById("btn-revenir-qcm"),
  btnConfirmerRemise: document.getElementById("btn-confirmer-remise"),

  resultatThemeLabel: document.getElementById("resultat-theme-label"),
  scoreFinal: document.getElementById("score-final"),
  appreciationScore: document.getElementById("appreciation-score"),
  statBonnes: document.getElementById("stat-bonnes"),
  statErreurs: document.getElementById("stat-erreurs"),
  statPourcentage: document.getElementById("stat-pourcentage"),
  btnRecommencerTheme: document.getElementById("btn-recommencer-theme"),
  btnChangerTheme: document.getElementById("btn-changer-theme"),
  btnFiltreTout: document.getElementById("btn-filtre-tout"),
  btnFiltreErreurs: document.getElementById("btn-filtre-erreurs"),
  listeCorrige: document.getElementById("liste-corrige"),
};

/* --------------------------------------------------------------------------
   2. INITIALISATION ET ATTACHEMENT DES ÉVÉNEMENTS
   -------------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", initialiserApplication);

/**
 * Point d'entrée principal exécuté lorsque le DOM est prêt.
 */
async function initialiserApplication() {
  attacherEcouteursEvenements();
  afficherHistorique();
  await chargerBanqueQuestions();
}

/**
 * Branche tous les gestionnaires d'événements sur les boutons et contrôles.
 */
function attacherEcouteursEvenements() {
  // Sélection d'un thème sur l'écran d'accueil
  dom.cartesTheme.forEach((carte) => {
    carte.addEventListener("click", () => {
      const themeChoisi = carte.dataset.theme;
      if (themeChoisi) {
        selectionnerTheme(themeChoisi);
      }
    });
  });

  // Lancement du QCM
  dom.btnCommencer.addEventListener("click", () => {
    if (etatApplication.chargementReussi && etatApplication.themeSelectionne) {
      demarrerTentative(etatApplication.themeSelectionne);
    }
  });

  // Suppression de l'historique localStorage
  dom.btnEffacerHistorique.addEventListener("click", effacerHistorique);

  // Boutons Précédent, Suivant et Terminer du questionnaire
  dom.btnPrecedent.addEventListener("click", () => {
    allerALaQuestion(etatApplication.indexQuestionCourante - 1);
  });

  dom.btnSuivant.addEventListener("click", () => {
    allerALaQuestion(etatApplication.indexQuestionCourante + 1);
  });

  dom.btnTerminer.addEventListener("click", gererClicTerminer);

  // Actions de la modale de confirmation
  dom.btnRevenirQcm.addEventListener("click", fermerModaleConfirmation);
  dom.btnConfirmerRemise.addEventListener("click", finaliserTentative);

  // Fermeture de la modale si l'utilisateur clique sur le voile sombre ou appuie sur Échap
  dom.modaleConfirmation.addEventListener("click", (evenement) => {
    if (evenement.target === dom.modaleConfirmation) {
      fermerModaleConfirmation();
    }
  });

  document.addEventListener("keydown", (evenement) => {
    if (evenement.key === "Escape" && !dom.modaleConfirmation.hidden) {
      fermerModaleConfirmation();
    }
  });

  // Boutons de fin sur l'écran Résultat
  dom.btnRecommencerTheme.addEventListener("click", () => {
    if (etatApplication.themeSelectionne) {
      demarrerTentative(etatApplication.themeSelectionne);
    }
  });

  dom.btnChangerTheme.addEventListener("click", revenirALAccueil);

  // Contrôles de filtre du corrigé (Toutes / Erreurs uniquement)
  dom.btnFiltreTout.addEventListener("click", () => {
    changerFiltreCorrige("tout");
  });

  dom.btnFiltreErreurs.addEventListener("click", () => {
    changerFiltreCorrige("erreurs");
  });
}

/* --------------------------------------------------------------------------
   3. CHARGEMENT ASYNCHRONE ET VALIDATION DE SÉCURITÉ DU JSON
   -------------------------------------------------------------------------- */

/**
 * Charge le fichier questions.json via fetch() et vérifie sa validité structurelle.
 * Affiche un message d'erreur explicite si le fichier est inaccessible (ex: file://).
 */
async function chargerBanqueQuestions() {
  try {
    const reponse = await fetch("questions.json", { cache: "no-store" });

    // Vérification du statut HTTP avant de tenter de lire le JSON
    if (!reponse.ok) {
      throw new Error(
        `Erreur HTTP ${reponse.status} lors du chargement de questions.json.`
      );
    }

    const donnees = await reponse.json();

    if (!Array.isArray(donnees)) {
      throw new Error("Le fichier questions.json doit contenir un tableau JSON.");
    }

    // Filtrage strict : seules les questions conformes au schéma attendu sont retenues
    const questionsValides = donnees.filter(estQuestionValide);

    if (questionsValides.length === 0) {
      throw new Error("Aucune question valide n'a été trouvée dans questions.json.");
    }

    // Vérification qu'il existe assez de questions (au moins 10) pour chaque thème
    for (const theme of THEMES_VALIDES) {
      const nbPourTheme = questionsValides.filter((q) => q.theme === theme).length;
      if (nbPourTheme < NOMBRE_QUESTIONS_TENTATIVE) {
        throw new Error(
          `Le thème "${theme}" ne contient que ${nbPourTheme} questions valides (minimum ${NOMBRE_QUESTIONS_TENTATIVE} requises).`
        );
      }
    }

    etatApplication.banqueQuestions = questionsValides;
    etatApplication.chargementReussi = true;

    masquerErreurChargement();
    mettreAJourCompteursThemes();
    mettreAJourBoutonCommencer();
  } catch (erreur) {
    etatApplication.chargementReussi = false;
    const detail =
      erreur instanceof Error ? erreur.message : "Erreur inconnue lors du chargement.";
    afficherErreurChargement(
      `${detail} Assurez-vous d'exécuter le projet via un serveur HTTP local (Live Server ou "python -m http.server") et non directement en double-cliquant sur index.html.`
    );
  }
}

/**
 * Valide la structure complète d'un objet question pour éviter les données corrompues.
 * @param {unknown} question - Objet issu du JSON.
 * @returns {boolean} true si la question respecte toutes les contraintes.
 */
function estQuestionValide(question) {
  if (typeof question !== "object" || question === null) {
    return false;
  }

  const idValide = typeof question.id === "number" && Number.isFinite(question.id);
  const themeValide =
    typeof question.theme === "string" && THEMES_VALIDES.includes(question.theme);
  const enonceValide =
    typeof question.enonce === "string" && question.enonce.trim().length > 0;
  const propositionsValides =
    Array.isArray(question.propositions) &&
    question.propositions.length === 4 &&
    question.propositions.every(
      (prop) => typeof prop === "string" && prop.trim().length > 0
    );
  const bonneReponseValide =
    Number.isInteger(question.bonneReponse) &&
    question.bonneReponse >= 0 &&
    question.bonneReponse <= 3;
  const explicationValide =
    typeof question.explication === "string" && question.explication.trim().length > 0;

  return (
    idValide &&
    themeValide &&
    enonceValide &&
    propositionsValides &&
    bonneReponseValide &&
    explicationValide
  );
}

/**
 * Affiche le panneau d'erreur en utilisant textContent (protection XSS).
 * @param {string} message - Texte explicatif de l'erreur.
 */
function afficherErreurChargement(message) {
  dom.messageErreur.textContent = message;
  dom.blocErreur.hidden = false;
  dom.btnCommencer.disabled = true;
}

/**
 * Masque le panneau d'erreur si le chargement a réussi.
 */
function masquerErreurChargement() {
  dom.blocErreur.hidden = true;
  dom.messageErreur.textContent = "";
}

/**
 * Met à jour dynamiquement les compteurs affichés sur les cartes des deux thèmes.
 */
function mettreAJourCompteursThemes() {
  const nbAlgo = etatApplication.banqueQuestions.filter(
    (q) => q.theme === "Algorithmique"
  ).length;
  const nbReseaux = etatApplication.banqueQuestions.filter(
    (q) => q.theme === "Réseaux informatiques"
  ).length;

  dom.compteurAlgo.textContent = `${nbAlgo} questions · ${NOMBRE_QUESTIONS_TENTATIVE} tirées au hasard`;
  dom.compteurReseaux.textContent = `${nbReseaux} questions · ${NOMBRE_QUESTIONS_TENTATIVE} tirées au hasard`;
}

/* --------------------------------------------------------------------------
   4. GESTION DE L'ACCUEIL ET DU TIRAGE ALÉATOIRE (FISHER-YATES)
   -------------------------------------------------------------------------- */

/**
 * Sélectionne un thème sur l'écran d'accueil et actualise l'interface.
 * @param {string} theme - Nom du thème choisi.
 */
function selectionnerTheme(theme) {
  etatApplication.themeSelectionne = theme;

  dom.cartesTheme.forEach((carte) => {
    const estActive = carte.dataset.theme === theme;
    carte.classList.toggle("est-selectionnee", estActive);
    carte.setAttribute("aria-pressed", estActive ? "true" : "false");

    const etiquetteEtat = carte.querySelector(".carte-theme-etat");
    if (etiquetteEtat) {
      etiquetteEtat.textContent = estActive ? "Sélectionné" : "Sélectionner";
    }
  });

  dom.indicationTheme.textContent = `Thème prêt : ${theme} (${NOMBRE_QUESTIONS_TENTATIVE} questions aléatoires).`;
  mettreAJourBoutonCommencer();
}

/**
 * Active ou désactive le bouton Commencer selon l'état du chargement et du choix.
 */
function mettreAJourBoutonCommencer() {
  const pret =
    etatApplication.chargementReussi && etatApplication.themeSelectionne !== null;
  dom.btnCommencer.disabled = !pret;
}

/**
 * Mélange une copie d'un tableau sans doublon avec l'algorithme de Fisher-Yates.
 * @param {Array} tableau - Tableau source.
 * @returns {Array} Nouveau tableau mélangé aléatoirement.
 */
function melangerTableauFisherYates(tableau) {
  const copie = [...tableau];

  for (let i = copie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temporaire = copie[i];
    copie[i] = copie[j];
    copie[j] = temporaire;
  }

  return copie;
}

/**
 * Tire exactement 10 questions uniques pour un thème donné.
 * @param {string} theme - Thème sélectionné.
 * @returns {Array} Liste de 10 questions.
 */
function tirerQuestionsPourTheme(theme) {
  const questionsDuTheme = etatApplication.banqueQuestions.filter(
    (question) => question.theme === theme
  );
  const questionsMelangees = melangerTableauFisherYates(questionsDuTheme);
  return questionsMelangees.slice(0, NOMBRE_QUESTIONS_TENTATIVE);
}

/**
 * Initialise une nouvelle tentative et affiche l'écran questionnaire.
 * @param {string} theme - Thème de la tentative.
 */
function demarrerTentative(theme) {
  etatApplication.themeSelectionne = theme;
  etatApplication.questionsTentative = tirerQuestionsPourTheme(theme);
  etatApplication.indexQuestionCourante = 0;
  etatApplication.reponsesUtilisateur = new Array(NOMBRE_QUESTIONS_TENTATIVE).fill(null);
  etatApplication.filtreCorrige = "tout";
  etatApplication.dernierResultat = null;

  basculerVersEcran("questionnaire");
  afficherQuestionCourante();
}

/* --------------------------------------------------------------------------
   5. NAVIGATION ENTRE ÉCRANS ET AFFICHAGE DU QUESTIONNAIRE
   -------------------------------------------------------------------------- */

/**
 * Affiche exclusivement l'écran demandé parmi accueil, questionnaire et resultat.
 * @param {"accueil" | "questionnaire" | "resultat"} nomEcran
 */
function basculerVersEcran(nomEcran) {
  dom.ecranAccueil.hidden = nomEcran !== "accueil";
  dom.ecranQuestionnaire.hidden = nomEcran !== "questionnaire";
  dom.ecranResultat.hidden = nomEcran !== "resultat";

  const reduireAnimation =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduireAnimation ? "auto" : "smooth" });
}

/**
 * Calcule le nombre de questions auxquelles l'étudiant a déjà répondu.
 * @returns {number}
 */
function compterReponsesDonnees() {
  return etatApplication.reponsesUtilisateur.filter((rep) => rep !== null).length;
}

/**
 * Met à jour l'intégralité de l'écran questionnaire pour l'index courant.
 */
function afficherQuestionCourante() {
  const index = etatApplication.indexQuestionCourante;
  const total = etatApplication.questionsTentative.length;
  const question = etatApplication.questionsTentative[index];

  if (!question) {
    return;
  }

  // Mise à jour des informations de progression
  const numeroQuestion = index + 1;
  const nbReponses = compterReponsesDonnees();
  const libelleReponses = nbReponses > 1 ? "réponses données" : "réponse donnée";

  dom.titreThemeActif.textContent = etatApplication.themeSelectionne;
  dom.texteProgression.textContent = `Question ${numeroQuestion} sur ${total}. ${nbReponses} ${libelleReponses}`;
  dom.numeroQuestionCourante.textContent = `Question ${numeroQuestion} / ${total}`;
  dom.enonceQuestion.textContent = question.enonce;

  // Mise à jour de la barre de progression visuelle
  const pourcentageProgression = (numeroQuestion / total) * 100;
  dom.barreProgression.setAttribute("aria-valuenow", String(numeroQuestion));
  dom.barreProgressionRemplissage.style.width = `${pourcentageProgression}%`;

  // Mise à jour des puces cliquables 1 à 10 et des 4 boutons radio
  afficherPucesNavigation();
  afficherPropositionsQuestion(question, index);

  // État des boutons Précédent et Suivant
  dom.btnPrecedent.disabled = index === 0;
  dom.btnSuivant.disabled = index === total - 1;
}

/**
 * Construit les 10 repères cliquables en haut du questionnaire (construction DOM sûre).
 */
function afficherPucesNavigation() {
  dom.navigationPuces.replaceChildren();

  etatApplication.questionsTentative.forEach((_, index) => {
    const boutonPuce = document.createElement("button");
    boutonPuce.type = "button";
    boutonPuce.className = "puce-question";
    boutonPuce.textContent = String(index + 1);

    const estCourante = index === etatApplication.indexQuestionCourante;
    const estRepondue = etatApplication.reponsesUtilisateur[index] !== null;

    if (estRepondue) {
      boutonPuce.classList.add("est-repondue");
    }
    if (estCourante) {
      boutonPuce.classList.add("est-courante");
      boutonPuce.setAttribute("aria-current", "step");
    }

    const etatTexte = estRepondue ? "répondue" : "sans réponse";
    boutonPuce.setAttribute(
      "aria-label",
      `Aller à la question ${index + 1} (${etatTexte})`
    );

    boutonPuce.addEventListener("click", () => {
      allerALaQuestion(index);
    });

    dom.navigationPuces.appendChild(boutonPuce);
  });
}

/**
 * Crée les 4 propositions sous forme de boutons radio stylisés et coche le choix mémorisé.
 * Utilise uniquement createElement et textContent pour éviter toute injection HTML.
 * @param {object} question - Question courante.
 * @param {number} indexQuestion - Indice de la question (0..9).
 */
function afficherPropositionsQuestion(question, indexQuestion) {
  dom.listePropositions.replaceChildren();
  const reponseMemorisee = etatApplication.reponsesUtilisateur[indexQuestion];

  question.propositions.forEach((texteProposition, indiceOption) => {
    const label = document.createElement("label");
    label.className = "proposition-item";
    const estCochee = reponseMemorisee === indiceOption;
    if (estCochee) {
      label.classList.add("est-cochee");
    }

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "reponse-courante";
    radio.value = String(indiceOption);
    radio.className = "proposition-radio";
    radio.checked = estCochee;

    // Enregistrement immédiat de la réponse dès que l'étudiant clique sur un choix
    radio.addEventListener("change", () => {
      etatApplication.reponsesUtilisateur[indexQuestion] = indiceOption;
      dom.listePropositions
        .querySelectorAll(".proposition-item")
        .forEach((item) => item.classList.remove("est-cochee"));
      label.classList.add("est-cochee");
      mettreAJourCompteurProgressionEnDirect();
    });

    const cercle = document.createElement("span");
    cercle.className = "proposition-cercle";
    cercle.setAttribute("aria-hidden", "true");

    const lettre = document.createElement("span");
    lettre.className = "proposition-lettre";
    lettre.textContent = LETTRES_PROPOSITIONS[indiceOption];

    const texte = document.createElement("span");
    texte.className = "proposition-texte";
    texte.textContent = texteProposition;

    label.appendChild(radio);
    label.appendChild(cercle);
    label.appendChild(lettre);
    label.appendChild(texte);

    dom.listePropositions.appendChild(label);
  });
}

/**
 * Actualise le compteur de réponses données et les puces sans recréer les boutons radio.
 */
function mettreAJourCompteurProgressionEnDirect() {
  const numeroQuestion = etatApplication.indexQuestionCourante + 1;
  const total = etatApplication.questionsTentative.length;
  const nbReponses = compterReponsesDonnees();
  const libelleReponses = nbReponses > 1 ? "réponses données" : "réponse donnée";

  dom.texteProgression.textContent = `Question ${numeroQuestion} sur ${total}. ${nbReponses} ${libelleReponses}`;
  afficherPucesNavigation();
}

/**
 * Navigue vers un index de question valide (0 à 9).
 * @param {number} nouvelIndex
 */
function allerALaQuestion(nouvelIndex) {
  const total = etatApplication.questionsTentative.length;
  if (nouvelIndex < 0 || nouvelIndex >= total) {
    return;
  }

  etatApplication.indexQuestionCourante = nouvelIndex;
  afficherQuestionCourante();
}

/* --------------------------------------------------------------------------
   6. REMISE DE LA COPIE ET BOÎTE MODALE D'AVERTISSEMENT
   -------------------------------------------------------------------------- */

/**
 * Vérifie si toutes les questions ont reçu une réponse avant de clôturer le QCM.
 */
function gererClicTerminer() {
  const total = etatApplication.questionsTentative.length;
  const nbReponses = compterReponsesDonnees();
  const nbSansReponse = total - nbReponses;

  if (nbSansReponse > 0) {
    ouvrirModaleConfirmation(nbSansReponse);
    return;
  }

  finaliserTentative();
}

/**
 * Affiche la boîte modale indiquant le nombre exact de questions oubliées.
 * @param {number} nbSansReponse
 */
function ouvrirModaleConfirmation(nbSansReponse) {
  etatApplication.elementAvantModale = document.activeElement;

  const pluriel = nbSansReponse > 1 ? "s" : "";
  dom.messageModale.textContent = `Il reste ${nbSansReponse} question${pluriel} sans réponse sur ${NOMBRE_QUESTIONS_TENTATIVE}. Toute question non répondue vaut 0 point. Souhaitez-vous revenir au QCM ou confirmer la remise ?`;

  dom.modaleConfirmation.hidden = false;
  dom.btnRevenirQcm.focus();
}

/**
 * Ferme la boîte modale et replace le focus sur l'élément précédent.
 */
function fermerModaleConfirmation() {
  dom.modaleConfirmation.hidden = true;
  if (
    etatApplication.elementAvantModale &&
    typeof etatApplication.elementAvantModale.focus === "function"
  ) {
    etatApplication.elementAvantModale.focus();
  }
}

/* --------------------------------------------------------------------------
   7. CALCUL DU SCORE, CORRIGÉ DÉTAILLÉ ET FILTRE
   -------------------------------------------------------------------------- */

/**
 * Calcule le score final, enregistre la tentative et bascule vers le corrigé.
 */
function finaliserTentative() {
  dom.modaleConfirmation.hidden = true;
  etatApplication.elementAvantModale = null;

  let score = 0;
  const details = etatApplication.questionsTentative.map((question, index) => {
    const reponseEtudiant = etatApplication.reponsesUtilisateur[index];
    const estCorrecte = reponseEtudiant === question.bonneReponse;
    const estOmise = reponseEtudiant === null;

    if (estCorrecte) {
      score += 1;
    }

    return {
      numero: index + 1,
      enonce: question.enonce,
      reponseEtudiantTexte: estOmise
        ? "Aucune réponse"
        : question.propositions[reponseEtudiant],
      bonneReponseTexte: question.propositions[question.bonneReponse],
      explication: question.explication,
      estCorrecte,
      estOmise,
    };
  });

  etatApplication.dernierResultat = {
    theme: etatApplication.themeSelectionne,
    score,
    total: etatApplication.questionsTentative.length,
    details,
  };

  // Enregistrement automatique dans localStorage et rafraîchissement du tableau d'accueil
  enregistrerDansHistorique(etatApplication.themeSelectionne, score);
  afficherHistorique();

  afficherEcranResultat();
  basculerVersEcran("resultat");
}

/**
 * Remplit les compteurs du bilan et génère le corrigé sur l'écran Résultat.
 */
function afficherEcranResultat() {
  const resultat = etatApplication.dernierResultat;
  if (!resultat) {
    return;
  }

  const nbErreursOuOmissions = resultat.total - resultat.score;
  const pourcentage = Math.round((resultat.score / resultat.total) * 100);

  dom.resultatThemeLabel.textContent = `Thème évalué · ${resultat.theme}`;
  dom.scoreFinal.textContent = `${resultat.score} / ${resultat.total}`;
  dom.statBonnes.textContent = String(resultat.score);
  dom.statErreurs.textContent = String(nbErreursOuOmissions);
  dom.statPourcentage.textContent = `${pourcentage} %`;

  // Appréciation textuelle explicite en complément du score
  if (resultat.score >= 8) {
    dom.appreciationScore.textContent = "Maîtrise solide";
  } else if (resultat.score >= 5) {
    dom.appreciationScore.textContent = "Niveau satisfaisant";
  } else {
    dom.appreciationScore.textContent = "Notions à consolider";
  }

  dom.btnFiltreTout.textContent = `Toutes (${resultat.total})`;
  dom.btnFiltreErreurs.textContent = `Erreurs uniquement (${nbErreursOuOmissions})`;

  etatApplication.filtreCorrige = "tout";
  mettreAJourBoutonsFiltre();
  afficherListeCorrige();
}

/**
 * Change le filtre actif du corrigé et met à jour l'affichage.
 * @param {"tout" | "erreurs"} nouveauFiltre
 */
function changerFiltreCorrige(nouveauFiltre) {
  etatApplication.filtreCorrige = nouveauFiltre;
  mettreAJourBoutonsFiltre();
  afficherListeCorrige();
}

/**
 * Synchronise l'état visuel et ARIA des boutons du filtre segmenté.
 */
function mettreAJourBoutonsFiltre() {
  const toutActif = etatApplication.filtreCorrige === "tout";

  dom.btnFiltreTout.classList.toggle("est-actif", toutActif);
  dom.btnFiltreTout.setAttribute("aria-pressed", toutActif ? "true" : "false");

  dom.btnFiltreErreurs.classList.toggle("est-actif", !toutActif);
  dom.btnFiltreErreurs.setAttribute("aria-pressed", !toutActif ? "true" : "false");
}

/**
 * Construit les fiches détaillées du corrigé en utilisant createElement et textContent.
 */
function afficherListeCorrige() {
  const resultat = etatApplication.dernierResultat;
  if (!resultat) {
    return;
  }

  dom.listeCorrige.replaceChildren();

  const elementsAffiches =
    etatApplication.filtreCorrige === "erreurs"
      ? resultat.details.filter((item) => !item.estCorrecte)
      : resultat.details;

  if (elementsAffiches.length === 0) {
    const messageParfait = document.createElement("p");
    messageParfait.className = "corrige-parfait";
    messageParfait.textContent =
      "Aucune erreur à signaler : vous avez obtenu la note maximale de 10 / 10 sur cette série.";
    dom.listeCorrige.appendChild(messageParfait);
    return;
  }

  elementsAffiches.forEach((item) => {
    const carte = document.createElement("article");
    carte.className = "corrige-item";

    if (item.estCorrecte) {
      carte.classList.add("est-correcte");
    } else if (item.estOmise) {
      carte.classList.add("est-omise");
    } else {
      carte.classList.add("est-incorrecte");
    }

    // Ligne supérieure : numéro et statut explicite (texte + symbole, pas de couleur seule)
    const haut = document.createElement("div");
    haut.className = "corrige-item-haut";

    const numero = document.createElement("span");
    numero.className = "corrige-numero";
    numero.textContent = `Question ${item.numero} sur ${resultat.total}`;

    const statut = document.createElement("span");
    statut.className = "corrige-statut";

    if (item.estCorrecte) {
      statut.classList.add("statut-ok");
      statut.textContent = "✓ Correcte (+1 pt)";
    } else if (item.estOmise) {
      statut.classList.add("statut-vide");
      statut.textContent = "! Sans réponse (0 pt)";
    } else {
      statut.classList.add("statut-ko");
      statut.textContent = "✕ Incorrecte (0 pt)";
    }

    haut.appendChild(numero);
    haut.appendChild(statut);

    // Énoncé de la question
    const enonce = document.createElement("h3");
    enonce.className = "corrige-enonce";
    enonce.textContent = item.enonce;

    // Comparaison réponse de l'étudiant / bonne réponse
    const blocReponses = document.createElement("div");
    blocReponses.className = "corrige-reponses";

    const blocEtudiant = document.createElement("div");
    blocEtudiant.className = "corrige-reponse-bloc";

    const labelEtudiant = document.createElement("span");
    labelEtudiant.className = "corrige-reponse-label";
    labelEtudiant.textContent = "Votre réponse";

    const valeurEtudiant = document.createElement("span");
    valeurEtudiant.className = "corrige-reponse-valeur";
    if (item.estCorrecte) {
      valeurEtudiant.classList.add("valeur-bonne");
    } else if (item.estOmise) {
      valeurEtudiant.classList.add("valeur-omise");
    } else {
      valeurEtudiant.classList.add("valeur-fausse");
    }
    valeurEtudiant.textContent = item.reponseEtudiantTexte;

    blocEtudiant.appendChild(labelEtudiant);
    blocEtudiant.appendChild(valeurEtudiant);

    const blocBonne = document.createElement("div");
    blocBonne.className = "corrige-reponse-bloc";

    const labelBonne = document.createElement("span");
    labelBonne.className = "corrige-reponse-label";
    labelBonne.textContent = "Bonne réponse";

    const valeurBonne = document.createElement("span");
    valeurBonne.className = "corrige-reponse-valeur valeur-bonne";
    valeurBonne.textContent = item.bonneReponseTexte;

    blocBonne.appendChild(labelBonne);
    blocBonne.appendChild(valeurBonne);

    blocReponses.appendChild(blocEtudiant);
    blocReponses.appendChild(blocBonne);

    // Explication pédagogique
    const explication = document.createElement("p");
    explication.className = "corrige-explication";
    explication.textContent = `Explication : ${item.explication}`;

    carte.appendChild(haut);
    carte.appendChild(enonce);
    carte.appendChild(blocReponses);
    carte.appendChild(explication);

    dom.listeCorrige.appendChild(carte);
  });
}

/**
 * Réinitialise l'état de la tentative et ramène l'étudiant au choix des thèmes.
 */
function revenirALAccueil() {
  etatApplication.questionsTentative = [];
  etatApplication.indexQuestionCourante = 0;
  etatApplication.reponsesUtilisateur = [];
  etatApplication.dernierResultat = null;

  basculerVersEcran("accueil");
}

/* --------------------------------------------------------------------------
   8. PERSISTANCE DE L'HISTORIQUE DANS LOCALSTORAGE (SÉCURISÉE)
   -------------------------------------------------------------------------- */

/**
 * Lit et valide le tableau d'historique depuis localStorage.
 * @returns {Array<{date: string, theme: string, score: number}>}
 */
function lireHistorique() {
  try {
    const brut = window.localStorage.getItem(CLE_HISTORIQUE_STORAGE);
    if (!brut) {
      return [];
    }

    const donnees = JSON.parse(brut);
    if (!Array.isArray(donnees)) {
      return [];
    }

    return donnees.filter(
      (entree) =>
        typeof entree === "object" &&
        entree !== null &&
        typeof entree.date === "string" &&
        typeof entree.theme === "string" &&
        typeof entree.score === "number" &&
        Number.isFinite(entree.score) &&
        entree.score >= 0 &&
        entree.score <= NOMBRE_QUESTIONS_TENTATIVE
    );
  } catch {
    return [];
  }
}

/**
 * Enregistre une nouvelle tentative en tête de l'historique dans localStorage.
 * @param {string} theme
 * @param {number} score
 */
function enregistrerDansHistorique(theme, score) {
  try {
    const historiqueActuel = lireHistorique();
    const maintenant = new Date();
    const dateFormatee = maintenant.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    historiqueActuel.unshift({
      date: dateFormatee,
      theme,
      score,
    });

    // Conserve les 25 tentatives les plus récentes pour garder un tableau lisible
    const historiqueLimite = historiqueActuel.slice(0, 25);
    window.localStorage.setItem(
      CLE_HISTORIQUE_STORAGE,
      JSON.stringify(historiqueLimite)
    );
  } catch {
    // Ignore proprement si localStorage est désactivé (ex: navigation privée stricte)
  }
}

/**
 * Supprime l'historique stocké dans localStorage et met à jour le tableau.
 */
function effacerHistorique() {
  try {
    window.localStorage.removeItem(CLE_HISTORIQUE_STORAGE);
  } catch {
    // Aucun blocage si le stockage est inaccessible
  }
  afficherHistorique();
}

/**
 * Affiche le tableau d'historique sur l'écran d'accueil avec DOM sûr (textContent).
 */
function afficherHistorique() {
  const historique = lireHistorique();
  dom.corpsHistorique.replaceChildren();

  if (historique.length === 0) {
    dom.historiqueVide.hidden = false;
    dom.conteneurTableauHistorique.hidden = true;
    dom.btnEffacerHistorique.disabled = true;
    return;
  }

  dom.historiqueVide.hidden = true;
  dom.conteneurTableauHistorique.hidden = false;
  dom.btnEffacerHistorique.disabled = false;

  historique.forEach((entree) => {
    const ligne = document.createElement("tr");

    const celluleDate = document.createElement("td");
    celluleDate.textContent = entree.date;

    const celluleTheme = document.createElement("td");
    celluleTheme.textContent = entree.theme;

    const celluleScore = document.createElement("td");
    celluleScore.className = "cellule-score";

    if (entree.score >= 8) {
      celluleScore.classList.add("score-haut");
    } else if (entree.score >= 5) {
      celluleScore.classList.add("score-moyen");
    } else {
      celluleScore.classList.add("score-faible");
    }

    celluleScore.textContent = `${entree.score} / ${NOMBRE_QUESTIONS_TENTATIVE}`;

    ligne.appendChild(celluleDate);
    ligne.appendChild(celluleTheme);
    ligne.appendChild(celluleScore);

    dom.corpsHistorique.appendChild(ligne);
  });
}
