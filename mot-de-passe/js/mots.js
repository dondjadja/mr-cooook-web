"use strict";
// Banque de mots à faire deviner. Un seul mot, en minuscules, sans trait d'union.
// Pour en ajouter : compléter une des deux listes (les tests refusent les doublons).
var MOTS = {
  facile: `
abeille aéroport aiguille aimant allumette ampoule ananas ancre âne anniversaire araignée arbre argent armoire arrosoir artichaut
ascenseur aspirateur assiette avion avocat baguette baignoire balai balançoire baleine ballon banane banque barbe bateau batterie
bébé berger beurre bibliothèque bijou biscuit blessure boucher bouchon bougie boulanger boussole bouteille bouton brosse brouette
bureau cadeau cadenas café caisse calendrier camion camping canapé canard carotte carreau carte casque casserole castor cerise
chaise chameau champignon chanson chapeau chat château chaussette chaussure cheminée chemise cheval cheveu chèvre chien chocolat
ciel cigogne cinéma cirque ciseaux citron citrouille clavier clé cloche clown coccinelle coffre coiffeur collier concombre
confiture coq coquillage corbeau corde cornichon costume couronne courrier couteau couverture crabe cravate crayon crêpe crocodile
croissant cuillère cuisine dauphin dentiste dentifrice dessert dinosaure diamant docteur dragon drapeau échelle éclair école
écharpe écureuil église éléphant enveloppe épée éponge épouvantail escalier escargot étagère étoile facteur famille fantôme
farine fauteuil fenêtre ferme feu feuille ficelle fleur flèche flûte football forêt fourchette fourmi fraise framboise frère
frigo fromage fusée galette gant garage gâteau genou girafe glace gomme goutte grenouille grotte guitare hamac hamster hélicoptère
hérisson hibou hiver homard hôpital horloge huître igloo infirmière jardin jongleur journal jumelles jupe kangourou lait lampe
lapin lavabo légume lettre lion lit livre loup lune lunettes machine magicien maison maîtresse manège manteau marché mariage marteau
masque médaille médicament melon menton miel miroir moineau montagne montre moto mouche mouchoir moulin mouette moustache moustique mouton
mur musée musique nageoire nappe neige nid noisette nuage nuit océan oignon oiseau olive omelette oreille oreiller orage orange
ordinateur ours pain panda panier pantalon papillon parachute parapluie parfum parking pêcheur peigne peinture pelle perroquet phare
photo piano pieuvre pigeon pinceau pingouin piqûre pirate piscine pizza plage planète plongeur pluie poêle poireau poisson poivre
police pomme pompier pont porte poubelle poule poupée poussette prince prison puzzle pyjama pyramide radio raisin raquette
renard requin réveil rideau rivière robe robinet robot roi roue sable sac salade sandwich sapin savon serpent serviette ski soleil
sorcière souris stylo sucre tablier tambour tapis tasse taxi téléphone télévision tente tigre tiroir toboggan tomate tortue tournevis
tracteur train trésor tricot trompette trottinette tulipe vache vague valise vampire vélo vent ventilateur voiture volcan zèbre
`.trim().split(/\s+/),
  corse: `
abandon absence accent acrobate addition adversaire agenda agrafe alarme album algèbre alibi alliance altitude ambassadeur ambiance
amitié amnésie ancêtre anecdote antenne apéritif apprenti archipel architecte argument arrogance aspirine astrologue athlète aubaine
audace automne avalanche aventure bagarre balcon bandit banquise baptême baromètre bavard bénévole biberon bohème boomerang
brocante brouillard bulletin cachette calcul camouflage canicule caprice caricature carnaval carrefour catastrophe célébrité célibataire
cérémonie certificat champion chantage charlatan chronomètre cicatrice climat coïncidence colère collection colocataire comète complice
compliment concert concierge conférence confiance congé conscience conseil contrat coulisses courage courant crise critique croisière
curiosité cyclone débat décalage décor défaite défilé dégustation délégué démission dépanneur dernier désert détective détour dette
dictature dictée diplôme direction discours distraction divorce douane douceur durée échange écho éclipse économie égalité élection
embouteillage embuscade empreinte énergie énigme ennui enquête équilibre équipage erreur espion esprit étiquette étincelle évasion
examen excuse exil expérience explorateur fable facture faillite fantaisie farce fatigue festival fiançailles fidélité fièvre folklore
fortune frisson frontière fugue galaxie gaspillage générosité gladiateur gourmandise gravité grève grimace habitude hasard héritage
hésitation horizon humour hypnose hypothèse illusion imagination impôt incendie indice infini influence injustice insomnie instinct
interview invention invitation ironie ivresse jalousie jeunesse justice kermesse labyrinthe légende liberté licence loterie loyer
magnétisme malchance malentendu manie marathon marécage mascotte mélancolie mémoire mensonge météorite migraine mirage miracle mission
moisson moquerie moutarde mystère naufrage navette négociation nostalgie nuance obéissance obstacle offrande opinion optimiste oracle
orchestre orgueil orphelin otage oubli panique paradis paradoxe pardon paresse pari parodie patience patrimoine pèlerinage pénurie
permission perspective pessimiste philosophe placard politesse ponctualité pourboire préjugé présage prestige preuve printemps privilège
prophète proverbe prudence public punition quarantaine querelle question quotidien racine rançon rature récolte recette réconciliation
record refrain refuge régime remords renaissance répétition reproche réputation retraite retard révolution ricochet rituel rivalité
rumeur ruse sabotage sacrifice sagesse scandale secret séduction semestre sieste signature silence solitude solution sommeil soupçon
souvenir spectacle statue stratégie superstition surprise suspense symbole sympathie talent télépathie témoin tempête tentation timidité
tolérance tourisme tradition trahison traité transpiration tribunal tricherie triomphe turbulence vacances vagabond vaccin vacarme
vengeance verdict vertige victoire vocation voisin voyage vulgaire zodiaque
`.trim().split(/\s+/)
};
if (typeof module !== "undefined") module.exports = MOTS;
