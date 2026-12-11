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
  noeud.append(el("p", {}, el("a", { href: "#/accueil" }, "Voir le parcours élève"), " · ", el("a", { href: "#/sommatif" }, "Tester l'épreuve")), zoneEtat, zoneBulletin, zoneEleves);

  async function changer(changements, message) {
    const r = await appeler("admin.config", { code: u.code, changements });
    afficherEtat(r);
    if (message) notifier(message, "succes");
  }

  function afficherEtat(e) {
    const c = e.config;
    zoneEtat.innerHTML = "";
    const choix = el("select", { id: "profChoixEpreuve", className: "champ" }, ...e.sommatifs.map((s) => el("option", { value: s.id, selected: s.id === c.SommatifActif }, `${s.id} — ${s.titre}`)));
    const fin = el("input", { type: "datetime-local", id: "profFin", className: "champ", value: c.FinSommatif ? toLocalInput(c.FinSommatif) : "" });
    const mdp = el("input", { type: "text", id: "profMotDePasse", className: "champ", value: c.MotDePasseSommatif, placeholder: "(aucun)" });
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
      el("p", { className: "etat-epreuve " + (ouvert ? "ouverte" : "fermee"), id: "profEtatEpreuve" }, ouvert ? "🟢 Épreuve OUVERTE" : "🔴 Épreuve fermée",
        ` · ${e.copiesRendues} copie(s) rendue(s) sur ${e.nbEleves} élève(s)`),
      el("div", { className: "grille-formulaire" },
        el("label", {}, "Épreuve active", choix),
        el("label", {}, "Fermeture automatique (facultatif)", fin),
        el("label", {}, "Mot de passe en plus du code élève (facultatif)", mdp)),
      blocPreparation,
      el("div", { className: "actions" },
        el("button", { className: "bouton secondaire", type: "button", onclick: () => changer({ SommatifActif: choix.value, FinSommatif: fin.value ? new Date(fin.value).toISOString() : "", MotDePasseSommatif: mdp.value.trim() }, "Paramètres enregistrés.").catch((x) => notifier(x.message, "erreur")) }, "Enregistrer les paramètres"),
        ouvert
          ? el("button", { className: "bouton danger", type: "button", id: "boutonFermer", onclick: () => changer({ EtatSommatif: "FERME" }, "Épreuve fermée.").catch((x) => notifier(x.message, "erreur")) }, "Fermer l'épreuve")
          : el("button", { className: "bouton principal", type: "button", id: "boutonOuvrir", onclick: async () => { if (await confirmer("Ouvrir l'épreuve ?", "Tous les élèves connectés pourront commencer immédiatement." + (prep.formatifs.length ? ` ${prep.elevesPrets} élève(s) sur ${e.nbEleves} ont réussi tous les formatifs de préparation.` : ""), "Ouvrir maintenant")) changer({ EtatSommatif: "OUVERT" }, "Épreuve ouverte.").catch((x) => notifier(x.message, "erreur")); } }, "Ouvrir l'épreuve maintenant")),
      el("h3", {}, "Publication des résultats"),
      el("p", {}, c.PublierResultats === "OUI" ? "Les élèves voient leur note et le corrigé dans « Mes résultats »." : "Les élèves ne voient pas encore leurs résultats."),
      el("button", { className: "bouton " + (c.PublierResultats === "OUI" ? "secondaire" : "principal"), type: "button", id: "boutonPublier",
        onclick: () => changer({ PublierResultats: c.PublierResultats === "OUI" ? "NON" : "OUI" }, "Publication mise à jour.").catch((x) => notifier(x.message, "erreur")) },
        c.PublierResultats === "OUI" ? "Masquer les résultats" : "Publier les résultats"),
    );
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
        try { const r = await appeler("admin.eleves.importer", { code: u.code, liste: liste.value, classe: classe.value }); notifier(`${r.ajoutes} élève(s) ajouté(s).`, "succes"); liste.value = ""; afficherMessages(r.messages); }
        catch (x) { notifier(x.message, "erreur"); } } }, "Créer les codes")),
    el("h3", {}, "Messages à envoyer aux élèves"),
    el("div", { className: "actions" }, filtre, el("button", { className: "bouton secondaire", type: "button", id: "boutonMessages", onclick: async () => {
      try { afficherMessages((await appeler("admin.eleves.messages", { code: u.code, classe: filtre.value })).messages); } catch (x) { notifier(x.message, "erreur"); } } }, "Afficher les messages")),
    zoneMessages,
  );

  // ---------------------------------------------------------------- export bulletin
  const filtreBulletin = el("input", { id: "profClasseBulletin", className: "champ", placeholder: "Classe (vide = toutes)" });
  const apercu = el("div", { className: "defilement-horizontal", id: "profApercuBulletin" });
  let dernier = null;
  const chargerBulletin = async () => {
    dernier = await appeler("admin.bulletin", { code: u.code, classe: filtreBulletin.value.trim() });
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
    el("p", {}, "Formatif par période (pourcentage, selon les dates de l'onglet « Périodes » du classeur) et notes des sommatifs. Le fichier CSV s'ouvre dans Calc ou Excel."),
    el("div", { className: "actions" }, filtreBulletin,
      el("button", { className: "bouton secondaire", type: "button", id: "boutonApercuBulletin", onclick: () => chargerBulletin().catch((x) => notifier(x.message, "erreur")) }, "Afficher"),
      el("button", { className: "bouton principal", type: "button", id: "boutonExportBulletin", onclick: () => telecharger().catch((x) => notifier(x.message, "erreur")) }, "Télécharger l'export (CSV)")),
    apercu);

  return { noeud, apresAffichage: async () => afficherEtat(await appeler("admin.etat", { code: u.code })) };
}

function toLocalInput(iso) {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
