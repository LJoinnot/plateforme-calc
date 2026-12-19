// aide-theorie.js — Construit une réponse parfaite pour une activité des modules Le matériel / Logiciels (tests seulement).
// Elle est DÉDUITE des critères (solution, verifs…), jamais écrite en dur : aucune réponse de formatif dans le dépôt.
const parentDe = (ch) => { const p = ch.replace(/\/$/, "").split("/"); p.pop(); return p.length ? p.join("/") + "/" : ""; };
const nomDe = (ch) => ch.replace(/\/$/, "").split("/").pop();

function etatExplorateur(t) {
  const f = Object.assign({}, t.depart);
  let corbeille = (t.corbeille || []).map((x) => ({ nom: x.nom, origine: x.origine || "", dossier: !!x.dossier })); // éléments déjà jetés au départ
  const verifs = t.verifs || [];
  const deplacer = (ch, dossier) => { const v = f[ch]; delete f[ch]; f[dossier + nomDe(ch)] = v; };
  // 1. regrouper les fichiers d'une extension dans leur dossier
  verifs.filter((v) => v.type === "compte" || v.type === "aucunHors").forEach((v) => {
    f[v.dossier] = "";
    Object.keys(f).filter((c) => !c.endsWith("/") && c.toLowerCase().endsWith(v.extension) && !c.startsWith(v.dossier)).forEach((c) => deplacer(c, v.dossier));
  });
  // 2. supprimer (corbeille)
  verifs.filter((v) => v.type === "corbeille").forEach((v) => {
    const ch = Object.keys(f).find((c) => nomDe(c) === v.nom);
    if (ch) { delete f[ch]; corbeille.push({ nom: v.nom, origine: parentDe(ch), dossier: ch.endsWith("/") }); }
  });
  // 3. faire exister : restaurer depuis la corbeille, déplacer un fichier du même nom ou créer
  verifs.filter((v) => v.type === "existe").forEach((v) => {
    if (v.chemin in f) return;
    const jete = corbeille.findIndex((x) => x.origine + x.nom === v.chemin);
    if (jete >= 0) { corbeille.splice(jete, 1); f[v.chemin] = ""; return; }
    if (v.chemin.endsWith("/")) { f[v.chemin] = ""; return; }
    const meme = Object.keys(f).find((c) => nomDe(c) === nomDe(v.chemin) && !verifs.some((w) => w.type === "existe" && w.chemin === c));
    if (meme) deplacer(meme, parentDe(v.chemin)); else f[v.chemin] = "";
  });
  // 4. faire disparaître (renommage : l'ancien nom n'existe plus)
  verifs.filter((v) => v.type === "absent").forEach((v) => { delete f[v.chemin]; });
  verifs.filter((v) => v.type === "contenu").forEach((v) => { f[v.chemin] = (f[v.chemin] || "") + " " + v.contient; });
  // 5. vider la corbeille de ce qui ne doit plus s'y trouver (élément jeté au départ, à supprimer pour de bon)
  verifs.filter((v) => v.type === "pasCorbeille").forEach((v) => { corbeille = corbeille.filter((x) => x.nom !== v.nom); });
  return { fichiers: f, corbeille };
}
function choixConfigurateur(t, E) {
  const cats = t.categories;
  const essai = (i, choix) => {
    if (i === cats.length) return E.gradeTask(t, choix).ok ? Object.assign({}, choix) : null;
    for (const o of cats[i].options) { choix[cats[i].id] = o.id; const r = essai(i + 1, choix); if (r) return r; }
    delete choix[cats[i].id];
    return null;
  };
  return essai(0, {});
}
// Document (traitement de texte) : un modèle construit à partir des critères seulement (textes, mises en forme, tableau…)
function documentParfait(t) {
  const blocs = [];
  const page = { orientation: "portrait", marges: { h: 2.5, b: 2.5, g: 2.5, d: 2.5 }, entete: "", pied: "", numeros: false };
  const norm = (x) => String(x).toLowerCase();
  const textes = (b) => b.chars.map((c) => c.ch).join("");
  const blocDe = (texte) => {
    let b = blocs.find((x) => x.chars && norm(textes(x)).includes(norm(texte)));
    if (!b) { b = { t: "p", al: "gauche", il: 1.15, ret: 0, chars: [...String(texte)].map((ch) => ({ ch, a: {} })) }; blocs.push(b); }
    return b;
  };
  const v = t.verifs;
  v.forEach((x) => { ["texte", "premier", "second", "avant"].forEach((k) => { if (x[k] !== undefined && x.type !== "absent" && x.type !== "cellule" && x.type !== "ligneTableau") blocDe(x[k]); }); });
  v.filter((x) => x.type === "ordre").forEach((x) => {
    const a = blocDe(x.premier), z = blocDe(x.second);
    if (blocs.indexOf(a) > blocs.indexOf(z)) { blocs.splice(blocs.indexOf(z), 1); blocs.splice(blocs.indexOf(a) + 1, 0, z); }
  });
  v.filter((x) => x.type === "paragraphe").forEach((x) => {
    const b = blocDe(x.texte);
    if (x.prop === "liste") { b.t = "li"; b.liste = x.valeur; } else b[x.prop] = x.valeur;
  });
  v.filter((x) => x.type === "format").forEach((x) => {
    const b = blocDe(x.texte), i = norm(textes(b)).indexOf(norm(x.texte));
    for (let k = i; k < i + x.texte.length; k++) b.chars[k].a[x.prop] = x.valeur === true ? 1 : x.valeur;
  });
  const tab = v.find((x) => x.type === "tableau");
  if (tab) {
    const lignes = Array.from({ length: tab.lignes }, () => Array.from({ length: tab.colonnes }, () => ({ runs: [{ x: "x" }] })));
    v.filter((x) => x.type === "cellule").forEach((x) => { const c = lignes[x.ligne][x.colonne]; if (x.texte !== undefined) c.runs = [{ x: x.texte }]; if (x.prop === "fond") c.fond = x.valeur; else if (x.prop === "al") c.al = x.valeur; else if (x.prop) c.runs.forEach((r) => { r[x.prop] = x.valeur === true ? 1 : x.valeur; }); });
    v.filter((x) => x.type === "ligneTableau").forEach((x) => lignes[x.ligne || 0].forEach((c) => { if (x.prop === "fond") c.fond = x.valeur; else c.runs.forEach((r) => { r[x.prop] = x.valeur === true ? 1 : x.valeur; }); }));
    blocs.push({ t: "tableau", lignes });
  }
  v.filter((x) => x.type === "image").forEach((x) => blocs.push({ t: "image", src: (x.src || "fusee") + ".svg", l: 6, al: x.al || "gauche" }));
  v.filter((x) => x.type === "saut").forEach((x) => { const b = blocDe(x.avant); blocs.splice(blocs.indexOf(b), 0, { t: "saut" }); });
  v.filter((x) => x.type === "page").forEach((x) => {
    if (x.prop === "marges") page.marges = { h: x.valeur, b: x.valeur, g: x.valeur, d: x.valeur };
    else if (x.prop === "entete" || x.prop === "pied") page[x.prop] = x.valeur; else page[x.prop] = x.valeur;
  });
  if (!blocs.length) blocDe("Mon travail");
  const DEF = { p: "Helvète", z: 11, c: "#000000" };
  const modele = { blocs: blocs.map((b) => {
    if (!b.chars) return b;
    const runs = [];
    b.chars.forEach(({ ch, a }) => {
      const r = Object.assign({}, DEF, a);
      const prec = runs[runs.length - 1];
      if (prec && JSON.stringify(Object.assign({}, prec, { x: "" })) === JSON.stringify(Object.assign({}, r, { x: "" }))) prec.x += ch; else runs.push(Object.assign(r, { x: ch }));
    });
    const o = { t: b.t, al: b.al, il: b.il, ret: b.ret, runs };
    if (b.liste) o.liste = b.liste;
    return o;
  }), page };
  v.filter((x) => x.type === "partout").forEach((x) => modele.blocs.forEach((b) => (b.runs || []).forEach((r) => { r[x.prop] = x.valeur; })));
  return modele;
}

