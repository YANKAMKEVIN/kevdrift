/** Clavier, boutons tactiles, perte de focus. */
import { race } from './app.ts';
import type { Input } from './sim/types.ts';
import { InputLatch } from './latch.ts';
import { initAudio } from './audio/core.ts';
import { resize } from './render/renderer.ts';
import { view } from './render/view.ts';
import { $ } from './ui/dom.ts';
import { arrowInMenu, focusedMenuButton, openScreen } from './ui/menukeys.ts';
import { goBack, goSelect, isShown, pause, resume, startRace, toggleSetting } from './ui/screens.ts';

const KEYS: Record<string, keyof Input> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift',
};

/** Appuis brefs gardés jusqu'au pas de simulation suivant (main.ts appelle latch.afterStep()). */
export const latch = new InputLatch(race.input);

function releaseAll(): void {
  latch.clear();
  document.querySelectorAll('.tb.dn').forEach(b => b.classList.remove('dn'));
}

const isActivate = (code: string): boolean => code === 'Enter' || code === 'NumpadEnter' || code === 'Space';

function onKeyDown(e: KeyboardEvent): void {
  // Entrée et Espace sur un bouton de menu : c'est le bouton qui agit (une touche tenue ne le répète pas)
  if (isActivate(e.code) && focusedMenuButton()) {
    if (e.repeat) e.preventDefault();
    return;
  }
  const menu = openScreen();
  if (menu && arrowInMenu(e.key)) e.preventDefault();
  const k = KEYS[e.code];
  if (k) {
    latch.press(k);
    e.preventDefault();
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (race.phase === 'race' || race.phase === 'countdown') pause();
    else if (race.phase === 'pause') resume();
    else if (e.code === 'Escape' && menu === 'sSelect') goBack();
  }
  if (e.code === 'KeyM') toggleSetting('music');
  if ((e.code === 'Enter' || e.code === 'Space') && race.phase === 'title') {
    e.preventDefault();
    // sur la grille de départ, Entrée lance la course (sauf si un bouton a le focus)
    if (isShown('sSelect')) {
      if (e.code === 'Enter' && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) startRace();
    } else if (isShown('sTitle')) goSelect();
  }
}

/** Consigne de l'écran titre pour un écran tactile. */
const TOUCH_HINT = '<b>◀ ▶</b> pour tourner · <b>DRIFT</b> dans les virages';

/** Passe en mode tactile au premier toucher : boutons à l'écran, accélération automatique. */
function enterTouchMode(): void {
  if (view.touchMode) return;
  view.touchMode = true;
  race.autoThrottle = true;
  document.body.classList.add('touch');
  resize();
  $('titleHint').innerHTML = TOUCH_HINT;
}

export function initInput(): void {
  // téléphone : la consigne tactile dès l'accueil, avant même le premier toucher
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) $('titleHint').innerHTML = TOUCH_HINT;
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', e => {
    const k = KEYS[e.code];
    if (k) latch.release(k);
  });
  document.querySelectorAll<HTMLElement>('.tb').forEach(b => {
    const k = b.dataset.k as keyof Input;
    const on = (e: PointerEvent): void => {
      e.preventDefault();
      latch.press(k);
      b.classList.add('dn');
      initAudio();
    };
    const off = (): void => {
      latch.release(k);
      b.classList.remove('dn');
    };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('pointerleave', off);
  });
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') enterTouchMode(); }, true);
  addEventListener('blur', () => {
    releaseAll();
    if (race.phase === 'race' || race.phase === 'countdown') pause();
  });
}

export { releaseAll };
