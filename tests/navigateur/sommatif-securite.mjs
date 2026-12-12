// Code d'épreuve, « +5 min » et fermeture transmis à l'élève en cours d'épreuve, journal des connexions (mode démo).
// Usage : node tools/dev-server.js (redémarré) puis CHROME=/opt/pw-browsers/chromium node sommatif-securite.mjs
import puppeteer from 'puppeteer-core';
const B = process.env.BASE || 'http://localhost:8080/?demo';
const SORTIE = process.env.SORTIE || '.';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 240000 });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
let ok = 0, ko = 0, erreursJs = 0;
const verifier = (nom, cond, info = '') => { if (cond) { ok++; console.log('OK  ', nom, info); } else { ko++; console.log('ÉCHEC', nom, info); } };
async function page() { const p = await b.newPage(); await p.setViewport({ width: 1366, height: 820 }); p.on('pageerror', e => { erreursJs++; console.log('PAGEERROR', e.message.slice(0, 300)); }); return p; }
async function login(p, code) { await p.goto(B); await p.waitForSelector('#champCode'); await p.type('#champCode', code); await p.click('#boutonConnexion'); await p.waitForFunction(() => !document.querySelector('#champCode'), { timeout: 15000 }); await wait(300); }
async function tableurPret(p) { await p.waitForFunction(() => window.__tableurCourant && document.querySelector('#zoneTableur canvas'), { timeout: 30000 }); await wait(800); }
const texte = (p, sel) => p.$eval(sel, x => x.innerText).catch(() => '');

// Prof : ouverture dans 4 minutes, code d'épreuve affiché
const pr = await page();
await pr.evaluate(() => localStorage.clear()).catch(() => {});
await login(pr, 'DEMO-PROF-2026');
await pr.waitForSelector('#boutonOuvrir');
await pr.evaluate(() => { const d = new Date(Date.now() + 4 * 60000); const p = (n) => String(n).padStart(2, '0'); document.querySelector('#profFin').value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; });
await pr.click('#boutonOuvrir'); await pr.waitForSelector('#modaleOk'); await pr.click('#modaleOk');
await pr.waitForSelector('#profCodeEpreuveValeur');
const code = await pr.$eval('#profCodeEpreuveValeur', x => x.textContent.trim());
verifier('prof : code d\'épreuve affiché', /^[2-9A-Z]{4}$/.test(code), code + ' · ' + await texte(pr, '#profCodeEpreuveReste'));
await pr.click('#profCodeAuTableau'); await pr.waitForSelector('#codeTableau');
verifier('prof : code au tableau en grand', (await texte(pr, '#codeTableauValeur')).trim() === code);
await pr.screenshot({ path: `${SORTIE}/captures-code-tableau.png` });
await pr.setViewport({ width: 420, height: 800 }); await wait(300);
const deborde = await pr.evaluate(() => { const m = document.querySelector('#codeTableau'); const r = m.getBoundingClientRect(); return [...m.querySelectorAll('*')].filter(k => { const q = k.getBoundingClientRect(); return q.width && (q.right > r.right + 1 || q.left < r.left - 1); }).map(k => k.className); });
verifier('code au tableau : rien ne déborde sur un petit écran', !deborde.length, deborde.join(','));
await pr.setViewport({ width: 1366, height: 820 });
await pr.click('#codeTableauFermer');

// Élève : faux code refusé, bon code accepté
const el = await page();
await login(el, 'DEMO-ELV1');
await el.goto(B + '#/sommatif'); await el.waitForSelector('#boutonCommencer', { timeout: 20000 });
verifier('élève : champ du code d\'épreuve', !!(await el.$('#sommatifCodeEpreuve')));
await el.type('#sommatifCodeEpreuve', 'ZZZZ'); await el.click('#boutonCommencer'); await wait(1200);
verifier('élève : faux code refusé', /incorrect ou périmé/.test(await el.$eval('body', x => x.innerText)) && !(await el.$('#sommatifTableur')));
await el.$eval('#sommatifCodeEpreuve', x => { x.value = ''; }); await el.type('#sommatifCodeEpreuve', code.toLowerCase());
await el.click('#boutonCommencer'); await tableurPret(el);
await el.evaluate(() => window.__tableurCourant.ecrire('D2', '=B2*C2'));
const avant = await texte(el, '#compteARebours');

// Prof : +5 min, l'élève le voit à la sauvegarde suivante (au plus 30 s)
await pr.bringToFront(); await pr.reload(); await pr.waitForSelector('#profPlus5'); await pr.click('#profPlus5'); await wait(800);
await el.bringToFront();
await el.waitForFunction((a) => { const t = document.querySelector('#compteARebours'); return t && t.innerText.split('fin à ')[1] !== a.split('fin à ')[1]; }, { timeout: 45000, polling: 500 }, avant).catch(() => {});
const apres = await texte(el, '#compteARebours');
verifier('élève : « +5 min » reçu pendant l\'épreuve', apres.split('fin à ')[1] !== avant.split('fin à ')[1], `${avant} → ${apres}`);

// Prof : connexions de l'épreuve
await pr.bringToFront(); await pr.reload(); await pr.waitForSelector('#profTableConnexions', { timeout: 15000 }).catch(() => {});
const cx = await texte(pr, '#profConnexions');
verifier('prof : connexions (élève, codes faux, jamais connectés)', /Camille/.test(cx) && /Jamais connectés/.test(cx) && /Léa/.test(cx), cx.replace(/\s+/g, ' ').slice(0, 200));
await pr.screenshot({ path: `${SORTIE}/captures-connexions.png`, fullPage: true });

// Prof : fermeture anticipée, la copie de l'élève part toute seule
await pr.click('#boutonFermer'); await wait(800);
await el.bringToFront();
await el.waitForSelector('#sommatifConfirmation', { timeout: 60000 }).catch(() => {});
verifier('élève : fermeture reçue, copie envoyée', !!(await el.$('#sommatifConfirmation')), (await texte(el, '#sommatifConfirmation')).replace(/\n+/g, ' | ').slice(0, 120));
await pr.bringToFront(); await pr.reload(); await pr.waitForSelector('#profCopies', { timeout: 15000 }).catch(() => {});
verifier('prof : copie reçue', /Camille/.test(await texte(pr, '#profCopies')));

verifier('aucune erreur JavaScript', erreursJs === 0, String(erreursJs));
console.log(`${ok} OK, ${ko} échec(s)`);
await b.close();
process.exit(ko ? 1 : 0);
