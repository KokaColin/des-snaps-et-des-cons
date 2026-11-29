import { describe, expect, it } from 'vitest';
import { frac } from '../src/shared/fraction';
import { buildGameRecord, type GameRecord } from '../src/shared/record';
import { buildProfile, legendaryGallery, levelFor, profileSummaries, xpForGame } from '../src/shared/stats';
import { nextRound, playRound, started } from './helpers';

/** Partie complète à 3 membres (Trystan, Raffael, Maxe) + 1 invité. */
function recordOf(note: (voter: string, author: string) => number | null, endedAt = 1000): GameRecord {
  const s = started(3, 1);
  for (let r = 0; r < 3; r++) {
    playRound(s, note);
    nextRound(s);
  }
  return buildGameRecord(s, endedAt - 500, endedAt)!;
}

// Tout le monde met 22 à Trystan (m0), 10 aux autres.
const trystanWins = (_v: string, author: string) => (author === 'm0' ? 22 : 10);

describe('Niveaux', () => {
  it('niveau 1 au départ, puis 100 × N XP pour passer au niveau N', () => {
    expect(levelFor(0)).toEqual({ level: 1, current: 0, needed: 200 });
    expect(levelFor(199)).toEqual({ level: 1, current: 199, needed: 200 });
    expect(levelFor(200)).toEqual({ level: 2, current: 0, needed: 300 });
    expect(levelFor(499)).toEqual({ level: 2, current: 299, needed: 300 });
    expect(levelFor(500)).toEqual({ level: 3, current: 0, needed: 400 });
    expect(levelFor(900).level).toBe(4);
  });
});

describe('XP d’une partie', () => {
  it('partie + points + 22 reçus + victoire + légendaires', () => {
    const rec = recordOf(trystanWins);
    // Trystan : 10 + 66 points + 9 × 22 reçus (×5) + victoire 30 + 3 légendaires (×50)
    expect(xpForGame(rec, 'Trystan')).toBe(10 + 66 + 45 + 30 + 150);
    // Raffael : 10 + 30 points, pas de 22 reçu, pas de victoire
    expect(xpForGame(rec, 'Raffael')).toBe(40);
    // Absent de la partie : rien
    expect(xpForGame(rec, 'Tibaud')).toBe(0);
  });

  it('les points reçus sont arrondis à l’entier inférieur', () => {
    // Raffael reçoit 10, 11 et 11 : 32/3 par meme, 32 sur la partie.
    const rec = recordOf((voter, author) => (author === 'm1' ? (voter === 'm0' ? 10 : 11) : 5));
    const raffael = rec.players.find((p) => p.member === 'Raffael')!;
    expect(raffael.total).toEqual(frac(32));
    const rec2 = recordOf((voter, author) => (author === 'm1' ? (voter === 'm0' ? 10 : voter === 'm2' ? 11 : 12) : 22));
    // 11 par meme → 33 ; Raffael perd (les autres ont 22), aucun 22 reçu.
    expect(xpForGame(rec2, 'Raffael')).toBe(10 + 33);
  });

  it('victoire partagée : chacun prend son bonus', () => {
    const rec = recordOf(() => 15);
    expect(rec.players.every((p) => p.rank === 1)).toBe(true);
    expect(xpForGame(rec, 'Maxe')).toBe(10 + 45 + 30);
  });
});

describe('Profil d’un membre', () => {
  it('statistiques cumulées sur plusieurs parties', () => {
    const records = [recordOf(trystanWins, 1000), recordOf(() => 15, 2000)];
    const p = buildProfile('Trystan', records);
    expect(p.games).toBe(2);
    expect(p.wins).toBe(2);
    expect(p.twentyTwoReceived).toBe(9);
    expect(p.twentyTwoGiven).toBe(0);
    // 3 memes à 22 + 3 memes à 15 → moyenne 18,5
    expect(p.averageReceived).toEqual(frac(37, 2));
    expect(p.badges.goofy).toBe(2);
    expect(p.legendary).toHaveLength(3);
    expect(p.best).toHaveLength(6);
    expect(p.best[0]!.score).toEqual(frac(22));
    expect(p.xp).toBe(301 + (10 + 45 + 30));
    expect(p.level.level).toBe(2);

    const raffael = buildProfile('Raffael', records);
    expect(raffael.twentyTwoGiven).toBe(3);
    expect(raffael.legendary).toHaveLength(0);
  });

  it('les 6 meilleurs memes seulement, du meilleur au moins bon', () => {
    const records = [recordOf(trystanWins, 1000), recordOf(() => 15, 2000), recordOf(() => 20, 3000)];
    const best = buildProfile('Trystan', records).best;
    expect(best).toHaveLength(6);
    expect(best.map((m) => m.score.n / m.score.d)).toEqual([22, 22, 22, 20, 20, 20]);
  });

  it('membre qui n’a jamais joué : profil vide, niveau 1', () => {
    const p = buildProfile('Tibaud', [recordOf(trystanWins)]);
    expect(p).toMatchObject({ games: 0, wins: 0, xp: 0, averageReceived: null, best: [], legendary: [] });
    expect(p.level.level).toBe(1);
  });

  it('les noms des votants sont donnés en clair, invités signalés', () => {
    const meme = buildProfile('Trystan', [recordOf(trystanWins)]).legendary[0]!;
    expect(meme.votes).toHaveLength(3);
    expect(meme.votes.find((v) => v.guest)).toMatchObject({ name: 'Invité 0', note: 22 });
    expect(meme.authorName).toBe('Trystan');
  });

  it('résumé des 7 membres dans l’ordre officiel', () => {
    const list = profileSummaries([recordOf(trystanWins)]);
    expect(list).toHaveLength(7);
    expect(list[0]).toMatchObject({ member: 'Trystan', games: 1, wins: 1 });
    expect(list[6]!.games).toBe(0);
  });
});

describe('Galerie légendaire', () => {
  it('seulement les memes 100 % de 22, du plus récent au plus ancien', () => {
    const gallery = legendaryGallery([recordOf(trystanWins, 1000), recordOf(() => 15, 2000), recordOf(trystanWins, 3000)]);
    expect(gallery).toHaveLength(6);
    expect(gallery.every((m) => m.legendary && m.votes.every((v) => v.note === 22))).toBe(true);
    expect(gallery[0]!.endedAt).toBe(3000);
    expect(gallery.at(-1)!.endedAt).toBe(1000);
  });
});
