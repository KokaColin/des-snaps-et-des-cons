/**
 * Les memes des profils et de la galerie arrivent avec des noms en clair (pas d'identifiants de
 * partie). On les remet au format des résultats pour réutiliser le même polaroïd et le même
 * téléchargement qu'en fin de partie : l'image téléchargée est identique à l'écran.
 */
import type { ShownMeme } from '../../shared/stats';
import type { MemeResult } from '../../shared/types';

export const voterLabel = (v: { name: string; guest: boolean }) => (v.guest ? `${v.name} (invité)` : v.name);

export function asMemeResult(m: ShownMeme): MemeResult {
  return {
    authorId: m.authorName,
    recipe: { photoId: m.photoId, layers: m.layers },
    imposedBy: m.imposedBy,
    votes: Object.fromEntries(m.votes.map((v) => [voterLabel(v), v.note])),
    score: m.score,
    legendary: m.legendary,
  };
}

/** Les noms sont déjà en clair. */
export const sameName = (name: string) => name;

export function dateLabel(at: number): string {
  return new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
