import { expect, test } from 'vitest';
import { InputLatch } from '../../src/latch.ts';
import { emptyInput } from '../../src/sim/race.ts';

test('appui maintenu : enfoncé tant que la touche est tenue, relâché dès le lâcher', () => {
  const inp = emptyInput();
  const l = new InputLatch(inp);
  l.press('left');
  l.afterStep();
  expect(inp.left).toBe(true);
  l.release('left');
  expect(inp.left).toBe(false);
});

test('appui plus bref qu\'un pas : vu par exactement un pas, puis relâché', () => {
  const inp = emptyInput();
  const l = new InputLatch(inp);
  l.press('drift');
  l.release('drift');
  expect(inp.drift).toBe(true); // le prochain pas le verra
  l.afterStep();
  expect(inp.drift).toBe(false);
});

test('rappuyer avant le pas annule le relâchement en attente', () => {
  const inp = emptyInput();
  const l = new InputLatch(inp);
  l.press('right');
  l.release('right');
  l.press('right');
  l.afterStep();
  expect(inp.right).toBe(true);
  l.afterStep();
  expect(inp.right).toBe(true);
});

test('lâcher une touche jamais enfoncée ne fait rien ; clear relâche tout', () => {
  const inp = emptyInput();
  const l = new InputLatch(inp);
  l.release('up');
  expect(inp.up).toBe(false);
  l.press('up');
  l.press('down');
  l.release('down');
  l.clear();
  expect(inp).toEqual(emptyInput());
  l.afterStep();
  expect(inp).toEqual(emptyInput());
});

test('les touches sont indépendantes', () => {
  const inp = emptyInput();
  const l = new InputLatch(inp);
  l.press('up');
  l.afterStep();
  l.press('left');
  l.release('left');
  l.release('up');
  expect(inp.up).toBe(false);
  expect(inp.left).toBe(true);
  l.afterStep();
  expect(inp.left).toBe(false);
});
