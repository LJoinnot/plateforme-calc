import puppeteer from 'puppeteer-core';
import { createRequire } from "module";
const { reponses: R } = createRequire(import.meta.url)("../aide-corriges.js");

const codes = { prof: 'DEMO-PROF-2026', eleves: ['DEMO-ELV1', 'DEMO-ELV2'] };
const B = process.env.BASE || 'http://localhost:8080/?demo';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 120000 });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function page() { const p = await b.newPage(); await p.setViewport({ width: 1366, height: 820 }); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); p.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0, 300))); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); }); return p; }
async function login(p, code) { await p.goto(B); await p.waitForSelector('#champCode'); await p.type('#champCode', code); await p.click('#boutonConnexion'); await p.waitForFunction(() => !document.querySelector('#champCode'), { timeout: 10000 }); await wait(300); }
async function shot(p, n) { await p.screenshot({ path: `./captures-${n}.png` }); }
async function aller(p, cell) { await p.evaluate(c => window.__tableurCourant.selectionner(c), cell); }
async function saisir(p, cell, txt) { await aller(p, cell); await p.$eval('#ligneSaisie', x => { x.value = ''; x.focus(); }); await p.type('#ligneSaisie', txt); await p.keyboard.press('Enter'); await wait(200); }
async function tableurPret(p) { await p.waitForFunction(() => window.__tableurCourant && document.querySelector('#zoneTableur canvas'), { timeout: 30000 }); await wait(800); }
const el = await page();
await login(el, codes.eleves[0]);
await shot(el, '01-accueil');
await el.goto(B + '#/tableur'); await wait(1000); // écran de lancement (0,5 s en mouvement réduit)
console.log('accueil:', await el.$$eval('.etape', x => x.length), 'étapes');
// Leçon + démo
await el.goto(B + '#/lecon/calc-01-l1'); await el.waitForSelector('#boutonDemo'); await el.click('#boutonDemo');
await wait(9000); await shot(el, '02-demo-en-cours');
await el.waitForFunction(() => !document.querySelector('#boutonDemo').disabled, { timeout: 60000 });
console.log('démo B6 =', await el.evaluate(() => window.__tableurCourant.feuille.getRange('B6').getValue()), '| saisie:', await el.$eval('#ligneSaisie', x => x.value));
await shot(el, '03-demo-fin');
// Entraînement e1 : erreur ; puis plage, puis juste
await el.goto(B + '#/exercice/calc-01-e1'); await tableurPret(el);
await saisir(el, 'B6', '=SOMME(B2;B5)'); await el.click('#boutonVerifier'); await wait(300);
console.log('e1 essai1:', await el.$eval('#retourCorrection', x => x.innerText.replace(/\n+/g, ' | ')));
// saisie directe dans la cellule (clavier) : français traduit
await el.mouse.click(900, 650); await wait(200); await aller(el, 'B6'); await wait(300); console.log('clic -> zone de nom:', await el.$eval('#zoneNom', x => x.value));
await el.keyboard.type('=SOMME(B2:B5)'); await el.keyboard.press('Enter'); await wait(500);
console.log('saisie cellule -> formule interne:', await el.evaluate(() => window.__tableurCourant.feuille.getRange('B6').getFormula()), 'valeur:', await el.evaluate(() => window.__tableurCourant.feuille.getRange('B6').getValue()));
await aller(el, 'B6'); console.log('ligne de saisie affiche:', await el.$eval('#ligneSaisie', x => x.value));
await el.click('#boutonVerifier'); await wait(300);
console.log('e1 essai2:', await el.$eval('#retourCorrection', x => x.innerText.replace(/\n+/g, ' | ')));
await shot(el, '04-entrainement-ok');
// e3 : SI + recopie
await el.goto(B + '#/exercice/calc-01-e3'); await tableurPret(el);
await saisir(el, 'C2', '=SI(B2>10;Réussi;"Échec")'); await el.click('#boutonVerifier'); await wait(300);
console.log('e3 essai1:', (await el.$eval('#retourCorrection', x => x.innerText.replace(/\n+/g, ' | '))).slice(0, 500));
await shot(el, '05-entrainement-erreurs');
// Formatif f1
await el.goto(B + '#/exercice/calc-01-f1'); await tableurPret(el);
const f1 = R('calc-01-f1');
await saisir(el, 'B7', f1.B7); await saisir(el, 'B8', f1.B8); await saisir(el, 'B9', '1280'); await saisir(el, 'B10', '=B7/24');
await el.click('#boutonVerifier'); await el.waitForFunction(() => document.querySelector('#retourCorrection').innerText.length > 5, { timeout: 15000 });
console.log('f1 essai1:', await el.$eval('#retourCorrection', x => x.innerText.replace(/\n+/g, ' | ')));
await shot(el, '06-formatif-retour');
await saisir(el, 'B9', f1.B9); await saisir(el, 'B10', f1.B10);
await el.click('#boutonVerifier'); await wait(1000);
console.log('f1 essai2:', await el.$eval('#retourCorrection', x => x.innerText.replace(/\n+/g, ' | ')));
// Sommatif fermé
await el.goto(B + '#/sommatif'); await wait(800); console.log('sommatif fermé visible:', !!(await el.$('#sommatifFerme')));
// Prof ouvre
const pr = await page(); await login(pr, codes.prof); await pr.waitForSelector('#boutonOuvrir'); await shot(pr, '07-prof');
await pr.bringToFront(); await pr.click('#profDans50'); await pr.click('#boutonOuvrir'); await pr.waitForSelector('#modaleOk'); await pr.click('#modaleOk'); await pr.waitForSelector('#boutonFermer'); const codeEpreuve = await pr.$eval('#profCodeEpreuveValeur', x => x.textContent.trim()); console.log('prof:', await pr.$eval('#profEtatEpreuve', x => x.innerText));
// élève : attend la vérif auto (15 s) puis commence
await el.bringToFront(); await el.waitForSelector('#boutonCommencer', { timeout: 25000 }); await el.type('#sommatifCodeEpreuve', codeEpreuve); await el.click('#boutonCommencer'); await tableurPret(el);
const rep = R('S1');
for (const [c, f] of Object.entries(rep)) await saisir(el, c, f);
await shot(el, '08-sommatif');
await el.click('#boutonRendre'); await el.waitForSelector('#modaleOk'); await el.click('#modaleOk'); await el.waitForSelector('#sommatifConfirmation', { timeout: 15000 });
console.log('confirmation:', await el.$eval('#sommatifConfirmation', x => x.innerText.replace(/\n+/g, ' | ')));
await shot(el, '09-copie-rendue');
await el.goto(B + '#/resultats'); await wait(800); console.log('résultats avant publication:', await el.$eval('#resultatsSommatif', x => x.innerText.replace(/\n+/g, ' | ')));
await pr.bringToFront(); await pr.goto(B + '#/accueil'); await pr.goto(B + '#/prof'); await pr.waitForSelector('#profTablePublication .bouton-publier'); await pr.click('#profTablePublication .bouton-publier'); await wait(1500); await el.bringToFront(); await wait(800);
await el.goto(B + '#/accueil'); await el.goto(B + '#/resultats'); await wait(800); console.log('après publication:', (await el.$eval('#resultatsSommatif', x => x.innerText.replace(/\n+/g, ' | '))).slice(0, 300));
await shot(el, '10-resultats');
// messages prof
await pr.bringToFront(); await pr.type('#profListe', 'Durand;Noah;3TID\nPetit\tInès\t4TQ'); await pr.click('#boutonImporter'); await wait(800);
console.log('messages:', await pr.$$eval('.message-acces', x => x.length)); await shot(pr, '11-prof-messages');
await b.close();
