// vues/equipage.js — Pont de commandement (#/equipage) : le vaisseau de la classe, la mission de la semaine,
// « équipage au complet » (80 %), la pluie de météores et le journal de bord. Serveur : apps-script/noyau/Equipage.gs.
// Coopératif seulement : aucune comparaison entre classes ni entre élèves.
import { el, notifier } from "../outils.js";
import { appeler, ErreurApi } from "../api.js";
import { vaisseau } from "../vaisseau.js";
import { boutonCentre } from "../navigation.js";

const LIBELLES_ENERGIE = { reussite: "exercice réussi (une fois chacun)", parfait: "bonus du premier coup", shiny: "défi de carte shiny", serie: "série de cartes complète", cmdCristal: "cristal ★ du CMD", cmdSecteur: "secteur du CMD" };

function barre(valeur, max, etiquette) {
  const pc = max > 0 ? Math.min(100, Math.round((valeur / max) * 100)) : 100;
  return el("div", { className: "eq-barre", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(max), "aria-valuenow": String(valeur), "aria-label": etiquette },
    el("div", { className: "eq-barre-plein", style: `width:${pc}%` }));
}
const jourFin = (iso) => new Date(iso).toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" });
const heure = (iso) => new Date(iso).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
const quand = (iso) => { const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? heure(iso) : d.toLocaleDateString("fr-BE", { day: "numeric", month: "short" }) + " " + heure(iso); };

