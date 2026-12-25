"use strict";
// Sons fabriqués par le navigateur : aucun fichier audio à charger.
var Sons = (() => {
  let contexte = null;
  let actif = true;
  // À appeler depuis un toucher : les téléphones refusent le son sinon.
  function reveiller() {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!contexte && C) contexte = new C();
      if (contexte && contexte.state === "suspended") contexte.resume().catch(() => {});
    } catch (err) { contexte = null; }
  }
  function note(frequence, debut, duree, forme = "sine", volume = 0.2) {
    if (!actif || !contexte) return;
    const t = contexte.currentTime + debut, o = contexte.createOscillator(), g = contexte.createGain();
    o.type = forme; o.frequency.value = frequence;
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duree);
    o.connect(g).connect(contexte.destination);
    o.start(t); o.stop(t + duree);
  }
  const vibrer = motif => { try { if (navigator.vibrate) navigator.vibrate(motif); } catch (err) { /* sans vibreur */ } };
  return {
    reveiller,
    activer(oui) { actif = oui; },
    trouve() { note(660, 0, 0.14); note(990, 0.09, 0.25); },
    passe() { note(280, 0, 0.16, "triangle"); },
    bip() { note(1000, 0, 0.55, "square", 0.12); vibrer(250); },
    tic() { note(880, 0, 0.05, "square", 0.05); },
    fin() { note(180, 0, 0.7, "sawtooth", 0.15); vibrer([120, 60, 120]); },
    victoire() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.4)); }
  };
})();
