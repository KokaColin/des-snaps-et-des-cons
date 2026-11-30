import { describe, expect, it } from 'vitest';
import { heartbeat, setConnection } from '../src/shared/engine';
import { changeBetween, kindOf, snapshot } from '../src/server/lib/persistence';
import { act, expectOk, layer, started, submitAll } from './helpers';

describe('Persistance : quoi écrire, et quand', () => {
  it('rien de changé : aucune écriture', () => {
    const s = started(3);
    expect(changeBetween(snapshot(s), snapshot(s))).toBe('none');
  });

  it('un signe de vie seul ne justifie pas d’écriture', () => {
    const s = started(3);
    const saved = snapshot(s);
    heartbeat(s, 'm1', s.phaseStartedAt + 2000);
    expect(changeBetween(saved, snapshot(s))).toBe('heartbeat');
  });

  it('brouillon de texte : écriture différée (« drafts »)', () => {
    const s = started(3);
    const saved = snapshot(s);
    expectOk(act(s, 'm1', { type: 'draft', layers: [layer('en cours')] }));
    const now = snapshot(s);
    expect(changeBetween(saved, now)).toBe('drafts');
    expect(kindOf(saved, now, 'drafts', false)).toBe('draft');
  });

  it('note du curseur : écriture différée (« drafts »)', () => {
    const s = started(3);
    submitAll(s);
    const saved = snapshot(s);
    const author = s.rounds[0]!.voteOrder[0]!;
    const voter = ['m0', 'm1', 'm2'].find((id) => id !== author)!;
    expectOk(act(s, voter, { type: 'voteDraft', index: 0, note: 17 }));
    expect(changeBetween(saved, snapshot(s))).toBe('drafts');
  });

  it('actions définitives : écriture immédiate (« core »)', () => {
    const s = started(3);
    let saved = snapshot(s);
    expectOk(act(s, 'm1', { type: 'submit', layers: [layer('fini')] }));
    expect(changeBetween(saved, snapshot(s))).toBe('core');
    // Vote validé
    const t = started(3);
    submitAll(t);
    saved = snapshot(t);
    const author = t.rounds[0]!.voteOrder[0]!;
    const voter = ['m0', 'm1', 'm2'].find((id) => id !== author)!;
    expectOk(act(t, voter, { type: 'vote', index: 0, note: 12 }));
    expect(changeBetween(saved, snapshot(t))).toBe('core');
  });

  it('connexion ou déconnexion : écriture immédiate, comptée en présence', () => {
    const s = started(3);
    const saved = snapshot(s);
    setConnection(s, 'm2', false, s.phaseStartedAt + 1000);
    const now = snapshot(s);
    expect(changeBetween(saved, now)).toBe('core');
    expect(kindOf(saved, now, 'core', true)).toBe('presence');
  });

  it('changement de phase : compté à part', () => {
    const s = started(3);
    const saved = snapshot(s);
    for (const id of ['m0', 'm1', 'm2']) expectOk(act(s, id, { type: 'submit', layers: [] }));
    const now = snapshot(s);
    expect(kindOf(saved, now, changeBetween(saved, now), false)).toBe('phase');
  });

  it('brouillon puis validation dans la même fenêtre : l’écriture immédiate emporte aussi le brouillon', () => {
    const s = started(3);
    const saved = snapshot(s);
    expectOk(act(s, 'm1', { type: 'draft', layers: [layer('texte gardé')] }));
    expectOk(act(s, 'm2', { type: 'submit', layers: [layer('m2 fini')] }));
    const now = snapshot(s);
    expect(changeBetween(saved, now)).toBe('core');
    expect(now.full).toContain('texte gardé');
  });

  it('l’état écrit se recharge à l’identique (rien n’est perdu au redémarrage)', () => {
    const s = started(3);
    expectOk(act(s, 'm1', { type: 'draft', layers: [layer('brouillon')] }));
    heartbeat(s, 'm2', s.phaseStartedAt + 1500);
    expect(JSON.parse(snapshot(s).full)).toEqual(JSON.parse(JSON.stringify(s)));
  });
});
