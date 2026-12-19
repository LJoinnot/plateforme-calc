// vues/accueil.js — Parcours du module Tableur (#/tableur) : chapitres, étapes et état d'avancement.
// Le menu de départ de la plateforme est vues/portail.js (#/accueil).
import { el } from "../outils.js";
import { session } from "../session.js";
import { progression } from "../progression.js";
import { album, ALBUMS } from "../boosters.js";
import { remediation, panneauRemediation } from "../remediation.js";
import { boutonCentre } from "../navigation.js";
import { academie } from "../academie.js";

const ICONES = { lecon: "📘", entrainement: "🏋️", formatif: "📝", sommatif: "🎯" };
// Missions chronométrées (galaxie des 4e) : médailles déjà gagnées dans un exercice, de la meilleure à la moins bonne
const ICONES_MEDAILLES = { or: "🥇", argent: "🥈", bronze: "🥉" };
function medaillesDe(exId) {
  const m = (academie.etat() || {}).medailles || {};
  return Object.keys(m).filter((k) => k.startsWith(exId + "/")).map((k) => m[k]).sort((a, b) => "or argent bronze".indexOf(a) - "or argent bronze".indexOf(b)).map((n) => ICONES_MEDAILLES[n] || "").join("");
}
const LIBELLES = { lecon: "Leçon", entrainement: "Entraînement (non noté)", formatif: "Formatif (compte pour la période)", sommatif: "Sommatif (compte pour la délibération) · reprend les formatifs ci-dessus, ouvert par ton professeur" };

let desabonnerAlbum = null;
// app : album du module (calc = tableur, web = HTML et CSS)
function raccourciAlbum(u, app = "calc") {
  if (desabonnerAlbum) desabonnerAlbum();
  const texte = el("span", {}, u.role === "prof" ? "Toutes les cartes à collectionner" : "Tes cartes à collectionner");
  const a = ALBUMS[app] || ALBUMS.calc;
  const lien = el("a", { className: "carte raccourci raccourci-album", href: a.route, id: "raccourciAlbum" }, el("strong", {}, app === "web" ? "🎴 Mon album HTML et CSS" : "🎴 Mon album " + a.titre), texte);
  const maj = (e) => {
    if (!e || u.role !== "eleve") return;
    lien.hidden = !e.actif && !Object.keys(e.collection).length;
    const n = album.nbFermes(app);
    const cartes = e.cartes.filter((c) => (c.app || "calc") === app);
    texte.textContent = n ? `${n} booster(s) à ouvrir !` : `${cartes.filter((c) => e.collection[c.id]).length} / ${cartes.length} cartes`;
    lien.classList.toggle("a-ouvrir", n > 0);
  };
  desabonnerAlbum = album.abonner(maj);
  return lien;
}

