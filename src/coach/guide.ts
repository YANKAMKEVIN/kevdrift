/**
 * Premier geste guidé : pendant la toute première course, une main désigne le bouton qui prend le
 * prochain virage (◀ ou ▶, ← ou → au clavier) jusqu'à ce que le joueur tourne une première fois.
 * Pur : aucune image, aucun DOM, aucune allocation (lu à chaque image).
 */
import { PZ } from '../sim/config.ts';
import { findSeg, type Course } from '../sim/track.ts';
import type { Input, Phase } from '../sim/types.ts';

export type GuideSide = 'left' | 'right';

/** Nombre de segments regardés devant la voiture pour trouver le prochain virage. */
export const GUIDE_LOOK = 120;
/** Courbure à partir de laquelle un segment compte comme un virage. */
export const GUIDE_CURVE = 1;

/** Ce que le guide a besoin de savoir de la course. */
export interface GuideRace {
  phase: Phase;
  autopilot: boolean;
  pos: number;
  course: Course;
  input: Input;
}

/** Sens du prochain virage devant la voiture (à droite si la route reste droite). */
export function turnAhead(course: Course, pos: number, look = GUIDE_LOOK): GuideSide {
  const n = course.segs.length;
  const i0 = findSeg(course, pos + PZ).i;
  for (let k = 0; k < look; k++) {
    const c = course.segs[(i0 + k) % n].curve;
    if (c >= GUIDE_CURVE) return 'right';
    if (c <= -GUIDE_CURVE) return 'left';
  }
  return 'right';
}

/** Bouton à désigner, ou null : seulement en course, pilotée par le joueur, tant qu'il n'a jamais tourné. */
export function guideStep(r: GuideRace, guided: boolean): GuideSide | null {
  if (guided || r.autopilot || r.phase !== 'race') return null;
  return turnAhead(r.course, r.pos);
}

/** Le joueur vient de tourner : c'est le premier geste, la main ne reviendra plus. */
export const isFirstGesture = (input: Input): boolean => input.left || input.right;

/** Consigne affichée à côté de la main ; la touche désignée est entourée par l'interface. */
export function guideText(side: GuideSide, touch: boolean): { before: string; key: string } {
  const where = side === 'left' ? 'gauche' : 'droite';
  const key = touch ? (side === 'left' ? '◀' : '▶') : side === 'left' ? '←' : '→';
  return { before: `Virage à ${where} : maintiens `, key };
}

/** Main fantôme (index tendu vers le haut), dessinée dans une boîte de 64 × 64 ; le bout du doigt est en (29, 7). */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
export const HAND_TIP = { x: 29, y: 7 } as const;
