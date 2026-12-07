# La Veilleuse

**Pêche paisible, archipel mystérieux, phare éteint.**

Le phare de l’île Brume s’est éteint et son gardien, Élio, a disparu en laissant des bouteilles à la mer. Tu hérites d’un vieux ponton au port de Lagon-Clair : pêche, améliore ton bateau, explore le lagon jusqu’aux abysses et suis la piste des bouteilles.

▶ **Jouer :** https://yankamkevin.github.io/kevlagon/ (ordinateur et mobile)

## Ce qu’il y a dedans

- **Pêche en trois temps** : lancer, ferrer au « ! », puis mouliner en gérant la tension (maintenir pour ramener, relâcher quand le poisson tire).
- **Bestiaire de 24 espèces** dessinées procéduralement, chacune avec sa zone, son heure, sa taille record et une ligne de description.
- **Quatre zones** : lagon turquoise, récif corallien, grand large, fosse des abysses. Les deux dernières s’ouvrent avec une meilleure coque.
- **Jour et nuit** : poissons et bouteilles nocturnes, lanterne, lumière dorée au crépuscule, bioluminescence.
- **Quatre améliorations** (coque, canne, cale, lanterne), 13 paliers au total.
- **Un mystère en six lettres** et une fin à découvrir.
- **Sauvegarde automatique** versionnée, avec somme de contrôle, copie de secours et migrations.
- **Ambiance sonore générée** (houle, boîte à musique pentatonique, bruitages), sans aucun fichier audio.
- **Réglages** (pause ou écran titre) : qualité graphique (automatique, haute, économie) et mouvements (comme l’appareil, réduits, complets). Le réglage « réduire les animations » du système est suivi par défaut : l’eau, les palmiers et la barque cessent de tanguer, rien ne clignote.

## Accueil, premier geste et prises (1.3.0)

- **Accueil sous le pouce** : un seul gros bouton (« Lever l’ancre » ou « Continuer »), centré à 75 % de la hauteur sur un téléphone debout ; « Nouvelle partie » et « Réglages » en boutons discrets. Deux touchers jusqu’à la mer (accueil, puis « Hisser la voile »).
- **Premier geste guidé** : une main fantôme montre le glisser sur la mer autour de la barque, puis le bouton « Pêcher » ; la cible reste éclairée, le reste s’assombrit, et la main laisse passer les touchers. Elle disparaît à la première ligne jetée et ne revient plus (drapeau `guided` dans la sauvegarde, version 3 ; les parties déjà commencées sont migrées sans main). L’indice de la première bouteille arrive ensuite : une règle à la fois.
- **Prise** : un titre qui change d’une prise à l’autre (8 variantes), une phrase qui nomme la performance (espèce neuve, record, taille), puis la prochaine récompense (amélioration la plus proche, cale pleine, bestiaire) ; les éléments arrivent en file toutes les 300 ms (sans délai en mouvements réduits).
- **Échec court** : la bulle dit ce qui s’est passé et la règle à retenir ; le gros bouton affiche « Relancer » et relance la ligne en un toucher.
- **Lisibilité** : plus de texte blanc sur l’or ou le corail (brun sombre, 4,5:1 au moins), cale pleine écrite en toutes lettres, paliers d’amélioration pleins ou creux (pas seulement colorés). `tests/palette.test.ts` vérifie contrastes et écarts de couleur en protanopie, deutéranopie et tritanopie ; `e2e/grille.spec.ts` mesure l’accueil, les touchers, le premier geste (moins de 10 s), les contrastes et les cibles de 44 px.

## Carnet de pêche à l’aquarelle (1.4.0)

L’interface n’est plus un panneau sombre posé sur l’illustration : c’est le **carnet de pêche** du joueur.

- **Matière** : papier aquarelle à spirale (marge rose, lavis lagon et corail), ruban adhésif, choses collées. Tout est dessiné en CSS (dégradés, SVG encodés), aucune image ajoutée.
- **Lettrage** : Patrick Hand (OFL), écriture à la main, embarquée dans `src/ui/fonts/` avec sa licence ; Nunito reste pour les textes longs.
- **Boutons** : des bouchons de pêche. Fuseau couché à calotte corail (action) ou lagon, antenne et émerillon ; gros bouchon rond en mer ; bouchons vus de dessus pour les outils, la fermeture, le joystick et les cases des réglages. Cibles de 48 px au moins.
- **Verbe** : « Lever l’ancre » reste le verbe d’accueil ; une prise se range avec « Coller au carnet ».
- **Mouvement** : sur l’accueil, avec une souris, le flotteur du gros bouchon danse doucement sur l’eau (le bouton autour ne bouge pas, la cible reste stable), avec un rond dans l’eau ; sur un téléphone, il reste posé dans son rond d’eau. En mer, le bouchon d’action reste posé dans son rond d’eau, immobile : pendant la partie, l’habillage n’anime rien et n’a aucune ombre floue (l’émulateur Android et les petits téléphones dessinent sans carte graphique). Rien ne bouge en mouvements réduits.
- **Prises collées et annotées** : le poisson-clown de l’accueil, la photo du port et du phare, chaque espèce du bestiaire et chaque prise sont collés au ruban, légendés à la main ; les lettres d’Élio sont pliées et scotchées.
- **HUD** : étiquettes de papier scotchées (pièces, heure, cale), bande de moulinet dont les lavis se découvrent (transform seul), petits mots scotchés à la place des bulles, consigne du premier geste au pinceau.
- Palette : lagon #3BA7A0, corail #F27B5B, papier #F6F1E4, encre #1F4A5C (`tests/palette.test.ts` vérifie les contrastes sur le papier et le daltonisme ; `e2e/carnet.spec.ts` le verbe, la police embarquée, les cibles et le repos).

