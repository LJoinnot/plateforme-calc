// Corrigés dans le classeur, code d'épreuve renouvelé toutes les 3 minutes, journal des connexions,
// heure limite transmise à l'élève pendant l'épreuve.
const assert = require("assert");
const H = require("../tools/gas-harness.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }

const gas = H();
gas.run("initialiserClasseur");
const cfg = () => Object.fromEntries(gas.rows("Configuration").map(r => [r[0], r[1]]));
const prof = cfg().CodeProfesseur;
const imp = gas.post({ action: "admin.eleves.importer", code: prof, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID\nPetit;Noé;3TID\nRenard;Zoé;4TQ" });
const [camille, lea, noe, zoe] = imp.messages.map(m => m.code);

// ---- Corrigés
t("onglet Corrigés créé, vide : exemples utilisés et signalés", () => {
  assert.ok(gas.sheets["Tableur - Corrigés"]);
  const e = gas.post({ action: "admin.etat", code: prof });
  assert.strictEqual(e.corriges.source, "exemples");
});
const S9 = {
  titre: "Épreuve privée", consigne: "Consigne privée.",
  grille: [["Article", "Prix", "Quantité", "Total"], ["A", 10, 2, ""], ["B", 5, 4, ""]],
  taches: [{ id: "d2", cell: "D2", ref: "=PRODUIT(B2;C2)", mustUse: ["PRODUIT"], points: 2 }, { id: "d3", cell: "D3", ref: "=B3*C3", points: 1 }],
};
t("import des corrigés : seules les épreuves du classeur existent", () => {
  const nb = gas.run("importerCorriges", { formatifs: { "calc-01-f1": gas.context.EXEMPLE_FORMATIFS["calc-01-f1"] }, sommatifs: { S9 } });
  assert.strictEqual(nb, 2);
  const e = gas.post({ action: "admin.etat", code: prof });
  assert.strictEqual(e.corriges.source, "classeur");
  assert.deepStrictEqual(e.sommatifs.filter(s => !/^(web|mat|log|cla|txt|dia|blo|mpy|pyt|sec|res)-/.test(s.id)).map(s => s.id), ["S9"]);
  assert.deepStrictEqual(e.formatifs.map(s => s.id), ["calc-01-f1"]);
  assert.strictEqual(gas.post({ action: "formatif.soumettre", code: camille, exId: "calc-01-f2", reponses: {} }).ok, false, "formatif d'exemple absent du classeur");
});
t("réimport : la ligne est remplacée, pas dupliquée", () => {
  gas.run("importerCorriges", { sommatifs: { S9: Object.assign({}, S9, { titre: "Épreuve privée v2" }) } });
  assert.strictEqual(gas.rows("Tableur - Corrigés").length, 2);
  assert.strictEqual(gas.post({ action: "admin.etat", code: prof }).sommatifs[0].titre, "Épreuve privée v2");
});
t("ligne illisible signalée au professeur", () => {
  gas.sheets["Tableur - Corrigés"].appendRow(["S8", "sommatif", "Cassé", "{pas du json", ""]);
  gas.run("oublierCorriges");
  const e = gas.post({ action: "admin.etat", code: prof });
  assert.ok(e.corriges.erreurs.some(x => /S8/.test(x)));
  assert.strictEqual(e.corriges.source, "classeur");
});

// ---- Code d'épreuve
const ouvrirEpreuve = (min = 50) => gas.post({ action: "admin.config", code: prof, changements: { SommatifActif: "S9", FinSommatif: new Date(Date.now() + min * 60e3).toISOString(), EtatSommatif: "OUVERT" } });
let etat;
t("ouverture : le panneau reçoit le code d'épreuve", () => {
  etat = ouvrirEpreuve();
  assert.strictEqual(etat.config.CodeEpreuve, "OUI");
  assert.match(etat.codeEpreuve.code, /^[2-9A-Z]{4}$/);
  assert.ok(etat.codeEpreuve.resteS > 0 && etat.codeEpreuve.resteS <= 180);
  assert.strictEqual(gas.post({ action: "sommatif.etat", code: camille }).codeEpreuveRequis, true);
});
t("sans code ou avec un faux code : refusé et noté", () => {
  assert.match(gas.post({ action: "sommatif.ouvrir", code: camille, poste: "pc-classe-1" }).erreur, /code d'épreuve/i);
  assert.match(gas.post({ action: "sommatif.ouvrir", code: camille, codeEpreuve: "ZZZZ", poste: "pc-classe-1" }).erreur, /incorrect ou périmé/);
  assert.strictEqual(gas.rows("Tableur - Connexions sommatif").filter(l => l[6] === "Code d'épreuve faux").length, 2);
});
t("bon code : l'élève commence ; une reprise n'en demande plus", () => {
  const code = gas.post({ action: "admin.code.epreuve", code: prof }).codeEpreuve.code;
  const o = gas.post({ action: "sommatif.ouvrir", code: camille, codeEpreuve: code.toLowerCase(), poste: "pc-classe-1" });
  assert.strictEqual(o.ok, true); assert.strictEqual(o.consigne, "Consigne privée.");
  assert.strictEqual(gas.post({ action: "sommatif.etat", code: camille }).codeEpreuveRequis, false);
  assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: camille, poste: "pc-classe-1" }).ok, true, "reprise sur le même PC");
});

// ---- Épreuve liée au PC de départ (clé non extractable côté navigateur, signature vérifiée ici)
t("autre PC : reprise, sauvegarde et copie refusées, même avec le bon code personnel", () => {
  const o = gas.post({ action: "sommatif.ouvrir", code: camille, poste: "pc-maison" });
  assert.strictEqual(o.ok, false); assert.match(o.erreur, /autre ordinateur/);
  const sv = gas.post({ action: "sommatif.sauver", code: camille, poste: "pc-maison", exId: "S9", reponses: { D2: "=1" } });
  assert.strictEqual(sv.ok, false);
  const nonSigne = gas.post({ action: "sommatif.rendre", code: camille, poste: "pc-classe-1", exId: "S9", reponses: { D2: "=1" }, signer: false });
  assert.strictEqual(nonSigne.ok, false, "même sur le bon PC, un envoi non signé est refusé");
  assert.ok(gas.rows("Tableur - Connexions sommatif").filter(l => l[6] === "Refusé : autre PC").length >= 2);
  assert.strictEqual(gas.rows("Tableur - Sommatif").filter(l => l[1] === camille).length, 0);
});
t("signature falsifiée ou contenu modifié : refusé", () => {
  const cle = gas.clePour(camille, "S9", "pc-classe-1");
  const contenu = JSON.stringify({ reponses: { D2: "=B2*C2" } });
  const sig = gas.signer(cle, "sauver|S9|" + cle.kid + "|" + contenu);
  const ok = gas.brut({ action: "sommatif.sauver", jeton: "x", poste: "pc-classe-1", exId: "S9", kid: cle.kid, contenu, sig });
  assert.strictEqual(ok.enregistre, true, "la signature suffit, même sans jeton valable");
  const triche = gas.brut({ action: "sommatif.sauver", jeton: "x", poste: "pc-maison", exId: "S9", kid: cle.kid, contenu: contenu.replace("B2*C2", "42"), sig });
  assert.strictEqual(triche.ok, false);
});
t("le professeur autorise le changement de PC", () => {
  const etat = gas.post({ action: "admin.etat", code: prof }).connexions.eleves.find(e => e.prenom === "Camille");
  assert.strictEqual(etat.liePC, true); assert.ok(etat.refusAutrePC >= 1);
  const r = gas.post({ action: "admin.sommatif.changerpc", code: prof, cible: camille, exId: "S9" });
  assert.match(r.message, /peut reprendre/);
  assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: camille, poste: "pc-maison" }).ok, true);
  assert.strictEqual(gas.post({ action: "sommatif.sauver", code: camille, poste: "pc-classe-1", exId: "S9", reponses: { D2: "=1" } }).ok, false, "l'ancien PC n'y a plus accès");
  assert.strictEqual(gas.post({ action: "admin.sommatif.changerpc", code: lea, cible: camille }).ok, false, "réservé à l'enseignant");
});
t("un code transmis plus tard ne marche plus", () => {
  const vrai = Date.now;
  const code = gas.post({ action: "admin.code.epreuve", code: prof }).codeEpreuve.code;
  try {
    const debutFenetre = Math.floor(vrai() / 180e3) * 180e3;
    Date.now = () => debutFenetre + 180e3 + 30e3; // 30 s après le changement : l'ancien code est encore accepté
    assert.strictEqual(gas.context.codeEpreuveValide(code), true);
    Date.now = () => debutFenetre + 180e3 + 90e3; // 90 s après : refusé
    assert.strictEqual(gas.context.codeEpreuveValide(code), false);
    Date.now = () => debutFenetre + 30 * 60e3; // une demi-heure plus tard
    assert.strictEqual(gas.context.codeEpreuveValide(code), false);
  } finally { Date.now = vrai; }
});
t("5 codes faux : l'élève doit attendre", () => {
  for (let i = 0; i < 5; i++) gas.post({ action: "sommatif.ouvrir", code: noe, codeEpreuve: "AAAA" });
  const code = gas.post({ action: "admin.code.epreuve", code: prof }).codeEpreuve.code;
  assert.match(gas.post({ action: "sommatif.ouvrir", code: noe, codeEpreuve: code }).erreur, /Trop de codes/);
  delete gas.cache["ce_" + noe.replace("-", "")];
});
t("nouvelle ouverture : nouveaux codes", () => {
  const avant = gas.props.secret_epreuve;
  gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "FERME" } });
  ouvrirEpreuve();
  assert.notStrictEqual(gas.props.secret_epreuve, avant);
});
t("code d'épreuve désactivable", () => {
  gas.post({ action: "admin.config", code: prof, changements: { CodeEpreuve: "NON" } });
  assert.strictEqual(gas.post({ action: "admin.etat", code: prof }).codeEpreuve, null);
  assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: lea, poste: "pc-classe-1" }).ok, true);
  gas.post({ action: "admin.config", code: prof, changements: { CodeEpreuve: "OUI" } });
});

