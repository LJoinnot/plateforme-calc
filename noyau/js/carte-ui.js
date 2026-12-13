// carte-ui.js — Affichage d'une carte (recto, silhouette), fiche détaillée et exemple animé.
import { el } from "./outils.js";
import { facteurDemo } from "./vitesse-demo.js";
import { RARETES } from "./boosters.js";

const E = window.CalcEngine;
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms * facteurDemo())); // suit le réglage de vitesse des démonstrations
const reduit = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function nomSerie(etat, id) {
  const s = etat && etat.series.find((x) => x.id === id);
  return s ? s.nom : "";
}

/** Recto d'une carte. opts : { shiny, nouvelle, apercu, n (exemplaires), serie (nom), taille: "petite" } */
export function recto(c, opts = {}) {
  const r = RARETES[c.rarete] || RARETES.commune;
  const n = el("div", { className: `carte-collection rarete-${c.rarete}${opts.shiny ? " shiny" : ""}${opts.taille ? " " + opts.taille : ""}`, dataset: { carte: c.id } },
    el("div", { className: "carte-collection-haut" },
      el("span", { className: "carte-collection-etoiles", "aria-label": r.nom }, "★".repeat(r.etoiles)),
      el("span", { className: "carte-collection-marques" },
        opts.apercu ? el("span", { className: "ruban ruban-apercu" }, "Aperçu") : null,
        opts.nouvelle ? el("span", { className: "ruban ruban-nouvelle" }, "Nouvelle") : null,
        opts.n > 1 ? el("span", { className: "carte-collection-exemplaires", title: `${opts.n} exemplaires` }, "×" + opts.n) : null)),
    el("div", { className: "carte-collection-icone", "aria-hidden": "true" }, c.icone),
    el("div", { className: "carte-collection-nom" }, c.nom),
    el("div", { className: "carte-collection-bas" }, r.nom + (opts.serie ? " · " + opts.serie : "")),
    opts.shiny ? el("div", { className: "carte-collection-holo", "aria-hidden": "true" }) : null);
  if (opts.shiny) n.append(el("span", { className: "sr-only" }, " (shiny)"));
  return n;
}

export function silhouette(c, opts = {}) {
  return el("div", { className: `carte-collection silhouette rarete-${c.rarete}${opts.taille ? " " + opts.taille : ""}`, dataset: { carte: c.id }, title: "Pas encore trouvée" },
    el("div", { className: "carte-collection-haut" }, el("span", { className: "carte-collection-etoiles" }, "★".repeat((RARETES[c.rarete] || RARETES.commune).etoiles))),
    el("div", { className: "carte-collection-icone", "aria-hidden": "true" }, "?"),
    el("div", { className: "carte-collection-nom" }, c.nom),
    el("div", { className: "carte-collection-bas" }, "À trouver"));
}

function afficherValeur(v) {
  if (E.isError(v)) return String(v);
  if (typeof v === "number") return String(Math.round(v * 100) / 100).replace(".", ",");
  if (v && v.__date) return String(v.serial);
  return v === null || v === undefined ? "" : String(v);
}

/** Exemple animé : mini-grille où la formule se tape puis le résultat s'affiche, ou une mise en forme s'applique. */
/** Exemple d'une carte du matériel ou des logiciels : un schéma du dépôt dont une partie s'allume, puis des étapes qui apparaissent une à une. */
function exempleTheorie(ex) {
  const zone = el("div", { className: "exemple-anime exemple-theorie" });
  const schema = ex.schema ? el("div", { className: "exemple-schema", "aria-hidden": "true" }) : null;
  const liste = ex.etapes ? el("ol", { className: "exemple-etapes" }, ...ex.etapes.map((t) => el("li", {}, t))) : null;
  const rejouer = el("button", { className: "bouton petit secondaire", type: "button" }, "↻ Rejouer");
  let jeton = 0;
  const jouer = async () => {
    const j = ++jeton;
    if (schema) schema.querySelectorAll(".demo-allume").forEach((n) => n.classList.remove("demo-allume"));
    if (liste) [...liste.children].forEach((li) => li.classList.remove("visible"));
    for (const li of liste ? [...liste.children] : []) { await attendre(reduit() ? 50 : 700); if (j !== jeton) return; li.classList.add("visible"); }
    await attendre(reduit() ? 50 : 500); if (j !== jeton || !schema) return;
    try { schema.querySelectorAll(ex.allumer || "#rien").forEach((n) => n.classList.add("demo-allume")); } catch (e) { /* sélecteur invalide */ }
  };
  if (schema) fetch(ex.schema, { cache: "no-cache" }).then((r) => (r.ok ? r.text() : "")).then((t) => { schema.innerHTML = t; schema.querySelectorAll("script").forEach((x) => x.remove()); jouer(); }).catch(() => {});
  else setTimeout(jouer, 300);
  rejouer.addEventListener("click", jouer);
  zone.append(...[schema, liste, ex.legende ? el("div", { className: "exemple-legende" }, ex.legende) : null, rejouer].filter(Boolean));
  return zone;
}

