/**
 * Les 11 scénarios de test du cahier initial, rejoués de bout en bout sur le moteur.
 * Chaque règle a aussi ses tests détaillés dans les autres fichiers ; ici on vérifie que les
 * situations réelles se déroulent correctement d'un bout à l'autre.
 *
 * Partie serveur (vérifiée à la main, voir docs/PROCHAINES-ETAPES.md) : scénario 3 (une seule
 * partie à la fois côté serveur) et 5 (retour au bon écran par le jeton de l'appareil).
 */
import { describe, expect, it } from 'vitest';
import { MEMBER_NAMES } from '../src/shared/config';
import { addPlayer, createGame, currentRound, dispatch, setConnection, setLibrary, startBlockers, tick } from '../src/shared/engine';
import { frac } from '../src/shared/fraction';
import { buildGameRecord } from '../src/shared/record';
import { buildProfile } from '../src/shared/stats';
import type { GameState } from '../src/shared/types';
import { viewFor } from '../src/shared/view';
import { act, expectOk, ids, layer, library, lobby, nextRound, playRound, skipPrevote, started, submitAll, T0, voteAll } from './helpers';

function playGame(s: GameState, note: (voter: string, author: string) => number | null) {
  for (let r = 0; r < 3; r++) {
    playRound(s, note);
    nextRound(s);
  }
}

const fautoOp = (s: GameState, id: string, op: object) => act(s, id, { type: 'gadget', gadget: 'fauto', ...op } as never);

describe('Scénario 1 : une partie à 3 joueurs', () => {
  it('3 manches, 9 memes notés, classement et badges', () => {
    const s = started(3);
    expect(s.phase).toBe('creation');
    // Chaque auteur reçoit une note fixe : m0 20, m1 12, m2 8.
    const notes: Record<string, number> = { m0: 20, m1: 12, m2: 8 };
    playGame(s, (_v, author) => notes[author]!);
    expect(s.phase).toBe('final');
    expect(s.rounds).toHaveLength(3);
    expect(s.rounds.flatMap((r) => r.results!.memes)).toHaveLength(9);
    const standings = s.final!.standings;
    expect(standings.map((x) => [x.playerId, x.rank])).toEqual([
      ['m0', 1],
      ['m1', 2],
      ['m2', 3],
    ]);
    expect(standings[0]!.total).toEqual(frac(60));
    expect(s.final!.badges).toEqual({ goofy: ['m0'], broke: ['m2'], shame: expect.any(Array) });
    expect(buildGameRecord(s, T0, T0 + 1)!.memes).toHaveLength(9);
  });
});

describe('Scénario 2 : une partie à 7 joueurs', () => {
  it('4 membres + 3 invités : 21 memes, 2 Fauto, aucune photo en double dans une manche', () => {
    const s = started(4, 3);
    expect(s.players).toHaveLength(7);
    for (let r = 0; r < 3; r++) {
      const round = currentRound(s);
      const photos = Object.values(round.assignments).map((a) => a.photoId);
      expect(new Set(photos).size).toBe(7);
      playRound(s, () => 14);
      if (r === 0) expect(Object.keys(s.gadgets.fauto.holders)).toHaveLength(2);
      nextRound(s);
    }
    expect(s.phase).toBe('final');
    expect(s.rounds.flatMap((r) => r.results!.memes)).toHaveLength(21);
    // Tout le monde a 14 partout : 7 premiers ex æquo.
    expect(s.final!.standings.every((x) => x.rank === 1)).toBe(true);
  });

  it('un 8e joueur est refusé, et jamais plus d’invités que de membres', () => {
    const s = lobby(4, 3);
    expect(addPlayer(s, { id: 'x', kind: 'member', member: MEMBER_NAMES[5]! }, T0)).toEqual({ ok: false, error: 'room_full' });
    const t = lobby(3, 2);
    expect(addPlayer(t, { id: 'g9', kind: 'guest', name: 'Encore' }, T0).ok).toBe(false);
  });
});

