/**
 * Parcours complet de l'appli Android de KEVDRIFT sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, grille de
 * départ, course au doigt (commandes tactiles, direction), bouton retour (grille, course, pause,
 * titre), bouton pause, arrière-plan (course en pause), paysage, cadence d'images, puis sortie.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, OUT, rotate, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) => page.evaluate(() => window.__kd());

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument.
/** Écran `id` affiché ('race' : la course, sans menu). */
const ecran = (id) => !!window.__kd && window.__kd().screen === id;
/** Course en pause, menu de pause affiché. */
const enPause = () => window.__kd().state === 'pause' && window.__kd().screen === 'sPause';
/** Course en cours (départ compris), sans menu. */
const enCourse = () => ['race', 'countdown'].includes(window.__kd().state) && window.__kd().screen === 'race';

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null) {
  for (let essai = 1; essai <= 3; essai++) {
    if (await page.evaluate((s) => !!document.querySelector(s), sel)) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync(OUT, { recursive: true });
const journal = createWriteStream(`${OUT}/logcat-continu.txt`);
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync(`${OUT}/logcat-continu.txt`, 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc|GL/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => !!window.__kd && window.__kd().screen === 'sTitle' && window.__kdArt !== undefined, 120000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.evaluate(() => Promise.all(['400 20px Audiowide', '700 20px "Chakra Petch"'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Audiowide', 'Chakra Petch'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVDRIFT natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Grille de départ au doigt ; le retour ramène au titre.
  await toucherVers(page, '#bPlay', 'grille de départ au toucher', ecran, 'sSelect');
  await retourVers(page, 'retour sur la grille : titre', ecran, 'sTitle');
  await toucherVers(page, '#bPlay', 'de nouveau la grille de départ', ecran, 'sSelect');
  await shot('2-grille');

  // Course : départ au doigt, commandes tactiles à l'écran.
  await toucherVers(page, '#bStart', 'course lancée au doigt', enCourse);
  await until(page, 'feu vert', () => window.__kd().state === 'race', 20000);
  check(await page.evaluate(() => document.getElementById('touch').classList.contains('on')), 'commandes tactiles affichées');
  await sleep(1500);
  const avant = await etat(page);
  // ▶ tenu au doigt : la voiture se déporte vers la droite (et roule : accélération automatique au doigt).
  await tapOn(page, '#tR', { holdMs: 2500 });
  await sleep(300);
  const apres = await etat(page);
  if (!check(apres.x > avant.x + 0.02 && apres.pos > avant.pos, `direction au doigt : la voiture va à droite (${avant.x.toFixed(2)} → ${apres.x.toFixed(2)}) et avance (${apres.speed} km/h)`)) await diag('direction');
  await shot('3-course');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en course : ${fps.toFixed(0)} images/s, résolution ${(await etat(page)).dpr} (minimum ${MIN_FPS} sur l'émulateur)`);
  // DIAG TEMPORAIRE : où passe le temps d'une image sur l'émulateur ?
  if (process.env.KD_DIAG) {
    const variantes = { base: '', nobd: '.tb{backdrop-filter:none!important}', nots: '#hud *{text-shadow:none!important}', notouch: '#touch{display:none!important}', nohud: '#hud{display:none!important}', nocanvas: '#c{visibility:hidden!important}', rien: '#hud,#touch{display:none!important}#c{visibility:hidden!important}' };
    for (const [nom, css] of Object.entries(variantes)) {
      await page.evaluate((c) => { let s = document.getElementById('diagcss'); if (!s) { s = document.createElement('style'); s.id = 'diagcss'; document.head.append(s); } s.textContent = c; window.__kdPerfReset(); }, css);
      await sleep(800);
      await page.evaluate(() => window.__kdPerfReset());
      const f = await measureFps(page);
      const k = await etat(page);
      console.log(`      DIAG ${nom.padEnd(9)} ${f.toFixed(1)} i/s, travail p50 ${k.work.p50.toFixed(1)} ms p95 ${k.work.p95.toFixed(1)} ms, dpr ${k.dpr}, état ${k.state}`);
    }
    await page.evaluate(() => document.getElementById('diagcss').remove());
  }

  // Bouton retour en course : pause (l'appli ne se ferme pas) ; une deuxième fois : la course reprend.
  await retourVers(page, "retour en course : pause (l'appli ne se ferme pas)", enPause);
  await shot('4-pause');
  await retourVers(page, 'retour sur la pause : la course reprend', enCourse);

  // Bouton pause à l'écran, puis arrière-plan : la course attend en pause.
  await toucherVers(page, '#pauseBtn', 'bouton pause au doigt', enPause);
  await homeAndBack();
  await sleep(1500);
  const apresAccueil = await etat(page);
  if (!check(apresAccueil.state === 'pause' && apresAccueil.running, `après un passage en arrière-plan : course en pause, affichage relancé (${apresAccueil.state}, ${apresAccueil.running})`)) await diag('après accueil');

  // Téléphone tourné à l'horizontale : l'appli suit, le menu de pause reste entier.
  await rotate(page, 1);
  const tenue = await page.evaluate(() => {
    const inside = (el) => { const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const btns = ['bResume', 'bRestart', 'bQuit'].map((id) => document.getElementById(id));
    return { w: innerWidth, h: innerHeight, paysage: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, menu: btns.every(inside) };
  });
  check(tenue.paysage && !tenue.overflow && tenue.menu, `paysage : menu de pause entier à l'écran (${JSON.stringify(tenue)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // « Menu principal » au doigt : le titre ; retour : l'appli se ferme.
  await toucherVers(page, '#bQuit', '« Menu principal » au doigt : titre', ecran, 'sTitle');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
  logcat.kill();
} catch (err) {
  error = err;
  finJournal();
}
await finish(error);
