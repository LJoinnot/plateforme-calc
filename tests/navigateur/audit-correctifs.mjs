// Vérifie dans un vrai navigateur les correctifs de l'audit (mode démo) :
// heure limite + envoi automatique, suivi prof, grille protégée, clic droit, annulation, styles, mise en page, aperçu, essais.
// Usage : node tools/dev-server.js (redémarré) puis CHROME=/opt/pw-browsers/chromium node audit-correctifs.mjs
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
const T = (p, fn, ...a) => p.evaluate(fn, ...a);

// ---------- 1. Prof : ouverture impossible sans heure limite, puis heure limite dans ~1 minute
const pr = await page();
await T(pr, () => localStorage.clear()).catch(() => {});
await login(pr, 'DEMO-PROF-2026');
await pr.waitForSelector('#boutonOuvrir');
await pr.click('#boutonOuvrir'); await wait(400);
verifier('ouverture refusée sans heure limite', !(await pr.$('#modaleOk')) && (await pr.$eval('body', x => x.innerText)).includes("heure limite"));
const finProche = await T(pr, () => { const d = new Date(Date.now() + 75000); d.setSeconds(0, 0); if (d - Date.now() < 40000) d.setMinutes(d.getMinutes() + 1); const p = (n) => String(n).padStart(2, '0'); document.querySelector('#profFin').value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; return d.getTime(); });
await pr.click('#boutonOuvrir'); await pr.waitForSelector('#modaleOk'); await pr.click('#modaleOk');
await pr.waitForSelector('#profHeureLimite');
verifier('prof : heure limite affichée avec +5 min', !!(await pr.$('#profPlus5')), await pr.$eval('#profHeureLimite', x => x.innerText.slice(0, 80)));
const codeEpreuve = await pr.$eval('#profCodeEpreuveValeur', x => x.textContent.trim());

// ---------- 2. Élève : compte à rebours puis envoi automatique
const el = await page();
await login(el, 'DEMO-ELV2');
await el.goto(B + '#/sommatif'); await el.waitForSelector('#boutonCommencer', { timeout: 20000 });
verifier('élève : heure limite annoncée avant de commencer', !!(await el.$('#sommatifHeureLimite')));
await el.type('#sommatifCodeEpreuve', codeEpreuve);
await el.click('#boutonCommencer'); await tableurPret(el);
await el.waitForSelector('#compteARebours');
const cpt = await el.$eval('#compteARebours', x => x.innerText);
verifier('élève : compte à rebours', /min .* s · fin à/.test(cpt), cpt);
await T(el, () => { const t = window.__tableurCourant; t.ecrire('D2', '=B2*C2'); });
await el.screenshot({ path: `${SORTIE}/captures-compte-a-rebours.png` });
const reste = finProche - Date.now();
console.log(`… attente de l'heure limite (${Math.round(reste / 1000)} s)`);
await el.waitForSelector('#sommatifConfirmation', { timeout: reste + 30000 });
const conf = await el.$eval('#sommatifConfirmation', x => x.innerText);
verifier('envoi automatique à l’heure limite', /automatiquement/.test(conf), conf.replace(/\n+/g, ' | ').slice(0, 140));

// ---------- 3. Prof : copie reçue, mode de remise affiché
await pr.bringToFront(); await pr.reload(); await pr.waitForSelector('#profEtatEpreuve');
await pr.waitForSelector('#profCopies', { timeout: 10000 }).catch(() => {});
const copies = await pr.$eval('#profCopies', x => x.innerText).catch(() => '');
verifier('prof : copie « Automatique (heure limite) » + Autoriser à recommencer', /Automatique \(heure limite\)/.test(copies) && /Autoriser à recommencer/.test(copies), copies.replace(/\s+/g, ' ').slice(0, 160));
await pr.screenshot({ path: `${SORTIE}/captures-prof-suivi.png`, fullPage: false });
await pr.click('#boutonCompetences');
await pr.waitForFunction(() => /Élève|Pas encore/.test(document.querySelector('#profTableCompetences').innerText), { timeout: 15000, polling: 200 }).catch(() => {});
const comp = await pr.$eval('#profTableCompetences', x => x.innerText.replace(/\s+/g, ' '));
verifier('prof : tableau par compétence', /Léa Martin/.test(comp) && /Fonction SI|Calculs/.test(comp), comp.slice(0, 160));

