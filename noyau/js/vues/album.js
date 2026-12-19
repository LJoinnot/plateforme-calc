// vues/album.js — Album de cartes : boosters à ouvrir, séries (silhouettes pour les cartes manquantes), éclats.
import { el, notifier, confirmer, chargerCss } from "../outils.js";
import { session } from "../session.js";
import { album, RARETES, ALBUMS } from "../boosters.js";
import { recto, silhouette, ouvrirFiche } from "../carte-ui.js";
import { ouvrirBooster } from "../ouverture-booster.js";

// Un album par module : app = "calc" (tableur, #/album) ou "web" (HTML et CSS, #/web/album).
const MODULES_ALBUM = {
  calc: { titre: "du tableur", retour: "#/tableur", libelleRetour: "← Parcours du tableur", defi: (id) => "#/defi/" + id },
  web: { titre: "HTML et CSS", retour: "#/web", libelleRetour: "← Parcours HTML et CSS", defi: (id) => "#/web/defi/" + id },
};
// Le matériel, Logiciels et systèmes : même album, défis dans le module (#/materiel/defi/<id>…)
["mat", "log", "cla", "txt", "dia", "blo", "mpy", "pyt", "sec", "res"].forEach((app) => { const a = ALBUMS[app]; MODULES_ALBUM[app] = { titre: a.titre, retour: a.parcours, libelleRetour: "← Parcours " + a.nom, defi: (id) => a.parcours + "/defi/" + id }; });

