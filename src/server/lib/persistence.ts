/**
 * Tri de ce qui change dans une partie, pour décider quand l'écrire en base (SQLite du Durable
 * Object) et pour compter les écritures par catégorie. Pur : testé dans tests/persistence.test.ts.
 *
 * - « Essentiel » : tout ce qui fait la partie (phase, joueurs, connexions, memes validés, votes,
 *   Fauto…). Écrit immédiatement.
 * - « Brouillons » : textes en cours d'écriture et notes du curseur pas encore validées. Écrits au
 *   plus tard FLUSH_DRAFTS_MS après réception (voir GameRoom).
 * - Signes de vie (`lastSeenAt`) : recalculés à partir des connexions ouvertes, jamais une raison
 *   d'écrire à eux seuls (ils partent avec la prochaine écriture).
 */
import type { GameState } from '../../shared/types';

/** Délai maximal entre la réception d'un brouillon et son écriture en base. */
export const FLUSH_DRAFTS_MS = 3_000;

/** Catégories du compteur d'écritures (lignes SQLite écrites ; alarmes : 1 par programmation). */
export type WriteKind = 'draft' | 'phase' | 'presence' | 'alarm' | 'other';
export const WRITE_KINDS: readonly WriteKind[] = ['draft', 'phase', 'presence', 'alarm', 'other'];
export type WriteCounts = Record<WriteKind, number>;
export const emptyCounts = (): WriteCounts => ({ draft: 0, phase: 0, presence: 0, alarm: 0, other: 0 });

const VOLATILE_KEYS = new Set(['lastSeenAt', 'drafts', 'voteDrafts', 'draftRevs', 'voteDraftRevs']);

export interface Snapshot {
  /** État complet, tel qu'il est écrit en base. */
  full: string;
  /** Partie essentielle (sans brouillons ni signes de vie). */
  core: string;
  /** Brouillons de texte et notes du curseur (avec leurs versions). */
  drafts: string;
  /** Phase et manche, pour reconnaître un changement de phase. */
  phase: string;
}

export function snapshot(state: GameState): Snapshot {
  return {
    full: JSON.stringify(state),
    core: JSON.stringify(state, (key, value) => (VOLATILE_KEYS.has(key) ? undefined : value)),
    drafts: JSON.stringify(state.rounds.map((r) => [r.drafts, r.voteDrafts, r.draftRevs, r.voteDraftRevs])),
    phase: `${state.phase}:${state.round}`,
  };
}

export type Change = 'none' | 'heartbeat' | 'drafts' | 'core';

/** Ce qui a changé depuis la dernière écriture. */
export function changeBetween(saved: Snapshot | null, now: Snapshot): Change {
  if (!saved) return 'core';
  if (saved.core !== now.core) return 'core';
  if (saved.drafts !== now.drafts) return 'drafts';
  if (saved.full !== now.full) return 'heartbeat';
  return 'none';
}

/** Catégorie d'une écriture de l'état, pour le compteur. */
export function kindOf(saved: Snapshot | null, now: Snapshot, change: Change, presenceEvent: boolean): WriteKind {
  if (change === 'drafts') return 'draft';
  if (change === 'heartbeat') return 'presence';
  if (!saved || saved.phase !== now.phase) return 'phase';
  return presenceEvent ? 'presence' : 'other';
}
