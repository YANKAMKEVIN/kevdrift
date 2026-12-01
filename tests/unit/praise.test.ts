import { describe, expect, test } from 'vitest';
import { FAIL_TITLE, isFail, nextReward, PODIUM_TITLE, performanceLine, placeLabel, resultTitle, WIN_TITLES, type RaceSummary } from '../../src/coach/praise.ts';

const run = (o: Partial<RaceSummary> = {}): RaceSummary => ({
  rank: 1, total: 140.9, laps: [48.87, 46.17, 45.87], track: 0, record: { race: false, lap: false }, bestRace: null, ...o,
});

describe('praise : titres', () => {
  test('6 à 8 titres de victoire, tous différents', () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_TITLES).size).toBe(WIN_TITLES.length);
  });
  test('les victoires ne répètent pas toujours le même titre, une même course garde le sien', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 40; k++) seen.add(resultTitle(run({ total: 130 + k * 0.37 })));
    expect(seen.size).toBeGreaterThanOrEqual(6);
    expect(resultTitle(run())).toBe(resultTitle(run()));
    for (const t of seen) expect(WIN_TITLES).toContain(t);
  });
  test('podium et échec ont leur titre', () => {
    expect(resultTitle(run({ rank: 2 }))).toBe(PODIUM_TITLE);
    expect(resultTitle(run({ rank: 3 }))).toBe(PODIUM_TITLE);
    expect(resultTitle(run({ rank: 4 }))).toBe(FAIL_TITLE);
    expect(isFail(run({ rank: 3 }))).toBe(false);
    expect(isFail(run({ rank: 8 }))).toBe(true);
    expect([1, 2, 8].map(placeLabel)).toEqual(['1er', '2e', '8e']);
  });
});

describe('praise : la phrase nomme la performance', () => {
  test('victoire : temps total et tour le plus rapide', () => {
    expect(performanceLine(run())).toBe('En tête après 3 tours en 2:20.90, ton tour le plus rapide au 3e passage (0:45.87).');
    expect(performanceLine(run({ laps: [44, 46, 47] }))).toContain('au 1er passage (0:44.00)');
  });
  test('podium : la place et l\'écart à la victoire', () => {
    expect(performanceLine(run({ rank: 3 }))).toBe('3e en 2:20.90 : 2 places de la victoire.');
    expect(performanceLine(run({ rank: 2 }))).toContain('1 place de la victoire');
  });
  test('échec : court, dit pourquoi et comment faire mieux', () => {
    const l = performanceLine(run({ rank: 6 }));
    expect(l).toContain('Hors du podium');
    expect(l).toContain('3 premiers');
    expect(l).toContain('turbo');
    expect(l.length).toBeLessThan(120);
  });
});

describe('praise : la prochaine récompense', () => {
  test('victoire : le circuit suivant et sa difficulté', () => {
    expect(nextReward(run())).toBe('Prochain circuit : Dunes de Chrome (moyen).');
    expect(nextReward(run({ track: 1 }))).toBe('Prochain circuit : Anneau Orbital (difficile).');
    expect(nextReward(run({ track: 2 }))).toContain('Tous les circuits');
  });
  test('sinon : les places qui manquent, et l\'écart au record s\'il existe', () => {
    expect(nextReward(run({ rank: 5 }))).toBe('Encore 2 places pour le podium.');
    expect(nextReward(run({ rank: 4, bestRace: 139.38 }))).toBe('Encore 1 place pour le podium. Ton record est à 1,52 s.');
    expect(nextReward(run({ rank: 2 }))).toBe('Encore 1 place pour la victoire.');
    expect(nextReward(run({ rank: 2, record: { race: true, lap: false }, bestRace: 140.9 }))).toBe('Encore 1 place pour la victoire.');
  });
});
