// Tests des règles et de la banque de mots. Lancer : node --test mot-de-passe/tests/regles.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../js/regles.js");
const MOTS = require("../js/mots.js");

const liste = n => Array.from({ length: n }, (_, i) => "mot" + i);
const jouer = (p, ...actions) => { for (const a of actions) R.agir(p, a); return p; };
const JOUEURS = [["Léa", "Tom"], ["Zoé", "Max"]];

// Joue un passage complet en trouvant les n premiers mots, puis laisse filer le temps.
function passageAvec(partie, n) {
  const p = R.creerPassage(R.typePassage(partie), liste(R.nombreDeMots(partie)));
  for (let i = 0; i < n; i++) R.agir(p, "trouve");
  if (!p.fini) R.agir(p, "temps");
  return p;
}

test("manche 1 : cinq mots trouvés terminent le passage", () => {
  const p = jouer(R.creerPassage("rapidite", liste(5)), "trouve", "trouve", "trouve", "trouve", "trouve");
  assert.equal(p.fini, true);
  assert.equal(R.bilan(p).trouves, 5);
});

test("manche 1 : un mot passé revient après les autres", () => {
  const p = R.creerPassage("rapidite", liste(5));
  jouer(p, "passe");
  assert.equal(R.motCourant(p), "mot1");
  jouer(p, "trouve", "trouve", "trouve", "trouve");
  assert.equal(p.fini, false);
  assert.equal(R.motCourant(p), "mot0");
  jouer(p, "trouve");
  assert.equal(p.fini, true);
});

test("manche 1 : passer le dernier mot restant le garde à l'écran", () => {
  const p = jouer(R.creerPassage("rapidite", liste(5)), "trouve", "trouve", "trouve", "trouve", "passe");
  assert.equal(p.fini, false);
  assert.equal(R.motCourant(p), "mot4");
});

test("manche 1 : un bip fait perdre le mot, le passage continue", () => {
  const p = jouer(R.creerPassage("rapidite", liste(5)), "bip", "trouve");
  assert.equal(p.statuts[0], "bip");
  assert.equal(p.fini, false);
  assert.equal(R.bilan(p).trouves, 1);
});

test("palier : cinq mots trouvés suffisent, même s'il en reste", () => {
  const p = jouer(R.creerPassage("palier", liste(9)), "trouve", "passe", "trouve", "trouve", "trouve", "trouve");
  assert.equal(p.fini, true);
  assert.equal(R.bilan(p).reussi, true);
  assert.equal(R.bilan(p).erreurs, 1);
});

test("palier : un mot passé est perdu, et l'erreur de trop arrête tout", () => {
  const p = jouer(R.creerPassage("palier", liste(6)), "passe");
  assert.equal(p.fini, false);
  jouer(p, "bip");
  assert.equal(p.fini, true);
  assert.equal(R.bilan(p).reussi, false);
});

test("palier : trois indices au plus, remis à zéro au mot suivant", () => {
  const p = jouer(R.creerPassage("palier", liste(9)), "indice", "indice", "indice", "indice");
  assert.equal(p.indices, 3);
  jouer(p, "trouve");
  assert.equal(p.indices, 0);
});

test("initiales : il faut les dix mots, un bip arrête tout", () => {
  const gagne = jouer(R.creerPassage("initiales", liste(10)), ...Array(10).fill("trouve"));
  assert.equal(R.bilan(gagne).reussi, true);
  const perdu = jouer(R.creerPassage("initiales", liste(10)), "trouve", "bip");
  assert.equal(perdu.fini, true);
  assert.equal(R.bilan(perdu).reussi, false);
});

test("la fin du temps arrête le passage et ignore les actions suivantes", () => {
  const p = jouer(R.creerPassage("rapidite", liste(5)), "trouve", "temps", "trouve");
  assert.equal(p.fini, true);
  assert.equal(R.bilan(p).trouves, 1);
});

test("annuler revient au choix précédent, même s'il avait terminé le passage", () => {
  const p = jouer(R.creerPassage("palier", liste(5)), "trouve", "passe");
  assert.equal(p.fini, true);
  R.annuler(p);
  assert.equal(p.fini, false);
  assert.equal(R.motCourant(p), "mot1");
  assert.equal(R.bilan(p).trouves, 1);
  R.annuler(p); R.annuler(p);
  assert.equal(R.motCourant(p), "mot0");
});

