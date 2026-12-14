// aide-theorie.js — Construit une réponse parfaite pour une activité des modules Le matériel / Logiciels (tests seulement).
// Elle est DÉDUITE des critères (solution, verifs…), jamais écrite en dur : aucune réponse de formatif dans le dépôt.
const parentDe = (ch) => { const p = ch.replace(/\/$/, "").split("/"); p.pop(); return p.length ? p.join("/") + "/" : ""; };
const nomDe = (ch) => ch.replace(/\/$/, "").split("/").pop();

function etatExplorateur(t) {
  const f = Object.assign({}, t.depart), corbeille = [];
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
  // 3. faire exister : déplacer un fichier du même nom ou créer
  verifs.filter((v) => v.type === "existe").forEach((v) => {
    if (v.chemin in f) return;
    if (v.chemin.endsWith("/")) { f[v.chemin] = ""; return; }
    const meme = Object.keys(f).find((c) => nomDe(c) === nomDe(v.chemin) && !verifs.some((w) => w.type === "existe" && w.chemin === c));
    if (meme) deplacer(meme, parentDe(v.chemin)); else f[v.chemin] = "";
  });
  // 4. faire disparaître (renommage : l'ancien nom n'existe plus)
  verifs.filter((v) => v.type === "absent").forEach((v) => { delete f[v.chemin]; });
  verifs.filter((v) => v.type === "contenu").forEach((v) => { f[v.chemin] = (f[v.chemin] || "") + " " + v.contient; });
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
  }
  throw new Error("type inconnu " + t.type);
}
function reponsesParfaites(taches, E) { return Object.fromEntries(taches.map((t) => [t.id, reponseParfaite(t, E)])); }
module.exports = { reponseParfaite, reponsesParfaites, documentParfait };
