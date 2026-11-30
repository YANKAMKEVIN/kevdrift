// Qualité automatique de l'appli Android : paliers de résolution, puis route dessinée moins loin.
import { afterEach, describe, expect, test } from 'vitest';
import { CAPS, lite, LITE_DRAW, nextCap, quality, SLOW_MS, trackFrame } from '../../src/render/quality.ts';
import { cappedDpr, layout, view } from '../../src/render/view.ts';

afterEach(() => {
  quality.auto = false;
  quality.sum = 0;
  quality.n = 0;
  view.cap = CAPS[0];
});

describe('qualité automatique (appli Android)', () => {
  test('baisse la résolution par paliers quand les images sont lentes, jamais sous 0,5', () => {
    expect(nextCap(SLOW_MS + 10, 1.5)).toBe(1);
    expect(nextCap(SLOW_MS + 10, 1)).toBe(0.75);
    expect(nextCap(SLOW_MS + 10, 0.75)).toBe(0.5);
    expect(nextCap(SLOW_MS + 10, 0.5)).toBe(0.5);
    expect(nextCap(16.7, 1.5)).toBe(1.5);
  });
  test('coupée dans le navigateur : rien ne change', () => {
    for (let i = 0; i < 300; i++) expect(trackFrame(100, 1.5)).toBeNull();
  });
  test('mesure ~2 s avant de décider, puis repart de zéro', () => {
    quality.auto = true;
    let cap: number | null = null;
    for (let i = 0; i < 10 && cap === null; i++) cap = trackFrame(333, 1.5);
    expect(cap).toBe(1);
    expect(quality.n).toBe(0);
    for (let i = 0; i < 120; i++) expect(trackFrame(16.7, 1)).toBeNull();
  });
  test('ignore les écarts aberrants (retour de veille)', () => {
    quality.auto = true;
    expect(trackFrame(5000, 1.5)).toBeNull();
    expect(quality.n).toBe(0);
  });
  test('le plafond s\'applique à la toile, et les paliers légers dessinent la route moins loin', () => {
    expect(cappedDpr(2.625, 412, 915, 0.75)).toBe(0.75);
    view.cap = 0.75;
    layout(412, 915, 2.625);
    expect(view.DPR).toBe(0.75);
    expect(lite(view.cap)).toBe(true);
    expect(view.DRAW).toBe(LITE_DRAW);
    expect(lite(0.5)).toBe(true);
    expect(lite(1)).toBe(false);
    view.cap = 1.5;
    layout(412, 915, 2.625);
    expect(view.DRAW).toBe(200);
  });
});
