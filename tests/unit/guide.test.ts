import { describe, expect, test } from 'vitest';
import { GUIDE_CURVE, GUIDE_LOOK, guideStep, guideText, HAND_PATH, isFirstGesture, turnAhead } from '../../src/coach/guide.ts';
import { PZ, SEG } from '../../src/sim/config.ts';
import { createRace } from '../../src/sim/race.ts';
import { findSeg } from '../../src/sim/track.ts';
import type { Race } from '../../src/sim/types.ts';

function racing(track = 0): Race {
  const r = createRace(track, 0);
  r.phase = 'race';
  return r;
}

describe('guide : premier geste', () => {
  test('montre la main seulement en course, pilotée par le joueur, tant qu\'il n\'a jamais tourné', () => {
    const r = racing();
    expect(guideStep(r, false)).not.toBeNull();
    expect(guideStep(r, true)).toBeNull();
    for (const p of ['title', 'countdown', 'pause', 'finish'] as const) {
      r.phase = p;
      expect(guideStep(r, false), p).toBeNull();
    }
    r.phase = 'race';
    r.autopilot = true;
    expect(guideStep(r, false), 'robot et démos : jamais de main').toBeNull();
  });

  test('désigne le sens du prochain virage, sur chaque circuit', () => {
    for (let t = 0; t < 3; t++) {
      const r = racing(t);
      const i0 = findSeg(r.course, r.pos + PZ).i;
      const n = r.course.segs.length;
      const ahead = Array.from({ length: GUIDE_LOOK }, (_, k) => r.course.segs[(i0 + k) % n]);
      const first = ahead.find(s => Math.abs(s.curve) >= GUIDE_CURVE);
      expect(turnAhead(r.course, r.pos), `circuit ${t}`).toBe(first && first.curve < 0 ? 'left' : 'right');
    }
  });

  test('suit la route : à l\'entrée d\'un virage à gauche, la main va sur ◀', () => {
    const r = racing(1);
    const left = r.course.segs.findIndex(s => s.curve <= -GUIDE_CURVE);
    expect(left).toBeGreaterThan(0);
    expect(turnAhead(r.course, left * SEG - PZ)).toBe('left');
    const right = r.course.segs.findIndex(s => s.curve >= GUIDE_CURVE);
    expect(turnAhead(r.course, right * SEG - PZ)).toBe('right');
  });

  test('route toute droite : la main va à droite par défaut', () => {
    const r = racing();
    const flat = { ...r.course, segs: r.course.segs.map(s => ({ ...s, curve: 0 })) };
    expect(turnAhead(flat, 0)).toBe('right');
  });

  test('premier geste : tourner d\'un côté ou de l\'autre, pas accélérer ni drifter', () => {
    const r = racing();
    expect(isFirstGesture(r.input)).toBe(false);
    r.input.up = r.input.drift = r.input.down = true;
    expect(isFirstGesture(r.input)).toBe(false);
    r.input.left = true;
    expect(isFirstGesture(r.input)).toBe(true);
    r.input.left = false;
    r.input.right = true;
    expect(isFirstGesture(r.input)).toBe(true);
  });

  test('consigne : le bon symbole selon l\'écran (◀ ▶ au doigt, ← → au clavier)', () => {
    expect(guideText('left', true)).toEqual({ before: 'Virage à gauche : maintiens ', key: '◀' });
    expect(guideText('right', true).key).toBe('▶');
    expect(guideText('left', false).key).toBe('←');
    expect(guideText('right', false)).toEqual({ before: 'Virage à droite : maintiens ', key: '→' });
    expect(HAND_PATH).toMatch(/^M[\d .a-zA-Z-]+z$/);
  });
});
