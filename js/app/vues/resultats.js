// vues/resultats.js — Résultats de l'élève (sommatif visible seulement après publication)
import { el, nombre } from "../outils.js";
import { session } from "../session.js";
import { appeler } from "../api.js";

export async function vueResultats(ctx) {
  const u = session.get();
  const noeud = el("div", { className: "resultats", id: "vueResultats" }, el("a", { className: "retour", href: "#/accueil" }, "← Parcours"), el("h1", {}, "Mes résultats"));
  const r = await appeler("resultats", { code: u.code });
  const cat = await ctx.catalogue();
  const table = el("table", { className: "tableau" }, el("thead", {}, el("tr", {}, el("th", {}, "Exercice formatif"), el("th", {}, "Score"), el("th", {}, "Essais"), el("th", {}, "Indice"))));
  const corps = el("tbody");
  cat.modules.forEach((m) => m.etapes.filter((e) => e.type === "formatif").forEach((e) => {
    const p = r.formatif[e.id];
    corps.append(el("tr", {}, el("td", {}, e.titre), el("td", {}, p ? `${nombre(p.score)} / ${p.max}${p.valide ? " ✔" : ""}` : "—"), el("td", {}, p ? p.essais : "—"), el("td", {}, p && p.indice ? "oui" : "non")));
  }));
  table.append(corps);
  noeud.append(el("section", { className: "carte" }, el("h2", {}, "Formatif (compte pour la période)"), el("div", { className: "defilement-horizontal" }, table)));

  const som = el("section", { className: "carte", id: "resultatsSommatif" }, el("h2", {}, "Évaluation sommative"));
  if (!r.publies) som.append(el("p", {}, "Les résultats n'ont pas encore été publiés par ton professeur."));
  else if (!r.sommatif.length) som.append(el("p", {}, "Aucune copie rendue."));
  r.sommatif.forEach((s) => {
    som.append(el("h3", {}, `${s.titre} : ${nombre(s.score)} / ${s.max} (${nombre(s.note20)} / 20)`));
    const t = el("table", { className: "tableau" }, el("thead", {}, el("tr", {}, el("th", {}, "Cellule"), el("th", {}, "Ta formule"), el("th", {}, "Résultat"), el("th", {}, "Corrigé"))));
    const b = el("tbody");
    s.details.forEach((d) => b.append(el("tr", { className: d.ok ? "ligne-ok" : "ligne-faux" }, el("td", {}, d.cell), el("td", {}, el("code", {}, d.formule || "(vide)")), el("td", {}, d.ok ? "✔" : "✘"), el("td", {}, el("code", {}, d.corrige)))));
    t.append(b);
    som.append(el("div", { className: "defilement-horizontal" }, t));
  });
  noeud.append(som);
  return { noeud };
}
