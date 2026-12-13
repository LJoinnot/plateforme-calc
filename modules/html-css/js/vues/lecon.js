// vues/lecon.js (HTML et CSS) — Théorie + démonstration animée : soit le trajet d'une page sur le réseau,
// soit le code qui s'écrit tout seul dans l'éditeur, avec l'aperçu qui change en même temps.
import { el, chargerJson, chargerCss } from "../../../../noyau/js/outils.js";
import { progression } from "../../../../noyau/js/progression.js";
import { EditeurWeb, attendre } from "../editeur.js";
import { AnimationReseau } from "../reseau.js";
import { reglageVitesse } from "../../../../noyau/js/vitesse-demo.js";

export async function vueLecon(id, ctx) {
  const info = ctx && ctx.etape ? await ctx.etape(id) : null;
  if (ctx && ctx.etape && !info) throw new Error("Leçon introuvable.");
  await chargerCss("modules/html-css/css/web.css");
  const lecon = await chargerJson(`modules/html-css/contenu/${id}.json`);
  const noeud = el("div", { className: "lecon lecon-web", id: "vueLecon" });
  noeud.append(el("a", { className: "retour", href: "#/web" }, "← Parcours"));
  const n = lecon.sections.length;
  noeud.append(el("header", { className: "lecon-entete" },
    el("span", { className: "lecon-surtitre" }, "Leçon"),
    el("h1", {}, lecon.titre),
    el("p", { className: "lecon-resume" }, `${n} notion${n > 1 ? "s" : ""} à lire, puis une démonstration animée.`)));
  const blocs = [];
  const sommaire = el("nav", { className: "lecon-sommaire", "aria-label": "Dans cette leçon" }, el("p", { className: "lecon-sommaire-titre" }, "Dans cette leçon"));
  const liste = el("ol", {});
  const aller = (cible) => cible.scrollIntoView({ behavior: "smooth", block: "start" });
  lecon.sections.forEach((s, i) => liste.append(el("li", {}, el("button", { type: "button", onclick: () => aller(blocs[i]) }, el("span", { className: "lecon-num" }, String(i + 1)), el("span", {}, s.titre)))));
  liste.append(el("li", {}, el("button", { type: "button", onclick: () => aller(demo) }, el("span", { className: "lecon-num" }, "▶"), el("span", {}, "Démonstration"))));
  sommaire.append(liste);
  const theorie = el("div", { className: "theorie" });
  lecon.sections.forEach((s, i) => {
    const corps = el("div", { className: "lecon-texte", html: s.html });
    // Une longue adresse ou un long chemin peut passer à la ligne, mais seulement après un « / » ou un « . »
    corps.querySelectorAll("code").forEach((c) => {
      if (c.children.length || c.textContent.length < 22) return;
      const morceaux = c.textContent.split(/(?<=[\/.])/);
      c.textContent = "";
      morceaux.forEach((m, k) => { if (k) c.append(document.createElement("wbr")); c.append(m); });
      c.classList.add("code-coupable");
    });
    corps.querySelectorAll("table").forEach((t) => { const d = el("div", { className: "tableau-defile defilement-horizontal" }); t.replaceWith(d); d.append(t); });
    const bloc = el("section", { className: "carte section-lecon" }, el("h2", {}, el("span", { className: "lecon-num" }, String(i + 1)), el("span", {}, s.titre)), corps);
    blocs.push(bloc); theorie.append(bloc);
  });
  noeud.append(el("div", { className: "lecon-corps" }, sommaire, theorie));

  // --- Démonstration -----------------------------------------------------------
  const signal = { annule: false };
  let enCours = false, editeur = null, reseau = null;
  const legende = el("div", { className: "demo-legende", id: "demoLegende", "aria-live": "polite" }, "Clique sur « Lancer la démonstration ».");
  const hote = el("div", { className: "demo-editeur spectateur", id: "demoHote" });
  const bouton = el("button", { className: "bouton principal", type: "button", id: "boutonDemo" }, "▶ Lancer la démonstration");
  const d = lecon.demo;

  async function jouer() {
    if (enCours) return;
    enCours = true; signal.annule = false; bouton.disabled = true;
    if (d.type === "reseau") {
      if (!reseau) { hote.innerHTML = ""; reseau = new AnimationReseau(hote, d.options || {}); }
      legende.hidden = true;
      await reseau.jouer(d.etapes, { signal });
    } else {
      if (!editeur) { legende.textContent = "Chargement de l'éditeur…"; editeur = await EditeurWeb.creer(hote, { projet: d.projet, medias: d.medias || {}, page: d.page || "index.html" }); }
      else editeur.remplacerTout(d.projet);
      for (const pas of d.etapes) {
        if (signal.annule) break;
        legende.textContent = pas.texte || "";
        switch (pas.action) {
          case "ouvrir": editeur.ouvrir(pas.fichier); await attendre(pas.pause || 1500); break;
          case "taper": await editeur.taper(pas.fichier, pas.code, { apres: pas.apres, avant: pas.avant, vitesse: pas.vitesse || 40, signal }); await attendre(pas.pause || 1400); break;
          case "creer": editeur.projet[pas.chemin] = ""; editeur.selection = pas.chemin; if (!pas.chemin.endsWith("/")) editeur.ouvrir(pas.chemin); editeur.planifier(); editeur.dessiner(); await attendre(pas.pause || 1500); break;
          case "naviguer": editeur.naviguer(pas.href); await attendre(pas.pause || 2200); break;
          case "pause": await attendre(pas.duree || 2000); break;
        }
      }
    }
    bouton.disabled = false; bouton.textContent = "↻ Rejouer la démonstration";
    enCours = false;
  }
  bouton.addEventListener("click", jouer);
  const demo = el("section", { className: "carte demo", id: "demo" }, el("h2", {}, "🎬 " + d.titre), el("div", { className: "actions" }, bouton, reglageVitesse()), legende, hote);
  noeud.append(demo);
  noeud.append(el("div", { className: "actions fin-lecon" }, el("a", { className: "bouton secondaire", href: "#/web" }, "Retour au parcours")));
  if (info) progression.marquer(id, "lecon", "vue").catch(() => {});
  return { noeud, quitter() { signal.annule = true; if (editeur) editeur.detruire(); if (reseau) reseau.detruire(); } };
}
