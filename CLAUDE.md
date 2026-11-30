# Des Snaps et des Cons — consignes du projet

- Langue : interface, commentaires et documentation en français.
- Le moteur (`src/shared/`) reste pur : pas d'entrée/sortie, pas d'horloge (toujours un `now` en paramètre), aléatoire via `state.rng` uniquement.
- Toute règle du jeu modifiée = test ajouté ou mis à jour dans `tests/`. `npm test` et `npm run check` doivent passer avant chaque commit.
- Les scores se calculent en fractions exactes (`fraction.ts`), jamais en flottants.
- Rien ne sort vers un client sans passer par `view.ts`.
- Nouveau gadget : un fichier dans `src/shared/gadgets/` qui respecte `gadget.ts`, enregistré dans `gadgets/index.ts`.
- Gratuité stricte : offre gratuite Cloudflare uniquement (Workers, Durable Objects SQLite). Pas de R2, pas de service payant.
- Avant de travailler : lire `docs/PROCHAINES-ETAPES.md`, puis `docs/CAHIER-DES-CHARGES.md` (règles qui font foi) et `docs/DIRECTION-ARTISTIQUE.md` pour toute interface.
- Une pull request par lot, validée par le mainteneur.

## Méthode de travail (outils Claude)

- Reprise : `docs/PROCHAINES-ETAPES.md` reste la référence. Claude-Mem ne connaît le projet que depuis le 30 novembre 2026 ; avant, tout est dans `docs/` et l'historique Git.
- Napkin : `.claude/napkin.md` (local, non versionné) pour les pièges propres à ce dépôt.
- Interface : `docs/DIRECTION-ARTISTIQUE.md` fait foi (fanzine + graffiti punk validé). Les références de design ne servent qu'à l'ergonomie ou à un nouvel écran, jamais à remplacer la direction artistique.
- Retours de partie : un lot « X.Y » par série de retours (branche, correctifs + tests, partie simulée avec `scripts/bots.mjs`, PR, fusion sur accord, contrôle de `/api/health` en ligne).