test("mots montrés : ni mot jamais affiché, ni oubli d'un mot passé", () => {
  const perdu = jouer(R.creerPassage("palier", liste(6)), "passe", "passe");
  assert.equal(perdu.fini, true);
  assert.deepEqual(R.motsMontres(perdu), ["mot0", "mot1"]);
  const gagne = jouer(R.creerPassage("palier", liste(9)), ...Array(5).fill("trouve"));
  assert.equal(R.motsMontres(gagne).length, 5);
  const passes = jouer(R.creerPassage("rapidite", liste(5)), ...Array(5).fill("passe"), "temps");
  assert.equal(R.motCourant(passes), "mot0");
  assert.equal(R.motsMontres(passes).length, 5);
  const debut = jouer(R.creerPassage("rapidite", liste(5)), "trouve", "temps");
  assert.deepEqual(R.motsMontres(debut), ["mot0", "mot1"]);
});

test("corriger bascule un mot entre trouvé et perdu dans le bilan", () => {
  const p = jouer(R.creerPassage("rapidite", liste(5)), "trouve", "temps");
  R.corriger(p, 1);
  assert.equal(R.bilan(p).trouves, 2);
  R.corriger(p, 0);
  assert.equal(R.bilan(p).trouves, 1);
});

test("partie : quatre passages alternés avec rôles inversés, puis bonus au meilleur duo", () => {
  const partie = R.creerPartie({ mode: "duel", joueurs: JOUEURS });
  const ordre = [];
  for (const n of [4, 2, 3, 3]) {
    const r = R.roles(partie);
    ordre.push(r.donneur + ">" + r.devineur);
    R.validerPassage(partie, passageAvec(partie, n));
  }
  assert.deepEqual(ordre, ["Léa>Tom", "Zoé>Max", "Tom>Léa", "Max>Zoé"]);
  assert.deepEqual(partie.rapidite, [7, 5]);
  assert.equal(partie.phase, "duel");
  assert.deepEqual(partie.duel.scores, [1, 0]);
  assert.equal(partie.duel.tour, 0);
});

test("partie : égalité en manche 1, pas de bonus et départ tiré au sort", () => {
  const partie = R.creerPartie({ mode: "duel", joueurs: JOUEURS });
  for (let i = 0; i < 4; i++) R.validerPassage(partie, passageAvec(partie, 3), () => 0.9);
  assert.deepEqual(partie.duel.scores, [0, 0]);
  assert.equal(partie.duel.tour, 1);
});

test("mot pour mot : les duos alternent, le premier à quatre points va en finale", () => {
  const partie = R.creerPartie({ mode: "duel", joueurs: JOUEURS });
  for (const n of [5, 0, 5, 0]) R.validerPassage(partie, passageAvec(partie, n));
  assert.deepEqual(R.roles(partie), { duo: 0, donneur: "Léa", devineur: "Tom" });
  R.jouerDuel(partie, "rate");
  assert.deepEqual(R.roles(partie), { duo: 1, donneur: "Zoé", devineur: "Max" });
  R.jouerDuel(partie, "trouve");
  assert.deepEqual(partie.duel.scores, [1, 1]);
  // Mot suivant : l'autre duo ouvre et les rôles s'inversent
  assert.deepEqual(R.roles(partie), { duo: 1, donneur: "Max", devineur: "Zoé" });
  R.jouerDuel(partie, "trouve");
  R.jouerDuel(partie, "rate"); R.jouerDuel(partie, "trouve");
  assert.deepEqual(partie.duel.scores, [1, 3]);
  R.annulerDuel(partie);
  assert.deepEqual(partie.duel.scores, [1, 2]);
  R.jouerDuel(partie, "trouve");
  R.jouerDuel(partie, "trouve");
  assert.deepEqual(partie.duel.scores, [1, 4]);
  assert.equal(partie.phase, "palier");
  assert.equal(partie.finaliste, 1);
});

test("finale : cinq paliers de plus en plus serrés, puis les initiales doublent", () => {
  const partie = R.creerPartie({ mode: "finale", joueurs: [["Léa", "Tom"]] });
  const tailles = [];
  while (partie.phase === "palier") { tailles.push(R.nombreDeMots(partie)); R.validerPassage(partie, passageAvec(partie, 5)); }
  assert.deepEqual(tailles, [9, 8, 7, 6, 5]);
  assert.equal(partie.gains, 1000);
  assert.equal(partie.phase, "initiales");
  R.validerPassage(partie, passageAvec(partie, 10));
  assert.equal(partie.gains, 2000);
  assert.equal(partie.phase, "fin");
});

test("finale : un palier raté garde les gains acquis et ouvre les initiales", () => {
  const partie = R.creerPartie({ mode: "finale", joueurs: [["Léa", "Tom"]] });
  R.validerPassage(partie, passageAvec(partie, 5));
  R.validerPassage(partie, passageAvec(partie, 2));
  assert.equal(partie.gains, 200);
  assert.equal(partie.phase, "initiales");
  R.validerPassage(partie, passageAvec(partie, 4));
  assert.equal(partie.gains, 200);
  assert.equal(partie.phase, "fin");
});

