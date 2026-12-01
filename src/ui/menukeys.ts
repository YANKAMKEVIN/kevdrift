/**
 * Menus au clavier : à l'ouverture d'un écran le focus va sur son bouton principal, les flèches
 * passent d'un bouton à l'autre (↑ ↓ sautent une rangée de cartes), Échap revient en arrière.
 */
import { $ } from './dom.ts';

/** Bouton qui prend le focus à l'ouverture de chaque écran. */
const MAIN: Record<string, string> = { sTitle: 'bPlay', sSelect: 'bStart', sPause: 'bResume', sResult: 'bNext' };

/** Bouton principal d'un écran : celui de MAIN, sauf si l'écran en désigne un autre (data-main, résultats d'un échec). */
function mainOf(id: string): string | undefined {
  return $(id).dataset.main ?? MAIN[id];
}

/** Écran ouvert (null pendant la course). */
export function openScreen(): string | null {
  const s = document.body.dataset.screen;
  return s && s !== 'race' ? s : null;
}

/** Pose le focus sur le bouton principal de l'écran ; en course, le retire (Entrée ne doit rien actionner). */
export function focusScreen(id: string | null): void {
  if (!id) {
    const a = document.activeElement;
    if (a instanceof HTMLElement) a.blur();
    return;
  }
  const b = mainOf(id);
  if (b) $(b).focus({ preventScroll: true });
}

/** Le focus est sur un bouton de l'écran ouvert : Entrée et Espace lui appartiennent. */
export function focusedMenuButton(): HTMLButtonElement | null {
  const id = openScreen();
  const a = document.activeElement;
  return id && a instanceof HTMLButtonElement && $(id).contains(a) ? a : null;
}

function visibleButtons(screen: HTMLElement): HTMLButtonElement[] {
  return Array.from(screen.querySelectorAll('button')).filter(b => b.offsetParent !== null && !b.disabled);
}

/** Bouton visé par une flèche depuis `cur` dans la liste `list` (pas de retour au début). */
export function arrowTarget<T extends Element>(list: T[], cur: T | null, key: string): T | null {
  if (!list.length) return null;
  const i = cur ? list.indexOf(cur) : -1;
  if (i < 0) return null;
  const down = key === 'ArrowDown', up = key === 'ArrowUp';
  const row = cur?.parentElement?.classList.contains('row') ? cur.parentElement : null;
  let j = i + (down || key === 'ArrowRight' ? 1 : -1);
  if (row) {
    const n = row.children.length;
    const idx = Array.prototype.indexOf.call(row.children, cur) as number;
    if (up || down) {
      const jump = list[i + (down ? n : -n)];
      // même colonne dans la rangée de cartes voisine, sinon premier bouton après / dernier avant la rangée
      j = jump?.parentElement?.classList.contains('row') ? i + (down ? n : -n) : down ? i + n - idx : i - idx - 1;
    } else j = Math.max(i - idx, Math.min(i - idx + n - 1, j)); // ← → restent dans la rangée
  }
  return j >= 0 && j < list.length ? list[j] : cur; // au bord : on reste
}

/** Flèche dans un menu ouvert : déplace le focus. Renvoie vrai si la touche a servi. */
export function arrowInMenu(key: string): boolean {
  const id = openScreen();
  if (!id || !key.startsWith('Arrow')) return false;
  const screen = $(id);
  const list = visibleButtons(screen);
  const a = document.activeElement;
  const cur = a instanceof HTMLButtonElement && list.includes(a) ? a : null;
  const main = mainOf(id);
  const next = cur ? arrowTarget(list, cur, key) : (main ? ($(main) as HTMLButtonElement | null) : null) ?? list[0];
  next?.focus();
  return true;
}