export function exempleAnime(ex) {
  if (ex && ex.html !== undefined) return exempleWeb(ex);
  if (ex && (ex.schema || ex.etapes)) return exempleTheorie(ex);
  const zone = el("div", { className: "exemple-anime" });
  if (!ex) return null;
  const legende = el("div", { className: "exemple-legende", "aria-live": "polite" });
  const rejouer = el("button", { className: "bouton petit secondaire", type: "button" }, "↻ Rejouer");
  let jeton = 0;

  if (ex.page) {
    const feuille = el("div", { className: "exemple-page page-" + ex.page },
      el("div", { className: "exemple-page-entete" }, "En-tête"),
      el("div", { className: "exemple-page-tableau" }, ...Array.from({ length: 12 }, () => el("span"))),
      el("div", { className: "exemple-page-pied" }, "Page 1"));
    const textes = { paysage: "Orientation paysage : la page se couche.", centrer: "Centrer horizontalement : le tableau se place au milieu.",
      entete: "En-tête et pied de page : répétés sur chaque page.", ajuster: "Ajuster à la largeur : tout le tableau tient sur la page.",
      marges: "Marges réduites : plus de place pour le tableau.", apercu: "Aperçu : la page telle qu'elle sortira de l'imprimante." };
    const jouer = async () => {
      const j = ++jeton;
      feuille.classList.remove("applique"); legende.textContent = "Avant…";
      await attendre(reduit() ? 50 : 900); if (j !== jeton) return;
      feuille.classList.add("applique"); legende.textContent = textes[ex.page] || "";
    };
    rejouer.addEventListener("click", jouer);
    zone.append(feuille, legende, rejouer);
    setTimeout(jouer, 300);
    return zone;
  }

  const lignes = ex.grille.length, cols = Math.max(...ex.grille.map((l) => l.length));
  const cellules = {};
  const barre = el("div", { className: "exemple-barre" }, el("span", { className: "exemple-nom-cellule" }, ex.cellule || (ex.plage || "").split(":")[0]), el("code", { className: "exemple-formule" }));
  const table = el("table", { className: "exemple-grille" });
  table.append(el("tr", {}, el("th"), ...Array.from({ length: cols }, (_, j) => el("th", {}, E.indexToCol(j)))));
  for (let i = 0; i < lignes; i++) {
    const tr = el("tr", {}, el("th", {}, String(i + 1)));
    for (let j = 0; j < cols; j++) {
      const ref = E.indexToCol(j) + (i + 1);
      const v = ex.grille[i][j];
      const td = el("td", { className: typeof v === "number" ? "nombre" : "" }, v === undefined ? "" : afficherValeur(v));
      cellules[ref] = td; tr.append(td);
    }
    table.append(tr);
  }
  const cible = ex.plage ? [].concat(...E.rangeCells(ex.plage)) : [ex.cellule];
  const effets = { gras: "Gras sur les en-têtes.", centre: "Contenu centré.", monetaire: "Format monétaire : 12,50 €.", bordures: "Toutes les bordures.",
    fusion: "Cellules fusionnées et centrées.", largeur: "Colonne élargie : tout le texte se lit.", dieses: "Colonne trop étroite : ### à la place du nombre.",
    renvoi: "Renvoi à la ligne : le texte reste dans sa cellule.", exterieur: "Bordures fines dedans, contour épais.", mfc: "Mise en forme conditionnelle : les valeurs à partir de 10 se colorent." };

  const jouer = async () => {
    const j = ++jeton;
    const formule = barre.querySelector(".exemple-formule");
    Object.values(cellules).forEach((td) => td.classList.remove("cible", "applique", "eff-" + ex.effet));
    table.className = "exemple-grille";
    if (ex.formule) {
      cellules[ex.cellule].textContent = "";
      formule.textContent = "";
      cellules[ex.cellule].classList.add("cible");
      legende.textContent = `On sélectionne ${ex.cellule} et on tape la formule.`;
      for (const ch of ex.formule) {
        if (j !== jeton) return;
        formule.textContent += ch; cellules[ex.cellule].textContent = formule.textContent;
        await attendre(reduit() ? 0 : 70);
      }
      await attendre(reduit() ? 50 : 500); if (j !== jeton) return;
      const v = E.evaluate(ex.formule, E.gridFromRows(ex.grille, "A1"), {});
      cellules[ex.cellule].textContent = afficherValeur(v);
      cellules[ex.cellule].classList.add("applique");
      legende.textContent = E.isError(v) ? `Entrée : Calc affiche l'erreur ${afficherValeur(v)}.` : `Entrée : Calc calcule ${afficherValeur(v)}.`;
    } else {
      formule.textContent = "";
      cible.forEach((r) => cellules[r] && cellules[r].classList.add("cible"));
      legende.textContent = `On sélectionne ${ex.plage}…`;
      await attendre(reduit() ? 50 : 1000); if (j !== jeton) return;
      if (ex.effet === "fusion" || ex.effet === "bordures" || ex.effet === "exterieur" || ex.effet === "largeur" || ex.effet === "dieses") table.classList.add("table-" + ex.effet);
      cible.forEach((r) => cellules[r] && cellules[r].classList.add("applique", "eff-" + ex.effet));
      if (ex.effet === "monetaire") cible.forEach((r) => { const v = ex.grille[E.parseRef(r).row][E.parseRef(r).col]; if (typeof v === "number") cellules[r].textContent = v.toFixed(2).replace(".", ",") + " €"; });
      if (ex.effet === "dieses") cible.forEach((r) => { cellules[r].textContent = "###"; });
      if (ex.effet === "mfc") cible.forEach((r) => { const v = ex.grille[E.parseRef(r).row][E.parseRef(r).col]; cellules[r].classList.toggle("mfc-oui", v >= 10); });
      legende.textContent = effets[ex.effet] || "";
    }
  };
  rejouer.addEventListener("click", jouer);
  zone.append(barre, el("div", { className: "exemple-grille-zone" }, table), legende, rejouer);
  setTimeout(jouer, 300);
  return zone;
}