// ---------- 4. Tableur : clic droit, grille protégée, annulation, styles, mise en page, aperçu
await el.bringToFront(); await el.goto(B + '#/exercice/calc-01-e1'); await tableurPret(el);
verifier('onglet « Feuille1 » et pas de barre de feuilles Univer', !!(await el.$('#ongletsFeuilles')));
const zone = await el.$('#zoneTableur'); const bb = await zone.boundingBox();
await el.mouse.click(bb.x + 150, bb.y + 80, { button: 'right' }); await wait(400);
const menu = await el.$eval('#menuContextuel', x => x.innerText).catch(() => '');
verifier('clic droit en français', /Formater les cellules/.test(menu) && /Couper/.test(menu), menu.replace(/\s+/g, ' ').slice(0, 120));
await el.screenshot({ path: `${SORTIE}/captures-clic-droit.png` });
await el.keyboard.press('Escape'); await el.mouse.click(bb.x + 300, bb.y + 200); await wait(200);
const avant = await T(el, () => window.__tableurCourant.feuille.getRange('A2').getValue());
await T(el, async () => { const t = window.__tableurCourant; t.selectionner('A2'); try { await t.api.executeCommand('sheet.command.insert-row-before'); } catch (e) { /* refusé */ } });
await wait(400);
const apres = await T(el, () => window.__tableurCourant.feuille.getRange('A2').getValue());
verifier('insertion de ligne bloquée', avant === apres && !!(await el.$('.tableur-avertissement')), `${avant} → ${apres}`);
// annulation en un seul Ctrl+Z après une formule tapée en français dans la cellule
await T(el, () => window.__tableurCourant.selectionner('B6'));
await el.mouse.click(bb.x + 300, bb.y + 200); await T(el, () => window.__tableurCourant.selectionner('B6')); await wait(300);
await el.keyboard.type('=SOMME(B2:B5)'); await el.keyboard.press('Enter'); await wait(500);
const f1 = await T(el, () => window.__tableurCourant.feuille.getRange('B6').getFormula());
await T(el, () => window.__tableurCourant.api.undo()); await wait(500);
const f2 = await T(el, () => window.__tableurCourant.feuille.getRange('B6').getFormula() || window.__tableurCourant.feuille.getRange('B6').getValue() || '');
await T(el, () => window.__tableurCourant.api.redo()); await wait(500);
const f3 = await T(el, () => window.__tableurCourant.feuille.getRange('B6').getFormula());
verifier('un seul Annuler suffit, Rétablir remet la formule', f1 === '=SUM(B2:B5)' && !f2 && f3 === '=SUM(B2:B5)', `${f1} / « ${f2} » / ${f3}`);
// styles et mise en page
await el.goto(B + '#/exercice/calc-02-e2'); await tableurPret(el);
await T(el, () => window.__tableurCourant.selectionner('A2'));
await el.evaluate(() => [...document.querySelectorAll('.tableur-menu')].find(b => b.textContent === 'Styles').click()); await wait(200);
await el.evaluate(() => [...document.querySelectorAll('.tableur-sous-menu button')].find(b => b.textContent.startsWith('Bon')).click()); await wait(300);
const bg = await T(el, () => window.__tableurCourant.lireMiseEnForme().cellules.A2);
verifier('menu Styles › Bon', bg && bg.bg === '#CCFFCC', JSON.stringify(bg));
await el.evaluate(() => [...document.querySelectorAll('.tableur-menu')].find(b => b.textContent === 'Format').click()); await wait(200);
await el.evaluate(() => [...document.querySelectorAll('.tableur-sous-menu button')].find(b => b.textContent.startsWith('Page')).click());
await el.waitForSelector('#dialoguePage');
await el.click('input[name=pageOrientation][value=paysage]'); await el.click('#pageCentrerH');
await el.type('#pageEnTete', 'Léa Martin'); await el.type('#pagePied', 'Page 1');
await el.screenshot({ path: `${SORTIE}/captures-format-page.png` });
await el.click('#dialoguePageOk'); await wait(300);
const pg = await T(el, () => window.__tableurCourant.lireMiseEnForme().page);
verifier('Format › Page enregistré', pg.orientation === 'paysage' && pg.centrerH && pg.enTete === 'Léa Martin', JSON.stringify(pg));
await el.click('#boutonVerifier'); await wait(500);
verifier('entraînement mise en page juste', (await el.$eval('#retourCorrection', x => x.innerText)).includes('Tout est juste'));
await el.evaluate(() => [...document.querySelectorAll('.tableur-menu')].find(b => b.textContent === 'Fichier').click()); await wait(200);
await el.evaluate(() => [...document.querySelectorAll('.tableur-sous-menu button')].find(b => b.textContent.startsWith('Aperçu')).click());
await el.waitForSelector('#apercuPage');
const dim = await el.$eval('#apercuPage', x => ({ w: x.offsetWidth, h: x.offsetHeight, txt: x.innerText }));
verifier('aperçu paysage avec en-tête et pied', dim.w > dim.h && dim.txt.includes('Léa Martin') && dim.txt.includes('Page 1'), `${dim.w}×${dim.h}`);
await el.screenshot({ path: `${SORTIE}/captures-apercu.png` });
await el.click('#apercuFermer');
// essais au formatif
await el.goto(B + '#/exercice/calc-01-f1'); await tableurPret(el);
const ess = await el.$eval('#compteurEssais', x => x.innerText).catch(() => '');
verifier('compteur d’essais au formatif', /Essais : \d+ sur 5/.test(ess), ess);
verifier('aucune erreur JavaScript', erreursJs === 0, String(erreursJs));
console.log(`${ok} OK, ${ko} échec(s)`);
await b.close();
process.exit(ko ? 1 : 0);
