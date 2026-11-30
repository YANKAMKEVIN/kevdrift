/**
 * Image figée du jeu, pour les captures de référence du canvas (tests de bout en bout, ?still) :
 * une course rejouée pas à pas par le pilote automatique (simulation déterministe), particules et
 * petits tremblements tirés d'un hasard à graine fixe, puis une seule image dessinée.
 * Deux appels identiques donnent exactement les mêmes pixels.
 */
import { race } from './app.ts';
import { STEP } from './sim/config.ts';
import { resetRace, startCountdown, update } from './sim/race.ts';
import { rng } from './sim/util.ts';
import { clearParticles, stepParticles } from './render/particles.ts';
import { render } from './render/renderer.ts';
import { scene, useCar, useTrack } from './render/scene.ts';

export function stillFrame(track: number, car: number, seconds: number): { phase: string; pos: number } {
  useTrack(track);
  useCar(car);
  resetRace(race, track, car);
  // horloge visuelle et défilement du ciel (non remis à zéro entre deux courses) : départ identique
  race.time = 0;
  race.skyX = 0;
  clearParticles();
  race.autopilot = true;
  startCountdown(race);
  const rand = rng(7);
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    update(race, STEP);
    stepParticles(race, STEP, rand);
  }
  const real = Math.random;
  const shake = scene.shake;
  Math.random = rng(11);
  scene.shake = false;
  try {
    render(race);
  } finally {
    Math.random = real;
    scene.shake = shake;
  }
  return { phase: race.phase, pos: race.pos };
}