describe('Scénario 3 : deux parties simultanées', () => {
  it('deux salons ne partagent rien (chaque partie a son propre état)', () => {
    const a = started(3);
    const b = createGame({ code: 'ZZZZZ', now: T0, seed: 7 });
    for (let i = 0; i < 3; i++) expectOk(addPlayer(b, { id: `m${i}`, kind: 'member', member: MEMBER_NAMES[i]! }, T0));
    setLibrary(b, library(50, 5));
    expectOk(act(a, 'm1', { type: 'submit', layers: [layer('seulement dans A')] }));
    expect(b.phase).toBe('lobby');
    expect(b.rounds).toHaveLength(0);
    expect(currentRound(a).submitted.m1).toBe(true);
  });
  // Depuis le lot 3.1, le serveur n'autorise qu'une partie à la fois : « Créer » renvoie la
  // partie en cours (vérifié en local sur /api/rooms).
});

describe('Scénario 4 : un joueur qui se déconnecte', () => {
  it('pendant la création : la manche n’attend pas 90 s, son image part seule après 15 s', () => {
    const s = started(3);
    const t = s.phaseStartedAt + 1000;
    expectOk(setConnection(s, 'm2', false, t));
    for (const id of ['m0', 'm1']) expectOk(act(s, id, { type: 'submit', layers: [layer(id)] }, t));
    expect(s.phase).toBe('creation');
    tick(s, t + s.config.creationGraceMs);
    expect(s.phase).toBe('prevote');
    expect(currentRound(s).memes.m2!.layers).toEqual([]);
  });

  it('pendant le vote : il passe « absent », sa note manquante ne change pas le score', () => {
    const s = started(3);
    submitAll(s);
    expectOk(setConnection(s, 'm2', false, s.phaseStartedAt));
    expect(viewFor(s, 'm0', s.phaseStartedAt).players.find((p) => p.id === 'm2')!.absent).toBe(true);
    voteAll(s, (voter) => (voter === 'm2' ? null : 18));
    const m0 = s.rounds[0]!.results!.memes.find((m) => m.authorId === 'm0')!;
    expect(m0.votes).toEqual({ m1: 18 });
    expect(m0.score).toEqual(frac(18));
  });

  it('l’organisateur déconnecté passe la main au plus ancien membre connecté', () => {
    const s = started(3, 1);
    expect(s.hostId).toBe('m0');
    expectOk(setConnection(s, 'm0', false, s.phaseStartedAt));
    expect(s.hostId).toBe('m1');
  });

  it('partie vidée (moins de 2 connectés pendant 60 s) : arrêtée, non enregistrée', () => {
    const s = started(3);
    const t = s.phaseStartedAt;
    for (const id of ['m1', 'm2']) setConnection(s, id, false, t);
    tick(s, t + s.config.abandonAfterMs - 1);
    expect(s.phase).toBe('creation');
    tick(s, t + s.config.abandonAfterMs);
    expect(s.phase).toBe('aborted');
    expect(buildGameRecord(s, 0, 1)).toBeNull();
  });
});

describe('Scénario 5 : un joueur qui revient dans la partie', () => {
  it('retrouve la bonne phase, le bon chrono et son brouillon', () => {
    const s = started(3);
    const t = s.phaseStartedAt + 2000;
    expectOk(act(s, 'm1', { type: 'draft', layers: [layer('pas fini')] }, t));
    expectOk(setConnection(s, 'm1', false, t));
    expectOk(setConnection(s, 'm1', true, t + 8000));
    const v = viewFor(s, 'm1', t + 8000);
    expect(v.phase).toBe('creation');
    expect(v.deadline).toBe(s.phaseStartedAt + s.config.creationMs);
    expect(v.creation!.draft![0]!.text).toBe('pas fini');
    expect(v.players.find((p) => p.id === 'm1')!.absent).toBe(false);
  });

  it('revenu pendant le vote : il peut noter le meme affiché ; un inconnu ne peut pas entrer', () => {
    const s = started(3);
    submitAll(s);
    setConnection(s, 'm2', false, s.phaseStartedAt);
    setConnection(s, 'm2', true, s.phaseStartedAt + 3000);
    const v = viewFor(s, 'm2', s.phaseStartedAt + 3000);
    expect(v.phase).toBe('vote');
    if (!v.vote!.isMine) expectOk(act(s, 'm2', { type: 'vote', index: v.vote!.index, note: 15 }));
    expect(addPlayer(s, { id: 'nouveau', kind: 'member', member: MEMBER_NAMES[6]! }, T0)).toEqual({ ok: false, error: 'game_started' });
  });
});