test("finale : rien à doubler si le premier palier est raté", () => {
  const partie = R.creerPartie({ mode: "finale", joueurs: [["Léa", "Tom"]] });
  R.validerPassage(partie, passageAvec(partie, 0));
  assert.equal(partie.phase, "fin");
  assert.equal(partie.gains, 0);
});

test("finale : échanger les rôles inverse donneur et devineur", () => {
  const partie = R.creerPartie({ mode: "finale", joueurs: [["Léa", "Tom"]] });
  R.echangerRoles(partie);
  assert.deepEqual(R.roles(partie), { duo: 0, donneur: "Tom", devineur: "Léa" });
});

test("une partie survit à un aller-retour JSON", () => {
  const partie = R.creerPartie({ mode: "duel", joueurs: JOUEURS });
  R.validerPassage(partie, passageAvec(partie, 3));
  const copie = JSON.parse(JSON.stringify(partie));
  assert.equal(R.partieValide(copie), true);
  assert.deepEqual(R.roles(copie), R.roles(partie));
  assert.equal(R.partieValide(null), false);
  assert.equal(R.partieValide({ phase: "palier" }), false);
});

test("tirage : pas de répétition tant que la banque n'est pas épuisée", () => {
  const banque = liste(12);
  let vus = [];
  const tires = [];
  for (let i = 0; i < 4; i++) {
    const t = R.tirer({ banque, n: 3, vus });
    vus = [...t.vus, ...t.mots];
    tires.push(...t.mots);
  }
  assert.equal(new Set(tires).size, 12);
  const suite = R.tirer({ banque, n: 3, vus });
  assert.equal(new Set(suite.mots).size, 3);
  assert.deepEqual(suite.vus, []);
});

test("tirage : une banque épuisée se vide de ses anciens mots, jamais de ceux de la partie en cours", () => {
  const banque = liste(10);
  const t = R.tirer({ banque, n: 5, vus: [...banque.slice(0, 8), "ailleurs"], joues: ["mot0", "mot1"] });
  assert.equal(new Set(t.mots).size, 5);
  assert.ok(!t.mots.includes("mot0") && !t.mots.includes("mot1"));
  assert.ok(t.mots.includes("mot8") && t.mots.includes("mot9"));
  assert.ok(t.vus.includes("ailleurs"));
});

test("tirage : si la partie a tout joué, on puise dans la réserve avant de répéter", () => {
  const t = R.tirer({ banque: ["a", "b"], reserve: ["a", "b", "c"], n: 2, vus: [], joues: ["a", "b"] });
  assert.ok(t.mots.includes("c"));
  assert.equal(new Set(t.mots).size, 2);
});

// ---------- Niveaux ----------
test("niveaux : Expert laisse moins de temps et moins d'indices que Détente", () => {
  const [d, c, e] = ["facile", "melange", "corse"].map(R.reglages);
  for (const jeu of ["rapidite", "palier", "initiales", "interdits"]) assert.ok(d[jeu].duree > c[jeu].duree && c[jeu].duree > e[jeu].duree, jeu);
  assert.ok(d.palier.indices > c.palier.indices && c.palier.indices > e.palier.indices);
  assert.ok(d.interdits.interdits < c.interdits.interdits && c.interdits.interdits < e.interdits.interdits);
  assert.equal(c.rapidite.duree, 30); // Classique = règles de l'émission
  assert.equal(c.palier.duree, 60);
});

test("niveaux : le dernier palier de Détente permet encore une erreur", () => {
  const partie = R.creerPartie({ mode: "finale", joueurs: [["Léa", "Tom"]], niveau: "facile" });
  const tailles = [];
  while (partie.phase === "palier") { tailles.push(R.nombreDeMots(partie)); R.validerPassage(partie, passageAvec(partie, 5)); }
  assert.deepEqual(tailles, [10, 9, 8, 7, 6]);
  assert.equal(partie.gains, 1000);
});

test("niveaux : le nombre d'indices suit le niveau", () => {
  const p = jouer(R.creerPassage("palier", liste(9), "corse"), "indice", "indice", "indice");
  assert.equal(p.indices, 2);
});

// ---------- Mots interdits ----------
const INTERDITS = { mode: "interdits", joueurs: JOUEURS };

test("mots interdits : un mot trouvé rapporte un point, un bip en coûte un", () => {
  const p = jouer(R.creerPassage("interdits", liste(25)), "trouve", "trouve", "trouve", "bip", "passe", "temps");
  const b = R.bilan(p);
  assert.deepEqual([b.trouves, b.bips, b.passes, b.score], [3, 1, 1, 2]);
});

