// vues/portail.js — Menu de départ de la plateforme : une tuile par module (registre modules/modules.json)
// actif   : tuile cliquable (entree = route interne « #/… » ou page du module)
// bientot : annoncé, pas cliquable
// masque  : invisible pour les élèves ; le professeur le voit « en préparation » s'il a une page d'aperçu
import { el, chargerJson } from "../outils.js";
import { session } from "../session.js";
import { album } from "../boosters.js";

let desabonnerAlbum = null;

function tuile(m, sousTitre, classe = "") {
  const contenu = [
    el("span", { className: "tuile-icone", "aria-hidden": "true" }, m.icone),
    el("strong", {}, m.titre),
    el("span", { className: "tuile-texte" }, sousTitre),
  ];
  const href = m.etat === "masque" ? m.apercu : m.entree;
  return href
    ? el("a", { className: `carte tuile-module ${classe}`, href, dataset: { module: m.id } }, ...contenu)
    : el("div", { className: `carte tuile-module ${classe}`, dataset: { module: m.id } }, ...contenu);
}

export async function vuePortail() {
  const u = session.get();
  const prof = u.role === "prof";
  const registre = await chargerJson("modules/modules.json");
  const noeud = el("div", { className: "portail", id: "vuePortail" });
  noeud.append(el("h1", {}, prof ? "Accueil (espace enseignant)" : `Bonjour ${u.prenom} !`));
  noeud.append(el("p", { className: "sous-titre" }, "Choisis ce que tu veux travailler."));

  const actifs = registre.modules.filter((m) => m.etat === "actif");
  noeud.append(el("div", { className: "tuiles-modules", id: "tuilesModules" }, ...actifs.map((m) => tuile(m, m.description || ""))));

  const bientot = registre.modules.filter((m) => m.etat === "bientot");
  if (bientot.length) {
    noeud.append(el("section", { className: "carte modules-bientot", id: "modulesBientot" },
      el("h2", {}, "Bientôt sur la plateforme"),
      el("ul", { className: "liste-bientot" }, ...bientot.map((m) => el("li", {}, el("span", { "aria-hidden": "true" }, m.icone), el("span", {}, m.titre))))));
  }

  if (prof) {
    const prepa = registre.modules.filter((m) => m.etat === "masque" && m.apercu);
    if (prepa.length) {
      noeud.append(el("section", { className: "modules-prepa", id: "modulesPrepa" },
        el("h2", {}, "En préparation"),
        el("p", { className: "sous-titre" }, "Visible seulement par toi : les élèves ne voient pas encore ces modules."),
        el("div", { className: "tuiles-modules" }, ...prepa.map((m) => tuile(m, "Aperçu de préparation", "tuile-prepa")))));
    }
  }

  // Raccourcis communs à tous les modules
  if (desabonnerAlbum) { desabonnerAlbum(); desabonnerAlbum = null; }
  const texteAlbum = el("span", {}, prof ? "Toutes les cartes à collectionner" : "Tes cartes à collectionner");
  const lienAlbum = el("a", { className: "carte raccourci raccourci-album", href: "#/album", id: "raccourciAlbum" }, el("strong", {}, "🎴 Mon album"), texteAlbum);
  desabonnerAlbum = album.abonner((e) => {
    if (!e || prof) return;
    lienAlbum.hidden = !e.actif && !Object.keys(e.collection).length;
    const n = album.nbFermes();
    texteAlbum.textContent = n ? `${n} booster(s) à ouvrir !` : `${Object.keys(e.collection).length} / ${e.cartes.length} cartes`;
    lienAlbum.classList.toggle("a-ouvrir", n > 0);
  });
  noeud.append(el("div", { className: "raccourcis" },
    el("a", { className: "carte raccourci", href: "#/resultats", id: "lienResultats" }, el("strong", {}, "📊 Mes résultats"), el("span", {}, "Formatifs et sommatifs publiés")),
    lienAlbum,
    prof ? el("a", { className: "carte raccourci", href: "#/prof" }, el("strong", {}, "⚙️ Panneau enseignant"), el("span", {}, "Élèves, épreuves, publication")) : null,
  ));
  return { noeud, quitter() { if (desabonnerAlbum) { desabonnerAlbum(); desabonnerAlbum = null; } } };
}
