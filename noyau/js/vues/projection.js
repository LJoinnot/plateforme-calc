// vues/projection.js — Journal de bord à projeter en classe (#/projection, professeur seulement).
// Écran géant : le vaisseau de la classe, l'étape, la mission de la semaine, « équipage au complet » et le journal
// de bord qui défile en direct (les nouvelles entrées s'allument). Rafraîchi toutes les 10 secondes.
// Coopératif seulement : aucune comparaison entre classes ni classement d'élèves. Serveur : equipage.etat (Equipage.gs).
import { el } from "../outils.js";
import { appeler, ErreurApi } from "../api.js";
import { session } from "../session.js";
import { vaisseau } from "../vaisseau.js";
import { boutonCentre } from "../navigation.js";

const RAFRAICHIR_MS = 10000;
const heure = (iso) => new Date(iso).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
const quand = (iso) => { const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? heure(iso) : d.toLocaleDateString("fr-BE", { day: "numeric", month: "short" }) + " " + heure(iso); };
const cleEntree = (j) => j.le + "|" + j.texte;

function barre(valeur, max, etiquette, id) {
  const pc = max > 0 ? Math.min(100, Math.round((valeur / max) * 100)) : 100;
  return el("div", { className: "pj-barre", id, role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(max), "aria-valuenow": String(valeur), "aria-label": etiquette },
    el("div", { className: "pj-barre-plein", style: `width:${pc}%` }));
}