describe('Scénario 6 : un joueur qui tente de voter pour lui-même', () => {
  it('refusé, et l’écran lui dit « c’est le tien »', () => {
    const s = started(3);
    submitAll(s);
    const author = currentRound(s).voteOrder[0]!;
    expect(viewFor(s, author, s.phaseStartedAt).vote!.isMine).toBe(true);
    expect(act(s, author, { type: 'vote', index: 0, note: 22 })).toEqual({ ok: false, error: 'own_meme' });
    expect(act(s, author, { type: 'voteDraft', index: 0, note: 22 })).toEqual({ ok: false, error: 'own_meme' });
    // Pas de contournement par un ancien index ou un futur meme.
    expect(act(s, author, { type: 'vote', index: 1, note: 22 }).ok).toBe(false);
    voteAll(s, () => 10);
    const mine = s.rounds[0]!.results!.memes.find((m) => m.authorId === author)!;
    expect(Object.keys(mine.votes)).not.toContain(author);
  });
});

describe('Scénario 7 : un joueur qui ne termine pas son meme', () => {
  it('à la fin du chrono, son brouillon part tel quel ; sans brouillon, l’image seule', () => {
    const s = started(3);
    expectOk(act(s, 'm0', { type: 'submit', layers: [layer('fini')] }));
    expectOk(act(s, 'm1', { type: 'draft', layers: [layer('à moitié')] }));
    // m2 n'écrit rien.
    tick(s, s.deadline!);
    expect(s.phase).toBe('prevote');
    const memes = currentRound(s).memes;
    expect(memes.m1!.layers[0]!.text).toBe('à moitié');
    expect(memes.m2!.layers).toEqual([]);
    skipPrevote(s);
    voteAll(s, () => 12);
    // Notés normalement.
    expect(s.rounds[0]!.results!.memes.find((m) => m.authorId === 'm2')!.score).toEqual(frac(12));
  });
});

describe('Scénario 8 : une bibliothèque contenant peu de photos', () => {
  it('moins de 2 Iconiques par joueur : lancement impossible', () => {
    const s = lobby(3, 0, { iconic: 5 });
    expect(startBlockers(s)).toContain('not_enough_photos');
    expect(dispatch(s, 'm0', { type: 'start' }, T0).ok).toBe(false);
  });

  it('juste assez (2 par joueur) : la partie va au bout, jamais deux fois la même photo dans une manche', () => {
    const s = started(3, 0, { iconic: 6, fauto: 0 });
    for (let r = 0; r < 3; r++) {
      const photos = Object.values(currentRound(s).assignments).map((a) => a.photoId);
      expect(new Set(photos).size).toBe(3);
      playRound(s, () => 11);
      nextRound(s);
    }
    expect(s.phase).toBe('final');
  });

  it('bibliothèque Fauto vide : gadget grisé, la partie continue', () => {
    const s = started(3, 0, { fauto: 0 });
    playRound(s, () => 11);
    expect(viewFor(s, 'm0', s.phaseStartedAt).fauto.libraryEmpty).toBe(true);
    nextRound(s);
    expect(s.phase).toBe('creation');
  });
});

