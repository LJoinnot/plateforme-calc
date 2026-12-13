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
  }
  throw new Error("type inconnu " + t.type);
}
function reponsesParfaites(taches, E) { return Object.fromEntries(taches.map((t) => [t.id, reponseParfaite(t, E)])); }
module.exports = { reponseParfaite, reponsesParfaites };
