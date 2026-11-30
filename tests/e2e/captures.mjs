// Captures de référence du canvas : la course est rejouée pas à pas (simulation déterministe, hasard
// à graine fixe) puis une seule image est dessinée et comparée, pixel par pixel, à l'image gardée dans
// tests/e2e/captures/. Le tableau de bord et les menus (DOM) ne sont pas dans le canvas : seul le rendu
// du jeu est comparé (ciel peint, route, décor, voitures, particules).
// Lancer : npm run build && npm run captures        (régénérer : npm run captures -- --update, puis
// relire les images modifiées avant de les committer)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { setup, SHOTS } from './browser.mjs';

const UPDATE = process.argv.includes('--update');
const DIR = 'tests/e2e/captures';
/** Un pixel compte comme différent au-delà de cet écart sur une couleur (0-255)… */
const PIXEL_TOL = 40;
/** …et la capture échoue au-delà de cette part de pixels différents. */
const MAX_DIFF = 0.003;

const PROFILES = [
  { name: 'bureau', ctx: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 } },
  { name: 'mobile', ctx: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true } },
];
// circuit, machine, secondes depuis le début du compte à rebours (pilote automatique)
const SHOTS_LIST = [
  { id: 'neon-depart', track: 0, car: 0, t: 1, profiles: ['bureau', 'mobile'] },
  { id: 'neon-course', track: 0, car: 1, t: 14, profiles: ['bureau'] },
  { id: 'dunes-course', track: 1, car: 2, t: 21, profiles: ['bureau', 'mobile'] },
  { id: 'orbital-course', track: 2, car: 0, t: 17, profiles: ['bureau'] },
];

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${msg}`); if (!ok) fails.push(msg); };

const env = await setup();
try {
  for (const prof of PROFILES) {
    const ctx = await env.browser.newContext(prof.ctx);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${env.base}/index.html?still`);
    await page.waitForFunction(() => typeof window.__kdStill === 'function' && window.__kd().running && window.__kdArt === 8);
    await page.evaluate(() => document.fonts.ready);
    for (const s of SHOTS_LIST.filter(s => s.profiles.includes(prof.name))) {
      const name = `${s.id}-${prof.name}`;
      const file = `${DIR}/${name}.png`;
      const a = await page.evaluate(({ track, car, t }) => window.__kdStill(track, car, t), s);
      // deux images de suite doivent être identiques : sinon le rendu dépend encore de l'horloge ou du hasard
      const url1 = await page.evaluate(() => document.getElementById('c').toDataURL('image/png'));
      await page.evaluate(({ track, car, t }) => window.__kdStill(track, car, t), s);
      const url2 = await page.evaluate(() => document.getElementById('c').toDataURL('image/png'));
      check(url1 === url2, `${name} : image reproductible (${a.phase}, ${Math.round(a.pos)} m)`);
      writeFileSync(`${SHOTS}/capture-${name}.png`, Buffer.from(url1.split(',')[1], 'base64'));
      if (UPDATE || !existsSync(file)) {
        writeFileSync(file, Buffer.from(url1.split(',')[1], 'base64'));
        console.log(`  capture écrite : ${file}`);
        continue;
      }
      const ref = 'data:image/png;base64,' + readFileSync(file).toString('base64');
      const r = await page.evaluate(async ({ ref, tol }) => {
        const c = document.getElementById('c');
        const im = new Image();
        im.src = ref;
        await im.decode();
        if (im.width !== c.width || im.height !== c.height) return { size: `${im.width}×${im.height} contre ${c.width}×${c.height}` };
        const o = document.createElement('canvas');
        o.width = c.width; o.height = c.height;
        const g = o.getContext('2d');
        g.drawImage(im, 0, 0);
        const A = g.getImageData(0, 0, o.width, o.height).data;
        g.drawImage(c, 0, 0);
        const B = g.getImageData(0, 0, o.width, o.height).data;
        let diff = 0;
        for (let i = 0; i < A.length; i += 4) {
          if (Math.abs(A[i] - B[i]) > tol || Math.abs(A[i + 1] - B[i + 1]) > tol || Math.abs(A[i + 2] - B[i + 2]) > tol) diff++;
        }
        return { ratio: diff / (A.length / 4) };
      }, { ref, tol: PIXEL_TOL });
      if (r.size) check(false, `${name} : taille différente (${r.size})`);
      else check(r.ratio <= MAX_DIFF, `${name} : ${(r.ratio * 100).toFixed(3)} % de pixels différents (max ${MAX_DIFF * 100} %)`);
    }
    check(errors.length === 0, `${prof.name} : aucune erreur${errors.length ? ' : ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
} catch (e) {
  check(false, `erreur du test : ${e.stack || e}`);
} finally {
  await env.close();
}
console.log(fails.length ? `\n${fails.length} échec(s).` : '\nCaptures conformes.');
process.exit(fails.length ? 1 : 0);
