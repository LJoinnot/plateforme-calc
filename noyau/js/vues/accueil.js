// vues/accueil.js — Parcours : modules, étapes et état d'avancement
import { el, chargerJson } from "../outils.js";
import { session } from "../session.js";
import { progression } from "../progression.js";
import { album } from "../boosters.js";
import { remediation, panneauRemediation } from "../remediation.js";

const ICONES = { lecon: "📘", entrainement: "🏋️", formatif: "📝", sommatif: "🎯" };
const LIBELLES = { lecon: "Leçon", entrainement: "Entraînement (non noté)", formatif: "Formatif (compte pour la période)", sommatif: "Sommatif (compte pour la délibération) · reprend les formatifs ci-dessus, ouvert par ton professeur" };

let desabonnerAlbum = null;
function raccourciAlbum(u) {
  if (desabonnerAlbum) desabonnerAlbum();
  const texte = el("span", {}, u.role === "prof" ? "Toutes les cartes à collectionner" : "Tes cartes à collectionner");
  const lien = el("a", { className: "carte raccourci raccourci-album", href: "#/album", id: "raccourciAlbum" }, el("strong", {}, "🎴 Mon album"), texte);
  const maj = (e) => {
    if (!e || u.role !== "eleve") return;
    lien.hidden = !e.actif && !Object.keys(e.collection).length;
    const n = album.nbFermes();
    texte.textContent = n ? `${n} booster(s) à ouvrir !` : `${Object.keys(e.collection).length} / ${e.cartes.length} cartes`;
    lien.classList.toggle("a-ouvrir", n > 0);
  };
  desabonnerAlbum = album.abonner(maj);
  return lien;
}

export async function vueAccueil(ctx) {
  const u = session.get();
  const cat = await ctx.catalogue();
  const prog = u.progression || {};
  const noeud = el("div", { className: "accueil", id: "vueAccueil" });
  noeud.append(el("h1", {}, u.role === "prof" ? "Parcours (aperçu enseignant)" : `Bonjour ${u.prenom} !`));
  noeud.append(el("div", { className: "raccourcis" },
    el("a", { className: "carte raccourci", href: "#/sommatif", id: "lienSommatif" }, el("strong", {}, "🎯 Évaluation sommative"), el("span", {}, "Accessible quand ton professeur l'ouvre")),
    el("a", { className: "carte raccourci", href: "#/resultats", id: "lienResultats" }, el("strong", {}, "📊 Mes résultats"), el("span", {}, "Formatif et sommatif publiés")),
    raccourciAlbum(u),
    u.role === "prof" ? el("a", { className: "carte raccourci", href: "#/prof" }, el("strong", {}, "⚙️ Panneau enseignant"), el("span", {}, "Élèves, épreuves, publication")) : null,
  ));
  if (u.role === "eleve") {
    const panneau = panneauRemediation(remediation.liste(), { naviguer: ctx.naviguer });
    if (panneau) noeud.append(panneau);
  }
  cat.modules.forEach((m) => {
    const liste = el("ol", { className: "etapes" });
    m.etapes.forEach((e) => {
      let etat = "", classe = "";
      if (e.type === "formatif" && prog[e.id]) {
        const p = prog[e.id];
        etat = p.valide ? `Réussi · ${String(p.score).replace(".", ",")} / ${p.max}` : `En cours · ${p.essais} essai(s)`;
        classe = p.valide ? "fait" : "en-cours";
      } else if (e.type !== "sommatif") {
        const p = progression.lire(e.id);
        if (p.etat === "reussi" || p.etat === "vue") { etat = e.type === "lecon" ? "Vue" : "Réussi"; classe = "fait"; }
        if (p.attente) { etat = "⏳ En attente d'enregistrement"; classe = "en-cours"; }
      }
      const lien = e.type === "lecon" ? `#/lecon/${e.id}` : e.type === "sommatif" ? "#/sommatif" : `#/exercice/${e.id}`;
      liste.append(el("li", { className: `etape etape-${e.type} ${classe}`, dataset: { etape: e.id } },
        el("a", { href: lien },
          el("span", { className: "etape-icone", "aria-hidden": "true" }, ICONES[e.type]),
          el("span", { className: "etape-texte" }, el("strong", {}, e.titre), el("small", {}, LIBELLES[e.type])),
          el("span", { className: "etape-etat" }, etat))));
    });
    noeud.append(el("section", { className: "carte module" }, el("h2", {}, m.titre), el("p", {}, m.description), liste));
  });
  // Modules annoncés (registre modules/modules.json) : affichés pour donner envie, pas encore cliquables
  const registre = await chargerJson("modules/modules.json").catch(() => null);
  const bientot = registre ? registre.modules.filter((m) => m.etat === "bientot") : [];
  if (bientot.length) {
    noeud.append(el("section", { className: "carte modules-bientot", id: "modulesBientot" },
      el("h2", {}, "Bientôt sur la plateforme"),
      el("ul", { className: "liste-bientot" }, ...bientot.map((m) => el("li", {}, el("span", { "aria-hidden": "true" }, m.icone), el("span", {}, m.titre))))));
  }
  return { noeud };
}
