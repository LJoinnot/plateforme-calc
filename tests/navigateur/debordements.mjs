// Vérifie qu'aucun texte ne déborde de son cadre, dans toutes les vues et fenêtres, à plusieurs largeurs d'écran.
import puppeteer from "puppeteer-core";
import { createRequire } from "module";
const { reponses: R } = createRequire(import.meta.url)("../aide-corriges.js");
const codes = { prof: 'DEMO-PROF-2026', eleves: ['DEMO-ELV1', 'DEMO-ELV2'] };
const B = process.env.BASE || 'http://localhost:8080/?demo';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], protocolTimeout: 90000 });
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const verif = () => {
  // Pour chaque élément visible contenant du texte : son contenu dépasse-t-il de son conteneur « cadre » le plus proche ?
  const cadres = '.code-tableau,.bloc-code-epreuve,.connexions-epreuve,.apercu-barre,.apercu-entete,.apercu-pied,.tableur-avertissement,.heure-limite,.alerte,.bilan-competences li,.remediation-item,.remediation-carte,.encart-remediation,.message-remediation,.compte-a-rebours,.compteur-essais,.tableur-onglets,.pied,.tableur-outils,.tableur-flottant,.palette,.dialogue-calc,.mfc-ligne,.attente-envoi,.etat-enregistrement,.carte,.modale,.notification,.conseil,.tableur-suggestions,.tableur-infobulle,.tableur-sous-menu,.assistant-detail,.assistant-liste,.message-acces,.bilan,.indice-texte,.piege,.demo-legende,.etape a,.bouton,.pastille,.tableur-barre,.tableur-statut,.tableur-menus,.tableur-titre,.barre-haut,td,th';
  const out = [];
  document.querySelectorAll(cadres).forEach((c) => {
    const st = getComputedStyle(c); if (st.display === 'none' || st.visibility === 'hidden' || c.closest('[hidden]')) return;
    const rc = c.getBoundingClientRect(); if (!rc.width) return;
    if (c.scrollWidth > c.clientWidth + 1 && st.overflowX !== 'auto' && st.overflowX !== 'scroll' && !c.closest('.defilement-horizontal')) out.push('scrollWidth ' + c.className + ' : ' + c.textContent.slice(0, 50));
    c.querySelectorAll('*').forEach((k) => {
      if (k.closest('#zoneTableur') && !c.closest('#zoneTableur')) return;
      const r = k.getBoundingClientRect(); if (!r.width || !k.textContent.trim()) return;
      const ks = getComputedStyle(k); if (ks.position === 'absolute' || ks.position === 'fixed') return;
      if (r.right > rc.right + 1.5 || r.left < rc.left - 1.5) {
        let p = k.parentElement, clip = false; while (p && p !== c) { const ps = getComputedStyle(p); if (ps.overflowX !== 'visible') { clip = true; break; } p = p.parentElement; }
        if (!clip && !(st.overflowX === 'auto' || st.overflowX === 'scroll')) out.push(`${c.className.split(' ')[0] || c.tagName} > ${k.tagName}.${String(k.className).split(' ')[0]} : « ${k.textContent.trim().slice(0, 40)} » (${Math.round(r.right - rc.right)} px)`);
      }
    });
  });
  return [...new Set(out)];
};
// Fenêtres d'Univer (suggestions de fonctions, bulle d'aide, bulle d'erreur) : texte dans la carte et carte dans l'écran.
const verifUniver = () => {
  const out = [];
  document.querySelectorAll('[class*="univer-shadow"]').forEach((c) => {
    const st = getComputedStyle(c); if (st.display === 'none' || st.visibility === 'hidden') return;
    const rc = c.getBoundingClientRect(); if (!rc.width || !c.textContent.trim()) return;
    if (rc.right > innerWidth + 1 || rc.left < -1) out.push(`fenêtre Univer hors de l'écran : « ${c.textContent.trim().slice(0, 40)} »`);
    c.querySelectorAll('*').forEach((k) => {
      if (k.children.length || !k.textContent.trim()) return;
      const r = k.getBoundingClientRect(); if (!r.width || r.height === 0) return;
      let p = k.parentElement, clip = false; while (p && p !== c) { if (getComputedStyle(p).overflow !== 'visible' && (p.clientHeight === 0 || p.scrollHeight > p.clientHeight + 1 ? getComputedStyle(p).overflowY !== 'visible' : false)) { clip = true; break; } p = p.parentElement; }
      if (clip) return;
      if (r.right > rc.right + 1.5 || r.left < rc.left - 1.5 || r.bottom > rc.bottom + 1.5) out.push(`fenêtre Univer > « ${k.textContent.trim().slice(0, 40)} » (${Math.round(Math.max(r.right - rc.right, r.bottom - rc.bottom))} px)`);
    });
  });
  return [...new Set(out)];
};
const rapport = {};
for (const largeur of [1366, 1024, 800, 390]) {
  const p = await b.newPage(); await p.setViewport({ width: largeur, height: 860 }); await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); // écran de lancement court
  const noter = async (etat) => { const r = await p.evaluate(verif); if (r.length) rapport[`${largeur}px ${etat}`] = r.slice(0, 6); };
  await p.goto(B); await p.waitForSelector('#champCode'); await noter('connexion');
  await p.type('#champCode', codes.eleves[1]); await p.click('#boutonConnexion'); await wait(1000); await noter('accueil');
  await p.goto(B + '#/tableur'); await wait(800); await noter('parcours tableur');
  // Remédiation : formatif raté sur SOMME → encart, panneau d'accueil, entraînement conseillé à données variables
  await p.goto(B + '#/exercice/calc-01-f1'); await p.waitForFunction(() => window.__tableurCourant && document.querySelector('#zoneTableur canvas'), { timeout: 30000 }); await wait(400);
  await p.evaluate((rep) => { const t = window.__tableurCourant; for (const [c, f] of Object.entries(rep)) t.ecrire(c, f); }, { ...R('calc-01-f1'), B7: '=B2+B3' });
  await p.click('#boutonVerifier'); await p.waitForSelector('#encartRemediation', { timeout: 15000 }).catch(() => {}); await noter('formatif remédiation');
  await p.goto(B + '#/tableur'); await wait(800); await noter('accueil remédiation');
  await p.goto(B + '#/exercice/calc-01-e5'); await p.waitForFunction(() => window.__tableurCourant && document.querySelector('#zoneTableur canvas'), { timeout: 30000 }); await wait(500); await noter('entraînement remédiation');
  for (const l of ['calc-01-l0', 'calc-01-l1', 'calc-01-l2', 'calc-01-l3', 'calc-02-l1', 'calc-03-l1', 'calc-03-l2']) { await p.goto(B + '#/lecon/' + l); await p.waitForSelector('#vueLecon'); await wait(600); await noter('leçon ' + l); }
  await p.goto(B + '#/exercice/calc-01-e3'); await p.waitForFunction(() => window.__tableurCourant && document.querySelector('#zoneTableur canvas'), { timeout: 30000 }); await wait(800);
  await noter('exercice');
  await p.evaluate(() => { window.__tableurCourant.ecrire('C2', '=SI(B2>10;Réussi;"Échec")'); }); await p.click('#boutonVerifier'); await wait(300); await p.click('#boutonVerifier'); await wait(300); await noter('exercice-retour');
  await p.evaluate(() => window.__tableurCourant.selectionner('C9')); await p.$eval('#ligneSaisie', x => { x.value = ''; x.focus(); }); await p.type('#ligneSaisie', '=NB'); await wait(200); await noter('suggestions');
  await p.keyboard.press('Enter'); await p.type('#ligneSaisie', 'C2:C7;'); await wait(200); await noter('infobulle');
  await p.keyboard.press('Escape');
  { // Saisie dans la cellule : suggestions d'Univer, bulle d'aide (ouverte), bulle d'erreur
    const noterU = async (etat) => { if (process.env.DEBUG) console.log(largeur, etat, await p.evaluate(() => [...document.querySelectorAll('[class*="univer-shadow"]')].filter((c) => c.getBoundingClientRect().width && c.textContent.trim()).map((c) => c.textContent.trim().slice(0, 30)))); const r = await p.evaluate(verifUniver); if (r.length) rapport[`${largeur}px ${etat}`] = r.slice(0, 6); };
    const z = await (await p.$('#zoneTableur')).boundingBox();
    await p.mouse.click(z.x + Math.min(420, z.width - 40), z.y + 230); await wait(150);
    await p.keyboard.type('=SO'); await wait(400); await noterU('suggestions Univer');
    await p.keyboard.type('MME.SI.ENS('); await wait(400);
    await p.evaluate(() => { const d = [...document.querySelectorAll('div')].find((x) => x.style.transform && x.style.transform.includes('rotateZ(90deg)')); d && d.click(); }); await wait(300); await noterU("bulle d'aide Univer");
    await p.keyboard.press('Escape'); await wait(150); await p.keyboard.press('Escape'); await wait(150);
    for (const [c, f] of [['E12', '=XYZ(1)'], ['E13', '=1/0'], ['E14', '=RACINE(-1)']]) { await p.evaluate((c, f) => { window.__tableurCourant.ecrire(c, f); window.__tableurCourant.selectionner(c); }, c, f); await wait(400); await noterU("bulle d'erreur " + f); }
    await p.evaluate(() => ['E12', 'E13', 'E14'].forEach((c) => window.__tableurCourant.ecrire(c, ''))); await wait(100);
    if (!z) rapport[`${largeur}px tableur`] = ['zone du tableur introuvable'];
  }
  for (let i = 1; i <= 11; i++) { await p.evaluate((i) => document.querySelector(`#barreMenus button:nth-child(${i})`).click(), i); await wait(100); await noter('menu ' + i); }
  await p.evaluate(() => document.body.click());
  for (const id of ['outilBordures', 'outilFond', 'outilCouleurTexte']) { await p.click('#' + id); await wait(150); await noter('flottant ' + id); await p.mouse.click(5, 5); await wait(100); }
  for (const id of ['outilMfc']) { await p.click('#' + id); await wait(250); await noter('dialogue MFC'); await p.select('#mfcCondition', 'entre'); await noter('dialogue MFC entre'); await p.keyboard.press('Escape'); await wait(100); }
  await p.evaluate(() => { [...document.querySelectorAll('#barreMenus button')].find((x) => x.textContent === 'Format').click(); }); await wait(100);
  await p.evaluate(() => [...document.querySelectorAll('.tableur-sous-menu button')].find((x) => x.textContent.startsWith('Cellules')).click()); await wait(200);
  await noter('dialogue Formatage'); await p.keyboard.press('Escape'); await wait(100);
  await p.click('#boutonAssistant'); await wait(300);
  const noms = await p.$$eval('#assistantListe .assistant-item', x => x.map(n => n.dataset.nom));
  for (const n of noms) { await p.evaluate((n) => document.querySelector(`#assistantListe [data-nom="${n}"]`).click(), n); const r = await p.evaluate(verif); if (r.length) rapport[`${largeur}px assistant ${n}`] = r.slice(0, 3); }
  await p.keyboard.press('Escape'); await wait(100);
  await p.click('#boutonRecommencer'); await wait(200); await noter('modale confirmer'); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('.modale-fond') && document.querySelector('.modale-fond').remove());
  await p.goto(B + '#/resultats'); await wait(800); await noter('résultats');
  await p.goto(B + '#/sommatif'); await wait(800); await noter('sommatif');
  await p.goto(B + '#/lecon/calc-01-l3'); await wait(800); await noter('leçon 3');
  await p.goto(B + '#/exercice/calc-01-f4'); await p.waitForFunction(() => window.__tableurCourant && document.querySelector('#zoneTableur canvas'), { timeout: 30000 }); await wait(600); await noter('formatif 4');
  await p.goto(B + '#/exercice/calc-02-e2'); await p.waitForFunction(() => window.__tableurCourant && document.querySelector('#zoneTableur canvas'), { timeout: 30000 }); await wait(600);
  { const z = await (await p.$('#zoneTableur')).boundingBox(); await p.mouse.click(z.x + Math.min(200, z.width / 2), z.y + 60, { button: 'right' }); await wait(250); await noter('clic droit'); await p.mouse.click(5, 5); await wait(100); }
  await p.evaluate(() => window.__tableurCourant.api.executeCommand('sheet.command.insert-row-before').catch(() => {})); await wait(250); await noter('avertissement grille');
  await p.evaluate(() => { [...document.querySelectorAll('#barreMenus button')].find((x) => x.textContent === 'Format').click(); }); await wait(100);
  await p.evaluate(() => [...document.querySelectorAll('.tableur-sous-menu button')].find((x) => x.textContent.startsWith('Page')).click()); await wait(250); await noter('dialogue Page');
  await p.evaluate(() => { document.querySelector('input[name=pageOrientation][value=paysage]').click(); document.querySelector('#pageEnTete').value = 'Un prénom et un nom de famille particulièrement longs pour tester'; document.querySelector('#dialoguePageOk').click(); }); await wait(200);
  await p.evaluate(() => { [...document.querySelectorAll('#barreMenus button')].find((x) => x.textContent === 'Fichier').click(); }); await wait(100);
  await p.evaluate(() => [...document.querySelectorAll('.tableur-sous-menu button')].find((x) => x.textContent.startsWith('Aperçu')).click()); await wait(300); await noter('aperçu');
  await p.evaluate(() => document.querySelector('#apercuFermer').click()); await wait(100);
  await p.goto(B + '#/donnees'); await wait(500); await noter('données personnelles');
  const pp = await b.newPage(); await pp.setViewport({ width: largeur, height: 860 }); await pp.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await pp.goto(B); await pp.waitForSelector('#champCode'); await pp.type('#champCode', codes.prof); await pp.click('#boutonConnexion'); await wait(1000);
  await pp.goto(B + '#/accueil'); await wait(700); { const r = await pp.evaluate(verif); if (r.length) rapport[`${largeur}px accueil prof`] = r.slice(0, 6); }
  await pp.goto(B + '#/prof'); await pp.waitForSelector('#profEtatEpreuve'); await wait(300);
  { const r = await pp.evaluate(verif); if (r.length) rapport[`${largeur}px prof`] = r.slice(0, 6); }
  await pp.click('#boutonCompetences'); await wait(600);
  { const r = await pp.evaluate(verif); if (r.length) rapport[`${largeur}px prof compétences`] = r.slice(0, 6); }
  if (largeur === 1366) await pp.screenshot({ path: 'captures-prof-preparation.png', fullPage: true });
  await pp.close();
  if (largeur === 1366) { await p.goto(B + '#/sommatif'); await wait(800); await p.screenshot({ path: 'captures-attente-sommatif.png' }); }
  await p.close();
}
const pr = await b.newPage(); await pr.setViewport({ width: 800, height: 860 }); await pr.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await pr.goto(B); await pr.waitForSelector('#champCode'); await pr.type('#champCode', codes.prof); await pr.click('#boutonConnexion'); await wait(1200);
await pr.click('#boutonMessages'); await wait(800);
const r = await pr.evaluate(verif); if (r.length) rapport['800px prof'] = r;
console.log(Object.keys(rapport).length ? JSON.stringify(rapport, null, 1) : 'AUCUN DÉBORDEMENT');
await b.close();
