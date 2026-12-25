"use strict";
// Règles du jeu, sans affichage ni minuterie : l'écran signale les actions, ce fichier tient les comptes.
//
//   rapidité (4 passages) -> duel « Mot pour mot » -> paliers (5) -> initiales -> fin
//   En mode « finale », la partie commence directement aux paliers.
//
// Une partie et un passage sont des objets JSON simples : ils s'enregistrent et se relisent tels quels.
var Regles = (() => {
  const REGLAGES = {
    rapidite: { duree: 30, mots: 5, passages: 4 },
    duel: { cible: 4 },
    palier: { duree: 60, tailles: [9, 8, 7, 6, 5], aTrouver: 5, indices: 3, gain: 200 },
    initiales: { duree: 60, mots: 10 }
  };
  const copie = o => JSON.parse(JSON.stringify(o));

  // ---------- Passage : une série de mots contre la montre ----------
  // Statuts : null (à jouer), "trouve", "perdu", "bip"
  function creerPassage(type, mots) {
    return { type, mots, statuts: mots.map(() => null), index: 0, montres: 1, indices: 0, fini: false, historique: [] };
  }
  const motCourant = p => p.mots[p.index];
  const motsMontres = p => p.mots.slice(0, p.montres);
  function bilan(p) {
    const trouves = p.statuts.filter(s => s === "trouve").length;
    const erreurs = p.statuts.filter(s => s === "perdu" || s === "bip").length;
    if (p.type === "palier") {
      const { aTrouver } = REGLAGES.palier;
      return { trouves, erreurs, aTrouver, erreursMax: p.mots.length - aTrouver, reussi: trouves >= aTrouver };
    }
    return { trouves, erreurs, aTrouver: p.mots.length, erreursMax: null, reussi: trouves === p.mots.length };
  }
  // Prochain mot à jouer après le mot courant, en revenant au début de la liste (mots passés)
  function suivant(p) {
    for (let k = 1; k <= p.mots.length; k++) {
      const i = (p.index + k) % p.mots.length;
      if (p.statuts[i] === null) return i;
    }
    return -1;
  }
  function agir(p, action) {
    if (p.fini) return p;
    if (action === "temps") { p.fini = true; return p; }
    if (action === "indice") { p.indices = Math.min(p.indices + 1, REGLAGES.palier.indices); return p; }
    const { statuts, index, indices } = p;
    p.historique.push({ statuts: [...statuts], index, indices });
    if (action === "trouve" || action === "bip") p.statuts[index] = action;
    else if (action === "passe" && p.type === "palier") p.statuts[index] = "perdu";
    p.indices = 0;
    const b = bilan(p), i = suivant(p);
    p.fini = i < 0 || b.reussi
      || (p.type === "palier" && b.erreurs > b.erreursMax)
      || (p.type === "initiales" && b.erreurs > 0);
    if (!p.fini) { p.index = i; p.montres = Math.max(p.montres, i + 1); }
    return p;
  }
  function annuler(p) {
    const avant = p.historique.pop();
    if (avant) { Object.assign(p, avant); p.fini = false; }
    return p;
  }
  // Bilan contesté : bascule un mot entre trouvé et non trouvé
  function corriger(p, i) { p.statuts[i] = p.statuts[i] === "trouve" ? "perdu" : "trouve"; return p; }

  // ---------- Partie ----------
  function creerPartie({ mode, joueurs, niveau = "melange" }) {
    return {
      version: 1, mode, joueurs, niveau, phase: mode === "finale" ? "palier" : "rapidite",
      tour: 0, rapidite: [0, 0],
      duel: null, finaliste: mode === "finale" ? 0 : null,
      echange: false, palier: 0, paliersGagnes: 0, gains: 0, double: false
    };
  }
  function partieValide(p) {
    return !!p && p.version === 1 && ["rapidite", "duel", "palier", "initiales", "fin"].includes(p.phase)
      && Array.isArray(p.joueurs) && p.joueurs.length === (p.mode === "finale" ? 1 : 2)
      && p.joueurs.every(d => Array.isArray(d) && d.length === 2);
  }
  function roles(partie) {
    let duo, sens;
    if (partie.phase === "rapidite") { duo = partie.tour % 2; sens = partie.tour >> 1; }
    else if (partie.phase === "duel") { duo = partie.duel.tour; sens = partie.duel.numero % 2; }
    else { duo = partie.finaliste; sens = partie.echange ? 1 : 0; }
    const j = partie.joueurs[duo];
    return { duo, donneur: j[sens], devineur: j[1 - sens] };
  }
  const typePassage = partie => partie.phase;
  function nombreDeMots(partie) {
    if (partie.phase === "palier") return REGLAGES.palier.tailles[partie.palier];
    return REGLAGES[partie.phase].mots;
  }
  function echangerRoles(partie) { partie.echange = !partie.echange; }

  function validerPassage(partie, passage, hasard = Math.random) {
    const b = bilan(passage);
    if (partie.phase === "rapidite") {
      partie.rapidite[partie.tour % 2] += b.trouves;
      partie.tour++;
      if (partie.tour === REGLAGES.rapidite.passages) ouvrirDuel(partie, hasard);
    } else if (partie.phase === "palier") {
      if (b.reussi) { partie.paliersGagnes++; partie.palier++; partie.gains += REGLAGES.palier.gain; }
      if (!b.reussi || partie.palier === REGLAGES.palier.tailles.length) partie.phase = partie.gains ? "initiales" : "fin";
    } else if (partie.phase === "initiales") {
      if (b.reussi) { partie.gains *= 2; partie.double = true; }
      partie.phase = "fin";
    }
    return partie;
  }

  // Duel « Mot pour mot » : le meilleur duo de la manche 1 commence avec un point d'avance
  function ouvrirDuel(partie, hasard) {
    const [a, b] = partie.rapidite;
    const premier = a === b ? (hasard() < 0.5 ? 0 : 1) : (a > b ? 0 : 1);
    const scores = [0, 0];
    if (a !== b) scores[premier] = 1;
    partie.phase = "duel";
    partie.duel = { scores, premier, tour: premier, numero: 0, indices: 0, mot: null, historique: [] };
  }
  // action : "trouve" (par le duo qui joue), "rate" (la main passe) ou "change" (nouveau mot, sans point)
  function jouerDuel(partie, action) {
    const d = partie.duel;
    if (partie.phase !== "duel") return partie;
    const { historique, ...avant } = d;
    historique.push(copie(avant));
    if (action === "rate") { d.tour = 1 - d.tour; d.indices++; return partie; }
    if (action === "trouve") d.scores[d.tour]++;
    if (d.scores[d.tour] >= REGLAGES.duel.cible) {
      partie.phase = "palier";
      partie.finaliste = d.tour;
      return partie;
    }
    d.numero++;
    d.tour = (d.premier + d.numero) % 2;
    d.indices = 0;
    d.mot = null;
    return partie;
  }
  function annulerDuel(partie) {
    const avant = partie.duel && partie.duel.historique.pop();
    if (!avant) return partie;
    Object.assign(partie.duel, avant);
    partie.phase = "duel";
    partie.finaliste = null;
    return partie;
  }

  // ---------- Tirage : pas de mot déjà vu tant que la banque le permet ----------
  function tirer(banque, n, dejaVus, hasard = Math.random) {
    const vus = new Set(dejaVus);
    let choix = melanger(banque.filter(m => !vus.has(m)), hasard).slice(0, n);
    if (choix.length < n) {
      const pris = new Set(choix);
      choix = choix.concat(melanger(banque.filter(m => !pris.has(m)), hasard).slice(0, n - choix.length));
      return { mots: choix, vus: [...choix] };
    }
    return { mots: choix, vus: [...dejaVus, ...choix] };
  }
  function melanger(liste, hasard) {
    const l = [...liste];
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }

  return {
    REGLAGES, creerPassage, motCourant, motsMontres, bilan, agir, annuler, corriger, creerPartie, partieValide, roles,
    typePassage, nombreDeMots, echangerRoles, validerPassage, jouerDuel, annulerDuel, tirer
  };
})();
if (typeof module !== "undefined") module.exports = Regles;
