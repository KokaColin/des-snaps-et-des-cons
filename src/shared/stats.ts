/**
 * Profils des membres et galerie légendaire, calculés à partir des parties enregistrées
 * (`record.ts`). Pur : aucune base, aucune horloge. Seules les parties terminées sont enregistrées,
 * donc seules elles comptent.
 *
 * XP (sans effet sur le jeu), par partie terminée :
 * - +10 pour la partie ;
 * - +1 par point reçu (total de la partie, arrondi à l'entier inférieur) ;
 * - +5 par note de 22 reçue ;
 * - +30 pour une victoire (1re place, partagée comprise) ;
 * - +50 par meme légendaire.
 *
 * Niveaux : on démarre au niveau 1 ; passer du niveau N−1 au niveau N demande 100 × N XP
 * (niveau 2 à 200 XP, niveau 3 à 500, niveau 4 à 900…).
 */
import { MEMBER_NAMES, type MemberName } from './config';
import { add, compare, frac, ZERO, type Fraction } from './fraction';
import type { TextLayer } from './meme';
import type { GameRecord, RecordedMeme } from './record';

export const XP = { game: 10, point: 1, twentyTwo: 5, win: 30, legendary: 50 } as const;
export const BEST_MEMES = 6;

export interface StoredVote {
  name: string;
  guest: boolean;
  note: number;
}

/** Meme tel qu'on le montre hors partie (profil, galerie) : noms en clair, pas d'identifiants. */
export interface ShownMeme {
  gameCode: string;
  endedAt: number;
  round: number;
  authorName: string;
  authorMember: MemberName | null;
  photoId: string;
  layers: TextLayer[];
  votes: StoredVote[];
  score: Fraction;
  legendary: boolean;
  imposedBy: string | null;
}

export interface LevelInfo {
  level: number;
  /** XP gagnée depuis le début du niveau en cours. */
  current: number;
  /** XP à gagner dans ce niveau pour passer au suivant. */
  needed: number;
}

export interface ProfileSummary {
  member: MemberName;
  games: number;
  wins: number;
  xp: number;
  level: LevelInfo;
}

export interface MemberProfile extends ProfileSummary {
  /** Moyenne des scores de ses memes, null s'il n'a jamais joué. */
  averageReceived: Fraction | null;
  twentyTwoReceived: number;
  twentyTwoGiven: number;
  badges: { goofy: number; broke: number; shame: number };
  legendary: ShownMeme[];
  best: ShownMeme[];
}

export function levelFor(xp: number): LevelInfo {
  let level = 1;
  let start = 0;
  while (xp >= start + 100 * (level + 1)) {
    start += 100 * (level + 1);
    level += 1;
  }
  return { level, current: xp - start, needed: 100 * (level + 1) };
}

function floorOf(f: Fraction): number {
  return Math.floor(f.n / f.d);
}

/** Memes d'une partie avec les noms des votants (mention invité comprise). */
export function shownMemes(record: GameRecord): ShownMeme[] {
  const byId = new Map(record.players.map((p) => [p.id, p]));
  return record.memes.map((m: RecordedMeme) => {
    const author = byId.get(m.authorId);
    return {
      gameCode: record.code,
      endedAt: record.endedAt,
      round: m.round,
      authorName: author?.name ?? '?',
      authorMember: author?.member ?? null,
      photoId: m.photoId,
      layers: m.layers,
      votes: Object.entries(m.votes)
        .map(([id, note]) => ({ name: byId.get(id)?.name ?? '?', guest: byId.get(id)?.kind === 'guest', note }))
        .sort((a, b) => b.note - a.note || a.name.localeCompare(b.name)),
      score: m.score,
      legendary: m.legendary,
      imposedBy: m.imposedBy ? (byId.get(m.imposedBy)?.name ?? null) : null,
    };
  });
}

/** XP gagnée par un membre dans une partie (0 s'il n'y a pas joué). */
export function xpForGame(record: GameRecord, member: MemberName): number {
  const player = record.players.find((p) => p.member === member);
  if (!player) return 0;
  const mine = record.memes.filter((m) => m.authorId === player.id);
  const twentyTwos = mine.reduce((n, m) => n + Object.values(m.votes).filter((v) => v === 22).length, 0);
  const legendary = mine.filter((m) => m.legendary).length;
  return (
    XP.game +
    XP.point * floorOf(player.total) +
    XP.twentyTwo * twentyTwos +
    (player.rank === 1 ? XP.win : 0) +
    XP.legendary * legendary
  );
}

/** Classement d'affichage : meilleur score, puis le plus récent. */
function byScore(a: ShownMeme, b: ShownMeme): number {
  return compare(b.score, a.score) || b.endedAt - a.endedAt || a.round - b.round;
}

export function buildProfile(member: MemberName, records: GameRecord[]): MemberProfile {
  let games = 0;
  let wins = 0;
  let xp = 0;
  let twentyTwoReceived = 0;
  let twentyTwoGiven = 0;
  let scoreSum: Fraction = ZERO;
  let memeCount = 0;
  const badges = { goofy: 0, broke: 0, shame: 0 };
  const memes: ShownMeme[] = [];

  for (const record of records) {
    const player = record.players.find((p) => p.member === member);
    if (!player) continue;
    games += 1;
    if (player.rank === 1) wins += 1;
    xp += xpForGame(record, member);
    for (const b of player.badges) badges[b] += 1;
    for (const m of record.memes) {
      if (m.authorId === player.id) {
        twentyTwoReceived += Object.values(m.votes).filter((v) => v === 22).length;
        scoreSum = add(scoreSum, m.score);
        memeCount += 1;
      }
      if (m.votes[player.id] === 22) twentyTwoGiven += 1;
    }
    memes.push(...shownMemes(record).filter((m) => m.authorMember === member));
  }

  memes.sort(byScore);
  return {
    member,
    games,
    wins,
    xp,
    level: levelFor(xp),
    averageReceived: memeCount > 0 ? frac(scoreSum.n, scoreSum.d * memeCount) : null,
    twentyTwoReceived,
    twentyTwoGiven,
    badges,
    legendary: memes.filter((m) => m.legendary).sort((a, b) => b.endedAt - a.endedAt || a.round - b.round),
    best: memes.slice(0, BEST_MEMES),
  };
}

/** Résumé des 7 membres, dans l'ordre officiel des noms. */
export function profileSummaries(records: GameRecord[]): ProfileSummary[] {
  return MEMBER_NAMES.map((member) => {
    const { games, wins, xp, level } = buildProfile(member, records);
    return { member, games, wins, xp, level };
  });
}

/** Galerie légendaire : memes 100 % de 22, du plus récent au plus ancien. */
export function legendaryGallery(records: GameRecord[]): ShownMeme[] {
  return records
    .flatMap(shownMemes)
    .filter((m) => m.legendary)
    .sort((a, b) => b.endedAt - a.endedAt || a.round - b.round);
}
