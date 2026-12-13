// vues/lecon.js — Théorie + démonstration animée rejouée dans le vrai tableur
import { el, chargerJson } from "../../../../noyau/js/outils.js";
import { progression } from "../../../../noyau/js/progression.js";
import { Tableur, attendre } from "../tableur.js";
import { reglageVitesse } from "../../../../noyau/js/vitesse-demo.js";

const E = window.CalcEngine;

export async function vueLecon(id, ctx) {
  const info = await ctx.etape(id);
  if (!info) throw new Error("Leçon introuvable.");
  const lecon = await chargerJson(`modules/tableur/contenu/${id}.json`);
  const noeud = el("div", { className: "lecon", id: "vueLecon" });
  noeud.append(el("a", { className: "retour", href: "#/tableur" }, "← Parcours"));
  const n = lecon.sections.length;
  noeud.append(el("header", { className: "lecon-entete" },
    el("span", { className: "lecon-surtitre" }, "Leçon"),
    el("h1", {}, lecon.titre),
    el("p", { className: "lecon-resume" }, `${n} notion${n > 1 ? "s" : ""} à lire, puis une démonstration animée dans le tableur.`)));
  // Sommaire : des boutons (et non des liens #ancre, réservés au routeur) qui font défiler jusqu'à la notion.
  const blocs = [];
  const sommaire = el("nav", { className: "lecon-sommaire", "aria-label": "Dans cette leçon" }, el("p", { className: "lecon-sommaire-titre" }, "Dans cette leçon"));
  const liste = el("ol", {});
  const aller = (cible) => cible.scrollIntoView({ behavior: "smooth", block: "start" });
  lecon.sections.forEach((s, i) => liste.append(el("li", {}, el("button", { type: "button", onclick: () => aller(blocs[i]) }, el("span", { className: "lecon-num" }, String(i + 1)), el("span", {}, s.titre)))));
  liste.append(el("li", {}, el("button", { type: "button", onclick: () => aller(document.getElementById("demo")) }, el("span", { className: "lecon-num" }, "▶"), el("span", {}, "Démonstration"))));
  sommaire.append(liste);
  const theorie = el("div", { className: "theorie" });
  lecon.sections.forEach((s, i) => {
    const corps = el("div", { className: "lecon-texte", html: s.html });
    // Les tableaux défilent horizontalement sur petit écran au lieu de couper les formules.
    corps.querySelectorAll("table").forEach((t) => {
      const d = el("div", { className: "tableau-defile defilement-horizontal" }); t.replaceWith(d); d.append(t);
      // Sur téléphone, chaque ligne devient une fiche « Titre : valeur » (voir base.css) : on garde le titre de colonne sur chaque cellule.
      const titres = [...(t.querySelector("tr")?.querySelectorAll("th") || [])].map((th) => th.textContent.trim());
      if (titres.length) { t.classList.add("tableau-empilable"); t.querySelectorAll("tr").forEach((tr) => [...tr.children].forEach((c, k) => { if (c.tagName === "TD" && titres[k]) c.dataset.titre = titres[k]; })); }
    });
    // Une longue formule peut passer à la ligne, mais seulement après un point-virgule (jamais au milieu d'un nom ou d'une référence).
    corps.querySelectorAll("code").forEach((c) => {
      if (c.children.length || c.textContent.length < 22 || !c.textContent.includes(";")) return;
      const morceaux = c.textContent.split(";");
      c.textContent = "";
      morceaux.forEach((m, k) => { if (k) c.append(";", document.createElement("wbr")); c.append(m); });
      c.classList.add("code-coupable");
    });
    const bloc = el("section", { className: "carte section-lecon" }, el("h2", {}, el("span", { className: "lecon-num" }, String(i + 1)), el("span", {}, s.titre)), corps);
    blocs.push(bloc); theorie.append(bloc);
  });
  noeud.append(el("div", { className: "lecon-corps" }, sommaire, theorie));

  let tableur = null, enCours = false, arret = false;
  const legende = el("div", { className: "demo-legende", id: "demoLegende", "aria-live": "polite" }, "Clique sur « Lancer la démonstration ».");
  const hote = el("div", { className: "demo-tableur", id: "demoTableur" });
  const bouton = el("button", { className: "bouton principal", type: "button", id: "boutonDemo" }, "▶ Lancer la démonstration");
  const suite = el("a", { className: "bouton secondaire", href: "#/tableur" }, "Retour au parcours");

  async function jouer() {
    if (enCours) return;
    enCours = true; arret = false;
    bouton.disabled = true;
    if (tableur) tableur.detruire();
    tableur = new Tableur(hote, { titre: lecon.demo.titre, grille: lecon.demo.grille, largeurs: lecon.demo.largeurs, miseEnForme: lecon.demo.mise_en_forme });
    legende.textContent = "Chargement du tableur…";
    await tableur.monter();
    tableur.hote.classList.add("tableur-demo"); // spectateur : pas de saisie pendant la démonstration (sans bloquer les écritures de la démo)
    for (const pas of lecon.demo.etapes) {
      if (arret) break;
      legende.textContent = pas.texte || pas.explication || "";
      switch (pas.action) {
        case "selectionner": tableur.selectionner(pas.cellule); tableur.saisie.value = ""; tableur.saisie.value = tableur.contenuFr(pas.cellule); await attendre(1800); break;
        case "taper":
          if (!tableur.saisie.value.startsWith("=")) tableur.saisie.value = "";
          legende.textContent = pas.explication || "";
          await tableur.taperDansSaisie(pas.texte); await attendre(1200); break;
        case "surligner": { const c = tableur.cellule; tableur.surligner(pas.plage); await attendre(2200); tableur.cellule = c; break; }
        case "valider": tableur.valider(); await attendre(2400); break;
        case "saisir": tableur.ecrire(pas.cellule, String(pas.valeur)); await attendre(2600); break;
        case "recopier": await tableur.recopier(pas.depuis, pas.jusqua); await attendre(2600); break;
        case "outil": await tableur.demoOutil(pas.plage, pas.outil, pas.choix); await attendre(2400); break;
        case "largeur": tableur.feuille.setColumnWidth(E.parseRef(pas.colonne + "1").col, pas.px); await attendre(2000); break;
        case "mfc": await tableur.demoMfc(pas.plage, pas.condition, pas.valeurs || [], pas.style, (t) => { if (!arret) legende.textContent = (pas.texte ? pas.texte + " — " : "") + t; }); if (!arret) legende.textContent = pas.texte || ""; await attendre(2600); break;
      }
    }
    bouton.disabled = false; bouton.textContent = "↻ Rejouer la démonstration";
    enCours = false;
  }
  bouton.addEventListener("click", jouer);
  noeud.append(el("section", { className: "carte demo", id: "demo" }, el("h2", {}, "🎬 " + lecon.demo.titre), el("div", { className: "actions" }, bouton, reglageVitesse()), legende, hote));
  noeud.append(el("div", { className: "actions fin-lecon" }, suite));
  progression.marquer(id, "lecon", "vue").catch(() => {});
  return { noeud, quitter() { arret = true; if (tableur) tableur.detruire(); } };
}
