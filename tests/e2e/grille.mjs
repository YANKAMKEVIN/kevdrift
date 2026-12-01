// Grille tirée du top 10 mobile, sur un téléphone debout (412 × 915 et 360 × 640, au doigt) :
// un seul gros bouton sous le pouce, au plus 2 touchers avant de jouer, main fantôme qui désigne
// le premier coup de volant (fait en moins de 10 s) puis disparaît pour de bon, textes lisibles,
// cibles d'au moins 44 px, résultats qui arrivent en file avec la prochaine récompense en dernier.
// Lancer : npm run build && npm run grille
import { setup, sleep, SHOTS } from './browser.mjs';

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${msg}`); if (!ok) fails.push(msg); };

/** Textes visibles sous 4,5:1 (couleur et opacité composées sur les fonds de leurs ancêtres) et boutons sous 44 px. */
const audit = () => {
  const lum = c => { const f = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const parse = s => { const m = s.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]]; };
  const over = (t, b) => [0, 1, 2].map(k => t[k] * t[3] + b[k] * (1 - t[3]));
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const low = [];
  for (const e of document.querySelectorAll('body *')) {
    const text = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (!text || !r.width || !r.height || cs.visibility === 'hidden' || e.closest('[hidden], .screen:not(.on)')) continue;
    // annonces éphémères posées sur la route (GO!, TOUR 2, TURBO…) : leur fond est l'image du canvas, pas mesurable ici
    if (e.closest('#msg, #toast')) continue;
    if (cs.color === 'rgba(0, 0, 0, 0)') continue; // texte peint par un dégradé (logo, place)
    const chain = [];
    let op = 1;
    for (let a = e; a; a = a.parentElement) { chain.push(a); op *= +getComputedStyle(a).opacity; }
    if (op === 0) continue;
    // fond : dégradé d'un bouton (pire de ses couleurs) ou couleurs de fond composées depuis la nuit
    let bgs = [[5, 1, 15]];
    for (const a of chain.reverse()) {
      const s = getComputedStyle(a);
      const stops = (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(parse);
      if (s.backgroundImage.startsWith('linear-gradient') && a.tagName === 'BUTTON') bgs = stops.map(c => over(c, bgs[0]));
      else bgs = bgs.map(b => over(parse(s.backgroundColor), b));
    }
    const fg = parse(cs.color);
    const worst = Math.min(...bgs.map(b => ratio(over([fg[0], fg[1], fg[2], fg[3] * op], b), b)));
    if (worst < 4.5) low.push(`« ${text.slice(0, 24)} » ${worst.toFixed(2)}:1`);
  }
  const small = [];
  for (const b of document.querySelectorAll('button, .tb')) {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
    if (cs.display === 'none' || !r.width || b.closest('.screen:not(.on), [hidden]')) continue;
    if (r.width < 44 || r.height < 44) small.push(`${b.id || b.textContent.trim().slice(0, 16)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  return { low, small };
};

