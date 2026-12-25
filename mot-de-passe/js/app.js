"use strict";
// ---------- Écrans du jeu ----------
// Les règles sont dans regles.js, les mots dans mots.js, les sons dans sons.js.
// Aucun HTML brut : tout passe par createElement et textContent.
{
  const { COMMUN, NIVEAUX } = Regles;
  const SVG = "http://www.w3.org/2000/svg";

  function h(tag, attrs, ...enfants) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k === "value") el.value = v;
      else if (v === true) el.setAttribute(k, "");
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const e of enfants.flat(Infinity)) if (e != null && e !== false) el.append(e);
    return el;
  }
  function dessinDuo(duo) {
    const svg = document.createElementNS(SVG, "svg"), use = document.createElementNS(SVG, "use");
    svg.setAttribute("viewBox", "0 0 200 112");
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#duo-" + duo);
    svg.append(use);
    return svg;
  }
  const majuscule = m => m[0].toUpperCase() + m.slice(1);
  const pluriel = (n, mot) => n + "\u00a0" + mot + (n > 1 ? "s" : "");
  const reglages = () => Regles.reglages(memoire.partie.niveau);
  const duree = s => s === 60 ? "une minute" : s > 60 ? `1\u00a0min\u00a0${s - 60}` : `${s}\u00a0secondes`;
  const points = n => n.toLocaleString("fr-FR") + (n > 1 ? "\u00a0points" : "\u00a0point");

  // ---------- Mémoire de l'appareil : joueurs, réglages, mots déjà vus, partie en cours ----------
  const CLE = "motdepasse_v1";
  const memoire = { joueurs: [["", ""], ["", ""]], jeu: "tele", mode: "duel", niveau: "melange", themes: [], son: true, vus: [], records: {}, partie: null };
  function charger() {
    try {
      const s = JSON.parse(localStorage.getItem(CLE));
      if (!s || typeof s !== "object") return;
      if (Array.isArray(s.joueurs) && s.joueurs.length === 2 && s.joueurs.every(d => Array.isArray(d) && d.length === 2))
        memoire.joueurs = s.joueurs.map(d => d.map(String));
      if (["tele", "interdits"].includes(s.jeu)) memoire.jeu = s.jeu;
      if (Array.isArray(s.themes)) memoire.themes = MOTS.themes.map(t => t.cle).filter(c => s.themes.includes(c));
      if (s.records && typeof s.records === "object")
        for (const n of Object.keys(NIVEAUX)) if (Number.isInteger(s.records[n])) memoire.records[n] = s.records[n];
      if (["duel", "finale"].includes(s.mode)) memoire.mode = s.mode;
      if (["facile", "melange", "corse"].includes(s.niveau)) memoire.niveau = s.niveau;
      if (typeof s.son === "boolean") memoire.son = s.son;
      if (Array.isArray(s.vus)) memoire.vus = s.vus.filter(m => typeof m === "string");
      if (Regles.partieValide(s.partie)) memoire.partie = { themes: [], joues: [], scores: s.partie.joueurs.map(() => 0), ...s.partie };
    } catch (err) { /* stockage illisible : on repart de zéro */ }
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch (err) { /* stockage indisponible : la partie reste en mémoire */ }
  }
  function tirerMots(n) {
    const { niveau, themes, joues } = memoire.partie;
    const t = Regles.tirer({ banque: MOTS.choisir(themes, niveau), reserve: MOTS.choisir(themes, "melange"), n, vus: memoire.vus, joues });
    memoire.vus = t.vus;
    return t.mots;
  }
  // Seuls les mots réellement montrés comptent comme vus
  function noterVus(mots) {
    memoire.vus = [...new Set([...memoire.vus, ...mots])];
    memoire.partie.joues = [...new Set([...memoire.partie.joues, ...mots])];
  }

  // ---------- Affichage ----------
  const vue = document.getElementById("vue");
  function afficher(el) {
    vue.replaceChildren(el);
    ajusterTout();
    window.scrollTo(0, 0);
    const titre = vue.querySelector("h1");
    if (titre) { titre.tabIndex = -1; titre.focus({ preventScroll: true }); }
  }
  // La police est variable en largeur : chaque mot s'étire ou se resserre pour remplir sa carte.
  function ajuster(el, tailles) {
    const boite = el.parentElement, style = getComputedStyle(boite);
    const place = boite.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const tient = (taille, largeur) => {
      el.style.fontSize = taille + "px";
      el.style.fontStretch = largeur + "%";
      return el.offsetWidth <= place;
    };
    const taille = tailles.find(t => tient(t, 85)) || tailles.find(t => tient(t, 50)) || tailles[tailles.length - 1];
    let bas = 50, haut = 150;
    while (haut - bas > 2) { const m = (bas + haut) / 2; if (tient(taille, m)) bas = m; else haut = m; }
    tient(taille, bas);
  }
  function ajusterTout() {
    for (const el of vue.querySelectorAll(".mot")) ajuster(el, [96, 84, 72, 64, 56, 50, 44, 38, 32, 26]);
    for (const el of vue.querySelectorAll(".titre span")) ajuster(el, [84, 72, 60, 50, 44, 38, 32]);
  }
  window.addEventListener("resize", ajusterTout);
  if (document.fonts) document.fonts.ready.then(ajusterTout);

  // Garde l'écran allumé pendant la partie, quand le téléphone le permet
  let veille = null;
  async function garderAllume() {
    try { if (navigator.wakeLock && !veille) { veille = await navigator.wakeLock.request("screen"); veille.addEventListener("release", () => { veille = null; }); } }
    catch (err) { veille = null; }
  }

  // ---------- Accueil ----------
  function choix(titre, cle, options, apres) {
    const boutons = options.map(([valeur, texte]) => h("button", {
      type: "button", "aria-pressed": String(memoire[cle] === valeur),
      onclick: e => {
        memoire[cle] = valeur; sauver();
        for (const b of boutons) b.setAttribute("aria-pressed", String(b === e.currentTarget));
        if (apres) apres();
      }
    }, texte));
    return h("fieldset", { class: "choix" }, h("legend", {}, titre), h("div", {}, boutons));
  }
  // Thèmes cumulables ; aucun choisi = tous
  function choixThemes(rappel) {
    const boutons = [null, ...MOTS.themes].map(t => h("button", {
      type: "button", onclick: () => {
        const { themes } = memoire;
        memoire.themes = !t ? [] : themes.includes(t.cle) ? themes.filter(c => c !== t.cle) : [...themes, t.cle];
        if (memoire.themes.length === MOTS.themes.length) memoire.themes = [];
        sauver(); peindre();
      }
    }, t ? t.nom : "Tous"));
    const peindre = () => {
      boutons.forEach((b, i) => {
        const t = i && MOTS.themes[i - 1];
        b.setAttribute("aria-pressed", String(t ? memoire.themes.includes(t.cle) : !memoire.themes.length));
      });
      const noms = MOTS.themes.filter(t => memoire.themes.includes(t.cle)).map(t => t.nom);
      rappel.textContent = !noms.length ? "Thèmes : tous" : noms.length > 2 ? `Thèmes : ${noms.length} choisis` : (noms.length > 1 ? "Thèmes : " : "Thème : ") + noms.join(", ");
    };
    peindre();
    return h("fieldset", { class: "choix themes" }, h("legend", {}, "Thèmes, un ou plusieurs"), h("div", {}, boutons));
  }
  // Ce que les réglages choisis changent concrètement
  function resume() {
    const g = Regles.reglages(memoire.niveau), seul = memoire.mode === "finale";
    const mots = { facile: "Mots faciles", melange: "Mots faciles et corsés", corse: "Mots corsés" }[memoire.niveau];
    if (memoire.jeu === "interdits") return `Parlez librement, sauf les ${g.interdits.interdits} mots interdits de chaque carte. ${mots}, ${duree(g.interdits.duree)} par passage.`;
    const finale = `${duree(g.palier.duree)} par palier, ${g.palier.indices} indices par mot`;
    return seul ? `La finale seule : ${finale}. ${mots}.` : `Un seul mot par indice. ${mots}, ${duree(g.rapidite.duree)} par manche. En finale, ${finale}.`;
  }
  function accueil() {
    document.body.className = "accueil";
    const panneau = duo => h("div", { class: "duo duo-" + duo }, dessinDuo(duo), h("div", { class: "noms" }, [0, 1].map(i => {
      const nom = "Joueur " + (duo * 2 + i + 1);
      return h("label", {}, h("span", { class: "cache" }, "Prénom du joueur " + (duo * 2 + i + 1)),
        h("input", {
          id: "joueur-" + duo + "-" + i, value: memoire.joueurs[duo][i], placeholder: nom, maxlength: "14",
          autocomplete: "off", autocapitalize: "words", spellcheck: "false", enterkeyhint: "next",
          oninput: e => { memoire.joueurs[duo][i] = e.target.value; sauver(); }
        }));
    })));
    const duos = h("div", { class: "duos" });
    const explication = h("p", { class: "resume", "aria-live": "polite" });
    const expliquer = () => { explication.textContent = resume(); };
    const placer = () => {
      expliquer();
      duos.className = "duos" + (memoire.mode === "finale" ? " seul" : "");
      duos.replaceChildren(panneau(0), ...(memoire.mode === "duel" ? [panneau(1)] : []));
    };
    placer();
    // Les thèmes sont souvent sous le bas de l'écran : ce rappel dit le choix en cours et y mène
    const rappel = h("button", { class: "lien", onclick: () => themes.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) });
    const themes = choixThemes(rappel);
    const enCours = memoire.partie && memoire.partie.phase !== "fin";
    const son = h("button", { class: "lien", onclick: () => { memoire.son = !memoire.son; Sons.activer(memoire.son); sauver(); son.textContent = texteSon(); } });
    const texteSon = () => memoire.son ? "Couper le son" : "Remettre le son";
    son.textContent = texteSon();
    afficher(h("div", { class: "ecran" },
      h("div", { class: "titre" }, h("h1", { class: "cache" }, "Mot de passe"), h("span", { "aria-hidden": "true" }, "Mot de passe")),
      enCours ? h("button", { onclick: () => { Sons.reveiller(); continuer(); } }, "Reprendre la partie en cours")
        : h("p", {}, "Faites deviner des mots à voix haute, autour d’un téléphone."),
      duos,
      h("div", { class: "reglages" },
        choix("Jeu", "jeu", [["tele", "Comme à la télé"], ["interdits", "Mots interdits"]], expliquer),
        choix("Joueurs", "mode", [["duel", "2 duos"], ["finale", "1 duo"]], placer),
        choix("Niveau", "niveau", Object.entries(NIVEAUX).map(([cle, n]) => [cle, n.nom]), expliquer),
        explication),
      themes,
      h("div", { class: "rangee centre" },
        h("button", { class: "lien", onclick: regles }, "Lire les règles"), son),
      h("div", { class: "lancer" }, rappel, h("button", { class: "fort", onclick: nouvellePartie }, "Lancer la partie"))));
  }
  function nouvellePartie() {
    Sons.reveiller();
    const noms = memoire.joueurs.map((d, duo) => d.map((n, i) => n.trim() || "Joueur " + (duo * 2 + i + 1)));
    const seul = memoire.mode === "finale";
    memoire.partie = Regles.creerPartie({
      mode: memoire.jeu === "interdits" ? "interdits" : memoire.mode, niveau: memoire.niveau, themes: memoire.themes,
      joueurs: seul ? noms.slice(0, 1) : noms
    });
    continuer();
  }

  // ---------- Règles ----------
  function regles() {
    document.body.className = "";
    const interditsTele = [
      ["Un mot de la même famille", "hélice pour hélicoptère"], ["Plusieurs mots ou un mot composé", "deux roues pour vélo"],
      ["Un mot qui commence par le même son", "château pour chapeau"], ["Une traduction", "house pour maison"],
      ["Épeler ou découper le mot", "p, a, i, n pour pain"], ["Mimer ou montrer", "garder les mains posées"]
    ];
    const bloc = (titre, ...textes) => h("section", {}, h("h2", {}, titre), textes);
    const { rapidite, duel, palier, initiales, interdits } = COMMUN;
    const niveaux = Object.keys(NIVEAUX).map(Regles.reglages);
    const ligne = (titre, f) => h("tr", {}, h("th", { scope: "row" }, titre), niveaux.map(n => h("td", {}, String(f(n)))));
    const erreurs = n => n.palier.tailles.map(t => t - palier.aTrouver);
    afficher(h("div", { class: "ecran" }, h("h1", {}, "Les règles"), h("div", { class: "regles" },
      bloc("Comme à la télé",
        h("p", {}, "Le donneur voit le mot à l’écran et le fait deviner à son partenaire, avec un seul mot par indice. L’autre duo arbitre et touche «\u00a0Bip\u00a0!\u00a0» dès qu’un indice est interdit : le mot est perdu."),
        h("ol", {},
          h("li", {}, h("b", {}, "Contre la montre. "), `${rapidite.mots} mots par passage, un point par mot. Chaque duo joue deux fois en échangeant les rôles. Un mot passé revient à la fin. Le meilleur duo prend un point d’avance.`),
          h("li", {}, h("b", {}, "Mot pour mot. "), `Les deux duos cherchent le même mot, un indice chacun à tour de rôle. Le premier à ${duel.cible} points va en finale. Un indice interdit fait passer la main, et l’adversaire en profite.`),
          h("li", {}, h("b", {}, "Les paliers. "), `${palier.aTrouver} mots à trouver, avec de moins en moins d’erreurs permises. Un mot passé est perdu. Chaque palier rapporte ${palier.gain} points.`),
          h("li", {}, h("b", {}, "Les initiales. "), `${initiales.mots} mots d’affilée pour doubler les gains. Le donneur annonce d’abord l’initiale. Un mot passé revient, mais un seul bip arrête tout.`))),
      bloc("Les indices refusés", h("ul", {}, interditsTele.map(([quoi, ex]) => h("li", {}, h("span", {}, quoi), h("span", {}, ex))))),
      bloc("Mots interdits", h("p", {}, `Ici, on parle librement : phrases, exemples, devinettes. Seuls les mots écrits en rouge sur la carte sont interdits, ainsi que le mot lui-même, sa famille et les gestes. Un mot trouvé rapporte un point, un bip en coûte un, et on peut passer ${interdits.passes} mots par passage. Chaque joueur fait deviner une fois. À égalité, chaque duo rejoue.`)),
      bloc("Ce que change le niveau", h("table", {},
        h("thead", {}, h("tr", {}, h("td", {}), niveaux.map(n => h("th", { scope: "col" }, n.nom)))),
        h("tbody", {},
          ligne("Mots", n => ({ Détente: "faciles", Classique: "mêlés", Expert: "corsés" })[n.nom]),
          ligne("Contre la montre", n => n.rapidite.duree + "\u00a0s"),
          ligne("Palier", n => n.palier.duree + "\u00a0s"),
          ligne("Erreurs, du 1er au 5e palier", n => `${erreurs(n)[0]} à ${erreurs(n).at(-1)}`),
          ligne("Indices par mot en finale", n => n.palier.indices),
          ligne("Mots interdits par carte", n => n.interdits.interdits),
          ligne("Passage de mots interdits", n => n.interdits.duree + "\u00a0s")))),
      h("p", { class: "legende" }, "Jeu amateur inspiré de l’émission de France 3, sans lien avec France Télévisions ni ses producteurs. Le niveau Classique suit l’émission. Les autres niveaux, le barème des paliers et l’échange des rôles sont des adaptations pour jouer à la maison.")),
      h("button", { class: "fort", onclick: accueil }, "Retour à l’accueil")));
  }

  // ---------- Enchaînement ----------
  function continuer() {
    arreterChrono();
    sauver();
    garderAllume();
    const { partie } = memoire;
    if (partie.phase === "fin") ecranFin();
    else if (partie.phase === "duel") ecranNouveauMot();
    else ecranPreparation();
  }
  const nomsDuo = duo => memoire.partie.joueurs[duo].join(" et ");
  function tableauScores(scores) {
    return h("ul", { class: "scores" }, scores.map((s, duo) => h("li", { class: "duo-" + duo }, h("span", {}, nomsDuo(duo)), h("b", {}, String(s)))));
  }
  const quitter = () => h("button", { class: "lien", onclick: () => { arreterChrono(); sauver(); accueil(); } }, "Quitter");

  function ecranPreparation() {
    const { partie } = memoire;
    const { duo, donneur, devineur } = Regles.roles(partie);
    const n = Regles.nombreDeMots(partie);
    const { phase } = partie, g = reglages();
    let consigne, etat = null;
    if (phase === "rapidite") {
      consigne = `${pluriel(n, "mot")} en ${duree(g.rapidite.duree)}. Un mot passé revient à la fin.`;
      etat = tableauScores(partie.rapidite);
    } else if (phase === "palier") {
      const droit = n - g.palier.aTrouver;
      consigne = `${pluriel(g.palier.aTrouver, "mot")} à trouver en ${duree(g.palier.duree)}, ${pluriel(g.palier.indices, "indice")} au plus par mot. ` +
        (droit ? `${pluriel(droit, "erreur")} ${droit > 1 ? "permises" : "permise"}.` : "Aucune erreur permise.");
      etat = h("ol", { class: "paliers" }, g.palier.tailles.map((t, i) =>
        h("li", { class: "t" + (5 - i) + (i < partie.palier ? " gagne" : i === partie.palier ? " actuel" : ""), "aria-current": i === partie.palier ? "step" : null },
          i < partie.palier ? `${g.palier.gain} points gagnés` : `${g.palier.aTrouver} mots sur ${t}`)));
    } else if (phase === "interdits") {
      const i = g.interdits;
      consigne = `${donneur} parle librement, sans gestes, sans les ${i.interdits} mots interdits ni un mot de la même famille. ${majuscule(duree(i.duree))}, un point par mot, un de moins par bip.`;
      etat = tableauScores(partie.scores);
    } else {
      consigne = `${pluriel(n, "mot")} en ${duree(g.initiales.duree)} pour doubler vos ${points(partie.gains)}. ${donneur} annonce l’initiale, puis donne ses indices. Un bip arrête tout.`;
    }
    const titres = { rapidite: "Contre la montre", palier: `Palier ${partie.palier + 1} sur ${g.palier.tailles.length}`, initiales: "Les initiales",
      interdits: partie.tour >= partie.joueurs.length * 2 ? "Mots interdits, prolongation" : "Mots interdits" };
    const arbitres = partie.joueurs.length === 2 ? `${nomsDuo(1 - duo)} arbitrent, un œil sur l’écran.` : "Arbitrez-vous vous-mêmes.";
    document.body.className = "";
    const debutFinale = phase === "palier" && partie.palier === 0 && partie.duel;
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("div", { class: "rangee" }, h("h2", {}, titres[phase]), h("span", { class: "pousse" })),
      h("h1", {}, `Passez le téléphone à ${donneur}`),
      h("p", {}, `${devineur} devine, sans regarder l’écran. ${consigne} ${arbitres}`),
      etat,
      h("button", { class: "fort pousse", onclick: lancerPassage }, `Je suis ${donneur}, c’est parti`),
      h("div", { class: "rangee centre" },
        ["palier", "initiales"].includes(phase) && h("button", { class: "lien", onclick: () => { Regles.echangerRoles(partie); continuer(); } }, "Échanger les rôles"),
        debutFinale && h("button", { class: "lien", onclick: () => { Regles.annulerDuel(partie); continuer(); } }, "Annuler le dernier point"),
        quitter()))));
  }

  // ---------- Passage contre la montre ----------
  const jeu = { passage: null, restant: 0, duree: 0, repere: 0, minuterie: null, pause: false };
  function arreterChrono() { clearInterval(jeu.minuterie); jeu.minuterie = null; }
  function demarrerChrono() {
    arreterChrono();
    jeu.repere = performance.now();
    jeu.minuterie = setInterval(battre, 100);
  }
  function battre() {
    const maintenant = performance.now(), avant = Math.ceil(jeu.restant / 1000);
    jeu.restant = Math.max(0, jeu.restant - (maintenant - jeu.repere));
    jeu.repere = maintenant;
    const secondes = Math.ceil(jeu.restant / 1000);
    if (secondes !== avant && secondes > 0 && secondes <= 5) Sons.tic();
    peindreTemps();
    if (jeu.restant === 0) { Regles.agir(jeu.passage, "temps"); Sons.fin(); finPassage(); }
  }
  function peindreTemps() {
    const chrono = document.getElementById("chrono"), sable = document.getElementById("sable");
    if (!chrono) return;
    const secondes = Math.ceil(jeu.restant / 1000);
    if (chrono.textContent !== String(secondes)) chrono.textContent = String(secondes);
    vue.firstElementChild.classList.toggle("presse", secondes <= 5);
    sable.style.transform = `scaleY(${jeu.restant / (jeu.duree * 1000)})`;
  }
  function lancerPassage() {
    Sons.reveiller();
    const { partie } = memoire, type = Regles.typePassage(partie);
    jeu.passage = Regles.creerPassage(type, tirerMots(Regles.nombreDeMots(partie)), partie.niveau);
    jeu.duree = reglages()[type].duree;
    jeu.restant = jeu.duree * 1000;
    jeu.pause = false;
    ecranPassage();
    demarrerChrono();
  }
  function action(nom) {
    if (jeu.passage.fini || jeu.pause) return;
    battre();
    if (jeu.passage.fini) return;
    Regles.agir(jeu.passage, nom);
    if (nom !== "indice") Sons[nom]();
    if (jeu.passage.fini) finPassage(); else ecranPassage();
  }
  function mettreEnPause(oui) {
    if (!jeu.passage || jeu.passage.fini || jeu.pause === oui) return;
    if (oui) { battre(); if (jeu.passage.fini) return; arreterChrono(); }
    jeu.pause = oui;
    ecranPassage();
    if (!oui) demarrerChrono();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (jeu.minuterie) mettreEnPause(true); }
    else if (memoire.partie && document.body.className !== "accueil") garderAllume();
  });

  const trouvesEtBips = b => `${pluriel(b.trouves, "mot")} trouvé${b.trouves > 1 ? "s" : ""}` + (b.bips ? `, ${pluriel(b.bips, "bip")}` : "");
  function ecranPassage() {
    const p = jeu.passage, b = Regles.bilan(p), { duo, donneur, devineur } = Regles.roles(memoire.partie), g = reglages();
    const palier = p.type === "palier", interdits = p.type === "interdits", mot = majuscule(Regles.motCourant(p));
    const passes = interdits ? COMMUN.interdits.passes - b.passes : null;
    noterVus(Regles.motsMontres(p));
    sauver();
    const suivi = palier ? `${b.trouves} sur ${b.aTrouver}, ` + (b.erreursMax - b.erreurs ? `${pluriel(b.erreursMax - b.erreurs, "erreur")} ${b.erreursMax - b.erreurs > 1 ? "permises" : "permise"}` : "aucune erreur permise")
      : interdits ? trouvesEtBips(b) : `${b.trouves} sur ${b.aTrouver} trouvés`;
    let carte;
    if (jeu.pause) carte = h("div", { class: "carte" }, h("h2", {}, "En pause"), h("p", {}, "Le mot est caché et le temps est arrêté."));
    else if (palier) {
      const dernier = p.indices === g.palier.indices;
      carte = h("button", { class: "carte", onclick: () => action("indice"), "aria-label": `${mot}. ${pluriel(p.indices, "indice")} sur ${g.palier.indices}. Toucher à chaque indice donné.` },
        h("span", { class: "mot" }, mot),
        h("span", { class: "points" + (dernier ? " dernier" : "") }, Array.from({ length: g.palier.indices }, (_, i) => h("i", { class: i < p.indices ? "oui" : "" }))),
        h("span", { class: "legende" }, dernier ? "Dernier indice donné" : "Touchez la carte à chaque indice"));
    } else if (interdits) carte = h("div", { class: "carte interdite" }, h("div", { class: "haut" }, h("span", { class: "mot" }, mot)),
      h("ul", { "aria-label": "Mots interdits" }, MOTS.interdits(Regles.motCourant(p), g.interdits.interdits).map(m => h("li", {}, majuscule(m)))));
    else carte = h("div", { class: "carte" }, h("span", { class: "mot" }, mot),
      p.type === "initiales" && h("span", { class: "legende" }, `Annoncez l’initiale : ${mot[0]}`));
    document.body.className = "";
    vue.replaceChildren(h("div", { class: "jeu duo-" + duo },
      h("div", { class: "tete" }, h("p", { class: "qui" }, `${donneur} fait deviner à ${devineur}`, h("small", {}, suivi)), h("div", { class: "chrono", id: "chrono", role: "timer" })),
      h("div", { class: "scene" }, h("div", { class: "sable", id: "sable" }), carte),
      jeu.pause
        ? h("div", { class: "socle" }, h("button", { class: "fort", onclick: () => mettreEnPause(false) }, "Reprendre"), h("div", { class: "rangee centre" }, quitter()))
        : h("div", { class: "socle" },
          h("button", { class: "fort", onclick: () => action("trouve") }, "Trouvé"),
          h("div", { class: "deux" }, h("button", { class: "clair", disabled: passes === 0, onclick: () => action("passe") }, palier ? "Raté ou passé" : interdits ? (passes ? `Passer, reste ${passes}` : "Plus de passe") : "Passer"), h("button", { class: "rouge", onclick: () => action("bip") }, "Bip !")),
          h("div", { class: "rangee centre" },
            h("button", { class: "lien", onclick: () => mettreEnPause(true) }, "Pause"),
            p.historique.length > 0 && h("button", { class: "lien", onclick: () => { Regles.annuler(p); ecranPassage(); } }, "Annuler le dernier choix")))));
    peindreTemps();
    ajusterTout();
  }

  // ---------- Bilan du passage, corrigeable en cas de litige ----------
  function finPassage() {
    arreterChrono();
    if (jeu.restant > 0 && Regles.bilan(jeu.passage).reussi) Sons.victoire();
    ecranBilan();
  }
  function ecranBilan() {
    const p = jeu.passage, b = Regles.bilan(p), { duo } = Regles.roles(memoire.partie);
    const titres = {
      rapidite: `${pluriel(b.trouves, "mot")} ${b.trouves > 1 ? "trouvés" : "trouvé"}`,
      palier: b.reussi ? "Palier gagné" : "Palier perdu",
      initiales: b.reussi ? "Gains doublés" : "Gains conservés, sans doubler",
      interdits: p.type === "interdits" && points(b.score)
    };
    const lignes = Regles.motsMontres(p).map((m, i) => {
      const s = p.statuts[i], oui = s === "trouve";
      return h("li", {}, h("button", { class: oui ? "" : "non", "aria-pressed": String(oui), onclick: () => { Regles.corriger(p, i); ecranBilan(); } },
        h("span", {}, majuscule(m)), h("span", {}, oui ? "Trouvé" : s === "bip" ? "Bip" : "Pas trouvé")));
    });
    const valider = () => { Regles.validerPassage(memoire.partie, p); noterRecord(); jeu.passage = null; continuer(); };
    document.body.className = "";
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("h1", {}, titres[p.type]),
      h("p", {}, (p.type === "interdits" ? trouvesEtBips(b) + ". " : "") + "Un désaccord ? Touchez un mot pour corriger le résultat."),
      h("ul", { class: "bilan" }, lignes),
      h("button", { class: "fort pousse", onclick: valider }, "Valider et continuer"),
      jeu.restant > 0 && p.historique.length > 0 && h("div", { class: "rangee centre" },
        h("button", { class: "lien", onclick: () => { Regles.annuler(p); jeu.pause = true; ecranPassage(); } }, "Annuler le dernier choix et reprendre")))));
  }

  // Un duo seul joue contre son propre record, un par niveau
  function noterRecord() {
    const { partie, records } = memoire;
    if (partie.phase !== "fin" || partie.mode !== "interdits" || partie.joueurs.length !== 1) return;
    partie.ancienRecord = records[partie.niveau] || 0;
    records[partie.niveau] = Math.max(partie.ancienRecord, partie.scores[0]);
  }

  // ---------- Duel « Mot pour mot » ----------
  function ecranNouveauMot() {
    const { partie } = memoire, d = partie.duel, sens = d.numero % 2;
    if (!d.mot) { d.mot = tirerMots(1)[0]; noterVus([d.mot]); sauver(); }
    const { duo } = Regles.roles(partie);
    const [a, b] = partie.joueurs;
    const avance = d.numero === 0 && d.scores[0] !== d.scores[1] ? `${nomsDuo(d.premier)} partent avec un point d’avance. ` : "";
    document.body.className = "";
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("h2", {}, "Mot pour mot"),
      h("h1", {}, `${a[sens]} et ${b[sens]}, regardez le mot`),
      h("p", {}, `${a[1 - sens]} et ${b[1 - sens]} vont chercher le même mot, chacun son tour : pas un regard vers l’écran. ${avance}Premier duo à ${points(COMMUN.duel.cible)} en finale.`),
      tableauScores(d.scores),
      h("p", {}, `${nomsDuo(duo)} commencent.`),
      h("button", { class: "fort pousse", onclick: () => { Sons.reveiller(); ecranDuel(); } }, "Voir le mot"),
      h("div", { class: "rangee centre" },
        d.historique.length > 0 && h("button", { class: "lien", onclick: () => { Regles.annulerDuel(partie); sauver(); ecranNouveauMot(); } }, "Annuler le dernier choix"),
        quitter()))));
  }
  function ecranDuel() {
    const { partie } = memoire, d = partie.duel, { duo, donneur, devineur } = Regles.roles(partie);
    const jouer = (nom, son) => () => {
      const numero = d.numero;
      Regles.jouerDuel(partie, nom);
      if (son) Sons[son]();
      sauver();
      if (partie.phase !== "duel") { Sons.victoire(); continuer(); }
      else if (d.numero !== numero) ecranNouveauMot(); else ecranDuel();
    };
    document.body.className = "";
    vue.replaceChildren(h("div", { class: "jeu duo-" + duo },
      h("div", { class: "tete" }, h("p", { class: "qui" }, `${donneur} donne un indice`, h("small", {}, `${devineur} a une réponse`)),
        h("div", { class: "tableau", role: "group", "aria-label": `Score : ${d.scores[0]} à ${d.scores[1]}` }, d.scores.map((s, i) => h("b", { class: "duo-" + i }, String(s))))),
      h("div", { class: "scene" }, h("div", { class: "sable" }), h("div", { class: "carte" }, h("span", { class: "mot" }, majuscule(d.mot))), h("p", { class: "etat" }, `Indice ${d.indices + 1}`)),
      h("div", { class: "socle" },
        h("button", { class: "fort", onclick: jouer("trouve", "trouve") }, "Trouvé"),
        h("div", { class: "deux" }, h("button", { class: "clair", onclick: jouer("rate", "passe") }, "Raté, à l’autre duo"), h("button", { class: "rouge", onclick: jouer("rate", "bip") }, "Bip !")),
        h("div", { class: "rangee centre" },
          d.indices > 0 && h("button", { class: "lien", onclick: () => { Regles.annulerDuel(partie); sauver(); ecranDuel(); } }, "Annuler"),
          h("button", { class: "lien", onclick: jouer("change") }, "Changer de mot"), quitter()))));
    ajusterTout();
  }

  // ---------- Fin ----------
  function ecranFin() {
    const { partie } = memoire, duo = partie.finaliste, noms = nomsDuo(duo), interdits = partie.mode === "interdits";
    const gros = n => h("p", { class: "gros" }, n.toLocaleString("fr-FR"));
    let titre, resultat;
    if (interdits && partie.joueurs.length === 2) { titre = `Bravo ${noms}`; resultat = tableauScores(partie.scores); }
    else if (interdits) {
      const [score] = partie.scores, avant = partie.ancienRecord || 0, niveau = reglages().nom;
      titre = score > avant ? `Nouveau record, ${noms}` : `Bien joué ${noms}`;
      resultat = [gros(score), h("p", {}, `mots à deux passages, niveau ${niveau}. ` + (avant ? `Record précédent : ${avant}.` : "C’est votre premier score à battre."))];
    } else {
      titre = partie.gains ? `Bravo ${noms}` : `${noms}, ce sera pour la prochaine`;
      resultat = [gros(partie.gains), h("p", {}, `points, avec ${pluriel(partie.paliersGagnes, "palier")} sur ${reglages().palier.tailles.length}` + (partie.double ? " et les gains doublés aux initiales." : "."))];
    }
    if (interdits || partie.gains) Sons.victoire();
    document.body.className = "fin";
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("div", { class: "duo" }, dessinDuo(duo)),
      h("h1", {}, titre),
      resultat,
      h("button", { class: "fort pousse", onclick: () => { memoire.partie = Regles.creerPartie(partie); continuer(); } }, "Rejouer"),
      h("div", { class: "rangee centre" }, h("button", { class: "lien", onclick: accueil }, "Changer les joueurs ou le jeu")))));
  }

  charger();
  Sons.activer(memoire.son);
  accueil();
  // Hors ligne et installation sur l'écran d'accueil ; ignoré là où le navigateur l'interdit
  try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (err) { /* sans hors-ligne */ }
}
