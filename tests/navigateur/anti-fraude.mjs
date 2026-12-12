// Anti-fraude (mode démo) : code masqué, aucun code stocké dans le navigateur, une seule session par élève,
// épreuve liée au PC de départ (refus ailleurs, puis « Autoriser à changer de PC »), déconnexion après 20 min.
// Usage : node tools/dev-server.js (redémarré) puis CHROME=/opt/pw-browsers/chromium node anti-fraude.mjs
import puppeteer from 'puppeteer-core';
const B = process.env.BASE || 'http://localhost:8080/?demo';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 240000 });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
let ok = 0, ko = 0, erreursJs = 0;
const verifier = (nom, cond, info = '') => { if (cond) { ok++; console.log('OK  ', nom, info); } else { ko++; console.log('ÉCHEC', nom, info); } };
async function page() { const p = await b.newPage(); await p.setViewport({ width: 1366, height: 820 }); p.on('pageerror', e => { erreursJs++; console.log('PAGEERROR', e.message.slice(0, 300)); }); return p; }
async function login(p, code) { await p.goto(B); await p.waitForSelector('#champCode'); await p.type('#champCode', code); await p.click('#boutonConnexion'); await p.waitForFunction(() => !document.querySelector('#champCode'), { timeout: 15000 }); await wait(300); }
const texte = (p, sel) => p.$eval(sel, x => x.innerText).catch(() => '');
const corps = (p) => p.$eval('body', x => x.innerText);

// Page de connexion : code masqué, bouton Afficher
const pr = await page();
await pr.goto(B); await pr.evaluate(() => { localStorage.clear(); sessionStorage.clear(); indexedDB.deleteDatabase('plateforme-calc-cles'); }); await pr.reload();
await pr.waitForSelector('#champCode');
verifier('connexion : code masqué', (await pr.$eval('#champCode', x => x.type)) === 'password');
await pr.type('#champCode', 'abc'); await pr.click('#voirCode');
verifier('connexion : « Afficher » montre le code', (await pr.$eval('#champCode', x => x.type)) === 'text');
await pr.click('#voirCode'); await pr.$eval('#champCode', x => { x.value = ''; });
await pr.setViewport({ width: 320, height: 640 }); await wait(200);
const deb = await pr.evaluate(() => { const c = document.querySelector('#formConnexion').getBoundingClientRect(); return [...document.querySelectorAll('#formConnexion *')].filter(k => { const q = k.getBoundingClientRect(); return q.width && (q.right > c.right + 1 || q.left < c.left - 1); }).map(k => k.id || k.className); });
verifier('connexion : rien ne déborde à 320 px', !deb.length, deb.join(','));
await pr.setViewport({ width: 1366, height: 820 });

// Prof : ouverture de l'épreuve (code d'épreuve affiché)
await login(pr, 'DEMO-PROF-2026');
await pr.waitForSelector('#boutonOuvrir');
await pr.evaluate(() => { const d = new Date(Date.now() + 30 * 60000); const p = (n) => String(n).padStart(2, '0'); document.querySelector('#profFin').value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; });
await pr.click('#boutonOuvrir'); await pr.waitForSelector('#modaleOk'); await pr.click('#modaleOk');
await pr.waitForSelector('#profCodeEpreuveValeur');
const codeEp = await pr.$eval('#profCodeEpreuveValeur', x => x.textContent.trim());

// PC A : Léa commence l'épreuve
const a = await page();
await login(a, 'DEMO-ELV2');
const stock = await a.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== 'plateforme-calc:demo:classeur')) + JSON.stringify(sessionStorage));
verifier('navigateur : aucun code personnel stocké', !/DEMO-ELV2|DEMOELV2/i.test(stock));
await a.goto(B + '#/sommatif'); await a.waitForSelector('#boutonCommencer', { timeout: 20000 });
await a.type('#sommatifCodeEpreuve', codeEp); await a.click('#boutonCommencer');
await a.waitForFunction(() => window.__tableurCourant && document.querySelector('#sommatifTableur canvas'), { timeout: 30000 }); await wait(800);
verifier('PC A : épreuve commencée', !!(await a.$('#sommatifTableur')));
const cles = await a.evaluate(() => new Promise((ok) => { const r = indexedDB.open('plateforme-calc-cles'); r.onsuccess = () => { const tx = r.result.transaction('cles'); const q = tx.objectStore('cles').getAll(); q.onsuccess = () => ok(q.result.map(c => ({ extractable: c.privee.extractable, type: c.privee.type }))); }; }));
verifier('PC A : clé privée non extractable', cles.length === 1 && cles[0].extractable === false && cles[0].type === 'private', JSON.stringify(cles));
await a.evaluate(() => window.__tableurCourant.ecrire('D2', '=B2*C2'));
await a.close();

