import { expect, test } from 'vitest';
import { FrameStats } from '../../src/perf.ts';

test('sans mesure : 0', () => {
  const s = new FrameStats(8);
  expect(s.quantile(0.95)).toBe(0);
  expect(s.count).toBe(0);
});

test('quantiles sur les mesures reçues', () => {
  const s = new FrameStats(100);
  for (let i = 1; i <= 100; i++) s.add(i);
  expect(s.quantile(0.5)).toBe(50);
  expect(s.quantile(0.95)).toBe(95);
  expect(s.quantile(1)).toBe(100);
  expect(s.quantile(0)).toBe(1);
});

test('anneau : seules les dernières images comptent', () => {
  const s = new FrameStats(4);
  for (const v of [100, 100, 100, 100, 1, 2, 3, 4]) s.add(v);
  expect(s.count).toBe(4);
  expect(s.quantile(1)).toBe(4);
  s.reset();
  expect(s.count).toBe(0);
  s.add(7);
  expect(s.quantile(0.95)).toBe(7);
});

test('le quantile ne dérange pas l\'ordre d\'arrivée', () => {
  const s = new FrameStats(3);
  s.add(9); s.add(1);
  expect(s.quantile(1)).toBe(9);
  s.add(5); s.add(2); // 9 sort de l'anneau
  expect(s.quantile(1)).toBe(5);
});