// ---- Journal des connexions
t("connexions : qui, quand, quel PC ; jamais connectés de la classe", () => {
  const c = gas.post({ action: "admin.etat", code: prof }).connexions;
  const cam = c.eleves.find(e => e.prenom === "Camille");
  assert.strictEqual(cam.connexions, 3); assert.strictEqual(cam.codesFaux, 2); assert.strictEqual(cam.nbPostes, 2);
  assert.strictEqual(cam.pc, "PC partagé", "pc-classe-1 a servi à Camille et Léa");
  assert.ok(c.jamaisConnectes.some(e => e.prenom === "Noé"), "Noé (3TID) ne s'est jamais connecté");
  assert.ok(!c.jamaisConnectes.some(e => e.prenom === "Zoé"), "4TQ n'a pas passé l'épreuve");
  assert.ok(!c.jamaisConnectes.some(e => e.prenom === "Léa"));
});
t("PC utilisé par un seul élève", () => {
  gas.post({ action: "admin.config", code: prof, changements: { CodeEpreuve: "NON" } });
  gas.post({ action: "sommatif.ouvrir", code: noe, poste: "pc-perso-noe" });
  gas.post({ action: "admin.config", code: prof, changements: { CodeEpreuve: "OUI" } });
  const n2 = gas.post({ action: "admin.etat", code: prof }).connexions.eleves.find(e => e.prenom === "Noé");
  assert.strictEqual(n2.pc, "PC utilisé par lui seul");
});

