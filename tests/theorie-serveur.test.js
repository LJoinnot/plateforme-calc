// theorie-serveur.test.js — Correction serveur des modules théoriques (Matériel, Logiciels, Clavier, Traitement de texte : Theorie.gs)
// avec le vrai Code.gs dans le harnais Apps Script. Les corrigés viennent de TheorieExercices.gs (privé, généré par
// tools/corriges-theorie.js) ; les réponses parfaites sont déduites des critères, jamais écrites ici.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const H = require("../tools/gas-harness.js");
const E = require("../modules/theorie/js/moteur/theorie-engine.js");
global.AstroPython = global.AstroPython || require("../modules/programmation/js/moteur/astro-python.js");
global.AstroReseau = require("../modules/reseau/js/moteur/astro-reseau.js");
const { reponsesParfaites } = require("./aide-theorie.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

if (!fs.existsSync(path.join(__dirname, "..", "apps-script", "theorie", "TheorieExercices.gs"))) {
  console.log("theorie-serveur : corrigés privés absents (node tools/corriges-theorie.js <theorie-formatifs.json>), tests sautés.");
  process.exit(0);
}
const gas = H();
const C = gas.context;
gas.run("initialiserClasseur");
const prof = Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]])).CodeProfesseur;
const importer = (nom, prenom) => gas.post({ action: "admin.eleves.importer", code: prof, liste: "Nom;Prénom;Classe\n" + nom + ";" + prenom + ";3TID\n" }).messages[0].code;
const eleve = importer("Dupont", "Camille");
const J = (x) => JSON.parse(JSON.stringify(x)); // objets du harnais (autre contexte) → objets ordinaires
const FORMATIFS = J(C.THEORIE_FORMATIFS_PRIVES), SOMMATIFS = J(C.THEORIE_SOMMATIFS_PRIVES);
const DOSSIER = { mat: "materiel/contenu", log: "logiciels/contenu", cla: "clavier/contenu", txt: "traitement-texte/contenu", dia: "presentations/contenu",
  blo: "programmation/contenu/blocs", mpy: "programmation/contenu/python-editeur", pyt: "programmation/contenu/python", sec: "securite/contenu", res: "reseau/contenu" };
const publics = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "modules", DOSSIER[id.slice(0, 3)], id + ".json"), "utf8"));