const env = await setup();
try {
  for (const [w, h] of [[412, 915], [360, 640]]) {
    const tag = `${w}×${h}`;
    const ctx = await env.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const cdp = await ctx.newCDPSession(page);
    const kd = () => page.evaluate(() => window.__kd());
    const touch = async (x, y, ms = 150) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await sleep(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const touchEl = async sel => {
      const b = await page.locator(sel).boundingBox();
      await touch(b.x + b.width / 2, b.y + b.height / 2, 60);
    };

    const t0 = Date.now();
    // Temps passé par le test lui-même (mesures, captures) : retiré du chrono du premier geste.
    let overhead = 0;
    const measured = async fn => { const s0 = Date.now(); try { return await fn(); } finally { overhead += Date.now() - s0; } };
    await page.goto(`${env.base}/index.html`);
    await page.waitForFunction(() => typeof window.__kd === 'function' && window.__kd().running);
    console.log(`     ${tag} jeu prêt en ${((Date.now() - t0) / 1000).toFixed(1)} s`);

    // Accueil : un seul bouton, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
    const play = await page.locator('#bPlay').boundingBox();
    const centre = (play.y + play.height / 2) / h;
    check(play.width >= 240 && play.height >= 52, `${tag} JOUER : ${Math.round(play.width)} × ${Math.round(play.height)} px (au moins 240 × 52)`);
    check(centre >= 0.72 && centre <= 0.79, `${tag} JOUER à ${(centre * 100).toFixed(1)} % de la hauteur (entre 72 et 79 %)`);
    check(await page.locator('#sTitle button:visible').count() === 1, `${tag} un seul bouton à l'accueil`);
    const a0 = await measured(() => page.evaluate(audit));
    check(a0.low.length === 0, `${tag} accueil : textes à 4,5:1 au moins ${a0.low.join(', ')}`);
    check(a0.small.length === 0, `${tag} accueil : cibles d'au moins 44 px ${a0.small.join(', ')}`);
    await measured(() => page.screenshot({ path: `${SHOTS}/grille-${w}-1-accueil.png` }));

    // Au plus 2 touchers avant de jouer : JOUER, puis DÉMARRER sur la grille de départ.
    let taps = 0;
    await touchEl('#bPlay'); taps++;
    await page.waitForSelector('#sSelect.on');
    const a1 = await measured(() => page.evaluate(audit));
    check(a1.low.length === 0, `${tag} grille de départ : textes à 4,5:1 au moins ${a1.low.join(', ')}`);
    check(a1.small.length === 0, `${tag} grille de départ : cibles d'au moins 44 px ${a1.small.join(', ')}`);
    await touchEl('#bStart'); taps++;
    await page.waitForFunction(() => ['countdown', 'race'].includes(window.__kd().state));
    check(taps <= 2, `${tag} ${taps} touchers entre l'accueil et la course (2 au plus)`);

    // Main fantôme dès le départ : elle désigne ◀ ou ▶, ne prend aucun toucher, le reste est assombri.
    await page.waitForFunction(() => window.__kd().state === 'race', null, { timeout: 15000 });
    console.log(`     ${tag} départ à ${((Date.now() - t0) / 1000).toFixed(1)} s (compte à rebours de 4 s compris)`);
    await page.waitForSelector('#guide:not([hidden])', { timeout: 3000 });
    await sleep(600); // fin de l'entrée de la main et de la bulle
    const side = (await kd()).guide;
    const target = side === 'left' ? '#tL' : '#tR';
    check(side === 'left' || side === 'right', `${tag} la main désigne un côté (${side})`);
    check(await page.locator(`${target}.lit`).count() === 1, `${tag} la cible ${target} est éclairée`);
    check(await page.locator('#guide').evaluate(e => getComputedStyle(e).pointerEvents) === 'none', `${tag} la main ne prend aucun toucher`);
    const veil = await page.locator('.gveil').evaluate(e => getComputedStyle(e).backgroundImage);
    check(veil.startsWith('radial-gradient'), `${tag} voile sombre percé autour de la cible`);
    const tb = await page.locator(target).boundingBox();
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [tb.x + tb.width / 2, tb.y + tb.height / 2]);
    check(hit === target.slice(1), `${tag} sous la main, c'est bien le bouton ${target} qui reçoit le doigt (${hit})`);
    const a2 = await measured(() => page.evaluate(audit));
    check(a2.low.length === 0, `${tag} course : textes à 4,5:1 au moins ${a2.low.join(', ')}`);
    check(a2.small.length === 0, `${tag} course : cibles d'au moins 44 px ${a2.small.join(', ')}`);
    await measured(() => page.screenshot({ path: `${SHOTS}/grille-${w}-2-main.png` }));

    // Premier geste, à travers la main : la voiture tourne, la main s'efface et ne revient pas.
    const x0 = (await kd()).x;
    await touch(tb.x + tb.width / 2, tb.y + tb.height / 2, 350);
    const dt = (Date.now() - t0 - overhead) / 1000;
    check(dt < 10, `${tag} premier geste en ${dt.toFixed(1)} s depuis le chargement, compte à rebours de 4 s compris (moins de 10 s ; ${(overhead / 1000).toFixed(1)} s de mesures du test retirées)`);
    await page.waitForSelector('#guide[hidden]', { state: 'attached', timeout: 2000 }).catch(() => {});
    check(await page.locator('#guide').isHidden(), `${tag} la main disparaît après le premier geste`);
    const x1 = (await kd()).x;
    check(side === 'right' ? x1 > x0 : x1 < x0, `${tag} la voiture a tourné du côté montré (${x0.toFixed(3)} → ${x1.toFixed(3)})`);
    check((await kd()).guided && await page.evaluate(() => JSON.parse(localStorage.getItem('kevdrift.sauvegarde')).guided) === true, `${tag} premier geste retenu dans la sauvegarde`);
    await sleep(1500);
    check(await page.locator('#guide').isHidden(), `${tag} la main ne revient pas pendant la course`);

    // Rechargement : nouvelle course, plus jamais de main.
    await page.reload();
    await page.waitForFunction(() => typeof window.__kd === 'function' && window.__kd().running);
    await touchEl('#bPlay');
    await page.waitForSelector('#sSelect.on');
    await touchEl('#bStart');
    await page.waitForFunction(() => window.__kd().state === 'race', null, { timeout: 15000 });
    await sleep(800);
    check(await page.locator('#guide').isHidden() && (await kd()).guide === null, `${tag} rechargé : la main ne revient pas`);
    check(errors.length === 0, `${tag} aucune erreur console${errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }

  // Résultats (robot accéléré) : titre de victoire varié, phrase de performance, éléments en file
  // toutes les 0,3 s, la prochaine récompense en dernier ; boutons utilisables tout de suite.
  const ctx = await env.browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${env.base}/index.html?robot&turbo=12`);
  await page.waitForFunction(() => typeof window.__kd === 'function' && window.__kd().running);
  await page.tap('#bPlay');
  await page.waitForSelector('#sSelect.on');
  await page.tap('#bStart');
  await page.waitForSelector('#sResult.on', { timeout: 180000 });
  const queue = await page.locator('#sResult .q').evaluateAll(els => els.map(e => ({ id: e.id || e.tagName, delay: parseFloat(getComputedStyle(e).animationDelay) })));
  const delays = queue.map(q => q.delay);
  check(delays.every((d, i) => Math.abs(d - i * 0.3) < 0.01), `résultats : arrivée en file toutes les 0,3 s (${delays.join(' s, ')} s)`);
  check(queue[queue.length - 1].id === 'rNext', `résultats : la prochaine récompense arrive en dernier (${queue[queue.length - 1].id})`);
  const foot = await page.locator('#sResult .foot').evaluate(e => getComputedStyle(e).animationName);
  check(foot === 'none', 'résultats : les boutons sont là tout de suite (la célébration ne bloque pas la main)');
  await sleep(delays[delays.length - 1] * 1000 + 600); // fin de la file
  const res = await page.evaluate(() => ({ title: document.getElementById('rVerdict').textContent, perf: document.getElementById('rPerf').textContent, next: document.getElementById('rNext').textContent, place: document.getElementById('rPlace').textContent }));
  check(res.place !== '1er' || /VICTOIRE|INTOUCHABLE|BITUME|PHARES|NÉON|SUIT|TURBO|DRIFT/.test(res.title), `résultats : titre « ${res.title} » (${res.place})`);
  check(res.perf.length > 20 && /\d:\d\d\.\d\d/.test(res.perf), `résultats : la phrase nomme la performance (« ${res.perf} »)`);
  check(res.next.length > 10, `résultats : prochaine récompense (« ${res.next} »)`);
  const a3 = await page.evaluate(audit);
  check(a3.low.length === 0, `résultats : textes à 4,5:1 au moins ${a3.low.join(', ')}`);
  check(a3.small.length === 0, `résultats : cibles d'au moins 44 px ${a3.small.join(', ')}`);
  await page.screenshot({ path: `${SHOTS}/grille-412-3-resultats.png` });
  await ctx.close();

  // Mouvement réduit : plus de délai, tout arrive d'un coup.
  const rctx = await env.browser.newContext({ viewport: { width: 412, height: 915 }, reducedMotion: 'reduce' });
  const rp = await rctx.newPage();
  await rp.goto(`${env.base}/index.html`);
  await rp.waitForFunction(() => typeof window.__kd === 'function' && window.__kd().running);
  await rp.evaluate(() => document.getElementById('sResult').classList.add('on'));
  const rd = await rp.locator('#sResult .q').evaluateAll(els => els.map(e => parseFloat(getComputedStyle(e).animationDelay)));
  check(rd.every(d => d === 0), `mouvement réduit : délais nuls (${rd.join(', ')})`);
  await rctx.close();
} catch (e) {
  check(false, `erreur du test : ${e.stack || e}`);
} finally {
  await env.close();
}
console.log(fails.length ? `\n${fails.length} échec(s).` : '\nGrille top 10 : tout passe.');
process.exit(fails.length ? 1 : 0);