export async function vueProjection() {
  const u = session.get();
  const noeud = el("div", { className: "projection", id: "vueProjection" });
  if (!u || u.role !== "prof") {
    noeud.append(el("p", { className: "carte" }, "Cet écran est réservé à l'enseignant."), boutonCentre());
    return { noeud };
  }
  const v = vaisseau();
  let classe = sessionStorage.getItem("plateforme-calc:projection-classe") || "";
  let minuterie = null, horloge = null, vus = null, dernier = null;

  const choix = el("select", { className: "champ pj-classe", id: "pjClasse", "aria-label": "Classe projetée" });
  choix.onchange = () => { classe = choix.value; sessionStorage.setItem("plateforme-calc:projection-classe", classe); vus = null; charger(); };
  const boutonEcran = el("button", { className: "bouton secondaire petit", type: "button", id: "pjPleinEcran" }, "⛶ Plein écran");
  boutonEcran.onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else (noeud.requestFullscreen ? noeud.requestFullscreen() : Promise.reject()).catch(() => {});
  };
  const majBoutonEcran = () => { boutonEcran.textContent = document.fullscreenElement ? "✕ Quitter le plein écran" : "⛶ Plein écran"; };
  document.addEventListener("fullscreenchange", majBoutonEcran);
  const montre = el("span", { className: "pj-horloge", id: "pjHorloge" });
  const tic = () => { montre.textContent = new Date().toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" }); };
  tic();

  const titre = el("h1", { className: "pj-titre" }, "🚀 Journal de bord");
  const zone = el("div", { className: "pj-zone" }, el("p", { className: "pj-attente" }, "Connexion au pont de commandement…"));
  noeud.append(
    el("div", { className: "pj-entete" },
      el("div", { className: "pj-gauche" }, el("a", { className: "retour pj-commande", href: "#/equipage" }, "← Pont de commandement"), titre),
      el("div", { className: "pj-droite" }, el("div", { className: "pj-commandes pj-commande" }, choix, boutonEcran), montre)),
    zone);

  async function charger() {
    try {
      const e = await appeler("equipage.etat", classe ? { classe } : {}, { essais: 1 });
      if (!e.vaisseau) { zone.replaceChildren(el("p", { className: "pj-attente" }, "Aucune classe : importe d'abord les élèves.")); return; }
      if (choix.options.length !== e.classes.length) choix.replaceChildren(...e.classes.map((c) => el("option", { value: c }, c)));
      choix.value = e.vaisseau.classe;
      dessiner(e.vaisseau);
    } catch (err) {
      if (!dernier) zone.replaceChildren(el("p", { className: "pj-attente" }, err instanceof ErreurApi ? err.message : "Le pont de commandement ne répond pas."));
    }
  }

  function journal(s, nouvelles) {
    return el("section", { className: "pj-journal", id: "pjJournal", "aria-live": "polite" },
      el("h2", {}, "📜 Journal de bord"),
      s.journal.length
        ? el("ul", {}, ...s.journal.slice(0, 7).map((j) => el("li", { className: nouvelles.has(cleEntree(j)) ? "nouveau" : "" }, el("time", { dateTime: j.le }, quand(j.le)), el("span", {}, j.texte))))
        : el("p", {}, "Rien encore : la première réussite allumera les moteurs !"));
  }

  function dessiner(s) {
    dernier = s;
    titre.textContent = `🚀 Journal de bord · ${s.classe}`;
    v.regler(s.etape, !!s.meteores);
    const etapeNom = s.etapes[s.etape].nom;
    v.noeud.setAttribute("aria-label", `Vaisseau de la classe : ${etapeNom}`);
    const m = s.mission, q = s.equipage;
    // Entrées nouvelles depuis le dernier affichage : elles s'allument (pas au premier chargement)
    const nouvelles = new Set(vus ? s.journal.filter((j) => !vus.has(cleEntree(j))).map(cleEntree) : []);
    vus = new Set(s.journal.map(cleEntree));

    zone.replaceChildren(
      s.meteores ? el("div", { className: "pj-meteores", role: "status" }, `☄️ Pluie de météores : l'énergie compte double jusqu'à ${heure(s.meteores)} !`) : "",
      el("div", { className: "pj-grille" },
        el("section", { className: "pj-vaisseau" },
          el("div", { className: "pj-ecran" }, v.noeud),
          el("div", { className: "pj-etape" },
            el("strong", { id: "pjEtape" }, `Étape ${s.etape} / ${s.etapes.length - 1} : ${etapeNom}`),
            s.suivante ? el("span", {}, `⚡ ${s.energie} / ${s.suivante.seuil} · prochaine étape : ${s.suivante.nom}`)
              : el("span", {}, `Le vaisseau vole ! ${s.distance} années-lumière parcourues.`)),
          s.suivante ? barre(s.energie - s.etapes[s.etape].seuil, s.suivante.seuil - s.etapes[s.etape].seuil, "Énergie vers la prochaine étape", "pjEnergie") : ""),
        journal(s, nouvelles),
        el("div", { className: "pj-cote" },
          el("section", { className: `pj-bloc ${m.reussie ? "reussi" : ""}`, id: "pjMission" },
            el("h2", {}, m.reussie ? "🏁 Mission accomplie !" : "🎯 Mission de la semaine"),
            el("p", { className: "pj-mission-titre" }, m.titre),
            el("p", {}, m.texte),
            barre(m.valeur, m.objectif, "Progression de la mission"),
            el("p", { className: "pj-chiffres" }, `${m.valeur} / ${m.objectif}`)),
          el("section", { className: `pj-bloc ${q.aides >= q.objectif ? "reussi" : ""}`, id: "pjEquipage" },
            el("h2", {}, "👥 Équipage au complet"),
            el("p", {}, `${q.aides} membre${q.aides > 1 ? "s ont" : " a"} aidé cette semaine. Objectif : ${q.objectif}.`),
            barre(q.aides, q.objectif, "Membres qui ont aidé cette semaine"),
            el("p", { className: "pj-chiffres" }, `${q.aides} / ${q.objectif}`)))),
    );
  }

  return {
    noeud,
    apresAffichage: async () => {
      v.demarrer();
      await charger();
      minuterie = setInterval(charger, RAFRAICHIR_MS);
      horloge = setInterval(tic, 15000);
    },
    quitter: () => {
      v.arreter(); clearInterval(minuterie); clearInterval(horloge);
      document.removeEventListener("fullscreenchange", majBoutonEcran);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    },
  };
}