describe('Scénario 9 : une bibliothèque contenant plusieurs centaines de photos', () => {
  it('600 photos, 7 joueurs : 21 photos différentes, jamais jouées d’abord, et c’est rapide', () => {
    const begin = performance.now();
    const s = lobby(7, 0);
    // 300 photos déjà jouées (récemment), 300 jamais jouées.
    setLibrary(s, library(600, 300, (i) => (i < 300 ? T0 - i * 1000 : null)));
    expectOk(dispatch(s, 'm0', { type: 'start' }, T0));
    const seen: string[] = [];
    for (let r = 0; r < 3; r++) {
      seen.push(...Object.values(currentRound(s).assignments).map((a) => a.photoId));
      playRound(s, () => 11);
      nextRound(s);
    }
    expect(s.phase).toBe('final');
    expect(new Set(seen).size).toBe(21);
    expect(seen.every((id) => Number(id.slice(1)) >= 300)).toBe(true);
    expect(performance.now() - begin).toBeLessThan(1000);
  });
});

describe('Scénario 10 : l’utilisation d’une Fauto entre deux manches', () => {
  it('envoyée pendant les résultats de la manche 1 : photo imposée en manche 2, révélée aux résultats', () => {
    const s = started(3);
    playRound(s, () => 10);
    const from = Object.keys(s.gadgets.fauto.holders)[0]!;
    const target = ids(s).find((id) => id !== from)!;
    expectOk(fautoOp(s, from, { op: 'activate' }));
    expectOk(fautoOp(s, from, { op: 'spin' }));
    const photo = s.gadgets.fauto.holders[from]!.offer[0]!;
    expectOk(fautoOp(s, from, { op: 'send', photoId: photo, targetId: target }));
    nextRound(s);
    expect(s.round).toBe(2);
    const assignment = currentRound(s).assignments[target]!;
    expect(assignment).toMatchObject({ photoId: photo, category: 'fauto', imposedBy: from });
    expect(act(s, target, { type: 'reroll' })).toEqual({ ok: false, error: 'reroll_imposed' });
    // Pendant la création, les autres ne savent pas qui a visé qui.
    expect(JSON.stringify(viewFor(s, ids(s).find((id) => id !== from && id !== target)!, s.phaseStartedAt))).not.toContain(photo);
    playRound(s, () => 10);
    const meme = s.rounds[1]!.results!.memes.find((m) => m.authorId === target)!;
    expect(meme.imposedBy).toBe(from);
    // Une seule utilisation par partie.
    expect(fautoOp(s, from, { op: 'activate' }).ok).toBe(false);
  });
});

describe('Scénario 11 : la fin d’une partie et le classement général', () => {
  it('totaux exacts, places partagées, badges, puis profils mis à jour', () => {
    const s = started(3);
    // m0 reçoit 22, m1 et m2 15 : m0 premier, m1 et m2 deuxièmes ex æquo.
    playGame(s, (_v, author) => (author === 'm0' ? 22 : 15));
    const final = s.final!;
    expect(final.standings.map((x) => [x.playerId, x.rank, x.total])).toEqual([
      ['m0', 1, frac(66)],
      ['m1', 2, frac(45)],
      ['m2', 2, frac(45)],
    ]);
    expect(final.badges.goofy).toEqual(['m0']);
    expect(final.badges.broke.sort()).toEqual(['m1', 'm2']);
    // m0 donne 15 partout (le plus radin) ; m1 et m2 donnent 22 et 15.
    expect(final.badges.shame).toEqual(['m0']);
    const rec = buildGameRecord(s, T0, T0 + 600_000)!;
    const trystan = buildProfile('Trystan', [rec]);
    expect(trystan).toMatchObject({ games: 1, wins: 1, twentyTwoReceived: 6 });
    expect(trystan.legendary).toHaveLength(3);
    // Revanche : retour au salon avec les mêmes joueurs.
    expectOk(act(s, 'm0', { type: 'rematch' }));
    expect(s.phase).toBe('lobby');
    expect(ids(s)).toEqual(['m0', 'm1', 'm2']);
  });
});