// « PC B » : autre poste, sans la clé (même code personnel)
const pb = await page();
await pb.goto(B); await pb.evaluate(() => { localStorage.setItem('plateforme-calc:poste', 'autre-pc-' + Date.now()); sessionStorage.clear(); indexedDB.deleteDatabase('plateforme-calc-cles'); });
await login(pb, 'DEMO-ELV2');
await pb.goto(B + '#/sommatif'); await pb.waitForSelector('#boutonCommencer', { timeout: 20000 });
await pb.click('#boutonCommencer'); await wait(1500);
verifier('PC B : reprise refusée', /autre ordinateur/.test(await corps(pb)) && !(await pb.$('#sommatifTableur')));

// Prof : refus visible, autorisation de changer de PC
// (le « PC B » simulé partage le stockage de cet onglet : le poste a changé, le prof se reconnecte)
await pr.bringToFront(); await pr.reload(); await pr.waitForSelector('#messageConnexion', { timeout: 15000 }).catch(() => {});
verifier('jeton utilisé depuis un autre poste : session refusée', /expiré/.test(await texte(pr, '#messageConnexion')));
await pr.evaluate(() => sessionStorage.clear()); await login(pr, 'DEMO-PROF-2026'); await pr.waitForSelector('#profTableConnexions', { timeout: 15000 });
const ligne = await pr.evaluate(() => [...document.querySelectorAll('#profTableConnexions tbody tr')].map(t => t.innerText).find(t => /Léa/.test(t)) || '');
verifier('prof : tentative sur un autre PC signalée', /⚠ 1/.test(ligne), ligne.replace(/\s+/g, ' '));
await pr.evaluate(() => [...document.querySelectorAll('#profTableConnexions tbody tr')].find(t => /Léa/.test(t.innerText)).querySelector('.bouton-changer-pc').click());
await pr.waitForSelector('#modaleOk'); await pr.click('#modaleOk'); await wait(1200);
verifier('prof : changement de PC autorisé', /peut reprendre/.test(await corps(pr)));

await pb.bringToFront();
await pb.click('#boutonCommencer');
await pb.waitForFunction(() => window.__tableurCourant && document.querySelector('#sommatifTableur canvas'), { timeout: 30000 }).catch(() => {}); await wait(1000);
verifier('PC B : reprise acceptée après autorisation', !!(await pb.$('#sommatifTableur')));
const d2 = await pb.evaluate(() => window.__tableurCourant && window.__tableurCourant.lireReponses(['D2']).D2);
verifier('PC B : travail sauvegardé repris', d2 === '=B2*C2', String(d2));
await pb.evaluate(() => { window.confirm = () => true; });
await pb.click('#boutonRendre'); await pb.waitForSelector('#modaleOk'); await pb.click('#modaleOk');
await pb.waitForSelector('#sommatifConfirmation', { timeout: 20000 }).catch(() => {});
verifier('PC B : copie rendue (signée par ce PC)', !!(await pb.$('#sommatifConfirmation')));

// Une seule session : Camille se connecte sur un second onglet, le premier est renvoyé à la connexion
const c1 = await page();
await login(c1, 'DEMO-ELV1');
const c2 = await page();
await login(c2, 'DEMO-ELV1');
// sans rien toucher : la vérification de chaque minute (ou le retour sur l'onglet) suffit
await c1.bringToFront();
await c1.waitForSelector('#champCode', { timeout: 75000 }).catch(() => {});
verifier('une seule session : l\'ancienne est coupée', /autre ordinateur/.test(await texte(c1, '#messageConnexion')), await texte(c1, '#messageConnexion'));

// Déconnexion automatique après 20 minutes sans activité
await c2.bringToFront();
await c2.evaluate(() => sessionStorage.setItem('plateforme-calc-activite', String(Date.now() - 21 * 60000)));
await c2.waitForSelector('#champCode', { timeout: 40000 }).catch(() => {});
verifier('20 min sans activité : déconnecté', /20 minutes/.test(await texte(c2, '#messageConnexion')), await texte(c2, '#messageConnexion'));

// Le professeur (code projeté, suivi en direct) n'est pas déconnecté après 20 minutes, seulement après 2 heures
await pr.bringToFront();
await pr.evaluate(() => sessionStorage.setItem('plateforme-calc-activite', String(Date.now() - 25 * 60000)));
await wait(32000);
verifier('prof : toujours connecté après 25 min sans activité', !!(await pr.$('#vueProf')) && !(await pr.$('#champCode')));
await pr.evaluate(() => sessionStorage.setItem('plateforme-calc-activite', String(Date.now() - 121 * 60000)));
await pr.waitForSelector('#champCode', { timeout: 40000 }).catch(() => {});
verifier('prof : déconnecté après 2 h sans activité', /2 heures/.test(await texte(pr, '#messageConnexion')), await texte(pr, '#messageConnexion'));

verifier('aucune erreur JavaScript', erreursJs === 0, String(erreursJs));
console.log(`${ok} OK, ${ko} échec(s)`);
await b.close();
process.exit(ko ? 1 : 0);
