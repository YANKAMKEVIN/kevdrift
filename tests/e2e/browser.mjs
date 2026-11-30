// Outils communs aux tests de bout en bout : serveur du jeu construit (dist/) et navigateur.
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { serve } from '../../tools/serve.mjs';

export const SHOTS = process.env.SMOKE_SHOTS || 'test-results';

/**
 * Sert dist/ (construire d'abord : npm run build) sur un port libre pris au hasard entre 5200 et 5999,
 * vérifie que c'est bien ce jeu qui répond (machine partagée), puis lance Chromium.
 * Rendu des polices sans hinting : les captures de référence sont les mêmes ici et en CI.
 */
export async function setup(launchOpts = {}) {
  if (!existsSync('dist/index.html')) throw new Error('dist/ absent : lancer « npm run build » avant les tests de bout en bout');
  mkdirSync(SHOTS, { recursive: true });
  const server = await serve('dist');
  const html = await (await fetch(`${server.url}/index.html`)).text();
  if (!html.includes('<title>KEVDRIFT</title>')) { await server.close(); throw new Error(`${server.url} ne sert pas KEVDRIFT`); }
  // Chromium préinstallé (PLAYWRIGHT_BROWSERS_PATH) ou téléchargé par « npx playwright install ».
  const args = ['--font-render-hinting=none', ...(launchOpts.args || [])];
  const browser = await chromium.launch({ ...launchOpts, args });
  return { base: server.url, browser, close: async () => { await browser.close(); await server.close(); } };
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));
