/**
 * Main fantôme de la première course : elle désigne ◀ ou ▶ (← ou → au clavier) selon le prochain
 * virage, la cible est éclairée et le reste assombri. Au premier coup de volant, elle s'efface et
 * le drapeau `guided` de la sauvegarde l'empêche de revenir. Aucun toucher n'est pris : tout passe
 * « à travers » (pointer-events: none). Appelé à chaque image : n'écrit dans le DOM que ce qui change.
 */
import { profile, race } from '../app.ts';
import { guideStep, guideText, HAND_PATH, HAND_TIP, isFirstGesture, type GuideSide } from '../coach/guide.ts';
import { view } from '../render/view.ts';
import { $ } from './dom.ts';

/** Taille de la main à l'écran (px) ; la boîte du dessin fait 64 × 64. */
const HAND = 88;

let side: GuideSide | null = null;
let touch = false;
let lit: HTMLElement | null = null;

export function initCoach(): void {
  $('gHand').querySelector('path')?.setAttribute('d', HAND_PATH);
  addEventListener('resize', () => { if (side) place(side); });
}

/** Pose la main et la lumière sur la cible du côté demandé. */
function place(s: GuideSide): void {
  touch = view.touchMode;
  const t = guideText(s, touch);
  $('gTxt').textContent = t.before;
  $('gKey').textContent = t.key;
  const g = $('guide');
  g.hidden = false;
  g.classList.toggle('touch', touch);
  document.body.classList.add('guiding');
  lit?.classList.remove('lit');
  lit = touch ? $(s === 'left' ? 'tL' : 'tR') : $('gKey');
  lit.classList.add('lit');
  const r = lit.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  g.style.setProperty('--gx', `${Math.round(x)}px`);
  g.style.setProperty('--gy', `${Math.round(y)}px`);
  g.style.setProperty('--gr', `${Math.round(Math.max(r.width, r.height) / 2 + 10)}px`);
  // Main tournée vers le bas et penchée vers l'extérieur (le symbole du bouton reste visible) :
  // le bout du doigt (HAND_TIP) se pose sur le centre de la cible.
  const deg = s === 'left' ? 160 : 200;
  const a = (deg * Math.PI) / 180, k = HAND / 64;
  const vx = (HAND_TIP.x - 32) * k, vy = (HAND_TIP.y - 32) * k;
  const tx = vx * Math.cos(a) - vy * Math.sin(a), ty = vx * Math.sin(a) + vy * Math.cos(a);
  const hand = $('gHand');
  hand.style.left = `${Math.round(x - HAND / 2 - tx)}px`;
  hand.style.top = `${Math.round(y - HAND / 2 - ty)}px`;
  hand.style.setProperty('--rot', `${deg}deg`);
}

function hide(): void {
  side = null;
  $('guide').hidden = true;
  document.body.classList.remove('guiding');
  lit?.classList.remove('lit');
  lit = null;
}

/** Une image : montre, déplace ou efface la main. `steered` : le joueur a tourné pendant un pas de cette image. */
export function coach(steered: boolean): void {
  if (profile.guided && side === null) return;
  const s = guideStep(race, profile.guided);
  if (s && (steered || isFirstGesture(race.input))) {
    profile.markGuided();
    hide();
    return;
  }
  if (s === side && view.touchMode === touch) return;
  if (s) {
    side = s;
    place(s);
  } else hide();
}

/** Pour les tests de bout en bout : côté désigné, ou null. */
export const coachSide = (): GuideSide | null => side;