export async function vueAlbum(ctx, { app = "calc" } = {}) {
  const u = session.get();
  const mod = MODULES_ALBUM[app] || MODULES_ALBUM.calc;
  if (["mat", "log", "cla", "txt", "dia", "blo", "mpy", "pyt", "sec", "res"].includes(app)) await chargerCss("modules/theorie/css/theorie.css"); // schémas des exemples de cartes
  const noeud = el("div", { className: "album", id: "vueAlbum", dataset: { app } });
  // L'état du serveur contient tous les albums : on ne garde que celui du module.
  const filtrer = (e) => e && Object.assign({}, e, {
    boosters: e.boosters.filter((b) => (b.app || "calc") === app),
    series: e.series.filter((x) => x.app === app),
    cartes: e.cartes.filter((c) => (c.app || "calc") === app),
    collection: Object.fromEntries(Object.entries(e.collection).filter(([id]) => e.cartes.some((c) => c.id === id && (c.app || "calc") === app))),
    reserve: e.reserveParApp ? e.reserveParApp[app] || 0 : e.reserve,
  });
  let etat = filtrer(await album.charger());

  function lancerDefi(c) { ctx.naviguer(mod.defi(c.id)); }

  function ouvrirPremier() {
    // Toujours repartir de l'état renvoyé par le serveur après la dernière ouverture : sinon « Ouvrir le suivant »
    // reprenait le booster qu'on venait d'ouvrir (déjà OUVERT, ses cartes réaffichées) et proposait sans fin « (1) ».
    etat = filtrer(album.etat()) || etat;
    const b = etat.boosters[0];
    if (!b) { dessiner(); return; }
    ouvrirBooster(b, { surFin: (e) => { etat = filtrer(e) || etat; dessiner(); }, surSuivant: () => { dessiner(); ouvrirPremier(); } });
  }

  async function echanger(c) {
    if (!(await confirmer("Échanger des éclats ?", `Dépenser ${etat.eclatsParCarte} éclats pour obtenir « ${c.nom} » ?`, "Échanger"))) return;
    try {
      etat = filtrer(await album.echanger(c.id));
      notifier(`« ${c.nom} » ajoutée à ton album ✔`, "succes");
      dessiner();
    } catch (e) { notifier(e.message, "erreur"); }
  }

  function dessiner() {
    noeud.innerHTML = "";
    noeud.append(el("a", { className: "retour", href: mod.retour }, mod.libelleRetour));
    noeud.append(el("h1", {}, etat.apercuProf ? `Album ${mod.titre} (aperçu enseignant : toutes les cartes)` : `🎴 Mon album ${mod.titre}`));
    if (!etat.actif) noeud.append(el("p", { className: "carte message-info" }, "Les boosters sont désactivés par ton professeur pour le moment. Ton album reste visible."));
    if (etat.pause) { noeud.append(el("p", { className: "carte message-info", id: "albumPause" }, "Les boosters sont en pause pendant l'évaluation sommative. Ils reviennent dès que tu as rendu ta copie.")); return; }

    const total = etat.cartes.length;
    const possedees = Object.keys(etat.collection).length;
    const shiny = Object.values(etat.collection).filter((x) => x.shiny).length;
    if (!etat.apercuProf) {
      noeud.append(el("section", { className: "carte album-resume", id: "albumResume" },
        el("div", { className: "album-compteurs" },
          el("div", {}, el("strong", { id: "albumCompteur" }, `${possedees} / ${total}`), el("span", {}, "cartes")),
          el("div", {}, el("strong", {}, String(shiny)), el("span", {}, "shiny")),
          el("div", {}, el("strong", { id: "albumEclats" }, String(etat.eclats)), el("span", {}, `éclats (${etat.eclatsParCarte} = 1 carte au choix)`))),
        etat.boosters.length
          ? el("div", { className: "album-boosters" },
            el("div", { className: "pile-boosters", "aria-hidden": "true" }, ...etat.boosters.slice(0, 4).map((b, i) => el("span", { className: `mini-paquet paquet-${b.type}`, style: `--i:${i}` }, "🎴"))),
            el("button", { className: "bouton principal gros", type: "button", id: "boutonOuvrirBooster", onclick: ouvrirPremier }, `Ouvrir un booster (${etat.boosters.length})`))
          : el("p", { className: "message-info" }, "Aucun booster à ouvrir. Réussis un entraînement ou un formatif pour en gagner un !"),
        etat.reserve ? el("p", { className: "petit" }, `${etat.reserve} booster(s) en réserve : ils arriveront les prochains jours (maximum ${etat.parJour} par jour).`) : null));
    }

    // Une section par série
      etat.series.forEach((s) => {
        const cartes = etat.cartes.filter((c) => c.serie === s.id);
        const nb = cartes.filter((c) => etat.collection[c.id]).length;
        const grille = el("div", { className: "album-grille" });
        cartes.forEach((c) => {
          const p = etat.collection[c.id];
          if (p || etat.apercuProf) {
            const carte = recto(c, { shiny: p && p.shiny, n: p && p.n });
            const bouton = el("button", { className: "album-case", type: "button", "aria-label": c.nom + (p && p.shiny ? " (shiny)" : ""), onclick: () => ouvrirFiche(c, { etat, possession: p, surDefi: etat.apercuProf ? lancerDefi : lancerDefi }) }, carte);
            grille.append(bouton);
          } else {
            const peutEchanger = s.ouverte && c.rarete !== "legendaire" && etat.eclats >= etat.eclatsParCarte && !etat.apercuProf;
            grille.append(el("div", { className: "album-case vide" }, silhouette(c),
              peutEchanger ? el("button", { className: "bouton petit secondaire", type: "button", onclick: () => echanger(c) }, `Échanger (${etat.eclatsParCarte} éclats)`) : null));
          }
        });
        noeud.append(el("section", { className: "carte album-serie" + (s.ouverte ? "" : " fermee"), dataset: { serie: s.id } },
          el("div", { className: "album-serie-entete" },
            el("h2", {}, s.icone + " " + s.nom),
            el("span", { className: "album-serie-compte" }, etat.apercuProf ? `${cartes.length} cartes` : `${nb} / ${cartes.length}`)),
          s.ouverte ? null : el("p", { className: "petit" }, "Série pas encore ouverte : commence le module correspondant pour la débloquer. Tu peux déjà en trouver une en aperçu dans un booster."),
          el("p", { className: "petit" }, `Complète la série pour gagner sa carte légendaire shiny.`),
          grille));
      });
    noeud.append(el("section", { className: "carte petit album-regles" },
      el("h2", {}, "Comment ça marche ?"),
      el("ul", {},
        el("li", {}, "Chaque entraînement ou formatif réussi pour la première fois rapporte un booster (vérifié par le classeur)."),
        el("li", {}, "Réussi du premier coup : une carte shiny garantie. Formatif parfait au premier essai, sans indice : booster premium."),
        el("li", {}, app === "web" ? "Clique sur une carte pour lire sa théorie, voir l'exemple et relever son défi dans l'éditeur : réussi, la carte devient shiny ✨." : "Clique sur une carte pour lire sa théorie, voir l'exemple animé et relever son défi : réussi, la carte devient shiny ✨."),
        el("li", {}, "Les doubles donnent des éclats : échange-les contre une carte manquante d'une série ouverte."),
        el("li", {}, "Les cartes ne changent jamais tes points : elles servent à réviser et à collectionner."),
        el("li", {}, `Raretés : ${Object.values(RARETES).map((r) => r.nom).join(", ")}.`))));
  }

  dessiner();
  return { noeud };
}