## Commandes

| | Ordinateur | Mobile | Manette |
|---|---|---|---|
| Naviguer | Flèches, ZQSD ou WASD, ou clic maintenu | Glisser n’importe où (joystick) | Stick gauche ou croix |
| Agir / mouliner | Espace (maintenir pour mouliner) | Gros bouchon, en bas à droite | A (maintenir pour mouliner) |
| Bestiaire, journal, son, pause | B, J, M, Échap | Boutons en haut à droite | Y, X, —, Start |
| Menus | Tab (reste dans la fenêtre ouverte), Entrée, flèches, Échap | Toucher | Croix ou stick, A valide, B revient, Start reprend |

Avec la manette, la fenêtre qui s’ouvre met son bouton principal en avant (contour à l’encre) ; un bouton encore tenu en changeant d’écran n’agit qu’après avoir été relâché.

## À décider par Kevin

- **Sardines au large** : sans la bonne canne, toutes les prises du grand large et des abysses sont des sardines. Voulu ou pas ?
- **Commandes de la manette à l’écran** : l’écran titre et la pause ne parlent que du clavier et du tactile. Ajouter une ligne « Manette : stick, A, Start » (texte du jeu, donc à valider).

## Développement

```bash
npm ci
npm run dev        # serveur de développement
npm run ci         # types + lint + tests unitaires avec couverture + build
npm run e2e        # parcours complet automatisé dans Chromium (bureau et mobile)
npm run ci:full    # tout ce qui précède, e2e compris
PW_PORT=5321 npm run e2e   # autre port pour le serveur de test
npm run captures   # (après build) captures de référence des écrans dans docs/captures/
```

Les [captures de référence](docs/captures/) montrent les écrans principaux (titre, main fantôme du premier geste, mer de jour et de nuit, pêche, port, bestiaire, journal, réglages, mobile en portrait et couché). La CI les régénère à chaque passage (artefact « captures ») pour comparer avant/après.

Le dépôt garde son nom technique `kevlagon` (et l'adresse du jeu ne change pas).

Le paramètre `?bot` lance le pilote automatique (par exemple `?bot&speed=60`) : il joue toute la partie avec les mêmes entrées qu’un joueur.

## Appli Android

APK installable (Capacitor), plein écran, icône et écran de démarrage tirés de l’illustration du phare. L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevlagon/releases/latest/download/kevlagon.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour :
  - il referme d’abord la fenêtre ouverte, comme son propre bouton (port : reprendre la mer, réglages : retour, bestiaire, journal, prise) ;
  - en mer, il ouvre la pause ;
  - à l’écran titre, il quitte l’appli.
- Quand l’appli passe derrière, la partie est sauvegardée, mise en pause et le son se coupe.
- Tout est embarqué, polices comprises : l’appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : navigation au joystick tactile, lancer et pêche au gros bouton, bouton retour, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevlagon` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Architecture

```
src/
  core/     logique pure et déterministe, sans DOM : monde, pêche, économie, histoire, sauvegarde, pilote automatique
  render/   rendu Canvas 2D : terrain pré-rendu, écume, caustiques, lumières nocturnes, sprites, poissons procéduraux
  ui/       interface DOM : HUD, port, bestiaire, journal, écrans, contrôles clavier/souris/tactile/manette
  audio/    son procédural Web Audio
tests/      tests unitaires Vitest (logique, sauvegarde, parcours complet simulé, taille des fichiers)
e2e/        tests Playwright de bout en bout (bureau + mobile : parcours, sauvegarde abîmée,
            stockage interdit, onglet caché, joystick tactile, DPR plafonné, réglages,
            manette simulée, focus clavier, petits téléphones de 320 px)
tools/      captures de référence (captures.mjs)
```

- Le cœur du jeu est une simulation déterministe (`step(state, world, input, dt, rng)`). Le même code sert au joueur, au pilote automatique et aux tests.
- Le terrain est rendu une seule fois au chargement (eau, îles, deux bandes d’écume), puis seule une fenêtre visible est copiée à chaque image. Résolution plafonnée à 2×, lumières calculées en quart de résolution : fluide sur mobile.
- Aucun fichier de `src`, `tests` ou `e2e` ne dépasse 400 lignes (test dédié + règle ESLint).
- Sauvegarde : la copie de secours n'est jamais écrasée par une sauvegarde corrompue ; stockage plein, interdit ou illisible sont gérés et signalés au joueur.
- La boucle de rendu s'arrête quand l'onglet est caché ; les entrées, lumières et repères réutilisent leurs objets (pas d'allocation par image).
- La CI bloque le déploiement si les types, le lint, les tests unitaires (seuils de couverture) ou le parcours complet dans le navigateur échouent.
