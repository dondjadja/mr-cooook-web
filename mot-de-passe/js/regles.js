"use strict";
// Règles du jeu, sans affichage ni minuterie : l'écran signale les actions, ce fichier tient les comptes.
//
//   Émission : rapidité (4 passages) -> duel « Mot pour mot » -> paliers (5) -> initiales -> fin
//   Finale   : commence directement aux paliers, avec un seul duo
//   Mots interdits : un passage par joueur, prolongations en cas d'égalité -> fin
//
// Une partie et un passage sont des objets JSON simples : ils s'enregistrent et se relisent tels quels.
var Regles = (() => {
  // Ce qui ne dépend pas du niveau
  const COMMUN = {
    rapidite: { mots: 5, passages: 4 },
    duel: { cible: 4 },
    palier: { aTrouver: 5, gain: 200 },
    initiales: { mots: 10 },
    interdits: { mots: 25, passes: 3 }
  };
  // Un niveau règle tout ensemble : mots, temps, erreurs permises, indices et mots interdits.
  // « Classique » suit l'émission. Les clés (facile, melange, corse) servent aussi à choisir les mots.
  const NIVEAUX = {
    facile: {
      nom: "Détente", rapidite: { duree: 45 }, palier: { duree: 75, tailles: [10, 9, 8, 7, 6], indices: 4 },
      initiales: { duree: 75 }, interdits: { duree: 75, interdits: 3 }
    },
    melange: {
      nom: "Classique", rapidite: { duree: 30 }, palier: { duree: 60, tailles: [9, 8, 7, 6, 5], indices: 3 },
      initiales: { duree: 60 }, interdits: { duree: 60, interdits: 4 }
    },
    corse: {
      nom: "Expert", rapidite: { duree: 25 }, palier: { duree: 50, tailles: [9, 8, 7, 6, 5], indices: 2 },
      initiales: { duree: 50 }, interdits: { duree: 50, interdits: 5 }
    }
  };
  function reglages(niveau) {
    const n = NIVEAUX[niveau] || NIVEAUX.melange, complet = { nom: n.nom };
    for (const jeu of Object.keys(COMMUN)) complet[jeu] = { ...COMMUN[jeu], ...n[jeu] };
    return complet;
  }
  const copie = o => JSON.parse(JSON.stringify(o));

  // ---------- Passage : une série de mots contre la montre ----------
  // Statuts : null (à jouer), "trouve", "perdu", "bip"
  function creerPassage(type, mots, niveau = "melange") {
    return { type, niveau, mots, statuts: mots.map(() => null), index: 0, montres: 1, indices: 0, fini: false, historique: [] };
  }
  const motCourant = p => p.mots[p.index];
  const motsMontres = p => p.mots.slice(0, p.montres);
  function bilan(p) {
    const trouves = p.statuts.filter(s => s === "trouve").length;
    const bips = p.statuts.filter(s => s === "bip").length;
    const passes = p.statuts.filter(s => s === "perdu").length;
    const erreurs = bips + passes;
    if (p.type === "interdits") return { trouves, bips, passes, score: Math.max(0, trouves - bips), reussi: false };
    if (p.type === "palier") {
      const { aTrouver } = COMMUN.palier;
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
    if (action === "indice") { p.indices = Math.min(p.indices + 1, reglages(p.niveau).palier.indices); return p; }
    if (action === "passe" && p.type === "interdits" && bilan(p).passes >= COMMUN.interdits.passes) return p;
    const { statuts, index, indices } = p;
    p.historique.push({ statuts: [...statuts], index, indices });
    if (action === "trouve" || action === "bip") p.statuts[index] = action;
    else if (action === "passe" && (p.type === "palier" || p.type === "interdits")) p.statuts[index] = "perdu";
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
  // Bilan contesté : bascule un mot entre trouvé et non trouvé, et bip là où il coûte un point
  function corriger(p, i) {
    const s = p.statuts[i];
    p.statuts[i] = s === "trouve" ? "perdu" : s === "perdu" && p.type === "interdits" ? "bip" : "trouve";
    return p;
  }

  // ---------- Partie ----------
  function creerPartie({ mode, joueurs, niveau = "melange", themes = [] }) {
    return {
      version: 1, mode, joueurs, niveau, themes, joues: [],
      phase: { finale: "palier", interdits: "interdits" }[mode] || "rapidite",
      tour: 0, rapidite: [0, 0], scores: joueurs.map(() => 0),
      duel: null, finaliste: mode === "finale" ? 0 : null,
      echange: false, palier: 0, paliersGagnes: 0, gains: 0, double: false
    };
  }
  function partieValide(p) {
    return !!p && p.version === 1 && ["rapidite", "duel", "palier", "initiales", "interdits", "fin"].includes(p.phase)
      && Array.isArray(p.joueurs) && ({ duel: [2], finale: [1], interdits: [1, 2] }[p.mode] || []).includes(p.joueurs.length)
      && p.joueurs.every(d => Array.isArray(d) && d.length === 2);
  }
  function roles(partie) {
    let duo, sens;
    if (partie.phase === "rapidite") { duo = partie.tour % 2; sens = partie.tour >> 1; }
    else if (partie.phase === "interdits") { const n = partie.joueurs.length; duo = partie.tour % n; sens = Math.floor(partie.tour / n) % 2; }
    else if (partie.phase === "duel") { duo = partie.duel.tour; sens = partie.duel.numero % 2; }
    else { duo = partie.finaliste; sens = partie.echange ? 1 : 0; }
    const j = partie.joueurs[duo];
    return { duo, donneur: j[sens], devineur: j[1 - sens] };
  }
  const typePassage = partie => partie.phase;
  function nombreDeMots(partie) {
    if (partie.phase === "palier") return reglages(partie.niveau).palier.tailles[partie.palier];
    return COMMUN[partie.phase].mots;
  }
  function echangerRoles(partie) { partie.echange = !partie.echange; }

  function validerPassage(partie, passage, hasard = Math.random) {
    const b = bilan(passage);
    if (partie.phase === "rapidite") {
      partie.rapidite[partie.tour % 2] += b.trouves;
      partie.tour++;
      if (partie.tour === COMMUN.rapidite.passages) ouvrirDuel(partie, hasard);
    } else if (partie.phase === "palier") {
      if (b.reussi) { partie.paliersGagnes++; partie.palier++; partie.gains += COMMUN.palier.gain; }
      if (!b.reussi || partie.palier === reglages(partie.niveau).palier.tailles.length) partie.phase = partie.gains ? "initiales" : "fin";
    } else if (partie.phase === "initiales") {
      if (b.reussi) { partie.gains *= 2; partie.double = true; }
      partie.phase = "fin";
    } else if (partie.phase === "interdits") validerInterdits(partie, b.score);
    return partie;
  }
  // Chaque joueur fait deviner une fois ; à égalité, chaque duo rejoue un passage jusqu'à ce qu'un écart se fasse
  function validerInterdits(partie, score) {
    const { scores } = partie, n = partie.joueurs.length;
    scores[partie.tour % n] += score;
    partie.tour++;
    const complet = partie.tour >= n * 2 && partie.tour % n === 0;
    if (!complet || (n === 2 && scores[0] === scores[1])) return;
    partie.finaliste = n === 2 && scores[1] > scores[0] ? 1 : 0;
    partie.phase = "fin";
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
    if (d.scores[d.tour] >= COMMUN.duel.cible) {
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

  // ---------- Tirage ----------
  // Par ordre de préférence : mots jamais vus du niveau choisi, puis vus lors d'anciennes parties, puis réserve
  // (autre niveau des mêmes thèmes), et seulement alors un mot déjà joué dans cette partie.
  // Rend aussi `vus`, allégé si la banque a dû être recommencée. Les mots tirés n'y sont pas encore :
  // à l'écran d'y ajouter ceux qu'il montre.
  function tirer({ banque, reserve = banque, n, vus = [], joues = [], hasard = Math.random }) {
    const partie = new Set(joues), anciens = new Set(vus), choix = [];
    const prendre = (source, exclu) => {
      const libres = source.filter(m => !choix.includes(m) && !exclu(m));
      choix.push(...melanger(libres, hasard).slice(0, n - choix.length));
    };
    prendre(banque, m => anciens.has(m) || partie.has(m));
    if (choix.length < n) {
      const recommence = new Set(banque);
      vus = vus.filter(m => !recommence.has(m) || partie.has(m));
      prendre(banque, m => partie.has(m));
    }
    if (choix.length < n) prendre(reserve, m => partie.has(m));
    if (choix.length < n) prendre(banque, () => false);
    return { mots: choix, vus };
  }
  function melanger(liste, hasard) {
    const l = [...liste];
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }

  return {
    COMMUN, NIVEAUX, reglages, creerPassage, motCourant, motsMontres, bilan, agir, annuler, corriger, creerPartie, partieValide, roles,
    typePassage, nombreDeMots, echangerRoles, validerPassage, jouerDuel, annulerDuel, tirer
  };
})();
if (typeof module !== "undefined") module.exports = Regles;
