import { describe, expect, it } from 'vitest';
import { serverDraftWins } from '../src/client/lib/draft-sync';

describe('Appli : brouillon du serveur ou brouillon affiché ?', () => {
  it('version plus récente écrite par un autre appareil : elle remplace le brouillon affiché', () => {
    expect(serverDraftWins(2, 3, 'tel', 'ordi')).toBe(true);
  });
  it('mes propres envois acceptés : je garde ce que j’affiche', () => {
    expect(serverDraftWins(2, 5, 'ordi', 'ordi')).toBe(false);
  });
  it('version déjà vue, ou ancienne appli sans appareil : rien ne change', () => {
    expect(serverDraftWins(3, 3, 'tel', 'ordi')).toBe(false);
    expect(serverDraftWins(1, 4, null, 'ordi')).toBe(false);
  });
});