t("onglets Matériel et Logiciels créés par l'initialisation", () => {
  for (const m of ["Matériel", "Logiciels", "Clavier", "Texte", "Diapo", "Blocs", "Python éditeur", "Python", "Sécurité", "Réseau"]) for (const o of ["Formatif", "Progression", "Corrigés", "Sommatif", "Brouillons", "Connexions sommatif"]) assert.ok(gas.sheets[m + " - " + o], m + " - " + o);
});
t("56 formatifs et 10 sommatifs privés", () => {
  assert.strictEqual(Object.keys(FORMATIFS).length, 56);
  assert.deepStrictEqual(Object.keys(SOMMATIFS).sort(), ["blo-eval-s1", "cla-eval-s1", "dia-eval-s1", "log-eval-s1", "mat-eval-s1", "mpy-eval-s1", "pyt-eval-s1", "res-eval-s1", "sec-eval-s1", "txt-eval-s1"]);
});
for (const [id, ex] of Object.entries(FORMATIFS)) {
  t(`${id} : énoncé public identique au corrigé, sans solution`, () => {
    const p = publics(id);
    assert.deepStrictEqual(p.taches.map((x) => x.id), ex.taches.map((x) => x.id));
    assert.deepStrictEqual(p.taches, ex.taches.map(E.publique));
  });
  t(`${id} : copie vide refusée avec conseils, sans critère renvoyé`, () => {
    const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: id, reponses: {} });
    assert.strictEqual(r.ok, true, r.erreur); assert.strictEqual(r.valide, false);
    assert.ok(r.resultats.some((x) => !x.ok && x.message));
    const txt = JSON.stringify(r);
    for (const c of ["bonnes", "paires", "solution", "verifs", "attendu"]) assert.ok(!txt.includes(`"${c}"`), c);
  });
  t(`${id} : réponse parfaite validée`, () => {
    const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: id, reponses: reponsesParfaites(ex.taches, E, id) });
    assert.strictEqual(r.ok, true, r.erreur);
    assert.strictEqual(r.valide, true, JSON.stringify(r.resultats.filter((x) => !x.ok)));
    assert.strictEqual(r.score, r.max); assert.strictEqual(r.essai, 2);
  });
}
t("lignes dans « Matériel - Formatif » et « Logiciels - Formatif », pas ailleurs", () => {
  assert.strictEqual(gas.rows("Matériel - Formatif").length, 10);
  assert.strictEqual(gas.rows("Logiciels - Formatif").length, 10);
  assert.strictEqual(gas.rows("Clavier - Formatif").length, 10);
  assert.strictEqual(gas.rows("Texte - Formatif").length, 10);
  assert.strictEqual(gas.rows("Diapo - Formatif").length, 10);
  assert.strictEqual(gas.rows("Tableur - Formatif").length, 0);
  assert.strictEqual(gas.rows("Web - Formatif").length, 0);
});
t("progression renvoyée à la connexion", () => {
  const r = gas.post({ action: "connexion", code: eleve });
  assert.strictEqual(r.progression["mat-03-f1"].valide, true);
  assert.strictEqual(r.progression["log-03-f1"].valide, true);
});
t("indice d'un formatif", () => {
  const e2 = importer("Martin", "Lou");
  const r = gas.post({ action: "formatif.indice", code: e2, exId: "log-05-f1" });
  assert.strictEqual(r.ok, true, r.erreur); assert.ok(r.indice && r.indice.length > 10);
});
t("entraînement : recorrigé par le serveur, réussite = booster de l'album du module", () => {
  const ex = J(C.THEORIE_ENTRAINEMENTS["mat-03-e1"]);
  assert.ok(ex, "entraînement synchronisé");
  const rate = gas.post({ action: "entrainement.valider", code: eleve, exId: "mat-03-e1", reponses: {}, idEnvoi: "m1" });
  assert.strictEqual(rate.reussi, false);
  const ok = gas.post({ action: "entrainement.valider", code: eleve, exId: "mat-03-e1", reponses: reponsesParfaites(ex.taches, E), idEnvoi: "m2" });
  assert.strictEqual(ok.reussi, true, JSON.stringify(ok)); assert.ok(ok.gains.length >= 1, JSON.stringify(ok.gains));
  assert.ok(gas.rows("Matériel - Progression").some((l) => l[5] === "mat-03-e1" && l[7] === "reussi"));
  const b = gas.post({ action: "boosters.etat", code: eleve }).boosters.find((x) => x.app === "mat");
  assert.ok(b, "booster de l'album Matériel");
  const o = gas.post({ action: "boosters.ouvrir", code: eleve, idBooster: b.id });
  assert.ok(o.ouvert.cartes.length >= 5);
  o.ouvert.cartes.forEach((c) => assert.strictEqual(c.app, "mat", c.id));
});
t("boosters : chaque album ne tire que ses cartes", () => {
  for (let i = 0; i < 20; i++) for (const app of ["mat", "log", "cla", "txt", "dia"]) C.tirerBooster(eleve, "entrainement", C.cfgBoosters(), null, app).forEach((c) => assert.strictEqual(C.carteParId(c.id).app, app));
  assert.strictEqual(C.appDuBooster("log-03-e1"), "log");
  assert.strictEqual(C.appDuBooster("mat-01-f1"), "mat");
  assert.strictEqual(C.appDuBooster("bonus3j:log:2026-12-13"), "log");
  assert.strictEqual(C.appDuBooster("cla-02-e1"), "cla");
  assert.strictEqual(C.appDuBooster("txt-03-f1"), "txt");
  assert.strictEqual(C.appDuBooster("dia-04-e2"), "dia");
  assert.strictEqual(C.appDuBooster("bonus3j:dia:2026-12-14"), "dia");
});
t("défi de carte : énoncé sans solution, raté puis réussi = shiny", () => {
  const e = gas.post({ action: "boosters.etat", code: eleve });
  const id = Object.keys(e.collection).find((k) => C.carteParId(k).app === "mat" && !e.collection[k].shiny);
  assert.ok(id, "une carte Matériel dans l'album");
  const pub = e.cartes.find((x) => x.id === id);
  assert.ok(!/"(bonnes|paires|solution|ordre|attendu)"/.test(JSON.stringify(pub.defi)), JSON.stringify(pub.defi));
  const c = J(C.carteParId(id));
  const rate = gas.post({ action: "carte.defi", code: eleve, carteId: id, reponses: {} });
  assert.strictEqual(rate.valide, false);
  const ok = gas.post({ action: "carte.defi", code: eleve, carteId: id, reponses: reponsesParfaites(c.defi.taches, E) });
  assert.strictEqual(ok.valide, true, JSON.stringify(ok)); assert.strictEqual(ok.shiny, true);
});
t("parchemin : les albums Matériel et Logiciels comptent (modules ouverts le 13/12)", () => {
  const albums = C.albumsParchemin(eleve);
  for (const app of ["mat", "log"]) { const a = albums.find((x) => x.id === app); assert.ok(a && a.total === 24, JSON.stringify(albums)); }
});
t("parchemin : les albums Clavier et Traitement de texte comptent (modules ouverts le 14/12)", () => {
  const albums = C.albumsParchemin(eleve);
  for (const app of ["cla", "txt"]) { const a = albums.find((x) => x.id === app); assert.ok(a && a.total === 24, JSON.stringify(albums)); }
});

