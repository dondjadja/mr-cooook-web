# Mr Cooook

Appli de cuisine personnelle (fichiers statiques, données d exemple). Aucune donnée personnelle : tout reste dans le navigateur de l appareil.

## Mot de passe

Jeu de mots à voix haute pour 2 ou 4 joueurs autour d un téléphone, dans `mot-de-passe/`. Deux jeux (comme à la télé, mots interdits), trois niveaux, neuf thèmes. Indépendant de Mr Cooook : ses propres fichiers, son propre cache hors ligne, son propre stockage.

- Ajouter des mots, un thème ou des mots interdits : `mot-de-passe/js/mots.js`
- Changer un niveau (durées, paliers, indices) : `NIVEAUX` dans `mot-de-passe/js/regles.js`
- Tests : `node --test mot-de-passe/tests/regles.test.js`
