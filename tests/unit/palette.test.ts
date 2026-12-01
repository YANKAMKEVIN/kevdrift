import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BOOSTC } from '../../src/sim/config.ts';
import { contrast, deltaE, hex, simulate, type Deficiency, type Rgb } from './support/vision.ts';

const css = readFileSync(new URL('../../src/style.css', import.meta.url), 'utf8');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]);
};
/** Couleur `top` posée avec l'opacité `a` sur `bottom`. */
const over = (top: Rgb, a: number, bottom: Rgb): Rgb => top.map((v, k) => Math.round(v * a + bottom[k] * (1 - a))) as Rgb;
const WHITE: Rgb = [255, 255, 255];
const NIGHT = hex('#05010f');
/** Panneau des menus (rgba(14,6,32,.82)) au pire : posé sur un ciel blanc. */
const PANEL_WORST = over([14, 6, 32], 0.82, WHITE);
/** Affiche de l'écran titre sous son voile (#05010f à 80 % au niveau de la consigne), au pire sur du blanc. */
const TITLE_WORST = over(NIGHT, 0.8, WHITE);

describe('palette : lisibilité (4,5:1 au moins, alpha composé)', () => {
  test('le bouton d\'action : texte blanc sur les deux bouts du dégradé', () => {
    expect(contrast(WHITE, token('act1'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(WHITE, token('act2'))).toBeGreaterThanOrEqual(4.5);
    expect(css).toMatch(/\.big\{color:#fff;text-shadow:[^;]+;background:linear-gradient\(90deg,var\(--act1\),var\(--act2\)\)/);
  });
  test('une seule couleur d\'action : le dégradé des boutons (l\'autre ne remplit que les barres de statistiques)', () => {
    const fills = css.match(/linear-gradient\(90deg,(?:[^()]|\([^)]*\))*\)/g) ?? [];
    expect(fills).toEqual(['linear-gradient(90deg,var(--act1),var(--act2))', 'linear-gradient(90deg,var(--cyan),var(--pink))']);
  });
  test('textes des menus sur le panneau, même devant un ciel très clair', () => {
    for (const fg of ['ink', 'mute', 'cyan', 'gold']) {
      expect(contrast(token(fg), PANEL_WORST), fg).toBeGreaterThanOrEqual(4.5);
    }
  });
  test('consigne et version de l\'écran titre sur l\'affiche voilée', () => {
    expect(contrast(token('mute'), TITLE_WORST)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('ink'), TITLE_WORST)).toBeGreaterThanOrEqual(4.5);
    expect(css).not.toMatch(/#ver\{[^}]*opacity:\.\d/);
  });
  test('le bouton principal ne clignote plus en opacité (son texte resterait illisible la moitié du temps)', () => {
    expect(css).not.toMatch(/@keyframes blink\{50%\{opacity/);
  });
});

describe('palette : daltonisme (ΔE ≥ 10)', () => {
  const kinds: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];
  test('les trois turbos (bleu, rose, or) restent distincts', () => {
    const lv = BOOSTC.slice(1).map(c => hex(c));
    for (const d of kinds) {
      for (let i = 0; i < lv.length; i++) for (let j = i + 1; j < lv.length; j++) {
        expect(deltaE(simulate(lv[i], d), simulate(lv[j], d)), `${BOOSTC[i + 1]} / ${BOOSTC[j + 1]} en ${d}`).toBeGreaterThanOrEqual(10);
      }
    }
  });
  test('jamais la couleur seule : chevrons du drift et coche du choix', () => {
    const hud = readFileSync(new URL('../../src/ui/hud.ts', import.meta.url), 'utf8');
    expect(hud).toContain("const LVL_MARKS = ['', '›', '››', '›››']");
    expect(css).toMatch(/\.card\.sel \.n::after\{content:'✓'/);
  });
});
