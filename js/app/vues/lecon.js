// vues/lecon.js — Théorie + démonstration animée rejouée dans le vrai tableur
import { el, chargerJson } from "../outils.js";
import { progression } from "../progression.js";
import { Tableur, attendre } from "../tableur.js";

const E = window.CalcEngine;

export async function vueLecon(id, ctx) {
  const info = await ctx.etape(id);
  if (!info) throw new Error("Leçon introuvable.");
  const lecon = await chargerJson(`content/calc/${id}.json`);
  const noeud = el("div", { className: "lecon", id: "vueLecon" });
  noeud.append(el("a", { className: "retour", href: "#/accueil" }, "← Parcours"));
  noeud.append(el("h1", {}, lecon.titre));
  const theorie = el("div", { className: "theorie" });
  lecon.sections.forEach((s) => theorie.append(el("section", { className: "carte section-lecon" }, el("h2", {}, s.titre), el("div", { html: s.html }))));
  noeud.append(theorie);

  let tableur = null, enCours = false, arret = false;
  const legende = el("div", { className: "demo-legende", id: "demoLegende", "aria-live": "polite" }, "Clique sur « Lancer la démonstration ».");
  const hote = el("div", { className: "demo-tableur", id: "demoTableur" });
  const bouton = el("button", { className: "bouton principal", type: "button", id: "boutonDemo" }, "▶ Lancer la démonstration");
  const suite = el("a", { className: "bouton secondaire", href: "#/accueil" }, "Retour au parcours");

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
        case "mfc": await tableur.demoMfc(pas.plage, pas.condition, pas.valeurs || [], pas.style); await attendre(2600); break;
      }
    }
    bouton.disabled = false; bouton.textContent = "↻ Rejouer la démonstration";
    enCours = false;
  }
  bouton.addEventListener("click", jouer);
  noeud.append(el("section", { className: "carte demo", id: "demo" }, el("h2", {}, "🎬 " + lecon.demo.titre), el("div", { className: "actions" }, bouton), legende, hote));
  noeud.append(el("div", { className: "actions fin-lecon" }, suite));
  progression.marquer(id, "lecon", "vue").catch(() => {});
  return { noeud, quitter() { arret = true; if (tableur) tableur.detruire(); } };
}