// ---- Navigateur sans clé (audit P1-2) : refusé par défaut, le professeur peut l'autoriser
t("sans clé : refusé, signalé, puis autorisé par le professeur", () => {
  gas.post({ action: "admin.config", code: prof, changements: { CodeEpreuve: "NON" } });
  const r = gas.post({ action: "sommatif.ouvrir", code: zoe, poste: "pc-vieux", signer: false });
  assert.strictEqual(r.ok, false); assert.match(r.erreur, /ne peut pas protéger/);
  let z = gas.post({ action: "admin.etat", code: prof }).connexions.eleves.find(e => e.prenom === "Zoé");
  assert.strictEqual(z.refusSansCle, 1); assert.strictEqual(z.sansCleAutorise, false);
  assert.strictEqual(gas.post({ action: "admin.sommatif.sanscle", code: zoe, cible: zoe }).ok, false, "réservé au prof");
  assert.strictEqual(gas.post({ action: "admin.sommatif.sanscle", code: prof, cible: zoe }).ok, true);
  assert.strictEqual(gas.post({ action: "sommatif.ouvrir", code: zoe, poste: "pc-vieux", signer: false }).ok, true);
  z = gas.post({ action: "admin.etat", code: prof }).connexions.eleves.find(e => e.prenom === "Zoé");
  assert.strictEqual(z.sansCle, true); assert.strictEqual(z.sansCleAutorise, true);
  gas.post({ action: "admin.config", code: prof, changements: { CodeEpreuve: "OUI" } });
});

