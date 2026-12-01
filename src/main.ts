/** Point d'entrée : démarrage, boucle à pas fixe, pause quand l'onglet est caché. */
import './fonts/fonts.css';
import './style.css';
import { profile, race } from './app.ts';
import { STEP } from './sim/config.ts';
import { rankOf, update } from './sim/race.ts';
import { DEMO, ROBOT, STILL, TURBO } from './platform/params.ts';
import { FrameStats } from './perf.ts';
import { stillFrame } from './still.ts';
import { loadArt } from './render/art.ts';
import { stepParticles } from './render/particles.ts';
import { attachCanvas, render, resize } from './render/renderer.ts';
import { lite, quality, trackFrame } from './render/quality.ts';
import { view } from './render/view.ts';
import { buildRivalImgs } from './render/scene.ts';
import { audio, suspendAudio } from './audio/core.ts';
import { startSequencer } from './audio/music.ts';
import { engineUpdate } from './audio/sfx.ts';
import { initInput, latch, releaseAll } from './input.ts';
import { $ } from './ui/dom.ts';
import { wireEvents } from './ui/feedback.ts';
import { hud, initHud } from './ui/hud.ts';
import { coach, coachSide, initCoach } from './ui/coach.ts';
import { applySettings, attract, goBack, pause, resume, startRace, wireButtons } from './ui/screens.ts';
import { initNatif, isNative } from './native/natif.ts';
import { buildTitleRecords } from './ui/menus.ts';
import { VERSION } from './version.ts';

const loop = { last: 0, acc: 0, raf: 0, fps: 0, frames: 0, ft: 0, steps: 0 };
/** Temps de travail de chaque image (mesure de perf lue par les tests de bout en bout). */
const work = new FrameStats(1200);
/** Au plus 0,1 s rattrapé d'un coup (onglet lent) : jamais d'avalanche de pas. */
const MAX_FRAME = 0.1;

function frame(now: number): void {
  const t0 = performance.now();
  const cap = trackFrame(now - loop.last, view.cap);
  if (cap !== null) {
    view.cap = cap;
    resize();
    document.documentElement.classList.toggle('lite', lite(cap));
  }
  const dt = Math.min(MAX_FRAME, (now - loop.last) / 1000);
  loop.last = now;
  loop.acc += dt * TURBO;
  loop.frames++;
  loop.ft += dt;
  if (loop.ft > 1) { loop.fps = loop.frames; loop.frames = 0; loop.ft = 0; }
  // un toucher plus bref qu'une image n'est vu que pendant un pas : on le note avant de le relâcher
  let steered = race.input.left || race.input.right;
  while (loop.acc >= STEP) {
    update(race, STEP);
    stepParticles(race, STEP);
    if (race.input.left || race.input.right) steered = true;
    latch.afterStep();
    loop.acc -= STEP;
    loop.steps++;
  }
  render(race);
  hud();
  coach(steered);
  if (audio.AC) engineUpdate();
  work.add(performance.now() - t0);
  loop.raf = requestAnimationFrame(frame);
}

function startLoop(): void {
  if (loop.raf) return;
  loop.last = performance.now();
  loop.acc = 0;
  loop.raf = requestAnimationFrame(frame);
}

function stopLoop(): void {
  if (loop.raf) cancelAnimationFrame(loop.raf);
  loop.raf = 0;
}

/** Onglet caché ou appli Android derrière : course en pause, boucle arrêtée, son coupé (batterie des téléphones). */
function veille(cachee: boolean): void {
  if (cachee) {
    releaseAll();
    if (race.phase === 'race' || race.phase === 'countdown') pause();
    // L'événement natif « pause » peut arriver après le retour dans l'appli : la boucle ne s'arrête
    // que si la page est vraiment cachée (sinon, plus rien ne la relancerait).
    if (document.hidden) stopLoop();
    suspendAudio(true);
  } else {
    suspendAudio(false);
    startLoop();
  }
}

/** Sonde pour les tests de bout en bout (lecture seule). */
const w = window as unknown as Record<string, unknown>;
w.__kd = () => ({
  state: race.phase, pos: race.pos, lap: race.lap, raceT: race.raceT, speed: Math.round(race.player.speed),
  x: race.player.x, rank: rankOf(race), boost: race.player.boostT, charge: race.player.charge, drift: race.player.drift,
  fps: loop.fps, dpr: view.DPR, running: loop.raf !== 0, steps: loop.steps, saveStatus: profile.status,
  input: { ...race.input }, screen: document.body.dataset.screen, guide: coachSide(), guided: profile.guided,
  work: { frames: work.count, p50: work.quantile(0.5), p95: work.quantile(0.95), max: work.quantile(1) },
});
/** Remet la mesure du travail par image à zéro (début d'une fenêtre de mesure). */
w.__kdPerfReset = () => work.reset();
if (STILL) {
  /** Captures de référence : boucle arrêtée, une image figée et reproductible. */
  w.__kdStill = (track: number, car: number, seconds: number) => {
    stopLoop();
    return stillFrame(track, car, seconds);
  };
}

function boot(): void {
  attract();
  buildTitleRecords();
  if (DEMO >= 0) {
    // démo : course pilotée seule, sur le circuit demandé, sans toucher à la sauvegarde
    race.autopilot = true;
    startRace(DEMO);
    if (DEMO === 0) race.player.x = 0;
  }
  startLoop();
}

race.autopilot = ROBOT;
// Appli Android : résolution adaptée au téléphone si les images arrivent trop lentement.
quality.auto = isNative();
audio.race = race;
audio.onReady.push(startSequencer);
attachCanvas($('c') as HTMLCanvasElement);
resize();
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => veille(document.hidden));
// Appli Android : bouton retour (comme Échap) et arrière-plan.
initNatif({
  etatRetour: () => ({ phase: race.phase, ecran: document.body.dataset.screen === 'race' ? null : (document.body.dataset.screen ?? null) }),
  retour: a => {
    if (a === 'pause') pause();
    else if (a === 'reprendre') resume();
    else if (a === 'grille') goBack();
    else if (a === 'menu') $('bMenu').click();
  },
  veille,
});
wireEvents();
wireButtons();
initInput();
initHud();
initCoach();
applySettings();
buildRivalImgs();
$('ver').textContent = 'v' + VERSION;
const artReady = loadArt().then(n => {
  buildRivalImgs();
  w.__kdArt = n;
});
const fonts = document.fonts?.ready ?? Promise.resolve();
Promise.all([fonts, artReady]).then(boot, boot);