export async function vueEquipage() {
  const noeud = el("div", { className: "equipage", id: "vueEquipage" });
  const titre = el("h1", {}, "🚀 Pont de commandement");
  const zone = el("div", { className: "eq-zone" });
  const v = vaisseau();
  let classeProf = "", minuterie = null, dernier = null;
  noeud.append(boutonCentre(), titre,
    el("p", { className: "sous-titre" }, "Chaque réussite apporte de l'énergie ⚡ au vaisseau de ta classe. Ensemble, réparez-le et faites-le décoller !"),
    zone);

  async function charger() {
    try { dessiner(await appeler("equipage.etat", classeProf ? { classe: classeProf } : {}, { essais: 1 })); }
    catch (err) { if (!dernier) zone.replaceChildren(el("p", { className: "carte message-erreur" }, err instanceof ErreurApi ? err.message : "Le pont de commandement ne répond pas.")); }
  }

  function dessiner(e) {
    dernier = e;
    const s = e.vaisseau;
    zone.replaceChildren();
    if (e.prof) zone.append(panneauProf(e));
    if (!s) { zone.append(el("p", { className: "carte" }, "Aucune classe : importe d'abord les élèves.")); return; }
    titre.textContent = `🚀 Pont de commandement · ${s.classe}`;
    v.regler(s.etape, !!s.meteores);
    const etapeNom = s.etapes[s.etape].nom;

    // Hublot : le vaisseau
    const hublot = el("section", { className: "carte eq-hublot" },
      el("div", { className: "eq-ecran" }, v.noeud),
      el("div", { className: "eq-legende" },
        el("strong", { id: "eqEtape" }, `Étape ${s.etape} / ${s.etapes.length - 1} : ${etapeNom}`),
        s.suivante
          ? el("span", {}, `⚡ ${s.energie} / ${s.suivante.seuil} · prochaine étape : ${s.suivante.nom}`)
          : el("span", {}, `Le vaisseau vole ! Distance parcourue : ${s.distance} années-lumière.`)),
      s.suivante ? barre(s.energie - s.etapes[s.etape].seuil, s.suivante.seuil - s.etapes[s.etape].seuil, "Énergie vers la prochaine étape") : "",
      el("ol", { className: "eq-etapes" }, ...s.etapes.map((x, i) => el("li", { className: i <= s.etape ? "fait" : "" }, `${i <= s.etape ? "✓" : "○"} ${x.nom}`))));
    v.noeud.setAttribute("aria-label", `Vaisseau de la classe : ${etapeNom}`);
    zone.append(hublot);

    if (s.meteores) zone.append(el("section", { className: "carte eq-meteores", role: "status" },
      el("strong", {}, "☄️ Pluie de météores !"), el("span", {}, `L'énergie compte double jusqu'à ${heure(s.meteores)}.`)));

    const m = s.mission, q = s.equipage;
    zone.append(el("div", { className: "eq-grille" },
      el("section", { className: `carte eq-mission ${m.reussie ? "reussie" : ""}`, id: "eqMission" },
        el("h2", {}, m.reussie ? "🏁 Mission accomplie !" : "🎯 Mission de la semaine"),
        el("strong", {}, m.titre), el("p", {}, m.texte),
        barre(m.valeur, m.objectif, "Progression de la mission"),
        el("p", { className: "petit" }, `${m.valeur} / ${m.objectif} · jusqu'au ${jourFin(m.fin)} · récompense : +${m.recompense.credits} 🪙 pour chaque membre qui a aidé.`)),
      el("section", { className: `carte eq-complet ${q.aides >= q.objectif ? "reussie" : ""}` },
        el("h2", {}, "👥 Équipage au complet"),
        el("p", {}, `${q.aides} membre${q.aides > 1 ? "s ont" : " a"} aidé cette semaine sur ${s.effectif}. Objectif : ${q.objectif} (80 % de la classe).`),
        barre(q.aides, q.objectif, "Membres qui ont aidé cette semaine"),
        el("p", { className: "petit" }, `Objectif atteint : +${q.recompense.cristaux} 💎 +${q.recompense.credits} 🪙 pour chaque membre qui a aidé.`),
        q.moi === null ? "" : el("p", { className: q.moi ? "eq-moi ok" : "eq-moi" }, q.moi ? "✓ Tu fais partie de l'équipage de la semaine." : "Réussis un exercice pour rejoindre l'équipage de la semaine !")),
      s.energieJour === null ? "" : el("section", { className: "carte eq-jour" },
        el("h2", {}, "⚡ Ton énergie du jour"),
        el("p", {}, `${s.energieJour} / ${s.energieJourMax} apportés aujourd'hui.`),
        barre(s.energieJour, s.energieJourMax, "Énergie apportée aujourd'hui"),
        el("p", { className: "petit" }, s.energieJour >= s.energieJourMax ? "Plafond atteint : tes réussites rapportent encore des crédits, et demain le compteur repart à zéro." : "Chaque élève compte : l'énergie est plafonnée pour que toute la classe participe."))));

    zone.append(el("div", { className: "eq-grille" },
      el("section", { className: "carte eq-journal" },
        el("h2", {}, "📜 Journal de bord"),
        s.journal.length ? el("ul", {}, ...s.journal.map((j) => el("li", {}, el("time", { dateTime: j.le }, quand(j.le)), " ", j.texte))) : el("p", {}, "Rien encore : la première réussite allumera les moteurs !")),
      el("section", { className: "carte eq-aide" },
        el("h2", {}, "🔋 D'où vient l'énergie ?"),
        el("ul", {}, ...Object.keys(e.energieGains).map((k) => el("li", {}, `+${e.energieGains[k]} ⚡ ${LIBELLES_ENERGIE[k] || k}`))))));
  }

  function panneauProf(e) {
    const choix = el("select", { className: "champ", id: "eqClasse", "aria-label": "Classe" }, ...e.classes.map((c) => el("option", { value: c, selected: e.vaisseau && c === e.vaisseau.classe }, c)));
    choix.onchange = () => { classeProf = choix.value; charger(); };
    const duree = el("select", { className: "champ", id: "eqDuree", "aria-label": "Durée" }, ...[10, 15, 30, 60].map((n) => el("option", { value: n, selected: n === 15 }, `${n} min`)));
    const lancer = async (toutes) => {
      try {
        await appeler("admin.equipage.meteores", { classe: toutes ? "*" : choix.value, minutes: Number(duree.value) });
        notifier("☄️ Pluie de météores lancée !", "succes"); charger();
      } catch (err) { notifier(err instanceof ErreurApi ? err.message : "Impossible de lancer les météores.", "erreur"); }
    };
    return el("section", { className: "carte eq-prof" },
      el("h2", {}, "Espace enseignant"),
      el("div", { className: "eq-prof-ligne" }, el("label", { htmlFor: "eqClasse" }, "Vaisseau de la classe "), choix),
      el("div", { className: "eq-prof-ligne" }, el("span", {}, "Pluie de météores (énergie ×2) pendant "), duree,
        el("button", { className: "bouton principal petit", type: "button", id: "eqMeteores", onclick: () => lancer(false) }, "Pour cette classe"),
        el("button", { className: "bouton secondaire petit", type: "button", onclick: () => lancer(true) }, "Pour toutes les classes")),
      el("div", { className: "eq-prof-ligne" },
        el("a", { className: "bouton principal petit", href: "#/projection", id: "eqProjeter", onclick: () => sessionStorage.setItem("plateforme-calc:projection-classe", choix.value) }, "📽️ Projeter le journal de bord en classe")));
  }

  zone.append(el("p", { className: "carte" }, "Connexion au pont de commandement…"));
  return {
    noeud,
    apresAffichage: async () => { v.demarrer(); await charger(); minuterie = setInterval(charger, 30000); },
    quitter: () => { v.arreter(); clearInterval(minuterie); },
  };
}