test("mots interdits : le score d'un passage ne descend pas sous zéro", () => {
  assert.equal(R.bilan(jouer(R.creerPassage("interdits", liste(25)), "bip", "bip", "temps")).score, 0);
});

test("mots interdits : trois mots passés au plus, et un mot passé ne revient pas", () => {
  const p = jouer(R.creerPassage("interdits", liste(25)), "passe", "passe", "passe", "passe");
  assert.equal(R.bilan(p).passes, 3);
  assert.equal(R.motCourant(p), "mot3");
  R.annuler(p);
  assert.equal(R.motCourant(p), "mot2");
});

test("mots interdits : la correction passe aussi par le bip", () => {
  const p = jouer(R.creerPassage("interdits", liste(25)), "trouve", "temps");
  const suite = [1, 2, 3].map(() => R.corriger(p, 0).statuts[0]);
  assert.deepEqual(suite, ["perdu", "bip", "trouve"]);
});

test("mots interdits : chacun fait deviner une fois, le meilleur duo gagne", () => {
  const partie = R.creerPartie(INTERDITS), ordre = [];
  for (const n of [4, 5, 3, 6]) { ordre.push(R.roles(partie).donneur); R.validerPassage(partie, passageAvec(partie, n)); }
  assert.deepEqual(ordre, ["Léa", "Zoé", "Tom", "Max"]);
  assert.deepEqual(partie.scores, [7, 11]);
  assert.equal(partie.phase, "fin");
  assert.equal(partie.finaliste, 1);
});

test("mots interdits : à égalité, chaque duo rejoue jusqu'à ce qu'un écart se fasse", () => {
  const partie = R.creerPartie(INTERDITS);
  for (const n of [3, 3, 3, 3]) R.validerPassage(partie, passageAvec(partie, n));
  assert.equal(partie.phase, "interdits");
  assert.equal(R.roles(partie).donneur, "Léa");
  R.validerPassage(partie, passageAvec(partie, 4));
  assert.equal(partie.phase, "interdits"); // l'autre duo doit pouvoir répondre
  R.validerPassage(partie, passageAvec(partie, 2));
  assert.equal(partie.phase, "fin");
  assert.equal(partie.finaliste, 0);
});

test("mots interdits : un duo seul joue deux passages", () => {
  const partie = R.creerPartie({ mode: "interdits", joueurs: [["Léa", "Tom"]] });
  assert.equal(R.partieValide(JSON.parse(JSON.stringify(partie))), true);
  R.validerPassage(partie, passageAvec(partie, 4));
  assert.equal(R.roles(partie).donneur, "Tom");
  R.validerPassage(partie, passageAvec(partie, 5));
  assert.equal(partie.phase, "fin");
  assert.deepEqual(partie.scores, [9]);
});

// ---------- Banque de mots ----------
const LETTRES = /^[a-zàâäçéèêëîïôöùûüœ]{3,14}$/;
test("banque : mots uniques, simples et en minuscules", () => {
  const tous = MOTS.liste.map(m => m.mot);
  assert.deepEqual(tous.filter((m, i) => tous.indexOf(m) !== i), []);
  assert.deepEqual(tous.filter(m => !LETTRES.test(m)), []);
});

test("banque : chaque thème suffit à une partie complète, à tous les niveaux", () => {
  for (const { cle } of MOTS.themes) {
    const facile = MOTS.choisir([cle], "facile").length, corse = MOTS.choisir([cle], "corse").length;
    assert.ok(facile >= 40 && corse >= 40, `${cle} : ${facile} faciles, ${corse} corsés`);
    assert.equal(MOTS.choisir([cle], "melange").length, facile + corse);
  }
  assert.equal(MOTS.choisir([], "melange").length, MOTS.liste.length);
  assert.equal(MOTS.choisir(["animaux", "nature"], "facile").length, MOTS.choisir(["animaux"], "facile").length + MOTS.choisir(["nature"], "facile").length);
});

test("banque : cinq mots interdits distincts par mot, sans répéter le mot ni sa famille", () => {
  const debut = m => m.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, 4);
  const fautes = MOTS.liste.filter(({ mot, interdits }) => interdits.length !== 5 || new Set(interdits).size !== 5
    || interdits.some(i => !LETTRES.test(i.toLowerCase()) && !/^(os|or|dé|fil|lac)$/.test(i))
    || interdits.some(i => debut(i) === debut(mot)));
  assert.deepEqual(fautes.map(f => f.mot + " : " + f.interdits.join(" ")), []);
});

test("banque : on affiche les premiers mots interdits, les plus évidents", () => {
  assert.deepEqual(MOTS.interdits("abeille", 3), ["miel", "ruche", "piquer"]);
  assert.equal(MOTS.interdits("abeille", 5).length, 5);
});
