# Où on en est — reprise du projet

Dernière mise à jour : 30 novembre 2026.

## Liens

- Site en ligne : https://des-snaps-et-des-cons.kokacolin.workers.dev/ (déployé automatiquement depuis `main` par Cloudflare Workers Builds)
- Cahier des charges : [CAHIER-DES-CHARGES.md](CAHIER-DES-CHARGES.md) (document de travail : https://claude.ai/artifact/11ExaHKnnMkttWKS2wzGjK)
- Direction artistique : [DIRECTION-ARTISTIQUE.md](DIRECTION-ARTISTIQUE.md) (maquettes : https://claude.ai/artifact/3uDKpuxXcFMma1RiGR5R97)

## Fait

- Lot 1 terminé : mise en place, moteur de jeu pur (`src/shared/`), maquettes validées.
- Lot 2 terminé (fusionné le 28 novembre 2026) : comptes, photothèque, salon temps réel.
- Lot 3 terminé (fusionné le 28 novembre 2026) :
  - **Rendu des memes** (`src/client/lib/meme-render.ts`) : un seul code dessine sur canvas l'aperçu de l'éditeur, les memes du vote, des résultats, du récap et l'image téléchargée. L'aperçu est donc l'image finale.
  - **Éditeur** (`screens/game/Editor.svelte`) : modèle haut/bas, 3 zones déplaçables au doigt, Classique / Bandeau Snap, A−/A+, 8 couleurs, changer d'image (1 fois, jamais une Fauto), brouillon envoyé au serveur au fil de l'eau (à la fin du chrono, le meme part tel quel), écran d'attente, bandeau « X t'a envoyé une Fauto ! ».
  - **Vote** : meme « auteur : mystère », grande note à paliers (0 triste, gris → crème, jaune → orange, 22 « LÉGENDAIRE ! » avec explosion), curseur, « c'est le tien », compteur « x/y ont noté ».
  - **Résultats** : polaroïds classés, score tagué, tampons « 22 · prénom », notes de chaque votant, « Fauto de X », mention légendaire ; autocollant FAUTO ! pour le détenteur (activer → roulette → photo + cible → envoi, annulation avec avertissement), « N Fauto en circulation » pour les autres.
  - **Annonces** entre les manches (« DERNIÈRE MANCHE » plus forte), **fin de partie** : révélation du dernier au premier, podium, 3 badges gwero, récap horizontal de tous les memes avec téléchargement, revanche.
  - **Enregistrement** (`src/shared/record.ts` + `Group.recordGame`) : chaque partie terminée est gardée une fois (tables `games` et `memes`, votants avec mention invité) ; la photo d'un meme légendaire est marquée et n'est jamais purgée. Base des profils et de la galerie du lot 4.

- Lot 3.1 (retours de la première partie), fusionné et en ligne le 29 novembre 2026 (0.3.1) :
  - Pause « Place au vote ! » de 3 s entre la création et le premier meme.
  - Vote : 20 s par meme (au lieu de 15), chaque meme reste au moins 5 s à l'écran ; la note du curseur est enregistrée au fil de l'eau (action `voteDraft`) et compte à la fin du chrono, même sans validation (la note de départ, 11, aussi).
  - Résultats de manche raccourcis : 20 s, ou 30 s si une Fauto est jouable (tous les memes se revoient à la fin).
  - Une seule partie à la fois : « Créer » rejoint la partie en cours si elle existe, l'accueil propose « Rejoindre la partie », plus de code affiché (le lien reste partageable).
  - Éditeur : la photo ne bloque plus le défilement (seules les zones de texte captent le doigt), elle prend au plus 40 % de l'écran, « Valider » reste collé en bas.
  - Fauto : la photo et la cible choisies ne s'effacent plus à chaque mise à jour reçue du serveur (cause du « il faut re-sélectionner et re-valider »).
- Lot 4 (finition), fusionné et en ligne le 29 novembre 2026 (0.4.0), installation validée sur iPhone :
  - **Profils** (`/profils`, `/profils/<nom>`) : niveau et barre d'XP des 7 membres, puis fiche détaillée (parties, victoires, moyenne reçue, 22 reçus et donnés, badges gwero, memes légendaires, 6 meilleurs memes téléchargeables). Accès depuis l'accueil : « Mon profil » et « Profils ».
  - **Galerie légendaire** (`/legendaires`) : memes 100 % de 22, du plus récent au plus ancien, avec auteur, date et votants (mention invité). Membres seulement, comme la photothèque.
  - Téléchargement identique à l'écran : profils et galerie réutilisent le polaroïd et le rendu canvas de fin de partie.
  - **Appli installable** : manifeste, icônes, service worker (`public/sw.js` : la coquille et les fichiers construits sont mis en cache), balises iPhone (barre d'état translucide, icône), bouton « Ajouter à l'écran d'accueil » (Android, ordinateur) ou mode d'emploi (iPhone).
  - Réglages tactiles : pas de zoom au double appui sur les boutons, pas d'agrandissement du texte en paysage.
  - **Les 11 scénarios du cahier initial** rejoués de bout en bout dans `tests/scenarios.test.ts` (18 tests) : parties à 3 et 7, deux parties simultanées, déconnexion, retour, vote pour soi, meme pas fini, peu de photos, 600 photos, Fauto entre deux manches, classement final. Côté serveur, vérifié en local : une deuxième création renvoie la partie en cours, et un rechargement retrouve sa place.
  - Cahier : le curseur démarre à 11 et cette note compte si le joueur n'y touche pas ; règles d'XP et de niveaux précisées.

## Décisions techniques (lots 2 et 3)

- **Adresse des photos = autorisation** : `/api/photos/<id>/full` n'exige pas de compte ; l'identifiant est aléatoire (128 bits) et n'est donné qu'aux membres (liste) ou aux joueurs d'une partie qui utilise la photo (invités compris).
- **Présentation au salon par message** : jeton de l'appareil et pseudo d'invité dans le premier message WebSocket (`hello`), jamais dans l'adresse.
- **Le créateur entre en premier** dans son salon.
- **Pings** toutes les 2 s, contrôle de présence toutes les 3 s ; connexion muette depuis 20 s fermée. Un joueur resté « connecté » sans aucune connexion (redémarrage du serveur lors d'une mise en ligne) passe déconnecté au bout de 20 s.
- **Vote anonyme** : le client désigne le meme par sa position dans l'ordre de passage (`{ type: 'vote', index, note }`), jamais par son auteur, qu'il ne connaît pas. Pendant le vote, la liste des joueurs ne marque plus l'auteur comme « fait » (ça le trahissait).
- Moteur : `heartbeat()`, `phaseStartedAt` dans la vue, compteurs de vote, `fauto.libraryEmpty`.
- Réduction des écritures Durable Objects (0.4.2), en attente de validation. Quota « lignes écrites » (100 000 / jour) dépassé : tout venait de `GameRoom`.
  - Mesures en local, mêmes scénarios avant/après (`node scripts/measure-writes.mjs`) : partie à 7 avec trafic réaliste de brouillons 6 476 → 534 écritures (−92 %) ; salon inactif 100 → 20 par minute (−80 %, il ne reste que la reprogrammation de l'alarme de présence, toujours toutes les 3 s).
  - Essentiel (phase, validations, votes, connexions, Fauto) : écrit immédiatement, comme avant. Brouillons de texte et notes du curseur : au plus tard 3 s après réception. Signes de vie : plus écrits à eux seuls (recalculés depuis les connexions). `meta` : seulement si elle change (activité : au plus une fois par minute). Alarme : plus reprogrammée à chaque message.
  - Brouillons versionnés par appareil : un envoi ancien (autre appareil, retour de coupure) n'écrase jamais une version plus récente. L'appli renvoie brouillon et note du curseur à chaque reconnexion, ce qui corrige aussi une perte qui existait déjà (ce qui était tapé pendant une coupure ne partait jamais).
  - Vérifié : serveur tué 150 ms après un brouillon, un vote validé, un meme validé ; deux appareils pour un même joueur ; coupure réseau avec saisie hors ligne dans la vraie appli ; partie complète à 7 sans erreur.
  - Limite restante : si le serveur redémarre dans les 3 s qui suivent un brouillon **et** que le joueur a fermé l'appli entre-temps, ces 3 dernières secondes de brouillon sont perdues (avant : une perte plus large existait déjà pendant les coupures).
  - Compteur d'écritures par catégorie (brouillons, phases, présence, alarmes, autres) : `GET /api/rooms/<code>` (champ `writes`) et journaux Cloudflare en fin de partie.
- Lot 4.1 (retours des parties après le lot 4), fusionné et en ligne le 30 novembre 2026 (0.4.1) :
  - Vote : 25 s par meme (au lieu de 20).
  - Erreur « already voted » : la note du curseur partait parfois juste après la validation (curseur bougé puis « Valider » dans le quart de seconde). L'appli ne l'envoie plus, et le serveur ignore sans erreur une note du curseur arrivée après la validation ou une même note envoyée deux fois.
  - Connexion impossible après une partie : « Créer une partie » depuis l'accueil ouvrait un **second** salon pendant que d'autres lançaient la revanche dans l'ancien ; le groupe se retrouvait coupé en deux, et ceux partis dans la photothèque restaient « absents » dans le salon de revanche, ce qui bloquait le lancement. Désormais : un seul salon (une partie finie est rouverte au lieu d'en créer un autre, et deux créations simultanées donnent le même salon), un absent libère sa place au bout de 30 s, le premier qui revient dans un salon sans organisateur connecté prend la main, et un salon vidé peut être rouvert par n'importe quel membre.
  - Vérifié en local avec des joueurs simulés : partie complète sans erreur, deux « Créer » simultanés après une partie finie → même salon, absents retirés au bout de 30 s.

## Décisions techniques (lot 4)

- Profils et galerie recalculés à chaque visite à partir de `games.data` (quelques dizaines de parties : négligeable), par le code pur `src/shared/stats.ts`. Pas de table de statistiques à tenir à jour.
- Le service worker n'intercepte jamais `/api/*` ni `/ws/*` : le serveur reste seul juge de l'état du jeu. Les photos gardent le cache du navigateur (`immutable`).
- Icônes : `public/icon.svg` est la source ; les PNG ont été rendus avec Chrome sans interface (police Bangers), puis réduits.

## Prochaine étape

- Essayer l'appli installée sur iPhone et Android (critère de l'étape 8).

## Points d'attention

- Une limite de CPU courte s'applique aux Workers gratuits : le hachage des mots de passe se fait dans le Durable Object `Group`.
- Toujours passer par `view.ts` pour ce qui part vers un téléphone.
- Les photos de test seront fournies plus tard par le mainteneur.

## Tester en local

```bash
npm run dev:worker   # construit l'application puis lance le serveur sur http://localhost:8787
```

Les données locales (comptes, photos, parties) vivent dans `.wrangler/state` ; supprimer ce dossier repart de zéro. Attention : reconstruire l'application (`npm run build`) pendant que `wrangler dev` tourne redémarre le serveur local et coupe les connexions (l'application se reconnecte toute seule).
