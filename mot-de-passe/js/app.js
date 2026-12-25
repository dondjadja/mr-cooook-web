"use strict";
// ---------- Écrans du jeu ----------
// Les règles sont dans regles.js, les mots dans mots.js, les sons dans sons.js.
// Aucun HTML brut : tout passe par createElement et textContent.
{
  const { REGLAGES } = Regles;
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
  const points = n => n.toLocaleString("fr-FR") + (n > 1 ? "\u00a0points" : "\u00a0point");

  // ---------- Mémoire de l'appareil : joueurs, réglages, mots déjà vus, partie en cours ----------
  const CLE = "motdepasse_v1";
  const memoire = { joueurs: [["", ""], ["", ""]], mode: "duel", niveau: "melange", son: true, vus: [], partie: null };
  function charger() {
    try {
      const s = JSON.parse(localStorage.getItem(CLE));
      if (!s || typeof s !== "object") return;
      if (Array.isArray(s.joueurs) && s.joueurs.length === 2 && s.joueurs.every(d => Array.isArray(d) && d.length === 2))
        memoire.joueurs = s.joueurs.map(d => d.map(String));
      if (["duel", "finale"].includes(s.mode)) memoire.mode = s.mode;
      if (["facile", "melange", "corse"].includes(s.niveau)) memoire.niveau = s.niveau;
      if (typeof s.son === "boolean") memoire.son = s.son;
      if (Array.isArray(s.vus)) memoire.vus = s.vus.filter(m => typeof m === "string");
      if (Regles.partieValide(s.partie)) memoire.partie = s.partie;
    } catch (err) { /* stockage illisible : on repart de zéro */ }
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch (err) { /* stockage indisponible : la partie reste en mémoire */ }
  }
  function tirerMots(n) {
    const banque = { facile: MOTS.facile, corse: MOTS.corse, melange: [...MOTS.facile, ...MOTS.corse] }[memoire.partie.niveau];
    const t = Regles.tirer(banque, n, memoire.vus);
    memoire.vus = t.vus;
    return t.mots;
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
    const placer = () => {
      duos.className = "duos" + (memoire.mode === "finale" ? " seul" : "");
      duos.replaceChildren(panneau(0), ...(memoire.mode === "duel" ? [panneau(1)] : []));
    };
    placer();
    const enCours = memoire.partie && memoire.partie.phase !== "fin";
    const son = h("button", { class: "lien", onclick: () => { memoire.son = !memoire.son; Sons.activer(memoire.son); sauver(); son.textContent = texteSon(); } });
    const texteSon = () => memoire.son ? "Couper le son" : "Remettre le son";
    son.textContent = texteSon();
    afficher(h("div", { class: "ecran" },
      h("div", { class: "titre" }, h("h1", { class: "cache" }, "Mot de passe"), h("span", { "aria-hidden": "true" }, "Mot de passe")),
      enCours ? h("button", { onclick: () => { Sons.reveiller(); continuer(); } }, "Reprendre la partie en cours")
        : h("p", {}, "Faites deviner un mot avec un seul mot par indice, à voix haute, autour d’un téléphone."),
      duos,
      h("div", { class: "reglages" },
        choix("Joueurs", "mode", [["duel", "2 duos"], ["finale", "1 duo, la finale"]], placer),
        choix("Mots", "niveau", [["facile", "Faciles"], ["melange", "Mélangés"], ["corse", "Corsés"]])),
      h("button", { class: "fort", onclick: nouvellePartie }, "Lancer la partie"),
      h("div", { class: "rangee centre" },
        h("button", { class: "lien", onclick: regles }, "Lire les règles"), son)));
  }
  function nouvellePartie() {
    Sons.reveiller();
    const noms = memoire.joueurs.map((d, duo) => d.map((n, i) => n.trim() || "Joueur " + (duo * 2 + i + 1)));
    memoire.partie = Regles.creerPartie({
      mode: memoire.mode, niveau: memoire.niveau, joueurs: memoire.mode === "finale" ? noms.slice(0, 1) : noms
    });
    continuer();
  }

  // ---------- Règles ----------
  function regles() {
    document.body.className = "";
    const interdits = [
      ["Un mot de la même famille", "hélice pour hélicoptère"], ["Plusieurs mots ou un mot composé", "deux roues pour vélo"],
      ["Un mot qui commence par le même son", "château pour chapeau"], ["Une traduction", "house pour maison"],
      ["Épeler ou découper le mot", "p, a, i, n pour pain"], ["Mimer ou montrer", "garder les mains posées"]
    ];
    const bloc = (titre, ...textes) => h("section", {}, h("h2", {}, titre), textes);
    const { rapidite, duel, palier, initiales } = REGLAGES;
    afficher(h("div", { class: "ecran" }, h("h1", {}, "Les règles"), h("div", { class: "regles" },
      bloc("Un indice, un seul mot", h("p", {}, "Le donneur voit le mot à l’écran et le fait deviner à son partenaire, un mot à la fois. L’autre duo arbitre et touche «\u00a0Bip\u00a0!\u00a0» dès qu’un indice est interdit : le mot est perdu.")),
      bloc("Les indices interdits", h("ul", {}, interdits.map(([quoi, ex]) => h("li", {}, h("span", {}, quoi), h("span", {}, ex))))),
      bloc("1. Contre la montre", h("p", {}, `${rapidite.duree} secondes pour ${rapidite.mots} mots, un point par mot. Chaque duo joue deux fois en échangeant les rôles. Un mot passé revient à la fin. Le meilleur duo prend un point d’avance pour la suite.`)),
      bloc("2. Mot pour mot", h("p", {}, `Les deux duos cherchent le même mot, un indice chacun à tour de rôle. Le premier à ${duel.cible} points va en finale. Un indice interdit fait passer la main, et l’adversaire profite de l’indice.`)),
      bloc("3. Les paliers", h("p", {}, `${palier.aTrouver} mots à trouver en une minute, ${palier.indices} indices au plus par mot. Au premier palier, 4 erreurs sont permises, puis 3, 2, 1 et aucune. Un mot passé est perdu. Chaque palier rapporte ${palier.gain} points.`)),
      bloc("4. Les initiales", h("p", {}, `${initiales.mots} mots en une minute pour doubler les gains. Le donneur annonce d’abord l’initiale de chaque mot. Un mot passé revient, mais le moindre bip arrête tout.`)),
      h("p", { class: "legende" }, "Jeu amateur inspiré de l’émission de France 3, sans lien avec France Télévisions ni ses producteurs. Le barème des paliers et l’échange des rôles sont des adaptations pour jouer à la maison.")),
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
    const { phase } = partie;
    let consigne, etat = null;
    if (phase === "rapidite") {
      consigne = `${pluriel(n, "mot")} en ${REGLAGES.rapidite.duree}\u00a0secondes. Un mot passé revient à la fin.`;
      etat = tableauScores(partie.rapidite);
    } else if (phase === "palier") {
      const droit = n - REGLAGES.palier.aTrouver;
      consigne = `${pluriel(REGLAGES.palier.aTrouver, "mot")} à trouver en une minute, ${pluriel(REGLAGES.palier.indices, "indice")} au plus par mot. ` +
        (droit ? `${pluriel(droit, "erreur")} ${droit > 1 ? "permises" : "permise"}.` : "Aucune erreur permise.");
      etat = h("ol", { class: "paliers" }, REGLAGES.palier.tailles.map((t, i) =>
        h("li", { class: "t" + t + (i < partie.palier ? " gagne" : i === partie.palier ? " actuel" : ""), "aria-current": i === partie.palier ? "step" : null },
          i < partie.palier ? `${REGLAGES.palier.gain} points gagnés` : `5 mots sur ${t}`)));
    } else {
      consigne = `${pluriel(n, "mot")} en une minute pour doubler vos ${points(partie.gains)}. ${donneur} annonce l’initiale, puis donne ses indices. Un bip arrête tout.`;
    }
    const titres = { rapidite: "Contre la montre", palier: `Palier ${partie.palier + 1} sur ${REGLAGES.palier.tailles.length}`, initiales: "Les initiales" };
    const arbitres = partie.mode === "duel" ? `${nomsDuo(1 - duo)} arbitrent.` : null;
    document.body.className = "";
    const debutFinale = phase === "palier" && partie.palier === 0 && partie.duel;
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("div", { class: "rangee" }, h("h2", {}, titres[phase]), h("span", { class: "pousse" })),
      h("h1", {}, `Passez le téléphone à ${donneur}`),
      h("p", {}, `${devineur} devine, sans regarder l’écran. ${consigne} ${arbitres || ""}`),
      etat,
      h("button", { class: "fort pousse", onclick: lancerPassage }, `Je suis ${donneur}, c’est parti`),
      h("div", { class: "rangee centre" },
        phase !== "rapidite" && h("button", { class: "lien", onclick: () => { Regles.echangerRoles(partie); continuer(); } }, "Échanger les rôles"),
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
    jeu.passage = Regles.creerPassage(type, tirerMots(Regles.nombreDeMots(partie)));
    jeu.duree = REGLAGES[type].duree;
    jeu.restant = jeu.duree * 1000;
    jeu.pause = false;
    sauver();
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

  function ecranPassage() {
    const p = jeu.passage, b = Regles.bilan(p), { duo, donneur, devineur } = Regles.roles(memoire.partie);
    const palier = p.type === "palier", mot = majuscule(Regles.motCourant(p));
    const suivi = palier ? `${b.trouves} sur ${b.aTrouver}, ` + (b.erreursMax - b.erreurs ? `${pluriel(b.erreursMax - b.erreurs, "erreur")} ${b.erreursMax - b.erreurs > 1 ? "permises" : "permise"}` : "aucune erreur permise")
      : `${b.trouves} sur ${b.aTrouver} trouvés`;
    let carte;
    if (jeu.pause) carte = h("div", { class: "carte" }, h("h2", {}, "En pause"), h("p", {}, "Le mot est caché et le temps est arrêté."));
    else if (palier) {
      const dernier = p.indices === REGLAGES.palier.indices;
      carte = h("button", { class: "carte", onclick: () => action("indice"), "aria-label": `${mot}. ${pluriel(p.indices, "indice")} sur 3. Toucher à chaque indice donné.` },
        h("span", { class: "mot" }, mot),
        h("span", { class: "points" + (dernier ? " dernier" : "") }, [0, 1, 2].map(i => h("i", { class: i < p.indices ? "oui" : "" }))),
        h("span", { class: "legende" }, dernier ? "Dernier indice donné" : "Touchez la carte à chaque indice"));
    } else carte = h("div", { class: "carte" }, h("span", { class: "mot" }, mot),
      p.type === "initiales" && h("span", { class: "legende" }, `Annoncez l’initiale : ${mot[0]}`));
    document.body.className = "";
    vue.replaceChildren(h("div", { class: "jeu duo-" + duo },
      h("div", { class: "tete" }, h("p", { class: "qui" }, `${donneur} fait deviner à ${devineur}`, h("small", {}, suivi)), h("div", { class: "chrono", id: "chrono", role: "timer" })),
      h("div", { class: "scene" }, h("div", { class: "sable", id: "sable" }), carte),
      jeu.pause
        ? h("div", { class: "socle" }, h("button", { class: "fort", onclick: () => mettreEnPause(false) }, "Reprendre"), h("div", { class: "rangee centre" }, quitter()))
        : h("div", { class: "socle" },
          h("button", { class: "fort", onclick: () => action("trouve") }, "Trouvé"),
          h("div", { class: "deux" }, h("button", { class: "clair", onclick: () => action("passe") }, palier ? "Raté ou passé" : "Passer"), h("button", { class: "rouge", onclick: () => action("bip") }, "Bip !")),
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
      initiales: b.reussi ? "Gains doublés" : "Gains conservés, sans doubler"
    };
    const lignes = Regles.motsMontres(p).map((m, i) => {
      const s = p.statuts[i], oui = s === "trouve";
      return h("li", {}, h("button", { class: oui ? "" : "non", "aria-pressed": String(oui), onclick: () => { Regles.corriger(p, i); ecranBilan(); } },
        h("span", {}, majuscule(m)), h("span", {}, oui ? "Trouvé" : s === "bip" ? "Bip" : "Pas trouvé")));
    });
    const valider = () => { Regles.validerPassage(memoire.partie, p); jeu.passage = null; continuer(); };
    document.body.className = "";
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("h1", {}, titres[p.type]),
      h("p", {}, "Un désaccord ? Touchez un mot pour corriger le résultat."),
      h("ul", { class: "bilan" }, lignes),
      h("button", { class: "fort pousse", onclick: valider }, "Valider et continuer"),
      jeu.restant > 0 && p.historique.length > 0 && h("div", { class: "rangee centre" },
        h("button", { class: "lien", onclick: () => { Regles.annuler(p); jeu.pause = true; ecranPassage(); } }, "Annuler le dernier choix et reprendre")))));
  }

  // ---------- Duel « Mot pour mot » ----------
  function ecranNouveauMot() {
    const { partie } = memoire, d = partie.duel, sens = d.numero % 2;
    if (!d.mot) { d.mot = tirerMots(1)[0]; sauver(); }
    const { duo } = Regles.roles(partie);
    const [a, b] = partie.joueurs;
    const avance = d.numero === 0 && d.scores[0] !== d.scores[1] ? `${nomsDuo(d.premier)} partent avec un point d’avance. ` : "";
    document.body.className = "";
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("h2", {}, "Mot pour mot"),
      h("h1", {}, `${a[sens]} et ${b[sens]}, regardez le mot`),
      h("p", {}, `${a[1 - sens]} et ${b[1 - sens]} vont chercher le même mot, chacun son tour : pas un regard vers l’écran. ${avance}Premier duo à ${points(REGLAGES.duel.cible)} en finale.`),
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
    const { partie } = memoire, duo = partie.finaliste, total = REGLAGES.palier.tailles.length;
    if (partie.gains) Sons.victoire();
    document.body.className = "fin";
    afficher(h("div", { class: "plein duo-" + duo }, h("div", { class: "ecran" },
      h("div", { class: "duo" }, dessinDuo(duo)),
      h("h1", {}, partie.gains ? `Bravo ${nomsDuo(duo)}` : `${nomsDuo(duo)}, ce sera pour la prochaine`),
      h("p", { class: "gros" }, partie.gains.toLocaleString("fr-FR")),
      h("p", {}, `points, avec ${pluriel(partie.paliersGagnes, "palier")} sur ${total}` + (partie.double ? " et les gains doublés aux initiales." : ".")),
      h("button", { class: "fort pousse", onclick: () => { memoire.partie = Regles.creerPartie(partie); continuer(); } }, "Rejouer"),
      h("div", { class: "rangee centre" }, h("button", { class: "lien", onclick: accueil }, "Changer les joueurs")))));
  }

  charger();
  Sons.activer(memoire.son);
  accueil();
  // Hors ligne et installation sur l'écran d'accueil ; ignoré là où le navigateur l'interdit
  try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (err) { /* sans hors-ligne */ }
}