// opts (autres modules, ex. HTML et CSS) : { titre, lien(etape) → href, sansRaccourcis, album (app de l'album à proposer) }
export async function vueAccueil(ctx, opts = {}) {
  const u = session.get();
  const cat = await ctx.catalogue();
  const prog = u.progression || {};
  const noeud = el("div", { className: "accueil", id: "vueAccueil" });
  noeud.append(boutonCentre());
  const titre = opts.titre || "Tableur";
  noeud.append(el("h1", {}, u.role === "prof" ? `${titre} · parcours (aperçu enseignant)` : `${titre} · ton parcours`));
  if (!opts.sansRaccourcis) noeud.append(el("div", { className: "raccourcis" },
    el("a", { className: "carte raccourci", href: "#/sommatif", id: "lienSommatif" }, el("strong", {}, "🎯 Évaluation sommative"), el("span", {}, "Accessible quand ton professeur l'ouvre")),
    el("a", { className: "carte raccourci", href: "#/resultats", id: "lienResultats" }, el("strong", {}, "📊 Mes résultats"), el("span", {}, "Formatif et sommatif publiés")),
    raccourciAlbum(u),
    u.role === "prof" ? el("a", { className: "carte raccourci", href: "#/prof" }, el("strong", {}, "⚙️ Panneau enseignant"), el("span", {}, "Élèves, épreuves, publication")) : null,
  ));
  if (opts.album) noeud.append(el("div", { className: "raccourcis" }, raccourciAlbum(u, opts.album)));
  if (u.role === "eleve" && !opts.sansRaccourcis) {
    const panneau = panneauRemediation(remediation.liste(), { naviguer: ctx.naviguer });
    if (panneau) noeud.append(panneau);
  }
  // Progression : barre par chapitre, « prochaine étape » mise en avant, chapitre terminé (élèves seulement)
  const eleve = u.role === "eleve";
  let prochaineTrouvee = false, totalFaits = 0, totalEtapes = 0;
  const sections = [];
  cat.modules.forEach((m) => {
    const liste = el("ol", { className: "etapes" });
    let faits = 0, comptees = 0;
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
      if (e.type !== "sommatif") { comptees++; if (classe === "fait") faits++; }
      let prochaine = false;
      if (eleve && !prochaineTrouvee && e.type !== "sommatif" && classe !== "fait") { prochaine = true; prochaineTrouvee = true; }
      const lien = opts.lien ? opts.lien(e) : e.type === "lecon" ? `#/lecon/${e.id}` : e.type === "sommatif" ? "#/sommatif" : `#/exercice/${e.id}`;
      liste.append(el("li", { className: `etape etape-${e.type} ${classe}${prochaine ? " prochaine" : ""}`, dataset: { etape: e.id } },
        el("a", { href: lien, id: prochaine ? "etapeProchaine" : undefined },
          el("span", { className: "etape-icone", "aria-hidden": "true" }, ICONES[e.type]),
          el("span", { className: "etape-texte" }, el("strong", {}, e.titre), el("small", {}, LIBELLES[e.type] + (e.missions ? ` · 🏁 ${e.missions > 1 ? e.missions + " missions chronométrées" : "mission chronométrée"}` : ""))),
          el("span", { className: "etape-etat" }, [etat || (prochaine ? "▶ À faire maintenant" : ""), e.missions ? medaillesDe(e.id) : ""].filter(Boolean).join(" ")))));
    });
    totalFaits += faits; totalEtapes += comptees;
    const termine = comptees > 0 && faits === comptees;
    const entete = el("div", { className: "module-entete" }, el("h2", {}, m.titre));
    if (eleve && comptees > 0) {
      const pc = Math.round((faits / comptees) * 100);
      entete.append(termine
        ? el("span", { className: "module-badge", title: "Toutes les étapes de ce chapitre sont faites" }, "🏅 Chapitre terminé")
        : el("span", { className: "module-compte" }, `${faits} / ${comptees} étapes`));
      sections.push(el("section", { className: "carte module" + (termine ? " module-termine" : ""), dataset: { module: m.id } }, entete,
        el("div", { className: "jauge", role: "progressbar", "aria-label": `Avancement du chapitre ${m.titre}`, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pc) }, el("span", { style: `width:${pc}%` })),
        el("p", {}, m.description), liste));
    } else sections.push(el("section", { className: "carte module", dataset: { module: m.id } }, entete, el("p", {}, m.description), liste));
  });
  if (eleve && totalEtapes > 0) {
    const pc = Math.round((totalFaits / totalEtapes) * 100);
    noeud.append(el("div", { className: "carte mission", id: "missionModule" },
      el("div", { className: "mission-texte" },
        el("strong", {}, pc === 100 ? "🚀 Mission accomplie !" : "🛰️ Ta mission"),
        el("span", {}, pc === 100 ? `Toutes les étapes sont faites (${totalEtapes}). Bravo, pilote !` : `${totalFaits} étape(s) faite(s) sur ${totalEtapes} · ${pc} %`)),
      el("div", { className: "jauge jauge-mission", role: "progressbar", "aria-label": "Avancement du module", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pc) }, el("span", { style: `width:${pc}%` })),
      prochaineTrouvee ? el("a", { className: "bouton mission-suite", href: "#", onclick: (ev) => { ev.preventDefault(); const a = noeud.querySelector("#etapeProchaine"); if (a) { a.scrollIntoView({ block: "center", behavior: "smooth" }); a.focus({ preventScroll: true }); } } }, "Reprendre là où j'en étais") : null));
  }
  sections.forEach((x) => noeud.append(x));
  return { noeud };
}
