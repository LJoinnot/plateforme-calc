// vues/prof.js — Panneau enseignant : épreuve sommative, publication, élèves et messages d'accès
import { el, notifier, copier, confirmer } from "../outils.js";
import { session } from "../session.js";
import { appeler } from "../api.js";

export async function vueProf() {
  const u = session.get();
  const noeud = el("div", { className: "prof", id: "vueProf" }, el("h1", {}, "Panneau enseignant"));
  const zoneEtat = el("section", { className: "carte", id: "profSommatif" });
  const zoneEleves = el("section", { className: "carte", id: "profEleves" });
  const zoneMessages = el("div", { className: "messages", id: "profMessages" });
  const zoneBulletin = el("section", { className: "carte", id: "profBulletin" });
  const zoneCompetences = el("section", { className: "carte", id: "profCompetences" });
  const zoneBoosters = el("section", { className: "carte", id: "profBoosters" });
  noeud.append(el("p", {}, el("a", { href: "#/tableur" }, "Voir le parcours élève"), " · ", el("a", { href: "#/sommatif" }, "Tester l'épreuve"), " · ", el("a", { href: "outils/essai-cle.html", target: "_blank", rel: "noopener", id: "lienEssaiCle" }, "Essai de la clé du PC (avant le premier sommatif)")), zoneEtat, zoneCompetences, zoneBoosters, zoneBulletin, zoneEleves);
  let rafraichissement = null;
  const recharger = async () => afficherEtat(await appeler("admin.etat", {}));

  async function changer(changements, message) {
    const r = await appeler("admin.config", { changements });
    afficherEtat(r);
    if (message) notifier(message, "succes");
  }

  function afficherEtat(e) {
    const c = e.config;
    clearTimeout(minuterieCode); clearInterval(secondeCode);
    if (!(e.ouvert && e.codeEpreuve)) { grands.forEach((g) => g.fermer()); }
    zoneEtat.innerHTML = "";
    const choix = el("select", { id: "profChoixEpreuve", className: "champ" }, ...e.sommatifs.map((s) => el("option", { value: s.id, selected: s.id === c.SommatifActif }, `${s.id} — ${s.titre}`)));
    const finFuture = c.FinSommatif && new Date(c.FinSommatif) > new Date();
    const fin = el("input", { type: "datetime-local", id: "profFin", className: "champ", value: finFuture ? toLocalInput(c.FinSommatif) : "" });
    const dans = (min) => { fin.value = toLocalInput(new Date(Date.now() + min * 60000).toISOString()); };
    const essaisMax = el("input", { type: "number", min: 0, max: 50, id: "profEssaisMax", className: "champ", value: c.EssaisMaxFormatif });
    const codeEpreuveOui = el("input", { type: "checkbox", id: "profCodeEpreuve", checked: c.CodeEpreuve !== "NON" });
    const ouvert = e.ouvert;
    const prep = e.preparation || { formatifs: [], elevesPrets: 0, taches: [] };
    const blocPreparation = prep.formatifs.length ? el("div", { className: "preparation", id: "profPreparation" },
      el("h3", {}, "Préparation de la classe"),
      el("p", {}, `Cette épreuve reprend les compétences de ${prep.formatifs.length} formatif(s). `,
        el("strong", { id: "profElevesPrets" }, `${prep.elevesPrets} élève(s) sur ${e.nbEleves}`), " les ont tous réussis."),
      el("div", { className: "defilement-horizontal" }, el("table", { className: "tableau" },
        el("thead", {}, el("tr", {}, el("th", {}, "Formatif"), el("th", {}, "Commencé"), el("th", {}, "Réussi"), el("th", {}, "Tâches du sommatif liées"))),
        el("tbody", {}, ...prep.formatifs.map((f) => {
          const liees = prep.taches.filter((t) => t.formatif === f.id);
          return el("tr", {}, el("td", {}, f.titre), el("td", {}, `${f.commences} / ${e.nbEleves}`), el("td", {}, `${f.valides} / ${e.nbEleves}`),
            el("td", {}, liees.length ? liees.map((t) => t.cell).join(", ") + ` (${liees.reduce((a, t) => a + t.points, 0)} pts)` : "—"));
        })))))
      : null;
    zoneEtat.append(
      el("h2", {}, "Évaluation sommative"),
      blocCorriges(e.corriges),
      el("p", { className: "etat-epreuve " + (ouvert ? "ouverte" : "fermee"), id: "profEtatEpreuve" }, ouvert ? "🟢 Épreuve OUVERTE" : "🔴 Épreuve fermée",
        ` · ${e.copiesRendues} copie(s) rendue(s) sur ${e.nbEleves} élève(s)`),
      el("div", { className: "grille-formulaire" },
        el("label", {}, "Épreuve active", choix),
        el("div", { className: "champ-groupe" }, el("label", { htmlFor: "profFin" }, "Heure limite (obligatoire pour ouvrir)"), fin,
          el("div", { className: "boutons-rapides" },
            el("button", { className: "bouton petit", type: "button", id: "profDans50", onclick: () => dans(50) }, "Dans 50 min"),
            el("button", { className: "bouton petit", type: "button", id: "profDans100", onclick: () => dans(100) }, "Dans 1 h 40"))),
        el("label", { className: "case-a-cocher" }, codeEpreuveOui, " Demander un code d'épreuve pour commencer (il change toutes les 3 minutes)"),
        el("label", {}, "Essais permis par formatif (0 = illimité)", essaisMax)),
      ouvert && c.FinSommatif ? el("p", { className: "heure-limite", id: "profHeureLimite" }, "⏱ Fin à ", el("strong", {}, heure(c.FinSommatif)),
        ` (dans ${Math.max(0, Math.round((new Date(c.FinSommatif) - new Date(e.maintenant)) / 60000))} min). À cette heure, les copies partent automatiquement. `,
        el("button", { className: "bouton petit", type: "button", id: "profPlus5", onclick: () => changer({ FinSommatif: new Date(new Date(c.FinSommatif).getTime() + 5 * 60000).toISOString() }, "Heure limite repoussée de 5 minutes.").catch((x) => notifier(x.message, "erreur")) }, "+5 min")) : null,
      ouvert && e.codeEpreuve ? blocCodeEpreuve(e.codeEpreuve) : null,
      blocPreparation,
      blocSuivi(e),
      blocConnexions(e.connexions),
      el("div", { className: "actions" },
        el("button", { className: "bouton secondaire", type: "button", onclick: () => changer(Object.assign({ SommatifActif: choix.value, CodeEpreuve: codeEpreuveOui.checked ? "OUI" : "NON", EssaisMaxFormatif: essaisMax.value }, fin.value ? { FinSommatif: new Date(fin.value).toISOString() } : {}), "Paramètres enregistrés.").catch((x) => notifier(x.message, "erreur")) }, "Enregistrer les paramètres"),
        ouvert
          ? el("button", { className: "bouton danger", type: "button", id: "boutonFermer", onclick: () => changer({ EtatSommatif: "FERME" }, "Épreuve fermée.").catch((x) => notifier(x.message, "erreur")) }, "Fermer l'épreuve")
          : el("button", { className: "bouton principal", type: "button", id: "boutonOuvrir", onclick: async () => {
            if (!fin.value || new Date(fin.value) <= new Date()) { notifier("Indique d'abord l'heure limite (dans le futur), par exemple avec « Dans 50 min ».", "erreur"); fin.focus(); return; }
            const iso = new Date(fin.value).toISOString();
            if (await confirmer("Ouvrir l'épreuve ?", `Tous les élèves connectés pourront commencer immédiatement. Fin à ${heure(iso)} : à cette heure, les copies partiront automatiquement.` + (prep.formatifs.length ? ` ${prep.elevesPrets} élève(s) sur ${e.nbEleves} ont réussi tous les formatifs de préparation.` : ""), "Ouvrir maintenant"))
              changer({ SommatifActif: choix.value, CodeEpreuve: codeEpreuveOui.checked ? "OUI" : "NON", FinSommatif: iso, EtatSommatif: "OUVERT" }, "Épreuve ouverte.").catch((x) => notifier(x.message, "erreur"));
          } }, "Ouvrir l'épreuve maintenant")),
      blocPublication(e),
    );
  }

  // Publication des résultats, épreuve par épreuve et classe par classe : un élève ne voit sa note et le corrigé
  // que pour une épreuve publiée pour sa classe.
  function blocPublication(e) {
    const pubs = e.config.ResultatsPublies || [];
    const parEpreuve = e.copiesParEpreuve || {};
    const epreuves = e.sommatifs.filter((s) => parEpreuve[s.id]);
    const publier = async (exId, classe, oui) => {
      try { notifier((await appeler("admin.publication", { exId, classe, publier: oui })).message, "succes"); await recharger(); } catch (x) { notifier(x.message, "erreur"); }
    };
    const bloc = el("div", { className: "publication", id: "profPublication" },
      el("h3", {}, "Publication des résultats"),
      el("p", { className: "petit" }, "Les élèves voient leur note et le corrigé dans « Mes résultats » seulement pour une épreuve publiée pour leur classe. Publie une classe quand toutes ses copies sont rendues (une autre classe peut encore passer la même épreuve)."));
    if (!epreuves.length) { bloc.append(el("p", {}, "Aucune copie reçue pour l'instant.")); return bloc; }
    bloc.append(el("div", { className: "defilement-horizontal" }, el("table", { className: "tableau", id: "profTablePublication" },
      el("thead", {}, el("tr", {}, el("th", {}, "Épreuve"), el("th", {}, "Classe"), el("th", {}, "Copies"), el("th", {}, "Résultats"), el("th", {}, ""))),
      el("tbody", {}, ...epreuves.flatMap((s) => {
        const tout = pubs.includes(s.id + ":*");
        return Object.keys(parEpreuve[s.id]).sort().map((k, i) => {
          const oui = tout || pubs.includes(s.id + ":" + k);
          return el("tr", { className: oui ? "ligne-ok" : "" },
            el("td", {}, i === 0 ? `${s.id} — ${s.titre}` : ""), el("td", {}, k || "(sans classe)"), el("td", {}, String(parEpreuve[s.id][k])),
            el("td", {}, oui ? "publiés" : "masqués"),
            el("td", {}, tout ? el("button", { className: "bouton petit secondaire", type: "button", onclick: () => publier(s.id, "*", false) }, "Masquer pour toutes")
              : el("button", { className: "bouton petit " + (oui ? "secondaire" : "principal") + " bouton-publier", type: "button", "data-epreuve": s.id, "data-classe": k, onclick: () => publier(s.id, k, !oui) }, oui ? "Masquer" : "Publier")));
        });
      })))));
    return bloc;
  }

  // Origine des corrigés : onglet « Tableur - Corrigés » du classeur, ou exemples publics du dépôt (à éviter en vrai).
  function blocCorriges(cg) {
    if (!cg) return null;
    if (cg.source === "exemples") return el("p", { className: "alerte", id: "profCorrigesExemples" }, "⚠ Les épreuves utilisées sont les exemples publics du dépôt : leurs réponses sont lisibles sur GitHub. Importe tes vrais corrigés dans l'onglet « Tableur - Corrigés » du classeur (voir docs/installation.md).");
    return cg.erreurs && cg.erreurs.length ? el("p", { className: "alerte", id: "profCorrigesErreurs" }, "⚠ Onglet « Tableur - Corrigés » : " + cg.erreurs.join(" ; ")) : null;
  }

  // Code d'épreuve : affiché ici et en grand au tableau ; il change toutes les 3 minutes.
  let minuterieCode = null, secondeCode = null;
  const grands = new Set(); // fenêtres « au tableau » ouvertes (elles restent à jour quand le panneau se rafraîchit)
  function blocCodeEpreuve(ce) {
    clearTimeout(minuterieCode); clearInterval(secondeCode);
    grands.forEach((g) => { g.code.textContent = ce.code; });
    const valeur = el("strong", { className: "code-epreuve", id: "profCodeEpreuveValeur" }, ce.code);
    const reste = el("span", { className: "petit", id: "profCodeEpreuveReste" }, "");
    let fin = Date.now() + ce.resteS * 1000;
    const maj = () => {
      const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
      const txt = `nouveau code dans ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
      reste.textContent = txt;
      grands.forEach((g) => { g.reste.textContent = txt; });
    };
    const renouveler = async () => {
      if (!document.getElementById("vueProf")) return;
      try {
        const r = await appeler("admin.code.epreuve", {});
        if (!r.codeEpreuve) { recharger().catch(() => {}); return; }
        valeur.textContent = r.codeEpreuve.code;
        grands.forEach((g) => { g.code.textContent = r.codeEpreuve.code; });
        fin = Date.now() + r.codeEpreuve.resteS * 1000;
        minuterieCode = setTimeout(renouveler, r.codeEpreuve.resteS * 1000 + 800);
      } catch (x) { minuterieCode = setTimeout(renouveler, 5000); }
    };
    minuterieCode = setTimeout(renouveler, ce.resteS * 1000 + 800);
    secondeCode = setInterval(maj, 1000); maj();
    const auTableau = () => {
      const code = el("div", { className: "code-tableau-valeur", id: "codeTableauValeur" }, valeur.textContent);
      const r = el("p", { className: "code-tableau-reste" }, reste.textContent);
      const fond = el("div", { className: "modale-fond code-tableau-fond" });
      const fermer = () => { grands.delete(g); fond.remove(); };
      const g = { code, reste: r, fermer };
      grands.add(g);
      fond.append(el("div", { className: "modale code-tableau", role: "dialog", "aria-modal": "true", id: "codeTableau" },
        el("p", { className: "code-tableau-titre" }, "Code d'épreuve"), code, r,
        el("p", { className: "code-tableau-aide" }, "Tape ce code pour commencer l'épreuve. Il ne sert qu'à commencer : si tu dois te reconnecter, il ne te sera plus demandé."),
        el("div", { className: "actions" }, el("button", { className: "bouton secondaire", type: "button", id: "codeTableauFermer", onclick: fermer }, "Fermer"))));
      document.body.append(fond);
    };
    return el("div", { className: "bloc-code-epreuve", id: "profCodeEpreuveBloc" },
      el("p", {}, "Code d'épreuve à donner aux élèves : ", valeur, " ", reste),
      el("button", { className: "bouton principal", type: "button", id: "profCodeAuTableau", onclick: auTableau }, "Afficher au tableau"));
  }

  // Connexions à l'épreuve : qui, quand, depuis quel PC ; élèves des classes concernées jamais connectés.
  function blocConnexions(cx) {
    if (!cx || (!cx.eleves.length && !cx.jamaisConnectes.length)) return null;
    const parClasse = {};
    cx.jamaisConnectes.forEach((x) => (parClasse[x.classe] = parClasse[x.classe] || []).push(`${x.prenom} ${x.nom}`));
    const changerPC = async (x) => {
      if (!(await confirmer("Autoriser à changer de PC ?", `${x.prenom} ${x.nom} pourra reprendre l'épreuve sur un autre ordinateur, avec son travail sauvegardé. L'ancien PC n'y aura plus accès. À faire seulement si son PC est en panne et que tu le vois changer de place.`, "Autoriser"))) return;
      try { notifier((await appeler("admin.sommatif.changerpc", { cible: x.code })).message, "succes"); await recharger(); } catch (err) { notifier(err.message, "erreur"); }
    };
    const sansCle = async (x) => {
      if (!(await confirmer("Autoriser sans clé ?", `Le navigateur de ${x.prenom} ${x.nom} ne sait pas lier l'épreuve à son PC (navigateur trop ancien ou navigation privée). Essaie d'abord un autre navigateur. Si tu autorises, son épreuve ne sera liée à aucun PC : garde un œil sur lui.`, "Autoriser"))) return;
      try { notifier((await appeler("admin.sommatif.sanscle", { cible: x.code })).message, "succes"); await recharger(); } catch (err) { notifier(err.message, "erreur"); }
    };
    const action = (x) => {
      if (x.refusSansCle && !x.sansCleAutorise && !x.copie) return el("button", { className: "bouton lien bouton-sans-cle", type: "button", onclick: () => sansCle(x) }, "Autoriser sans clé");
      if (x.liePC && !x.copie) return el("button", { className: "bouton lien bouton-changer-pc", type: "button", onclick: () => changerPC(x) }, "Autoriser à changer de PC");
      return "—";
    };
    const nbSansCle = cx.eleves.filter((x) => x.sansCle || x.refusSansCle).length;
    return el("div", { className: "connexions-epreuve", id: "profConnexions" },
      el("h3", {}, "Connexions à l'épreuve"),
      el("p", { className: "petit" }, "« PC partagé » : le même ordinateur a servi à plusieurs élèves pendant l'épreuve (PC de classe, en général). « PC utilisé par lui seul » : ordinateur personnel ou PC sur lequel personne d'autre ne s'est connecté. À comparer avec tes présences."),
      el("p", { className: "petit" }, "Chaque épreuve est liée au PC où elle a commencé. « Autre PC refusé » : quelqu'un a essayé de la reprendre ailleurs avec le code de cet élève. Si un PC tombe en panne, « Autoriser à changer de PC » permet de continuer sur un autre."),
      nbSansCle ? el("p", { className: "alerte", id: "profAlerteSansCle" }, `⚠ ${nbSansCle} élève(s) sans clé : leur navigateur n'a pas pu lier l'épreuve au PC (ligne en rouge). Fais-les changer de navigateur, ou autorise-les sans clé en les surveillant.`) : null,
      cx.jamaisConnectes.length ? el("div", { className: "alerte", id: "profJamaisConnectes" }, el("strong", {}, "Jamais connectés : "),
        ...Object.keys(parClasse).map((k) => el("span", { className: "jamais-classe" }, `${k} : ${parClasse[k].join(", ")}. `))) : null,
      cx.eleves.length ? el("div", { className: "defilement-horizontal" }, el("table", { className: "tableau", id: "profTableConnexions" },
        el("thead", {}, el("tr", {}, el("th", {}, "Élève"), el("th", {}, "Classe"), el("th", {}, "Première connexion"), el("th", {}, "Dernière"), el("th", {}, "Connexions"), el("th", {}, "PC"), el("th", {}, "Codes faux"), el("th", {}, "Autre PC refusé"), el("th", {}, "Clé du PC"), el("th", {}, "Copie"), el("th", {}, "Action"))),
        el("tbody", {}, ...cx.eleves.map((x) => el("tr", { className: x.codesFaux >= 3 || x.refusAutrePC || x.sansCle || x.refusSansCle || (!x.connexions && x.codesFaux) ? "ligne-alerte" : "" },
          el("td", {}, `${x.prenom} ${x.nom}`), el("td", {}, x.classe), el("td", {}, heureJour(x.premiere)), el("td", {}, heureJour(x.derniere)),
          el("td", {}, String(x.connexions)), el("td", {}, x.nbPostes > 1 ? `${x.pc} (${x.nbPostes} PC)` : x.pc), el("td", {}, String(x.codesFaux)),
          el("td", {}, x.refusAutrePC ? `⚠ ${x.refusAutrePC}` : "0"),
          el("td", { className: "cle-pc" }, x.sansCle ? "⚠ sans clé (autorisé)" : x.refusSansCle ? (x.sansCleAutorise ? "⚠ autorisé sans clé" : "⚠ refusée : pas de clé") : x.liePC ? "liée" : x.copie ? "—" : "pas encore"),
          el("td", {}, x.copie || (x.connexions ? "pas encore" : "—")),
          el("td", {}, action(x))))))) : null);
  }

  // Suivi en direct : élèves en cours (alerte s'ils ne sauvegardent plus) et copies reçues (avec « Autoriser à recommencer »).
  function blocSuivi(e) {
    const sv = e.suivi || { enCours: [], copies: [] };
    if (e.ramassees) notifier(`${e.ramassees} copie(s) ramassée(s) automatiquement depuis la dernière sauvegarde (élèves dont la copie n'est pas arrivée).`, "info");
    clearTimeout(rafraichissement);
    if (e.ouvert || sv.enCours.length) rafraichissement = setTimeout(() => { if (document.getElementById("vueProf")) recharger().catch(() => {}); }, 30000);
    if (!sv.enCours.length && !sv.copies.length) return null;
    const recommencer = async (cp) => {
      if (!(await confirmer("Autoriser à recommencer ?", `La copie de ${cp.prenom} ${cp.nom} sera retirée du classeur et l'élève pourra repasser l'épreuve (pendant qu'elle est ouverte).`, "Autoriser"))) return;
      try { notifier((await appeler("admin.recommencer", { cible: cp.code, exId: c.SommatifActif })).message, "succes"); await recharger(); } catch (x) { notifier(x.message, "erreur"); }
    };
    const accepter = async (cp) => {
      try { notifier((await appeler("admin.copie.accepter", { cible: cp.code, exId: c.SommatifActif, accepter: !cp.acceptee })).message, "succes"); await recharger(); } catch (x) { notifier(x.message, "erreur"); }
    };
    const c = e.config;
    const silencieux = sv.enCours.filter((x) => x.silenceMin >= 5);
    return el("div", { className: "suivi-direct", id: "profSuivi" },
      el("h3", {}, "Suivi de l'épreuve"),
      silencieux.length ? el("p", { className: "alerte", id: "profAlerte" }, `⚠ ${silencieux.length} élève(s) sans sauvegarde depuis plus de 5 minutes : vérifie leur PC ou leur connexion.`) : null,
      el("p", { className: "petit" }, "Les sorties d'onglet (autre onglet, autre fenêtre, PC mis en veille) arrivent avec chaque sauvegarde, au plus tard 30 secondes après le retour de l'élève sur l'épreuve. Ligne en rouge à partir de 3."),
      sv.enCours.length ? el("div", { className: "defilement-horizontal" }, el("table", { className: "tableau", id: "profEnCours" },
        el("thead", {}, el("tr", {}, el("th", {}, "En cours"), el("th", {}, "Classe"), el("th", {}, "Commencé à"), el("th", {}, "Dernière sauvegarde"), el("th", {}, "Sorties d'onglet"), el("th", {}, "Collages"))),
        el("tbody", {}, ...sv.enCours.map((x) => el("tr", { className: x.silenceMin >= 5 || x.sortiesOnglet >= 3 ? "ligne-alerte" : "" },
          el("td", {}, `${x.prenom} ${x.nom}`), el("td", {}, x.classe), el("td", {}, heure(x.debut)),
          el("td", {}, x.sauvegarde ? `${heure(x.sauvegarde)} (il y a ${x.silenceMin} min)` : `aucune (${x.silenceMin} min)`),
          el("td", { className: "sorties-onglet" }, x.sortiesOnglet ? `⚠ ${x.sortiesOnglet}` : "0"), el("td", {}, String(x.collages || 0))))))) : null,
      sv.copies.length ? el("div", { className: "defilement-horizontal" }, el("table", { className: "tableau", id: "profCopies" },
        el("thead", {}, el("tr", {}, el("th", {}, "Copie reçue"), el("th", {}, "Classe"), el("th", {}, "Note /20"), el("th", {}, "Sorties d'onglet"), el("th", {}, "Remise"), el("th", {}, "Version"), el("th", {}, ""))),
        el("tbody", {}, ...sv.copies.map((cp) => el("tr", { className: /Hors délai/.test(cp.remise) ? "ligne-alerte" : "" },
          el("td", {}, `${cp.prenom} ${cp.nom}`), el("td", {}, cp.classe), el("td", {}, String(cp.note20).replace(".", ",")), el("td", {}, cp.sortiesOnglet ? `⚠ ${cp.sortiesOnglet}` : "0"), el("td", {}, cp.remise), el("td", {}, cp.version),
          el("td", {}, /Hors délai/.test(cp.remise) ? el("button", { className: "bouton petit secondaire bouton-accepter", type: "button", onclick: () => accepter(cp) }, cp.acceptee ? "Ne plus compter" : "Accepter la copie") : null,
            el("button", { className: "bouton petit", type: "button", onclick: () => recommencer(cp) }, "Autoriser à recommencer"))))))) : null);
  }

  // Suivi par compétence + essais supplémentaires au formatif
  function construireCompetences(formatifs) {
    zoneCompetences.innerHTML = "";
    const filtreC = el("input", { id: "profClasseCompetences", className: "champ", placeholder: "Classe (vide = toutes)" });
    const tableC = el("div", { className: "defilement-horizontal", id: "profTableCompetences" });
    const niveau = (v) => !v || !v.total ? "" : v.ok / v.total >= 0.75 ? "acquis" : v.ok / v.total >= 0.5 ? "en-cours" : "a-revoir";
    const charger = async () => {
      const r = await appeler("admin.suivi", { classe: filtreC.value.trim() });
      tableC.innerHTML = "";
      if (!r.eleves.length || !r.competences.length) { tableC.append(el("p", {}, "Pas encore de résultats pour ce filtre.")); return; }
      tableC.append(el("table", { className: "tableau tableau-competences" },
        el("thead", {}, el("tr", {}, el("th", {}, "Élève"), ...r.competences.map((k) => el("th", {}, k)))),
        el("tbody", {}, ...r.eleves.map((x) => el("tr", {}, el("td", {}, `${x.prenom} ${x.nom}`, el("small", {}, ` ${x.classe}`)),
          ...r.competences.map((k) => {
            const v = x.parCompetence[k];
            const rem = (x.remediation || []).find((y) => y.competence === k);
            const titre = (v ? `${v.ok} tâche(s) réussie(s) sur ${v.total}` : "pas encore travaillé") + (rem ? (rem.faite ? " · remédiation terminée" : ` · remédiation : ${rem.faits} entraînement(s) refait(s) sur ${rem.total}`) : "");
            return el("td", { className: "niveau " + niveau(v), title: titre }, v ? `${Math.round(v.ok / v.total * 100)} %` : "–",
              rem ? el("small", { className: "marque-remediation" + (rem.faite ? " faite" : "") }, rem.faite ? " 🔁✔" : ` 🔁${rem.faits}/${rem.total}`) : null);
          }))))));
      tableC.append(resumeRemediation(r.eleves));
    };
    // Qui est en remédiation, compétence par compétence
    const resumeRemediation = (eleves) => {
      const parComp = {};
      eleves.forEach((x) => (x.remediation || []).forEach((y) => (parComp[y.competence] = parComp[y.competence] || []).push({ x, y })));
      const comps = Object.keys(parComp);
      return el("div", { className: "resume-remediation", id: "profRemediation" },
        el("h3", {}, "Remédiation automatique"),
        el("p", { className: "petit" }, "Une compétence à revoir (moins de 50 % au meilleur essai des formatifs) propose à l'élève 1 ou 2 entraînements ciblés, avec des nombres nouveaux à chaque essai, et les cartes de la compétence. 🔁 1/2 = entraînements refaits depuis le dernier formatif raté ; terminée = booster de révision. Les notes ne changent pas."),
        comps.length ? el("ul", { className: "liste-remediation-prof" }, ...comps.map((k) => {
          const l = parComp[k], finies = l.filter((e) => e.y.faite).length;
          return el("li", {}, el("strong", {}, k), ` : ${l.length} élève(s), ${finies} remédiation(s) terminée(s). `,
            el("span", { className: "petit" }, l.map((e) => `${e.x.prenom} ${e.x.nom} (${e.y.faite ? "✔" : e.y.faits + "/" + e.y.total})`).join(", ")));
        })) : el("p", {}, "Aucune compétence à revoir pour ce filtre."));
    };
    const codeEssais = el("input", { id: "profCodeEssais", className: "champ", placeholder: "Code de l'élève (ex. AB12-CD34)" });
    // Formatifs de tous les modules, groupés par module (tableur, HTML/CSS, Matériel, Logiciels, Clavier, Texte)
    const groupes = {};
    (formatifs || []).forEach((f) => { (groupes[f.module || "Tableur"] = groupes[f.module || "Tableur"] || []).push(f); });
    const choixFormatif = el("select", { id: "profFormatifEssais", className: "champ" },
      ...Object.entries(groupes).map(([m, l]) => el("optgroup", { label: m }, ...l.map((f) => el("option", { value: f.id }, f.titre)))));
    zoneCompetences.append(
      el("h2", {}, "Suivi par compétence"),
      el("p", {}, "Part des tâches réussies par compétence (meilleur essai de chaque formatif et sommatifs). Vert : acquis (75 % et plus), orange : en cours, rouge : à revoir."),
      el("div", { className: "actions" }, filtreC, el("button", { className: "bouton secondaire", type: "button", id: "boutonCompetences", onclick: () => charger().catch((x) => notifier(x.message, "erreur")) }, "Afficher")),
      tableC,
      el("h3", {}, "Accorder des essais au formatif"),
      el("div", { className: "actions" }, codeEssais, choixFormatif,
        el("button", { className: "bouton secondaire", type: "button", id: "boutonAccorderEssais", onclick: async () => {
          try { notifier((await appeler("admin.recommencer", { cible: codeEssais.value, exId: choixFormatif.value })).message, "succes"); codeEssais.value = ""; } catch (x) { notifier(x.message, "erreur"); }
        } }, "Accorder 2 essais")));
  }

  function afficherMessages(messages) {
    zoneMessages.innerHTML = "";
    if (!messages.length) { zoneMessages.append(el("p", {}, "Aucun élève.")); return; }
    const tout = messages.map((m) => `--- ${m.prenom} ${m.nom} (${m.classe}) ---\n${m.texte}`).join("\n\n");
    zoneMessages.append(el("button", { className: "bouton secondaire", type: "button", onclick: () => copier(tout).then(() => notifier("Tous les messages sont copiés.", "succes")) }, `Copier les ${messages.length} messages`));
    messages.forEach((m) => zoneMessages.append(el("div", { className: "message-acces" },
      el("div", { className: "message-entete" }, el("strong", {}, `${m.prenom} ${m.nom}`), el("span", {}, ` ${m.classe} · `), el("code", {}, m.code),
        el("button", { className: "bouton petit", type: "button", onclick: () => copier(m.texte).then(() => notifier("Message copié.", "succes")) }, "Copier")),
      el("pre", {}, m.texte))));
  }

  const liste = el("textarea", { id: "profListe", className: "champ", rows: 8, placeholder: "Une ligne par élève : Nom;Prénom;Classe\n(tu peux aussi coller directement trois colonnes depuis un tableur)" });
  const classe = el("input", { id: "profClasse", className: "champ", placeholder: "Classe par défaut (ex. 3TID)" });
  const filtre = el("input", { id: "profFiltre", className: "champ", placeholder: "Filtrer par classe (vide = tous)" });
  zoneEleves.append(
    el("h2", {}, "Élèves et codes d'accès"),
    el("p", {}, "Chaque début d'année : colle la liste de tes élèves. Un code personnel est créé automatiquement pour chacun (les élèves déjà inscrits ne sont pas dupliqués)."),
    liste, classe,
    el("div", { className: "actions" },
      el("button", { className: "bouton principal", type: "button", id: "boutonImporter", onclick: async () => {
        try { const r = await appeler("admin.eleves.importer", { liste: liste.value, classe: classe.value }); notifier(`${r.ajoutes} élève(s) ajouté(s).`, "succes"); liste.value = ""; afficherMessages(r.messages); }
        catch (x) { notifier(x.message, "erreur"); } } }, "Créer les codes")),
    el("h3", {}, "Messages à envoyer aux élèves"),
    el("div", { className: "actions" }, filtre, el("button", { className: "bouton secondaire", type: "button", id: "boutonMessages", onclick: async () => {
      try { afficherMessages((await appeler("admin.eleves.messages", { classe: filtre.value })).messages); } catch (x) { notifier(x.message, "erreur"); } } }, "Afficher les messages")),
    zoneMessages,
  );

  // ---------------------------------------------------------------- export bulletin
  const filtreBulletin = el("input", { id: "profClasseBulletin", className: "champ", placeholder: "Classe (vide = toutes)" });
  const apercu = el("div", { className: "defilement-horizontal", id: "profApercuBulletin" });
  let dernier = null;
  const zoneComptes = el("div", { className: "comptes-bulletin", id: "profComptes" });
  const afficherComptes = () => {
    zoneComptes.innerHTML = "";
    if (!dernier || !dernier.periodes.length) return;
    const classe = filtreBulletin.value.trim();
    const choixPeriode = el("select", { className: "champ", id: "profComptesPeriode", "aria-label": "Période" }, ...dernier.periodes.map((p) => el("option", { value: p }, p)));
    const cases = el("div", { className: "cases-formatifs", id: "profComptesCases" });
    const resume = el("ul", { className: "petit resume-comptes" });
    const cleClasse = (p) => { const parC = dernier.comptes[p] || {}; return classe ? Object.keys(parC).find((c) => c.toLowerCase() === classe.toLowerCase()) : Object.keys(parC)[0]; };
    const remplir = () => {
      const p = choixPeriode.value, c = cleClasse(p);
      const actuel = c ? dernier.comptes[p][c] : { ids: [], source: "auto" };
      cases.innerHTML = "";
      dernier.formatifs.forEach((f) => cases.append(el("label", { className: "case-formatif" },
        el("input", { type: "checkbox", value: f.id, checked: actuel.ids.includes(f.id) }), ` ${f.titre}`)));
    };
    dernier.periodes.forEach((p) => {
      const c = cleClasse(p), x = c ? dernier.comptes[p][c] : null;
      if (x) resume.append(el("li", {}, `${p} (${c}) : ${x.ids.length} formatif(s), ${x.source === "choix" ? "choisis par toi" : "règle automatique (envoyés par au moins la moitié de la classe)"}`));
    });
    choixPeriode.addEventListener("change", remplir);
    const enregistrer = async (formatifs) => {
      dernier = await appeler("admin.bulletin.comptes", { periode: choixPeriode.value, classe, formatifs, classeBulletin: classe });
      const garde = choixPeriode.value;
      dessinerApercu(); afficherComptes();
      const sel = document.getElementById("profComptesPeriode"); if (sel) { sel.value = garde; sel.dispatchEvent(new Event("change")); }
      notifier(formatifs ? "Choix enregistré." : "Règle automatique rétablie.", "succes");
    };
    zoneComptes.append(
      el("h3", {}, "Formatifs qui comptent"),
      el("p", { className: "petit" }, `Sans choix de ta part, un formatif compte pour une classe dès que la moitié de ses élèves l'ont envoyé pendant la période. Tu peux choisir toi-même, pour ${classe ? "la classe " + classe : "toutes les classes (tape une classe ci-dessus pour une seule)"}.`),
      resume, el("div", { className: "actions" }, choixPeriode), cases,
      el("div", { className: "actions" },
        el("button", { className: "bouton secondaire", type: "button", id: "profComptesEnregistrer", onclick: () => enregistrer([...cases.querySelectorAll("input:checked")].map((i) => i.value)).catch((x) => notifier(x.message, "erreur")) }, "Enregistrer ce choix"),
        el("button", { className: "bouton lien", type: "button", id: "profComptesAuto", onclick: () => enregistrer(null).catch((x) => notifier(x.message, "erreur")) }, "Revenir à la règle automatique")));
    remplir();
  };
  const dessinerApercu = () => {
    apercu.innerHTML = "";
    if (!dernier.lignes.length) { apercu.append(el("p", {}, "Aucun élève pour ce filtre.")); return; }
    apercu.append(el("table", { className: "tableau" },
      el("thead", {}, el("tr", {}, ...dernier.entetes.map((h) => el("th", {}, h)))),
      el("tbody", {}, ...dernier.lignes.slice(0, 50).map((l) => el("tr", {}, ...l.map((v) => el("td", {}, typeof v === "number" ? String(v).replace(".", ",") : String(v))))))));
  };
  const chargerBulletin = async () => {
    dernier = await appeler("admin.bulletin", { classe: filtreBulletin.value.trim() });
    afficherComptes();
    apercu.innerHTML = "";
    if (!dernier.lignes.length) { apercu.append(el("p", {}, "Aucun élève pour ce filtre.")); return; }
    apercu.append(el("table", { className: "tableau" },
      el("thead", {}, el("tr", {}, ...dernier.entetes.map((h) => el("th", {}, h)))),
      el("tbody", {}, ...dernier.lignes.slice(0, 50).map((l) => el("tr", {}, ...l.map((v) => el("td", {}, typeof v === "number" ? String(v).replace(".", ",") : String(v))))))));
  };
  const telecharger = async () => {
    if (!dernier) await chargerBulletin();
    const cellule = (v) => { const t = typeof v === "number" ? String(v).replace(".", ",") : String(v ?? ""); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const csv = "\ufeff" + [dernier.entetes, ...dernier.lignes].map((l) => l.map(cellule).join(";")).join("\r\n");
    const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: `bulletin-${filtreBulletin.value.trim() || "toutes-classes"}-${new Date().toISOString().slice(0, 10)}.csv` });
    document.body.append(a); a.click(); a.remove();
  };
  zoneBulletin.append(
    el("h2", {}, "Export pour le bulletin"),
    el("p", {}, "Formatif par période (pourcentage, selon les dates de l'onglet « Périodes » du classeur) et notes des sommatifs. Une copie « Hors délai » n'entre dans la moyenne que si tu l'acceptes (suivi de l'épreuve). Le fichier CSV s'ouvre dans Calc ou Excel."),
    el("div", { className: "actions" }, filtreBulletin,
      el("button", { className: "bouton secondaire", type: "button", id: "boutonApercuBulletin", onclick: () => chargerBulletin().catch((x) => notifier(x.message, "erreur")) }, "Afficher"),
      el("button", { className: "bouton principal", type: "button", id: "boutonExportBulletin", onclick: () => telecharger().catch((x) => notifier(x.message, "erreur")) }, "Télécharger l'export (CSV)")),
    apercu, zoneComptes);

  // ---- Cartes à collectionner : interrupteur, cadeau à une classe, avancement des albums
  function afficherBoosters(b) {
    zoneBoosters.innerHTML = "";
    const classes = [...new Set(b.eleves.map((x) => x.classe))].sort();
    const choixClasse = el("select", { className: "champ", id: "profClasseCadeau" }, el("option", { value: "" }, "Toutes les classes"), ...classes.map((c) => el("option", { value: c }, c)));
    const action = (nom, donnees, message) => appeler(nom, Object.assign({}, donnees)).then((r) => { afficherBoosters(r); notifier(message(r), "succes"); }).catch((x) => notifier(x.message, "erreur"));
    zoneBoosters.append(
      el("h2", {}, "🎴 Cartes à collectionner"),
      el("p", {}, b.actif ? `Activées : chaque entraînement ou formatif réussi pour la première fois rapporte un booster (maximum ${b.parJour} par jour et par élève). Aucun effet sur les notes.` : "Désactivées : les élèves ne gagnent plus de boosters (leur album reste visible)."),
      el("div", { className: "actions" },
        el("button", { className: "bouton secondaire", type: "button", id: "profBoostersActiver", onclick: () => action("admin.boosters.activer", { actif: !b.actif }, (r) => r.actif ? "Boosters activés." : "Boosters désactivés.") }, b.actif ? "Désactiver les boosters" : "Activer les boosters"),
        el("a", { className: "bouton secondaire", href: "#/album" }, "Voir toutes les cartes")),
      el("div", { className: "actions" },
        el("label", { htmlFor: "profClasseCadeau" }, "Offrir un booster à "), choixClasse,
        el("button", { className: "bouton principal", type: "button", id: "profOffrirBooster", onclick: async () => {
          const cible = choixClasse.value || "toutes les classes";
          if (await confirmer("Offrir un booster ?", `Chaque élève de ${cible} recevra un booster « Cadeau du professeur », en plus de la limite du jour.`, "Offrir"))
            action("admin.boosters.offrir", { classe: choixClasse.value }, (r) => `${r.offerts} booster(s) offert(s).`);
        } }, "Offrir")),
      b.eleves.length ? el("div", { className: "defilement-horizontal" }, el("table", { className: "tableau", id: "profTableBoosters" },
        el("thead", {}, el("tr", {}, el("th", {}, "Élève"), el("th", {}, "Classe"), el("th", {}, "Cartes"), el("th", {}, "Shiny"), el("th", {}, "Boosters gagnés"), el("th", {}, "Non ouverts"))),
        el("tbody", {}, ...b.eleves.slice().sort((x, y) => y.cartes - x.cartes || x.nom.localeCompare(y.nom)).map((x) =>
          el("tr", {}, el("td", {}, `${x.prenom} ${x.nom}`), el("td", {}, x.classe), el("td", {}, `${x.cartes} / ${x.total}`), el("td", {}, String(x.shiny)), el("td", {}, String(x.gagnes)), el("td", {}, String(x.fermes)))))))
        : el("p", { className: "petit" }, "Aucun élève importé."));
  }

  return {
    noeud,
    apresAffichage: async () => {
      const e = await appeler("admin.etat", {}); construireCompetences(e.tousFormatifs || e.formatifs); afficherEtat(e);
      appeler("admin.boosters", {}).then(afficherBoosters).catch((x) => { zoneBoosters.textContent = x.message; });
    },
    quitter() { clearTimeout(rafraichissement); clearTimeout(minuterieCode); clearInterval(secondeCode); grands.forEach((g) => g.fermer()); },
  };
}

const heure = (iso) => new Date(iso).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
// Heure seule si c'est aujourd'hui, sinon date et heure
const heureJour = (iso) => { const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? heure(iso) : d.toLocaleString("fr-BE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); };

function toLocalInput(iso) {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
