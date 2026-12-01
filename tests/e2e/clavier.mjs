// Le jeu entier au clavier, dans un vrai navigateur : menus (focus, flèches, Entrée, Espace, Échap),
// course (Entrée n'actionne rien en douce), pause, résultats, appuis plus brefs qu'une image.
// Lancer : npm run build && npm run clavier
import { setup, sleep, SHOTS } from './browser.mjs';

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${msg}`); if (!ok) fails.push(msg); };

const env = await setup();
try {
  const page = await env.browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const kd = () => page.evaluate(() => window.__kd());
  const focus = () => page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return 'body';
    return a.id || `${a.parentElement?.id}[${Array.prototype.indexOf.call(a.parentElement?.children ?? [], a)}]` + (a.dataset.setting ? `:${a.dataset.setting}` : '');
  });
  const sel = row => page.evaluate(r => Array.prototype.findIndex.call(document.getElementById(r).children, c => c.classList.contains('sel')), row);
  const shown = id => page.locator(`#${id}.on`).count().then(n => n === 1);
  const press = async (k, ms = 150) => { await page.keyboard.press(k); await sleep(ms); };

  await page.goto(`${env.base}/index.html?turbo=4`);
  await page.waitForFunction(() => typeof window.__kd === 'function' && window.__kd().running);

  // écran titre → grille de départ
  await press('Enter');
  check(await shown('sSelect'), 'titre : Entrée ouvre la grille de départ');
  check(await focus() === 'bStart', `grille : le focus est sur DÉMARRER (${await focus()})`);
  await press('Escape');
  check(await shown('sTitle') && await focus() === 'bPlay', `grille : Échap revient au titre, focus sur JOUER (${await focus()})`);
  await press('Space');
  check(await shown('sSelect'), 'titre : Espace sur JOUER ouvre la grille');

  // cartes : Tab, flèches, Entrée, Espace ; le focus reste sur la carte choisie
  await page.focus('#trackRow .card >> nth=0');
  await press('ArrowRight');
  check(await focus() === 'trackRow[1]', `→ passe à la carte suivante (${await focus()})`);
  await press('Enter');
  check(await sel('trackRow') === 1, 'Entrée choisit le circuit Dunes de Chrome');
  check(await focus() === 'trackRow[1]', `le focus reste sur la carte choisie (${await focus()})`);
  await press('ArrowRight');
  await press('Space');
  check(await sel('trackRow') === 2 && await focus() === 'trackRow[2]', 'Espace choisit Anneau Orbital, focus gardé');
  await press('ArrowRight');
  check(await focus() === 'trackRow[2]', 'au bout de la rangée, → ne fait pas le tour');
  await press('ArrowDown');
  check(await focus() === 'carRow[2]', `↓ descend sur la machine de la même colonne (${await focus()})`);
  await press('ArrowLeft');
  await press('Enter');
  check(await sel('carRow') === 1, 'Entrée choisit Spectre Cyan');
  await press('ArrowUp');
  check(await focus() === 'trackRow[1]', `↑ remonte sur les circuits (${await focus()})`);
  await press('ArrowDown');
  await press('ArrowDown');
  check((await focus()).startsWith('bStart') || (await focus()).includes(':music') || (await focus()).includes('[0]'), `↓ sous les machines : premier bouton suivant (${await focus()})`);
  await page.focus('#sSelect [data-setting=sfx]');
  await press('Space');
  check((await page.locator('#sSelect [data-setting=sfx]').innerText()).includes('non'), 'Espace sur « Sons » coupe les sons');
  await press('Enter');
  check((await page.locator('#sSelect [data-setting=sfx]').innerText()).includes('oui'), 'Entrée sur « Sons » les remet');
  check(await shown('sSelect'), 'Entrée sur un réglage ne lance pas la course');
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('kevdrift.sauvegarde')));
  check(save?.track === 'orbital' && save?.car === 'cyan', 'choix faits au clavier sauvegardés');

  // touche Entrée tenue : la course ne part pas toute seule par répétition
  await page.focus('#sSelect [data-setting=music]');
  await page.keyboard.down('Enter');
  for (let i = 0; i < 4; i++) { await page.keyboard.down('Enter'); await sleep(40); }
  await page.keyboard.up('Enter');
  await sleep(150);
  check(await shown('sSelect'), 'Entrée tenue sur un réglage : pas de répétition qui lance la course');
  await press('Enter'); // remet la musique comme avant
  await page.screenshot({ path: `${SHOTS}/clavier-1-grille.png` });

  // départ, course : plus aucun bouton n'a le focus
  await page.focus('#bStart');
  await press('Enter');
  check((await kd()).state === 'countdown' || (await kd()).state === 'race', 'Entrée sur DÉMARRER lance la course');
  check(await focus() === 'body', `en course, aucun bouton n'a le focus (${await focus()})`);
  await page.waitForFunction(() => window.__kd().state === 'race', null, { timeout: 15000 });
  await page.click('#pauseBtn');
  check((await kd()).state === 'pause', 'bouton pause à la souris');
  check(await focus() === 'bResume', `pause : focus sur REPRENDRE (${await focus()})`);
  await press('ArrowDown');
  check(await focus() === 'bRestart', `pause : ↓ va sur « Recommencer » (${await focus()})`);
  await press('ArrowUp');
  await press('Space');
  check((await kd()).state === 'race', 'pause : Espace sur REPRENDRE repart');
  await press('Enter', 300);
  check((await kd()).state === 'race', 'après un clic sur le bouton pause, Entrée en course ne remet pas en pause');
  await press('Escape');
  check((await kd()).state === 'pause' && await focus() === 'bResume', 'Échap met en pause, focus sur REPRENDRE');
  await page.focus('#sPause [data-setting=shake]');
  await press('Space');
  check((await page.locator('#sPause [data-setting=shake]').innerText()).includes('non'), 'pause : Espace sur « Secousses » les coupe');
  check((await kd()).state === 'pause', 'pause : régler ne relance pas la course');
  await press('Space');
  await press('Escape');
  check((await kd()).state === 'race', 'Échap reprend la course');

  // appui plus bref qu'une image : vu par la simulation au pas suivant
  const brief = await page.evaluate(() => {
    dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft' }));
    dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft', key: 'ArrowLeft' }));
    const now = window.__kd().input.left;
    return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => res([now, window.__kd().input.left]))));
  });
  check(brief[0] === true && brief[1] === false, `appui bref : gardé jusqu'au pas suivant puis relâché (${brief})`);
  const tap = await page.evaluate(() => {
    const b = document.getElementById('tD');
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }));
    b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
    const now = window.__kd().input.drift;
    return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => res([now, window.__kd().input.drift]))));
  });
  check(tap[0] === true && tap[1] === false, `toucher bref sur DRIFT : gardé jusqu'au pas suivant (${tap})`);

  // résultats : focus sur le bouton principal (CIRCUIT SUIVANT sur le podium, Rejouer hors du podium, depuis 1.5.0) ;
  // Espace tenu depuis la course ne le déclenche pas en le lâchant
  await page.goto(`${env.base}/index.html?robot&turbo=8`);
  await page.waitForFunction(() => typeof window.__kd === 'function' && window.__kd().running);
  await press('Enter');
  await press('Enter');
  await page.waitForFunction(() => window.__kd().state === 'race', null, { timeout: 15000 });
  await page.keyboard.down('Space');
  await page.waitForSelector('#sResult.on', { timeout: 120000 });
  const rank = (await page.locator('#rPlace').innerText()).trim();
  const fail = parseInt(rank, 10) > 3;
  const main = fail ? 'bAgain' : 'bNext';
  check(await focus() === main, `résultats (${rank}) : focus sur ${fail ? 'Rejouer, le gros bouton d\'un échec' : 'CIRCUIT SUIVANT'} (${await focus()})`);
  await sleep(200);
  await page.keyboard.up('Space');
  await sleep(300);
  check(await shown('sResult'), 'Espace tenu pendant l\'arrivée puis lâché : les résultats restent affichés');
  await press('ArrowLeft');
  const before = fail ? 'bMenu' : 'bAgain';
  check(await focus() === before, `résultats : ← va sur « ${fail ? 'Menu' : 'Rejouer'} » (${await focus()})`);
  await press('ArrowRight');
  check(await focus() === main, `résultats : → revient au bouton principal (${await focus()})`);
  if (fail) await press('ArrowRight');
  await page.screenshot({ path: `${SHOTS}/clavier-2-resultats.png` });
  const track = (await page.evaluate(() => JSON.parse(localStorage.getItem('kevdrift.sauvegarde')))).track;
  await press('Enter', 300);
  const after = (await page.evaluate(() => JSON.parse(localStorage.getItem('kevdrift.sauvegarde')))).track;
  check(['countdown', 'race'].includes((await kd()).state) && after !== track, `Entrée : circuit suivant (${track} → ${after})`);
  check(errors.length === 0, `aucune erreur console${errors.length ? ' : ' + errors.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  check(false, `erreur du test : ${e.stack || e}`);
} finally {
  await env.close();
}
console.log(fails.length ? `\n${fails.length} échec(s).` : '\nJeu au clavier : tout passe.');
process.exit(fails.length ? 1 : 0);