t("parchemin : l'album Présentations compte (module ouvert le 14/12)", () => {
  const albums = C.albumsParchemin(eleve);
  const a = albums.find((x) => x.id === "dia"); assert.ok(a && a.total === 24, JSON.stringify(albums));
});
t("entraînement Sécurité : la corbeille de départ est connue du serveur (restaurer, puis vider)", () => {
  const ex = J(C.THEORIE_ENTRAINEMENTS["sec-04-e2"]);
  assert.ok(ex, "entraînement synchronisé");
  const x = ex.taches.find((k) => k.type === "explorateur" && k.corbeille);
  assert.ok(x && x.corbeille.length === 2, "la tâche garde sa corbeille de départ côté serveur");
  const parfaites = reponsesParfaites(ex.taches, E, "sec-04-e2");
  const videeTropTot = Object.assign({}, parfaites, { [x.id]: { fichiers: x.depart, corbeille: [] } });
  assert.strictEqual(gas.post({ action: "entrainement.valider", code: eleve, exId: "sec-04-e2", reponses: videeTropTot, idEnvoi: "s4a" }).reussi, false, "corbeille vidée sans restaurer : pas réussi");
  const ok = gas.post({ action: "entrainement.valider", code: eleve, exId: "sec-04-e2", reponses: parfaites, idEnvoi: "s4b" });
  assert.strictEqual(ok.reussi, true, JSON.stringify(ok).slice(0, 300));
});
t("entraînement Présentations : recorrigé par le serveur, booster gagné", () => {
  const ex = J(C.THEORIE_ENTRAINEMENTS["dia-04-e2"]);
  assert.ok(ex, "entraînement synchronisé");
  assert.strictEqual(gas.post({ action: "entrainement.valider", code: eleve, exId: "dia-04-e2", reponses: {}, idEnvoi: "d1" }).reussi, false);
  const ok = gas.post({ action: "entrainement.valider", code: eleve, exId: "dia-04-e2", reponses: reponsesParfaites(ex.taches, E), idEnvoi: "d2" });
  assert.strictEqual(ok.reussi, true, JSON.stringify(ok));
  assert.ok(gas.rows("Diapo - Progression").some((l) => l[5] === "dia-04-e2" && l[7] === "reussi"));
  assert.ok(ok.gains.length >= 1, JSON.stringify(ok.gains)); // booster gagné (en réserve si le plafond du jour est atteint), tiré dans l'album Présentations
});
t("prof : essais supplémentaires accordés sur un formatif du Clavier (et listé dans le panneau)", () => {
  const e3 = importer("Bonus", "Zoé");
  const et = gas.post({ action: "admin.etat", code: prof });
  for (const id of ["cla-01-f1", "txt-02-f1", "mat-01-f1", "web-01-f1"]) assert.ok(et.tousFormatifs.some((f) => f.id === id && f.module), id);
  const avant = gas.post({ action: "connexion", code: e3 }).essaisMax;
  const r = gas.post({ action: "admin.recommencer", code: prof, cible: e3, exId: "cla-01-f1" });
  assert.strictEqual(r.ok, true, r.erreur);
  assert.strictEqual(C.essaisPermis(C.lireConfig(), C.normaliserCode(e3), "cla-01-f1"), avant + 2);
});
// ---------------------------------------------------------------------------- Sommatifs
gas.run("ecrireConfig", "CodeEpreuve", "NON");
const fin = () => new Date(Date.now() + 3600000).toISOString();
for (const [idS, S] of Object.entries(SOMMATIFS)) {
  const pre = { mat: "Matériel", log: "Logiciels", cla: "Clavier", txt: "Texte", dia: "Diapo", blo: "Blocs", mpy: "Python éditeur", pyt: "Python", sec: "Sécurité", res: "Réseau" }[idS.slice(0, 3)];
  const a = importer("Leroy" + idS.slice(0, 3), "Sam"), b = importer("Noel" + idS.slice(0, 3), "Ana");
  t(`${idS} : pas dans le dépôt, proposé au professeur, 20 points`, () => {
    assert.ok(!fs.existsSync(path.join(__dirname, "..", "modules", DOSSIER[idS.slice(0, 3)], idS + ".json")));
    assert.ok(gas.post({ action: "admin.etat", code: prof }).sommatifs.some((x) => x.id === idS));
    assert.strictEqual(S.taches.reduce((s, x) => s + (x.points || 1), 0), 20);
  });
  t(`${idS} : ouverture, énoncé sans solution`, () => {
    const r = gas.post({ action: "admin.config", code: prof, changements: { SommatifActif: idS, EtatSommatif: "OUVERT", FinSommatif: fin() } });
    assert.strictEqual(r.ok, true, r.erreur);
    const o = gas.post({ action: "sommatif.ouvrir", code: a });
    assert.strictEqual(o.ok, true, o.erreur); assert.strictEqual(o.moteur, "theorie");
    assert.deepStrictEqual(J(o.taches), J(S.taches.map(E.publique)));
    assert.ok(o.base && o.base.startsWith("modules/"));
  });
  t(`${idS} : brouillon dans « ${pre} - Brouillons », copie parfaite = 20/20 dans « ${pre} - Sommatif »`, () => {
    const rep = reponsesParfaites(S.taches, E, idS);
    const s = gas.post({ action: "sommatif.sauver", code: a, exId: idS, reponses: rep });
    assert.strictEqual(s.enregistre, true, JSON.stringify(s));
    assert.ok(gas.rows(pre + " - Brouillons").some((l) => l[1] === idS));
    const re = gas.post({ action: "sommatif.ouvrir", code: a });
    assert.deepStrictEqual(J(re.brouillon.reponses), J(rep));
    const r = gas.post({ action: "sommatif.rendre", code: a, exId: idS, reponses: rep });
    assert.strictEqual(r.enregistre, true, JSON.stringify(r)); assert.ok(r.score === undefined, "aucun score à l'élève");
    const l = gas.rows(pre + " - Sommatif").find((x) => x[5] === idS);
    assert.ok(l); assert.strictEqual(l[6], 20); assert.strictEqual(l[8], 20);
    assert.ok(gas.rows(pre + " - Connexions sommatif").some((x) => x[5] === idS));
    assert.strictEqual(gas.rows("Tableur - Sommatif").filter((x) => x[5] === idS).length, 0);
  });
  t(`${idS} : copie vide = 0, puis déjà rendue`, () => {
    gas.post({ action: "sommatif.ouvrir", code: b });
    gas.post({ action: "sommatif.rendre", code: b, exId: idS, reponses: {} });
    const l = gas.rows(pre + " - Sommatif").find((x) => x[5] === idS && x[6] === 0);
    assert.ok(l, "copie vide à 0");
    assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: b }).ok, false);
  });
  t(`${idS} : résultats publiés avec le détail des activités`, () => {
    gas.post({ action: "admin.publication", code: prof, exId: idS, classe: "3TID", publier: true });
    const r = gas.post({ action: "resultats", code: a });
    const s = r.sommatif.find((x) => x.exId === idS);
    assert.ok(s, JSON.stringify(r.sommatif)); assert.strictEqual(s.moteur, "theorie");
    assert.ok(s.details.length === S.taches.length && s.details.every((d) => d.ok && d.consigne));
    assert.ok(gas.post({ action: "admin.etat", code: prof }).ok);
  });
  t(`${idS} : fermeture`, () => assert.strictEqual(gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "FERME" } }).ok, true));
}
// ------------------------------------------------------------------ Missions chronométrées : médailles (mission.medaille)
// Le serveur REJOUE le programme : le temps vient de sa propre simulation, jamais du navigateur. Les programmes de référence
// sont privés (tests/.solutions-programmes.json, écrit par le générateur) : sans eux, ces tests sont sautés.
const fichierSol = path.join(__dirname, ".solutions-programmes.json");
if (fs.existsSync(fichierSol)) {
  const SOL = JSON.parse(fs.readFileSync(fichierSol, "utf8"));
  const NIV = ["bronze", "argent", "or"];
  const missions = [];
  for (const [exId, ex] of Object.entries(J(C.THEORIE_ENTRAINEMENTS))) ex.taches.forEach((x) => { if (x.medailles) missions.push([exId, x]); });
  t("missions chronométrées : au moins 9, seuils or < argent, uniquement des programmes avec un monde", () => {
    assert.ok(missions.length >= 9, missions.length + " missions");
    missions.forEach(([id, x]) => { assert.strictEqual(x.type, "programme", id); assert.ok(x.medailles.or > 0 && x.medailles.or < x.medailles.argent, id + "/" + x.id); assert.ok(x.monde && (x.monde.arene || x.monde.espace), id + "/" + x.id); });
  });
  const pilote = importer("Pilote", "Maya");
  global.AstroPython = require("../modules/programmation/js/moteur/astro-python.js"); // pour rejouer le programme ici aussi
  const etat = (code = pilote) => gas.post({ action: "academie.etat", code });
  let attendu = {};
  for (const [exId, x] of missions) {
    t(`${exId}/${x.id} : médaille de la solution de référence, comptée une seule fois`, () => {
      const local = E.gradeTask(x, { code: SOL[exId + "/" + x.id] }, {});
      assert.ok(local.ok && NIV.includes(local.medaille) && local.temps > 0, JSON.stringify(local));
      const avant = etat();
      const r = gas.post({ action: "mission.medaille", code: pilote, exId, tache: x.id, reponse: { code: SOL[exId + "/" + x.id] } });
      assert.ok(r.ok && r.reussi && r.enregistre, JSON.stringify(r));
      assert.strictEqual(r.medaille, local.medaille); assert.strictEqual(r.temps, local.temps);
      // bronze = 5 crédits ; argent = bronze + 10 ; or = argent + 15 crédits et 1 cristal
      const gain = [{ cristaux: 0, credits: 5 }, { cristaux: 0, credits: 15 }, { cristaux: 1, credits: 30 }][NIV.indexOf(r.medaille)];
      assert.deepStrictEqual({ cristaux: r.gains.cristaux, credits: r.gains.credits }, gain);
      const apres = etat();
      assert.strictEqual(apres.credits - avant.credits, gain.credits); assert.strictEqual(apres.cristaux - avant.cristaux, gain.cristaux);
      attendu[exId + "/" + x.id] = r.medaille;
      assert.deepStrictEqual(J(apres.medailles), attendu);
      const encore = gas.post({ action: "mission.medaille", code: pilote, exId, tache: x.id, reponse: { code: SOL[exId + "/" + x.id] } });
      assert.deepStrictEqual({ cristaux: encore.gains.cristaux, credits: encore.gains.credits }, { cristaux: 0, credits: 0 }, "rejouer ne rapporte rien de plus");
      assert.strictEqual(etat().credits, apres.credits);
    });
  }
  t("mission.medaille : programme vide ou raté = aucune médaille ; mission inconnue refusée ; le professeur n'enregistre rien", () => {
    const [exId, x] = missions[0];
    const autre = importer("Novice", "Noé");
    const vide = gas.post({ action: "mission.medaille", code: autre, exId, tache: x.id, reponse: { code: "" } });
    assert.ok(vide.ok && !vide.reussi && vide.medaille === null && !vide.enregistre, JSON.stringify(vide));
    const rate = gas.post({ action: "mission.medaille", code: autre, exId, tache: x.id, reponse: { code: "basic.pause(100)" } });
    assert.ok(rate.ok && !rate.reussi && rate.medaille === null, JSON.stringify(rate));
    assert.deepStrictEqual(J(etat(autre).medailles), {});
    assert.strictEqual(gas.post({ action: "mission.medaille", code: autre, exId, tache: "inconnue", reponse: { code: "x = 1" } }).ok, false);
    assert.strictEqual(gas.post({ action: "mission.medaille", code: autre, exId: "mat-01-e1", tache: "q1", reponse: [0] }).ok, false);
    const p = gas.post({ action: "mission.medaille", code: prof, exId, tache: x.id, reponse: { code: SOL[exId + "/" + x.id] } });
    assert.ok(p.ok && p.reussi && p.medaille && !p.enregistre, JSON.stringify(p));
  });
  t("médailles : le navigateur ne peut pas choisir son temps ni sa médaille", () => {
    const [exId, x] = missions[0];
    const tricheur = importer("Malin", "Tom");
    const r = gas.post({ action: "mission.medaille", code: tricheur, exId, tache: x.id, reponse: { code: "basic.pause(100)", temps: 1, medaille: "or" }, medaille: "or", temps: 1 });
    assert.ok(!r.reussi && r.medaille === null && !r.enregistre, JSON.stringify(r));
    assert.deepStrictEqual(J(etat(tricheur).medailles), {});
  });
} else console.log("theorie-serveur : programmes de référence absents (générateur privé), tests des médailles sautés.");

t("onglets Corrigés prioritaires sur les corrigés locaux", () => {
  gas.run("importerCorrigesTheorie", { "mat-01-f1": { titre: "Autre", taches: [{ id: "q", type: "qcm", consigne: "?", choix: ["a", "b"], bonnes: [1], points: 1 }] } }, {});
  const r = gas.post({ action: "formatif.soumettre", code: eleve, exId: "mat-01-f1", reponses: { q: [1] } });
  assert.strictEqual(r.max, 1); assert.strictEqual(r.valide, true);
  assert.strictEqual(gas.post({ action: "formatif.soumettre", code: eleve, exId: "log-01-f1", reponses: {} }).ok, false, "absent de l'onglet : inconnu");
  assert.ok(gas.rows("Matériel - Corrigés").length === 1 && gas.rows("Logiciels - Corrigés").length === 0);
});
console.log(n + " tests serveur Matériel / Logiciels / Clavier / Texte réussis");