// Présentation (AstroDiapo) : un modèle construit à partir des critères seulement (diapositives, textes, mises en forme, animations…)
function diaporamaParfait(t, E) {
  const doc = { theme: "neutre", diapos: [] };
  const norm = (x) => String(x).toLowerCase();
  const para = (texte, puce, niv) => ({ niv: niv || 0, puce: puce ? 1 : 0, al: "gauche", runs: [{ x: String(texte), p: "Helvète", z: 28, c: "#000000" }] });
  const diapo = (titre) => ({ disp: "titre-contenu", fond: "#ffffff", trans: "aucune", auto: 0, masquee: 0, notes: "",
    objets: [{ t: "texte", role: "titre", x: 5, y: 5, l: 90, h: 16, paras: [para(titre || "Diapositive", false)] }, { t: "texte", role: "contenu", x: 5, y: 24, l: 90, h: 68, paras: [] }] });
  const titre = (d) => d.objets[0].paras.map((p) => p.runs.map((r) => r.x).join("")).join("\n");
  const fixes = new Set(t.verifs.filter((x) => x.type === "titreDiapo").map((x) => x.diapo || 0));
  const parTitre = (txt) => {
    let d = doc.diapos.find((x) => norm(titre(x)).includes(norm(txt)));
    if (d) return d;
    const libre = doc.diapos.findIndex((x, i) => !fixes.has(i) && /^Diapositive \d+$/.test(titre(x))); // une diapositive « vide » réservée par un numéro
    if (libre >= 0) { d = doc.diapos[libre]; d.objets[0].paras = [para(txt, false)]; return d; }
    d = diapo(txt); doc.diapos.push(d); return d;
  };
  const parIndex = (i) => { while (doc.diapos.length <= i) doc.diapos.push(diapo("Diapositive " + (doc.diapos.length + 1))); return doc.diapos[i]; };
  const visees = (v) => (v.tous ? (doc.diapos.length ? doc.diapos : [parIndex(0)]) : v.diapo !== undefined ? [parIndex(v.diapo)] : v.titre !== undefined ? [parTitre(v.titre)] : [doc.diapos[0] || parIndex(0)]);
  const contenu = (d) => d.objets[1];
  const textesDe = (o) => (o.paras || []).map((p) => p.runs.map((r) => r.x).join("")).join("\n");
  const trouverPara = (d, txt) => { for (const o of d.objets) for (const p of o.paras || []) if (norm(p.runs.map((r) => r.x).join("")).includes(norm(txt))) return p; return null; };
  const v = t.verifs;
  const de = (...types) => v.filter((x) => types.includes(x.type));
  // 1. Structure
  de("titreDiapo").forEach((x) => { parIndex(x.diapo || 0).objets[0].paras = [para(x.texte, false)]; });
  de("ordreDiapos").forEach((x) => { const a = parTitre(x.premier), z = parTitre(x.second); if (doc.diapos.indexOf(a) > doc.diapos.indexOf(z)) { doc.diapos.splice(doc.diapos.indexOf(a), 1); doc.diapos.splice(doc.diapos.indexOf(z), 0, a); } });
  v.forEach((x) => { if (x.titre !== undefined && !["absent"].includes(x.type)) parTitre(x.titre); });
  de("nbDiapos").forEach((x) => { const n = x.n != null ? x.n : x.min || 1; while (doc.diapos.length < n) doc.diapos.push(diapo("Diapositive " + (doc.diapos.length + 1))); });
  if (!doc.diapos.length) doc.diapos.push(diapo("Diapositive 1"));
  // 2. Contenus
  de("contient").forEach((x) => { const d = visees(x)[0]; if (!trouverPara(d, x.texte)) contenu(d).paras.push(para(x.texte, false)); });
  de("puce").forEach((x) => { visees(x).slice(0, 1).forEach((d) => { const p = trouverPara(d, x.texte); if (p && d.objets[0].paras.includes(p)) return; if (p) { p.puce = x.puce === false ? 0 : 1; p.niv = x.niv || 0; } else contenu(d).paras.push(para(x.texte, x.puce !== false, x.niv)); }); });
  de("format").forEach((x) => { visees(x).slice(0, 1).forEach((d) => { let p = trouverPara(d, x.texte); if (!p) { p = para(x.texte, false); contenu(d).paras.push(p); } });
    doc.diapos.forEach((d) => d.objets.forEach((o) => (o.paras || []).forEach((p) => {
      const plat = p.runs.map((r) => r.x).join(""), i = norm(plat).indexOf(norm(x.texte));
      if (i < 0) return;
      const base = p.runs[0], av = plat.slice(0, i), mil = plat.slice(i, i + x.texte.length), ap = plat.slice(i + x.texte.length);
      const r = { ...base, x: mil }; r[x.prop] = x.valeur === true ? 1 : x.valeur;
      p.runs = [av ? { ...base, x: av } : null, r, ap ? { ...base, x: ap } : null].filter(Boolean);
    }))); });
  de("nbPuces").forEach((x) => visees(x).forEach((d) => { const n = x.n != null ? x.n : x.min || 0; let k = contenu(d).paras.filter((p) => p.puce).length; while (k < n) { contenu(d).paras.push(para("Idée " + (++k), true)); } }));
  de("objet").forEach((x) => { const d = visees(x)[0]; for (let k = 0; k < (x.min || 1); k++) d.objets.push(x.objet === "image" ? { t: "image", role: "libre", x: 60, y: 30, l: 20, h: 30, src: x.src || "fusee" } :
    { t: x.objet, role: "libre", x: 10, y: 60, l: 30, h: 20, forme: x.forme || "rect", rempl: x.rempl || "#1f3864", paras: x.texte ? [{ ...para(x.texte, false), runs: [{ x: x.texte, p: "Helvète", z: 28, c: "#ffffff" }] }] : [] }); });
  // 3. Diapositives : disposition, fond, transitions, notes, masquage, thème
  de("theme").forEach((x) => { doc.theme = x.valeur; });
  de("disposition").forEach((x) => visees(x).forEach((d) => { d.disp = x.valeur; }));
  de("fond").forEach((x) => visees(x).forEach((d) => { if (x.valeur !== "different") d.fond = x.valeur; }));
  de("transition").forEach((x) => visees(x).forEach((d) => { d.trans = x.valeur === "une" ? "fondu" : x.valeur; }));
  de("auto").forEach((x) => visees(x).forEach((d) => { d.auto = x.valeur || 5; }));
  de("masquee").forEach((x) => visees(x).forEach((d) => { d.masquee = x.valeur ? 1 : 0; }));
  de("notes").forEach((x) => visees(x).forEach((d) => { d.notes += (d.notes ? " " : "") + x.texte; }));
  // 4. Animations : chaque texte animé dans sa propre zone de texte, dans l'ordre demandé
  let ordre = 0;
  const animable = (d, x) => {
    if (x.src) { let o = d.objets.find((y) => y.t === "image" && y.src.includes(x.src)); if (!o) { o = { t: "image", role: "libre", x: 60, y: 30, l: 20, h: 30, src: x.src }; d.objets.push(o); } return o; }
    let o = d.objets.find((y) => y.paras && norm(textesDe(y)).includes(norm(x.texte)));
    const autres = d.objets.filter((y) => y.paras && v.some((w) => (w.type === "animation" || w.type === "ordreAnim") && [w.texte, w.premier, w.second].some((s) => s && s !== x.texte && norm(textesDe(y)).includes(norm(s)))));
    if (!o || autres.includes(o)) { o = { t: "texte", role: "libre", x: 10, y: 70, l: 40, h: 12, paras: [para(x.texte, false)] }; d.objets.push(o); }
    return o;
  };
  de("ordreAnim").forEach((x) => visees(x).slice(0, 1).forEach((d) => { [x.premier, x.second].forEach((txt) => { const o = animable(d, { texte: txt }); if (!o.anim) o.anim = { e: "fondu", ordre: ordre++, decl: "clic" }; }); }));
  de("animation").forEach((x) => visees(x).slice(0, 1).forEach((d) => { const o = animable(d, x); o.anim = { e: x.effet || (o.anim && o.anim.e) || "fondu", ordre: o.anim ? o.anim.ordre : ordre++, decl: x.decl || "clic" }; }));
  // 5. Lisibilité : tailles minimales et contraste avec le fond
  de("tailleMin").forEach((x) => visees(x).forEach((d) => d.objets.forEach((o) => (o.paras || []).forEach((p) => p.runs.forEach((r) => { r.z = Math.max(r.z, x.valeur); })))));
  doc.diapos.forEach((d) => d.objets.forEach((o) => (o.paras || []).forEach((p) => p.runs.forEach((r) => {
    if (v.some((x) => x.type === "format" && x.prop === "c" && norm(r.x).includes(norm(x.texte)))) return;
    const fond = o.t === "forme" ? o.rempl : d.fond;
    if (E.contraste(r.c, fond) < 4.5) r.c = E.contraste("#ffffff", fond) > E.contraste("#000000", fond) ? "#ffffff" : "#000000";
  }))));
  return doc;
}
function reponseParfaite(t, E) {
  switch (t.type) {
    case "qcm": return t.bonnes.slice();
    case "associer": return t.paires.slice();
    case "classer": return t.solution.map((s) => (Array.isArray(s) ? s[0] : s));
    case "etiqueter": return t.solution.slice();
    case "ordonner": return t.ordre.slice();
    case "nombre": return String(t.attendu).replace(".", ",");
    case "texte": return t.acceptes[0];
    case "configurateur": return choixConfigurateur(t, E);
    case "explorateur": return etatExplorateur(t);
    case "processus": return { fermes: t.verifs.filter((v) => v.type === "ferme").map((v) => v.id) };
    case "frappe": return { texte: t.modele, duree: 5 };
    case "raccourci": case "touche": return t.acceptes[0];
    case "document": return documentParfait(t);
    case "diaporama": return diaporamaParfait(t, E);
  }
  throw new Error("type inconnu " + t.type);
}
// Programmes (galaxie des 4e) : la réponse ne se déduit pas des critères. Les programmes de référence viennent du générateur
// PRIVÉ (tests/.solutions-programmes.json, ignoré par Git) ; sans ce fichier, les activités « programme » ne sont pas vérifiées.
const fichierSolutions = require("path").join(__dirname, ".solutions-programmes.json");
const SOLUTIONS_PROGRAMMES = require("fs").existsSync(fichierSolutions) ? JSON.parse(require("fs").readFileSync(fichierSolutions, "utf8")) : null;
// Réseaux (galaxie des 6e) : idem, réseaux de référence du générateur PRIVÉ galaxie6 (tests/.solutions-reseaux.json, ignoré par Git).
const fichierReseaux = require("path").join(__dirname, ".solutions-reseaux.json");
const SOLUTIONS_RESEAUX = require("fs").existsSync(fichierReseaux) ? JSON.parse(require("fs").readFileSync(fichierReseaux, "utf8")) : null;
// Forme « nettoyée » (ports choisis), celle que le serveur garde dans les brouillons
const reseauPropre = (r) => (r ? require("../modules/reseau/js/moteur/astro-reseau.js").nettoyer(r) : null);
function reponsesParfaites(taches, E, exId) {
  return Object.fromEntries(taches.map((t) => [t.id, t.type === "programme" ? { code: (SOLUTIONS_PROGRAMMES || {})[exId + "/" + t.id] || "" }
    : t.type === "reseau" ? reseauPropre((SOLUTIONS_RESEAUX || {})[exId + "/" + t.id]) : reponseParfaite(t, E)]));
}
module.exports = { reponseParfaite, reponsesParfaites, documentParfait, diaporamaParfait, SOLUTIONS_PROGRAMMES, SOLUTIONS_RESEAUX };
