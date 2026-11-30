import { expect, test } from 'vitest';
import { arrowTarget } from '../../src/ui/menukeys.ts';

// Faux boutons : seule la structure compte (parent, rangée de cartes ou non).
interface Fake { id: string; parentElement: FakeParent }
interface FakeParent { classList: { contains: (c: string) => boolean }; children: Fake[] }
function group(isRow: boolean, ids: string[]): Fake[] {
  const p: FakeParent = { classList: { contains: c => isRow && c === 'row' }, children: [] };
  for (const id of ids) p.children.push({ id, parentElement: p });
  return p.children;
}
// Grille de départ : 3 circuits, 3 machines, 4 réglages, DÉMARRER
const list = [...group(true, ['t0', 't1', 't2']), ...group(true, ['c0', 'c1', 'c2']), ...group(false, ['music', 'sfx', 'shake', 'back']), ...group(false, ['start'])];
const at = (id: string) => list.find(b => b.id === id) as unknown as Element;
const go = (from: string, key: string) => (arrowTarget(list as unknown as Element[], at(from), key) as unknown as Fake).id;

test('← → restent dans la rangée de cartes', () => {
  expect(go('t0', 'ArrowRight')).toBe('t1');
  expect(go('t2', 'ArrowRight')).toBe('t2');
  expect(go('c0', 'ArrowLeft')).toBe('c0');
  expect(go('c1', 'ArrowLeft')).toBe('c0');
});

test('↑ ↓ gardent la colonne entre deux rangées de cartes', () => {
  expect(go('t2', 'ArrowDown')).toBe('c2');
  expect(go('c1', 'ArrowUp')).toBe('t1');
});

test('↓ sous la dernière rangée : premier bouton suivant ; ↑ au-dessus : dernier bouton avant', () => {
  expect(go('c2', 'ArrowDown')).toBe('music');
  expect(go('t1', 'ArrowUp')).toBe('t1'); // rien avant : on reste
});

test('hors des cartes : ordre de la page, sans faire le tour', () => {
  expect(go('music', 'ArrowDown')).toBe('sfx');
  expect(go('music', 'ArrowUp')).toBe('c2');
  expect(go('back', 'ArrowRight')).toBe('start');
  expect(go('start', 'ArrowDown')).toBe('start');
});

test('sans bouton courant connu : rien', () => {
  expect(arrowTarget([], null, 'ArrowDown')).toBeNull();
  expect(arrowTarget(list as unknown as Element[], null, 'ArrowDown')).toBeNull();
});