/** Exemple d'une carte HTML/CSS : le code (ex.code, sinon ex.html), puis son rendu (cadre isolé, sans script). */
function exempleWeb(ex) {
  const code = (ex.code || ex.html) + (ex.css ? "\n\n/* style.css */\n" + ex.css : "");
  const rendu = el("iframe", { className: "exemple-web-rendu", title: "Rendu de l'exemple", sandbox: "", loading: "lazy" });
  rendu.srcdoc = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><style>body{font-family:system-ui,sans-serif;margin:8px;color:#111;background:#fff;font-size:14px}${ex.css || ""}</style></head><body>${ex.html}</body></html>`;
  return el("div", { className: "exemple-anime exemple-web" },
    el("pre", { className: "exemple-web-code" }, el("code", {}, code)),
    el("div", { className: "exemple-legende" }, "Rendu dans le navigateur :"),
    rendu);
}

/** Fiche d'une carte possédée : recto, théorie, exemple animé, défi. */
export function ouvrirFiche(c, { etat, possession, surDefi } = {}) {
  const fond = el("div", { className: "modale-fond fiche-fond" });
  const fermer = () => { fond.remove(); document.removeEventListener("keydown", clavier); };
  const clavier = (e) => { if (e.key === "Escape") fermer(); };
  const shiny = possession && possession.shiny;
  const defiTexte = !c.defi ? null : shiny ? "✨ Défi réussi : ta carte est shiny !" : "Réussis le défi de cette carte pour la rendre shiny.";
  const boite = el("div", { className: "modale fiche-carte", role: "dialog", "aria-modal": "true", "aria-label": c.nom },
    el("div", { className: "fiche-recto" }, recto(c, { shiny, n: possession && possession.n, serie: nomSerie(etat, c.serie) })),
    el("div", { className: "fiche-verso" },
      el("h3", {}, c.icone + " " + c.nom),
      el("p", { className: "fiche-theorie" }, c.theorie),
      exempleAnime(c.exemple),
      c.defi ? el("div", { className: "fiche-defi" },
        el("h4", {}, "🎯 Défi de la carte"),
        el("p", {}, c.defi.consigne),
        el("p", { className: "petit" }, defiTexte),
        surDefi && !shiny ? el("button", { className: "bouton principal", type: "button", id: "boutonDefi", onclick: () => { fermer(); surDefi(c); } }, "Relever le défi") : null) : null,
      el("div", { className: "actions" }, el("button", { className: "bouton secondaire", type: "button", id: "fermerFiche", onclick: fermer }, "Fermer"))));
  fond.addEventListener("click", (e) => { if (e.target === fond) fermer(); });
  document.addEventListener("keydown", clavier);
  fond.append(boite);
  document.body.append(fond);
  boite.querySelector("#fermerFiche").focus();
  return fermer;
}
