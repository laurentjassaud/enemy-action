# Enemy Action: Ardennes — table de jeu (Vite + Vue 3)

Table numérique pour jouer à *Enemy Action: Ardennes* (Compass Games, 2015) :
deux joueurs sur le même écran, solo allemand (règles German Solo) ou solo allié (règles Allied Solo),
les cinq scénarios.

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # version de production dans dist/
npm run preview    # sert dist/ pour la vérifier
npm test           # tests Vitest
```

`dist/` doit être servi par un serveur web (le navigateur refuse les modules ES ouverts en `file://`).
Le chemin de base est relatif : `dist/` fonctionne dans n'importe quel sous-dossier.

## Organisation

```
src/
  main.js                 Vue + Pinia
  App.vue                 assemblage des panneaux, classes du <body>
  components/
    MapBoard.vue          carte : déplacement, zoom, pions glissables, cartes jouées, dépôt dans les zones
    MenuPion.vue          clic droit sur une unité tout juste déployée : la replacer dans la réserve
    BulleUnites.vue       bulle listant des unités (hex survolé, jour du calendrier survolé)
    HexTooltip.vue        bulle d'aide de l'hex survolé
    PhaseBar.vue          jour, phase, impulsion, PV, commandes
    CardDock.vue          pioche, main, défausses, glisser vers la défausse, double-clic pour jouer
    CardPreview.vue       aperçu agrandi d'une carte
    ChitModal.vue         jetons de combat (tasse, jeton bleu, mise de côté)
    CalendarPanel.vue     calendrier, réserve allemande, réserve alliée, OKW, von der Heydte, éliminées, sorties
    JourCalendrier.vue    résumé du jour en cours dans le calendrier
    CoverScreen.vue       couverture : mode, camp, scénario
    AiPanel.vue           panneau de l'IA solo : fenêtre, outils, journal
    ia/                   contenu du panneau : cartes, lignes d'unité, listes de commandes
      alliee/             solo allemand : commandes alliées, activation, cartes Action, combats, outils
      allemande/          solo allié : mise en place, commandes, étapes d'activation, tests d'attaque, outils
    BigCard.vue           carte en grand
  stores/
    partie.js             store Pinia de la partie (état réactif, textes de la barre, sauvegarde)
    camera.js             store Pinia de la vue (pan, zoom, recentrage animé avec GSAP)
  moteur/
    table.js              état et règles du jeu à deux joueurs (cartes, phases, victoire, jetons)
    soloAllemand.js       système allié des règles German Solo
    iaAlliee.js           IA alliée du solo allemand : déploiements, cartes Action, attaques, défense, ravitaillement
    iaAllemande.js        IA allemande du solo allié : cartes, objectifs, mouvement, attaques, défense, détachements
    regles/               terrain, situation tactique (ZOC, communication, mouvement, brèche) et combat, sans effet sur l'état
    soloAllie.js          système allemand des règles Allied Solo
    donnees.js            assemblage des données par mode, URL des images
  composables/            fenêtres déplaçables, choix d'un pion à placer sur la carte, accès au moteur solo
  lib/                    hex (géométrie, distances, voisins), hasard (injectable), formats
  lib/ponts.js            côtés d'hex franchis par un pont (flèche des marqueurs « Pont détruit »)
  data/                   cartes, jetons, pions et mises en place (JSON extraits des modules VASSAL)
  styles/table.css        feuille de style de la table
public/img/               pions, cartes, jetons, plateaux (fichiers séparés)
tests/                    Vitest : géométrie, règles à deux joueurs, moteurs solo, panneau de l'IA
```

Les moteurs ne touchent pas au DOM : les composants affichent l'état réactif de `table.js`.
En solo, `iaAlliee.js` (solo allemand) et `iaAllemande.js` (solo allié) jouent l'adversaire pas à pas et s'arrêtent
quand une décision revient au joueur (tactique, pertes, retraite, événement) ; `tests/ia-parties-*.test.js` simule
des parties des deux modes sur les cinq scénarios.

Les moteurs solo exposent des fonctions de lecture (unités à afficher, cibles, textes) et un objet `actions`,
que les composants de `components/ia/` appellent via `composables/ia.js`.

## Sauvegarde

Les parties sont gardées dans le `localStorage` avec les mêmes clés que la table HTML d'origine
(`eaa2p-s…`, `eaags-s…`, `eaaas-s…`, préférences `eaa2p-prefs`) : sur la même origine, une partie en cours est reprise.
Changer de mode ou de camp sur la couverture recharge la page, chaque mode ayant son propre moteur.

## Droits

Les illustrations, cartes et pions appartiennent à Compass Games. Projet à usage personnel : ne pas le mettre en ligne publiquement.
