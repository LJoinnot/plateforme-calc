// explorateur.js — Explorateur de fichiers simulé (module « Logiciels et systèmes d'exploitation »).
// Fenêtre réaliste mais sans marque : barre d'adresse, volet des dossiers, liste avec type et taille, barre d'outils,
// menu clic droit, raccourcis clavier (F2, Suppr, Ctrl+C/X/V, Entrée, Retour arrière), corbeille, extensions masquées
// ou affichées. L'état { fichiers: { chemin: contenu }, corbeille: [...] } est corrigé par TheorieEngine (explorateur).
// Les dossiers finissent par « / ». Racine = « Ce PC » (dossiers de premier niveau : Bureau, Documents…).
// Les mêmes méthodes servent aux démonstrations animées des leçons (jouer une suite d'actions).
import { el } from "../../../noyau/js/outils.js";

const INTERDITS = /[\\/:*?"<>|]/;
const TYPES = {
  txt: ["Document texte", "📄"], pdf: ["Document PDF", "📕"], jpg: ["Image JPEG", "🖼️"], jpeg: ["Image JPEG", "🖼️"], png: ["Image PNG", "🖼️"], gif: ["Image GIF", "🖼️"],
  mp3: ["Fichier audio MP3", "🎵"], wav: ["Fichier audio WAV", "🎵"], mp4: ["Vidéo MP4", "🎬"], odt: ["Document de traitement de texte", "📝"], docx: ["Document de traitement de texte", "📝"],
  ods: ["Classeur (tableur)", "📊"], xlsx: ["Classeur (tableur)", "📊"], odp: ["Présentation", "📽️"], pptx: ["Présentation", "📽️"], html: ["Page web", "🌐"], css: ["Feuille de style", "🎨"],
  zip: ["Dossier compressé", "🗜️"], exe: ["Application", "⚙️"], msi: ["Programme d'installation", "📦"], ini: ["Paramètres de configuration", "🔧"], bak: ["Copie de sauvegarde", "💾"],
};
const OUVRIR_AVEC = { "Document texte": "le Bloc-notes", "Document PDF": "la Liseuse de documents", "Image JPEG": "la Visionneuse de photos", "Image PNG": "la Visionneuse de photos", "Image GIF": "la Visionneuse de photos",
  "Fichier audio MP3": "le Lecteur de musique", "Fichier audio WAV": "le Lecteur de musique", "Vidéo MP4": "le Lecteur vidéo", "Document de traitement de texte": "le traitement de texte", "Classeur (tableur)": "le tableur",
  "Présentation": "le logiciel de présentation", "Page web": "le navigateur web", "Dossier compressé": "l'outil d'archives", "Application": "l'ordinateur lui-même : c'est un programme" };

const extension = (nom) => { const m = /\.([A-Za-z0-9]{1,5})$/.exec(nom); return m ? m[1].toLowerCase() : ""; };
const nomDe = (ch) => ch.replace(/\/$/, "").split("/").pop();
const parentDe = (ch) => { const p = ch.replace(/\/$/, "").split("/"); p.pop(); return p.length ? p.join("/") + "/" : ""; };
const estDossier = (ch) => ch.endsWith("/");
/** Corbeille d'une activité ou d'une réponse enregistrée : [{ nom, origine, dossier?, contenu? }] → éléments restaurables.
 *  « contenu » est le texte du fichier jeté (activité) ou la table { chemin relatif: contenu } gardée pendant la séance. */
function corbeilleDe(liste) {
  return (Array.isArray(liste) ? liste : []).filter((x) => x && x.nom).map((x) => ({ nom: String(x.nom), origine: String(x.origine || ""), dossier: !!x.dossier,
    contenu: x.contenu && typeof x.contenu === "object" ? x.contenu : x.dossier || x.contenu == null ? {} : { [String(x.nom)]: String(x.contenu) } }));
}
function typeDe(ch) { if (estDossier(ch)) return ["Dossier de fichiers", "📁"]; const t = TYPES[extension(nomDe(ch))]; return t || [extension(nomDe(ch)) ? `Fichier ${extension(nomDe(ch)).toUpperCase()}` : "Fichier", "📄"]; }
function taille(contenu, ch) {
  if (estDossier(ch)) return "";
  const m = /^@(\d+(?:[.,]\d+)?)\s*(o|Ko|Mo|Go)$/.exec(String(contenu || "")); // « @2,4 Mo » : taille affichée imposée
  if (m) return `${m[1].replace(".", ",")} ${m[2]}`;
  const n = Math.max(1, Math.ceil(String(contenu || "").length / 1024 + 0.4));
  return `${n} Ko`;
}

export class Explorateur {
  constructor(hote, { depart = {}, corbeille = [], onChange = () => {}, extensions = false, lectureSeule = false } = {}) {
    this.hote = hote;
    this.onChange = onChange;
    this.fichiers = {};
    this.corbeille = [];
    this.dossier = "";       // dossier affiché (« » = Ce PC, « 🗑 » = corbeille)
    this.selection = new Set();
    this.pressePapier = null; // { chemins, couper }
    this.extensions = extensions;
    this.verrou = lectureSeule;
    this.message = "";
    this.renommage = null;
    this.charger(depart);
    this.corbeille = corbeilleDe(corbeille); // éléments déjà jetés au départ (activité « restaurer »)
    this.construire();
    this.dessiner();
  }

  charger(fichiers) {
    this.fichiers = {};
    Object.keys(fichiers || {}).forEach((c) => { this.fichiers[c] = estDossier(c) ? "" : String(fichiers[c] ?? ""); });
    // Dossiers parents implicites
    Object.keys(this.fichiers).forEach((c) => { let p = parentDe(c); while (p) { if (!(p in this.fichiers)) this.fichiers[p] = ""; p = parentDe(p); } });
  }
  // « contenu » suit la corbeille dans le brouillon : un dossier jeté retrouve ses fichiers si on le restaure après avoir
  // quitté la page (le moteur de correction ne lit que nom, origine et dossier).
  etat() { return { fichiers: Object.assign({}, this.fichiers), corbeille: this.corbeille.map((x) => ({ nom: x.nom, origine: x.origine, dossier: x.dossier, contenu: Object.assign({}, x.contenu) })) }; }
  restaurer(v) {
    if (!v || typeof v !== "object" || !v.fichiers) return;
    this.charger(v.fichiers);
    this.corbeille = corbeilleDe(v.corbeille);
    if (this.dossier !== "🗑" && this.dossier && !(this.dossier in this.fichiers)) this.dossier = "";
    this.selection.clear(); this.dessiner();
  }
  verrouiller(oui) { this.verrou = oui; this.dessiner(); }
  changer() { this.dessiner(); this.onChange(); }
  dire(texte, erreur = false) { this.message = texte; this.statut.textContent = texte; this.statut.classList.toggle("erreur", erreur); }

  enfants(dossier) {
    return Object.keys(this.fichiers).filter((c) => c !== dossier && c.startsWith(dossier) && !c.slice(dossier.length).replace(/\/$/, "").includes("/"))
      .sort((a, b) => (estDossier(b) - estDossier(a)) || nomDe(a).localeCompare(nomDe(b), "fr", { sensitivity: "base" }));
  }
  existeNom(dossier, nom, sauf) { return this.enfants(dossier).some((c) => c !== sauf && nomDe(c).toLowerCase() === nom.toLowerCase()); }
  nomAffiche(ch) {
    const n = nomDe(ch);
    if (estDossier(ch) || this.extensions || !extension(n)) return n;
    return n.replace(/\.[A-Za-z0-9]{1,5}$/, "");
  }

  // ------------------------------------------------------------------------------------------------ Construction
  construire() {
    const b = (id, texte, titre, fn) => { const x = el("button", { type: "button", className: "expl-outil", title: titre, dataset: { outil: id } }, texte); x.addEventListener("click", () => { if (!this.verrou) fn(); }); return x; };
    this.outils = {
      parent: b("parent", "⬆", "Dossier parent (Retour arrière)", () => this.remonter()),
      nouveau: b("nouveau", "📁+ Nouveau dossier", "Créer un nouveau dossier ici", () => this.nouveauDossier()),
      couper: b("couper", "✂ Couper", "Couper (Ctrl+X)", () => this.copier(true)),
      copier: b("copier", "⧉ Copier", "Copier (Ctrl+C)", () => this.copier(false)),
      coller: b("coller", "📋 Coller", "Coller (Ctrl+V)", () => this.coller()),
      renommer: b("renommer", "✎ Renommer", "Renommer (F2)", () => this.commencerRenommage()),
      supprimer: b("supprimer", "🗑 Supprimer", "Supprimer : envoyer à la corbeille (Suppr)", () => this.supprimer()),
      restaurer: b("restaurer", "↩ Restaurer", "Remettre l'élément à sa place d'origine", () => this.restaurerSelection()),
      vider: b("vider", "Vider la corbeille", "Supprimer définitivement tout le contenu de la corbeille", () => this.viderCorbeille()),
    };
    this.caseExt = el("input", { type: "checkbox", checked: this.extensions });
    this.caseExt.addEventListener("change", () => { this.extensions = this.caseExt.checked; this.dessiner(); });
    this.adresse = el("nav", { className: "expl-adresse", "aria-label": "Emplacement" });
    this.volet = el("nav", { className: "expl-volet", "aria-label": "Dossiers" });
    this.liste = el("div", { className: "expl-liste", role: "grid", tabIndex: 0, "aria-label": "Contenu du dossier" });
    this.statut = el("div", { className: "expl-statut", role: "status" });
    this.titre = el("span", { className: "fenetre-titre" });
    this.fenetre = el("div", { className: "fenetre expl" },
      el("div", { className: "fenetre-barre" }, this.titre, el("span", { className: "fenetre-boutons", "aria-hidden": "true" }, el("span", {}, "–"), el("span", {}, "□"), el("span", {}, "×"))),
      el("div", { className: "expl-outils", role: "toolbar", "aria-label": "Actions" }, ...Object.values(this.outils), el("label", { className: "expl-ext" }, this.caseExt, " Extensions")),
      el("div", { className: "expl-ligne-adresse" }, this.outils.parent, this.adresse),
      el("div", { className: "expl-corps" }, this.volet, this.liste),
      this.statut);
    this.hote.append(this.fenetre);
    this.liste.addEventListener("keydown", (e) => this.clavier(e));
    this.liste.addEventListener("click", (e) => { if (e.target === this.liste) { this.selection.clear(); this.dessiner(); } });
    this.liste.addEventListener("contextmenu", (e) => { if (e.target === this.liste) { e.preventDefault(); this.selection.clear(); this.dessiner(); this.menu(e, null); } });
    this.liste.addEventListener("dragover", (e) => e.preventDefault());
  }

  // ------------------------------------------------------------------------------------------------ Affichage
  dessiner() {
    const corb = this.dossier === "🗑";
    this.titre.textContent = "📁 Explorateur de fichiers — " + (corb ? "Corbeille" : this.dossier ? nomDe(this.dossier) : "Ce PC");
    // Barre d'adresse : Ce PC › Documents › Cours (chaque morceau est cliquable)
    const morceaux = [["Ce PC", ""]];
    if (corb) morceaux.push(["Corbeille", "🗑"]);
    else { let acc = ""; this.dossier.split("/").filter(Boolean).forEach((p) => { acc += p + "/"; morceaux.push([p, acc]); }); }
    this.adresse.replaceChildren(...morceaux.flatMap(([n, ch], i) => [i ? el("span", { className: "expl-sep", "aria-hidden": "true" }, "›") : null,
      el("button", { type: "button", className: "expl-miette", onclick: () => this.ouvrir(ch) }, i === 0 ? "💻 " + n : n)]).filter(Boolean));
    // Volet : dossiers de premier niveau + corbeille
    const racines = this.enfants("").filter(estDossier);
    this.volet.replaceChildren(
      el("button", { type: "button", className: "expl-volet-item" + (this.dossier === "" ? " actif" : ""), onclick: () => this.ouvrir("") }, "💻 Ce PC"),
      ...racines.map((r) => this.cibleDepot(el("button", { type: "button", className: "expl-volet-item sous" + (this.dossier.startsWith(r) ? " actif" : ""), onclick: () => this.ouvrir(r) }, "📁 " + nomDe(r)), r)),
      el("button", { type: "button", className: "expl-volet-item corbeille" + (corb ? " actif" : ""), onclick: () => this.ouvrir("🗑") }, (this.corbeille.length ? "🗑️ " : "🗑 ") + "Corbeille" + (this.corbeille.length ? ` (${this.corbeille.length})` : "")));
    // Liste
    const entete = el("div", { className: "expl-entete", role: "row" }, el("span", { role: "columnheader" }, "Nom"), el("span", { role: "columnheader" }, corb ? "Emplacement d'origine" : "Type"), el("span", { role: "columnheader" }, "Taille"));
    const lignes = corb
      ? this.corbeille.map((x, i) => this.ligne("🗑" + i, (x.dossier ? "📁 " : typeDe(x.nom)[1] + " ") + (x.dossier || this.extensions || !extension(x.nom) ? x.nom : x.nom.replace(/\.[A-Za-z0-9]{1,5}$/, "")), "Ce PC/" + x.origine, ""))
      : this.enfants(this.dossier).map((c) => this.ligne(c, typeDe(c)[1] + " " + this.nomAffiche(c), typeDe(c)[0], taille(this.fichiers[c], c)));
    this.liste.replaceChildren(entete, ...lignes);
    if (!lignes.length) this.liste.append(el("div", { className: "expl-vide" }, corb ? "La corbeille est vide." : "Ce dossier est vide."));
    if (this.renommage) this.afficherRenommage();
    // Outils disponibles
    const n = this.selection.size;
    const o = this.outils;
    const set = (x, actif, visible = true) => { x.disabled = this.verrou || !actif; x.hidden = !visible; };
    set(o.parent, this.dossier !== "");
    set(o.nouveau, !corb && this.dossier !== "", !corb);
    set(o.couper, !corb && n > 0, !corb); set(o.copier, !corb && n > 0, !corb);
    set(o.coller, !corb && this.dossier !== "" && !!this.pressePapier, !corb);
    set(o.renommer, !corb && n === 1, !corb); set(o.supprimer, !corb && n > 0, !corb);
    set(o.restaurer, corb && n > 0, corb); set(o.vider, corb && this.corbeille.length > 0, corb);
    this.caseExt.disabled = this.verrou;
    if (!this.message) this.statut.textContent = `${lignes.length} élément(s)` + (n ? ` · ${n} sélectionné(s)` : "");
  }

  ligne(id, nom, type, tailleTxt) {
    const choisi = this.selection.has(id);
    const l = el("div", { className: "expl-item" + (choisi ? " choisi" : "") + (this.pressePapier && this.pressePapier.couper && this.pressePapier.chemins.includes(id) ? " coupe" : ""), role: "row", "aria-selected": String(choisi), draggable: !this.verrou && !id.startsWith("🗑"), dataset: { chemin: id } },
      el("span", { className: "expl-nom", role: "gridcell" }, nom), el("span", { role: "gridcell" }, type), el("span", { role: "gridcell" }, tailleTxt));
    l.addEventListener("click", (e) => this.cliquer(id, e));
    l.addEventListener("dblclick", () => this.ouvrir(id));
    l.addEventListener("contextmenu", (e) => { e.preventDefault(); if (!this.selection.has(id)) { this.selection = new Set([id]); this.dessiner(); } this.menu(e, id); });
    l.addEventListener("dragstart", (e) => { if (!this.selection.has(id)) { this.selection = new Set([id]); } e.dataTransfer.setData("text/plain", "expl"); this.glisse = [...this.selection]; });
    if (estDossier(id)) this.cibleDepot(l, id);
    return l;
  }
  cibleDepot(noeud, dossier) {
    noeud.addEventListener("dragover", (e) => { if (this.glisse) { e.preventDefault(); noeud.classList.add("survol"); } });
    noeud.addEventListener("dragleave", () => noeud.classList.remove("survol"));
    noeud.addEventListener("drop", (e) => { e.preventDefault(); noeud.classList.remove("survol"); if (this.glisse && !this.verrou) { this.deplacer(this.glisse, dossier); this.glisse = null; } });
    return noeud;
  }

  cliquer(id, e) {
    this.message = "";
    if (e && (e.ctrlKey || e.metaKey)) { if (this.selection.has(id)) this.selection.delete(id); else this.selection.add(id); }
    else if (e && e.shiftKey && this.dernier) {
      const ids = [...this.liste.querySelectorAll(".expl-item")].map((x) => x.dataset.chemin);
      const [a, b] = [ids.indexOf(this.dernier), ids.indexOf(id)].sort((x, y) => x - y);
      this.selection = new Set(ids.slice(a, b + 1));
    } else this.selection = new Set([id]);
    this.dernier = id;
    this.dessiner();
    this.liste.focus({ preventScroll: true });
  }

  ouvrir(ch) {
    this.message = ""; this.renommage = null;
    if (ch === "🗑" || ch === "" || estDossier(ch)) { this.dossier = ch; this.selection.clear(); this.dessiner(); return; }
    if (ch.startsWith("🗑")) { this.dire("Un élément de la corbeille ne s'ouvre pas : restaure-le d'abord."); return; }
    const t = typeDe(ch)[0];
    this.dire(extension(nomDe(ch)) ? `« ${nomDe(ch)} » s'ouvrirait avec ${OUVRIR_AVEC[t] || "le programme associé à son extension"}.` : `« ${nomDe(ch)} » n'a pas d'extension : l'ordinateur ne sait pas avec quel programme l'ouvrir.`);
  }
  remonter() { if (this.dossier === "🗑") this.ouvrir(""); else if (this.dossier) this.ouvrir(parentDe(this.dossier)); }

  // ------------------------------------------------------------------------------------------------ Actions
  nouveauDossier(nom) {
    if (this.dossier === "" || this.dossier === "🗑") { this.dire("Ouvre d'abord un dossier (par exemple Documents) pour y créer un dossier.", true); return null; }
    let base = nom || "Nouveau dossier", n = 2, final = base;
    while (this.existeNom(this.dossier, final)) final = `${base} (${n++})`;
    const ch = this.dossier + final + "/";
    this.fichiers[ch] = "";
    this.selection = new Set([ch]);
    this.dire(`Dossier « ${final} » créé.`);
    if (!nom) { this.renommage = ch; }
    this.changer();
    return ch;
  }

  commencerRenommage() { const [id] = [...this.selection]; if (!id || id.startsWith("🗑")) return; this.renommage = id; this.dessiner(); }
  afficherRenommage() {
    const ch = this.renommage;
    const ligne = this.liste.querySelector(`[data-chemin="${CSS.escape(ch)}"] .expl-nom`);
    if (!ligne) { this.renommage = null; return; }
    const champ = el("input", { className: "expl-renommer", value: this.nomAffiche(ch), "aria-label": "Nouveau nom", spellcheck: false });
    ligne.replaceChildren(typeDe(ch)[1] + " ", champ);
    const valider = () => { if (this.renommage !== ch) return; const v = champ.value; this.renommage = null; this.renommer(ch, v); };
    champ.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); valider(); } if (e.key === "Escape") { this.renommage = null; this.dessiner(); this.liste.focus(); } });
    champ.addEventListener("blur", valider);
    setTimeout(() => { champ.focus(); const p = champ.value.lastIndexOf("."); champ.setSelectionRange(0, p > 0 && !estDossier(ch) && this.extensions ? p : champ.value.length); }, 0);
  }
  renommer(ch, nouveau, { force = false } = {}) {
    let nom = String(nouveau || "").trim();
    const ancien = nomDe(ch);
    if (!estDossier(ch) && !this.extensions && extension(ancien)) nom = nom + "." + extension(ancien); // extension masquée : elle est gardée
    if (!nom || nom.replace(/\.[^.]*$/, "") === "") { this.dire("Le nom ne peut pas être vide.", true); this.dessiner(); return false; }
    if (INTERDITS.test(nom)) { this.dire('Un nom de fichier ne peut pas contenir les caractères suivants : \\ / : * ? " < > |', true); this.dessiner(); return false; }
    if (nom.length > 60) { this.dire("Ce nom est trop long.", true); this.dessiner(); return false; }
    if (nom === ancien) { this.dessiner(); return true; }
    const dossier = parentDe(ch);
    if (this.existeNom(dossier, nom, ch)) { this.dire(`Il existe déjà un élément nommé « ${nom} » dans ce dossier.`, true); this.dessiner(); return false; }
    if (!force && !estDossier(ch) && extension(ancien) !== extension(nom)) {
      this.demanderExtension(ch, nom);
      return false;
    }
    const nouveauChemin = dossier + nom + (estDossier(ch) ? "/" : "");
    this.renommerChemin(ch, nouveauChemin);
    this.selection = new Set([nouveauChemin]);
    this.dire(`Renommé en « ${nom} ».`);
    this.changer();
    return true;
  }
  demanderExtension(ch, nom) {
    const fond = el("div", { className: "modale-fond" });
    const fermer = (ok) => { fond.remove(); if (ok) this.renommer(ch, this.extensions ? nom : nom.replace(/\.[A-Za-z0-9]{1,5}$/, ""), { force: true }); else this.dessiner(); };
    fond.append(el("div", { className: "modale", role: "dialog", "aria-modal": "true" }, el("h3", {}, "Changer l'extension ?"),
      el("p", {}, "Si vous modifiez l'extension du nom de fichier, le fichier risque de devenir inutilisable : l'ordinateur ne saura plus avec quel programme l'ouvrir."),
      el("div", { className: "actions" }, el("button", { className: "bouton secondaire", type: "button", onclick: () => fermer(false) }, "Non"), el("button", { className: "bouton principal", type: "button", id: "modaleOk", onclick: () => fermer(true) }, "Oui, changer"))));
    document.body.append(fond);
    fond.querySelector("#modaleOk").focus();
  }
  renommerChemin(ancien, nouveau) {
    const f = {};
    Object.keys(this.fichiers).forEach((c) => { f[c.startsWith(ancien) && (c === ancien || estDossier(ancien)) ? nouveau + c.slice(ancien.length) : c] = this.fichiers[c]; });
    this.fichiers = f;
  }

  copier(couper) {
    const chemins = [...this.selection].filter((c) => !c.startsWith("🗑"));
    if (!chemins.length) return;
    this.pressePapier = { chemins, couper };
    this.dire(`${chemins.length} élément(s) ${couper ? "coupé(s)" : "copié(s)"} : ouvre le dossier de destination puis clique sur Coller.`);
    this.dessiner();
  }
  coller() {
    if (!this.pressePapier || !this.dossier || this.dossier === "🗑") return;
    const { chemins, couper } = this.pressePapier;
    if (couper) { if (this.deplacer(chemins, this.dossier)) this.pressePapier = null; return; }
    const nouveaux = [];
    for (const ch of chemins) {
      if (!(ch in this.fichiers)) continue;
      if (estDossier(ch) && this.dossier.startsWith(ch)) { this.dire("Impossible de copier un dossier à l'intérieur de lui-même.", true); return; }
      let nom = nomDe(ch);
      if (this.existeNom(this.dossier, nom)) {
        const ext = estDossier(ch) ? "" : (extension(nom) ? "." + extension(nom) : "");
        const base = ext ? nom.slice(0, -ext.length) : nom;
        let k = 1; nom = `${base} - Copie${ext}`;
        while (this.existeNom(this.dossier, nom)) nom = `${base} - Copie (${++k})${ext}`;
      }
      const dest = this.dossier + nom + (estDossier(ch) ? "/" : "");
      Object.keys(this.fichiers).filter((c) => c === ch || (estDossier(ch) && c.startsWith(ch))).forEach((c) => { this.fichiers[dest + c.slice(ch.length)] = this.fichiers[c]; });
      nouveaux.push(dest);
    }
    this.selection = new Set(nouveaux);
    this.dire(`${nouveaux.length} élément(s) collé(s) ici.`);
    this.changer();
  }
  deplacer(chemins, dossier) {
    const deplaces = [];
    for (const ch of chemins) {
      if (!(ch in this.fichiers) || parentDe(ch) === dossier) continue;
      if (estDossier(ch) && dossier.startsWith(ch)) { this.dire("Impossible de déplacer un dossier à l'intérieur de lui-même.", true); this.dessiner(); return false; }
      if (dossier === "") { this.dire("On ne peut pas ranger un fichier directement dans « Ce PC » : choisis un dossier.", true); this.dessiner(); return false; }
      if (this.existeNom(dossier, nomDe(ch))) { this.dire(`« ${nomDe(ch)} » existe déjà dans « ${nomDe(dossier)} ».`, true); this.dessiner(); return false; }
      const dest = dossier + nomDe(ch) + (estDossier(ch) ? "/" : "");
      this.renommerChemin(ch, dest);
      deplaces.push(dest);
    }
    if (!deplaces.length) return false;
    this.selection = new Set(deplaces.filter((d) => parentDe(d) === this.dossier));
    this.dire(`${deplaces.length} élément(s) déplacé(s) vers « ${nomDe(dossier)} ».`);
    this.changer();
    return true;
  }
  supprimer() {
    const chemins = [...this.selection].filter((c) => !c.startsWith("🗑") && c in this.fichiers);
    if (!chemins.length) return;
    chemins.forEach((ch) => {
      const contenu = {};
      Object.keys(this.fichiers).filter((c) => c === ch || (estDossier(ch) && c.startsWith(ch))).forEach((c) => { contenu[c.slice(parentDe(ch).length)] = this.fichiers[c]; delete this.fichiers[c]; });
      this.corbeille.push({ nom: nomDe(ch), origine: parentDe(ch), dossier: estDossier(ch), contenu });
    });
    this.selection.clear();
    this.dire(`${chemins.length} élément(s) envoyé(s) à la corbeille (on peut encore les restaurer).`);
    this.changer();
  }
  restaurerSelection() {
    const idx = [...this.selection].filter((c) => c.startsWith("🗑")).map((c) => Number(c.slice(2))).sort((a, b) => b - a);
    let n = 0;
    idx.forEach((i) => {
      const x = this.corbeille[i];
      if (!x) return;
      if (x.origine && !(x.origine in this.fichiers)) { let p = x.origine; while (p) { this.fichiers[p] = ""; p = parentDe(p); } }
      if (this.existeNom(x.origine, x.nom)) { this.dire(`« ${x.nom} » existe déjà à son emplacement d'origine.`, true); return; }
      Object.keys(x.contenu || {}).forEach((c) => { this.fichiers[x.origine + c] = x.contenu[c]; });
      if (!Object.keys(x.contenu || {}).length) this.fichiers[x.origine + x.nom + (x.dossier ? "/" : "")] = "";
      this.corbeille.splice(i, 1); n++;
    });
    this.selection.clear();
    if (n) { this.dire(`${n} élément(s) remis à leur place d'origine.`); this.changer(); }
  }
  viderCorbeille() {
    const fond = el("div", { className: "modale-fond" });
    const fermer = (ok) => { fond.remove(); if (ok) { this.corbeille = []; this.selection.clear(); this.dire("Corbeille vidée : ces éléments sont supprimés définitivement."); this.changer(); } };
    fond.append(el("div", { className: "modale", role: "dialog", "aria-modal": "true" }, el("h3", {}, "Supprimer définitivement ?"),
      el("p", {}, `Voulez-vous vraiment supprimer définitivement ces ${this.corbeille.length} élément(s) ? On ne pourra plus les récupérer.`),
      el("div", { className: "actions" }, el("button", { className: "bouton secondaire", type: "button", onclick: () => fermer(false) }, "Non"), el("button", { className: "bouton principal", type: "button", id: "modaleOk", onclick: () => fermer(true) }, "Oui"))));
    document.body.append(fond);
    fond.querySelector("#modaleOk").focus();
  }

  menu(e, id) {
    document.querySelectorAll(".expl-menu").forEach((m) => m.remove());
    if (this.verrou) return;
    const corb = this.dossier === "🗑";
    const items = corb ? [["↩ Restaurer", () => this.restaurerSelection(), !!id]]
      : id ? [["Ouvrir", () => this.ouvrir(id), true], ["✂ Couper", () => this.copier(true), true], ["⧉ Copier", () => this.copier(false), true], ["✎ Renommer", () => this.commencerRenommage(), this.selection.size === 1], ["🗑 Supprimer", () => this.supprimer(), true]]
        : [["📁+ Nouveau dossier", () => this.nouveauDossier(), this.dossier !== ""], ["📋 Coller", () => this.coller(), !!this.pressePapier && this.dossier !== ""]];
    const m = el("div", { className: "expl-menu", role: "menu" }, ...items.map(([t, fn, actif]) => el("button", { type: "button", role: "menuitem", disabled: !actif, onclick: () => { m.remove(); fn(); } }, t)));
    const r = this.fenetre.getBoundingClientRect();
    m.style.left = Math.min(e.clientX - r.left, r.width - 190) + "px";
    m.style.top = Math.min(e.clientY - r.top, r.height - 40 * items.length) + "px";
    this.fenetre.append(m);
    const fermer = (ev) => { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener("pointerdown", fermer, true); } };
    setTimeout(() => document.addEventListener("pointerdown", fermer, true), 0);
    m.querySelector("button:not([disabled])")?.focus();
  }

  clavier(e) {
    if (this.verrou || this.renommage) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const ids = [...this.liste.querySelectorAll(".expl-item")].map((x) => x.dataset.chemin);
    if (e.key === "F2") { e.preventDefault(); this.commencerRenommage(); }
    else if (e.key === "Delete") { e.preventDefault(); this.supprimer(); }
    else if (ctrl && e.key.toLowerCase() === "c") { e.preventDefault(); this.copier(false); }
    else if (ctrl && e.key.toLowerCase() === "x") { e.preventDefault(); this.copier(true); }
    else if (ctrl && e.key.toLowerCase() === "v") { e.preventDefault(); this.coller(); }
    else if (ctrl && e.key.toLowerCase() === "a") { e.preventDefault(); this.selection = new Set(ids); this.dessiner(); }
    else if (e.key === "Enter" && this.selection.size === 1) { e.preventDefault(); this.ouvrir([...this.selection][0]); }
    else if (e.key === "Backspace") { e.preventDefault(); this.remonter(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const i = ids.indexOf(this.dernier);
      const j = Math.max(0, Math.min(ids.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
      if (ids[j]) this.cliquer(ids[j], null);
    }
  }

  // ------------------------------------------------------------------------------------------------ Démonstrations
  /** Met en évidence un élément (démo animée). */
  pointer(ch) {
    const l = this.liste.querySelector(`[data-chemin="${CSS.escape(ch)}"]`) || this.volet.querySelector(".expl-volet-item.actif");
    if (l) { l.classList.add("pointe"); setTimeout(() => l.classList.remove("pointe"), 900); }
  }
  detruire() { document.querySelectorAll(".expl-menu").forEach((m) => m.remove()); this.hote.innerHTML = ""; }
}