// ---- Heure limite transmise pendant l'épreuve
t("chaque sauvegarde renvoie l'heure limite actuelle", () => {
  const r1 = gas.post({ action: "sommatif.sauver", code: camille, poste: "pc-maison", exId: "S9", reponses: { D2: "=B2*C2" } });
  assert.strictEqual(r1.enregistre, true); assert.ok(r1.fin && r1.maintenant); assert.strictEqual(r1.ouvert, true);
  const fin = gas.post({ action: "admin.etat", code: prof }).config.FinSommatif;
  gas.post({ action: "admin.config", code: prof, changements: { FinSommatif: new Date(new Date(fin).getTime() + 5 * 60e3).toISOString() } });
  const r2 = gas.post({ action: "sommatif.sauver", code: camille, poste: "pc-maison", exId: "S9", ping: true });
  assert.strictEqual(r2.ping, true); assert.strictEqual(r2.enregistre, false);
  assert.strictEqual(new Date(r2.fin) - new Date(r1.fin), 5 * 60e3, "+5 min visible par l'élève");
  const b = gas.rows("Tableur - Brouillons").find(l => l[0] === camille);
  assert.strictEqual(JSON.parse(b[2]).D2, "=B2*C2", "un ping n'écrase pas la sauvegarde");
});
t("sorties d'onglet : envoyées à chaque sauvegarde, visibles en direct, jamais en baisse", () => {
  gas.post({ action: "sommatif.sauver", code: camille, poste: "pc-maison", exId: "S9", reponses: { D2: "=B2*C2" }, journal: { sortiesOnglet: 4, collages: 1 } });
  let x = gas.post({ action: "admin.etat", code: prof }).suivi.enCours.find(e => e.prenom === "Camille");
  assert.strictEqual(x.sortiesOnglet, 4); assert.strictEqual(x.collages, 1);
  gas.post({ action: "sommatif.sauver", code: camille, poste: "pc-maison", exId: "S9", reponses: { D2: "=B2*C2" }, journal: { sortiesOnglet: 1, collages: 0 } });
  x = gas.post({ action: "admin.etat", code: prof }).suivi.enCours.find(e => e.prenom === "Camille");
  assert.strictEqual(x.sortiesOnglet, 4, "page rechargée : le compteur ne redescend pas");
});
t("fermeture anticipée : l'élève l'apprend à la sauvegarde suivante", () => {
  gas.post({ action: "admin.config", code: prof, changements: { EtatSommatif: "FERME" } });
  const r = gas.post({ action: "sommatif.sauver", code: camille, poste: "pc-maison", exId: "S9", ping: true });
  assert.strictEqual(r.ouvert, false);
  assert.ok(new Date(r.fin) <= new Date(r.maintenant));
  const rendu = gas.post({ action: "sommatif.rendre", code: camille, poste: "pc-maison", exId: "S9", reponses: { D2: "=PRODUIT(B2;C2)", D3: "=B3*C3" }, auto: true });
  assert.strictEqual(rendu.enregistre, true);
  const l = gas.rows("Tableur - Sommatif").find(x => x[1] === camille);
  assert.strictEqual(l[6], 3); assert.match(l[17], /^Automatique/);
  assert.strictEqual(l[13], 4, "la copie garde les sorties connues par les sauvegardes");
});
t("purge : le journal des connexions est vidé", () => {
  gas.run("purgerDonnees");
  assert.strictEqual(gas.rows("Tableur - Connexions sommatif").length, 0);
  assert.strictEqual(gas.rows("Tableur - Corrigés").length, 3, "les corrigés restent");
});
console.log(n + " tests sécurité du sommatif réussis");
