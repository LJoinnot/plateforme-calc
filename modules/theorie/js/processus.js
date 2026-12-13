// processus.js — Gestionnaire des tâches simulé (module « Logiciels et systèmes d'exploitation »).
// Onglet « Processus » (nom, état, processeur, mémoire ; « Fin de tâche ») et onglet « Performances » (jauges).
// Les processus système sont signalés : les arrêter demande une confirmation (et rend l'ordinateur instable).
// État corrigé par TheorieEngine (processus) : { fermes: [ids] }. Aucun nom réel de logiciel.
import { el } from "../../../noyau/js/outils.js";

export class Gestionnaire {
  constructor(hote, { processus = [], onChange = () => {} } = {}) {
    this.hote = hote;
    this.processus = processus;
    this.onChange = onChange;
    this.fermes = [];
    this.selection = null;
    this.onglet = "processus";
    this.verrou = false;
    this.construire();
    this.dessiner();
    this.minuteur = setInterval(() => this.vivre(), 1500);
  }
  etat() { return { fermes: this.fermes.slice() }; }
  restaurer(v) { if (v && Array.isArray(v.fermes)) { this.fermes = v.fermes.filter((id) => this.processus.some((p) => p.id === id)); this.selection = null; this.dessiner(); } }
  verrouiller(oui) { this.verrou = oui; this.dessiner(); }

  construire() {
    this.titre = el("span", { className: "fenetre-titre" }, "📈 Gestionnaire des tâches");
    this.onglets = el("div", { className: "gt-onglets", role: "tablist" },
      ...[["processus", "Processus"], ["performances", "Performances"]].map(([id, nom]) => el("button", { type: "button", role: "tab", className: "gt-onglet", dataset: { onglet: id }, onclick: () => { this.onglet = id; this.dessiner(); } }, nom)));
    this.corps = el("div", { className: "gt-corps" });
    this.fin = el("button", { type: "button", className: "bouton principal gt-fin", id: "boutonFinTache" }, "Fin de tâche");
    this.fin.addEventListener("click", () => this.terminer());
    this.statut = el("div", { className: "expl-statut", role: "status" });
    this.fenetre = el("div", { className: "fenetre gt" },
      el("div", { className: "fenetre-barre" }, this.titre, el("span", { className: "fenetre-boutons", "aria-hidden": "true" }, el("span", {}, "–"), el("span", {}, "□"), el("span", {}, "×"))),
      this.onglets, this.corps, el("div", { className: "gt-pied" }, this.statut, this.fin));
    this.hote.append(this.fenetre);
  }

  actifs() { return this.processus.filter((p) => !this.fermes.includes(p.id)); }
  vivre() {
    // Les pourcentages bougent un peu, comme dans un vrai gestionnaire (le processus bloqué reste figé ou s'emballe)
    if (!this.hote.isConnected) { clearInterval(this.minuteur); return; }
    this.jitter = (this.jitter || 0) + 1;
    if (this.onglet === "processus") this.majValeurs(); else this.dessiner();
  }
  cpu(p) { const base = Number(p.cpu) || 0; if (p.bloque || base >= 50) return base; return Math.max(0, Math.round((base + Math.sin((this.jitter || 0) + p.id.length) * Math.min(3, base / 2 + 0.5)) * 10) / 10); }

  dessiner() {
    this.onglets.querySelectorAll(".gt-onglet").forEach((b) => { const on = b.dataset.onglet === this.onglet; b.classList.toggle("actif", on); b.setAttribute("aria-selected", String(on)); });
    this.fin.hidden = this.onglet !== "processus";
    this.fin.disabled = this.verrou || !this.selection;
    if (this.onglet === "performances") { this.dessinerPerf(); return; }
    const lignes = this.actifs().map((p) => {
      const choisi = this.selection === p.id;
      const l = el("tr", { className: "gt-ligne" + (choisi ? " choisi" : "") + (p.etat ? " alerte" : ""), tabIndex: 0, "aria-selected": String(choisi), dataset: { id: p.id } },
        el("td", { className: "gt-nom" }, (p.icone || (p.systeme ? "⚙️" : "🪟")) + " " + p.nom),
        el("td", { className: "gt-etat" }, p.etat || ""),
        el("td", { className: "gt-num", dataset: { cpu: p.id } }, ""),
        el("td", { className: "gt-num" }, `${p.memoire} Mo`));
      l.addEventListener("click", () => { if (this.verrou) return; this.selection = p.id; this.dessiner(); });
      l.addEventListener("keydown", (e) => { if (e.key === "Delete" || e.key === "Enter") { this.selection = p.id; this.terminer(); } });
      return l;
    });
    const tot = this.actifs().reduce((s, p) => s + (Number(p.memoire) || 0), 0);
    this.corps.replaceChildren(el("div", { className: "defilement-horizontal" }, el("table", { className: "gt-table" },
      el("thead", {}, el("tr", {}, el("th", {}, "Nom"), el("th", {}, "État"), el("th", { className: "gt-num" }, "Processeur"), el("th", { className: "gt-num" }, "Mémoire"))),
      el("tbody", {}, ...lignes))));
    this.majValeurs();
    this.statut.textContent = `${this.actifs().length} processus · mémoire utilisée : ${(tot / 1000).toFixed(1).replace(".", ",")} Go`;
  }
  majValeurs() { this.corps.querySelectorAll("[data-cpu]").forEach((td) => { const p = this.processus.find((x) => x.id === td.dataset.cpu); if (p) td.textContent = `${String(this.cpu(p)).replace(".", ",")} %`; }); }
  dessinerPerf() {
    const cpu = Math.min(100, Math.round(this.actifs().reduce((s, p) => s + this.cpu(p), 0)));
    const mem = this.actifs().reduce((s, p) => s + (Number(p.memoire) || 0), 0);
    const totalMem = 8000;
    const jauge = (nom, val, max, texte) => el("div", { className: "gt-jauge" }, el("div", { className: "gt-jauge-titre" }, el("strong", {}, nom), el("span", {}, texte)),
      el("div", { className: "gt-jauge-barre" }, el("span", { style: `width:${Math.min(100, val / max * 100)}%`, className: val / max > 0.85 ? "haute" : "" })));
    this.corps.replaceChildren(el("div", { className: "gt-perf" },
      jauge("Processeur", cpu, 100, `${cpu} %`),
      jauge("Mémoire vive", mem, totalMem, `${(mem / 1000).toFixed(1).replace(".", ",")} Go sur ${totalMem / 1000} Go`),
      el("p", { className: "petit" }, "Quand le processeur reste à 100 % ou que la mémoire est pleine, l'ordinateur ralentit : le gestionnaire aide à trouver le programme responsable.")));
  }

  terminer() {
    if (this.verrou || !this.selection) return;
    const p = this.processus.find((x) => x.id === this.selection);
    if (!p) return;
    const fini = () => { this.fermes.push(p.id); this.selection = null; this.statut.textContent = `« ${p.nom} » a été arrêté.`; this.dessiner(); this.onChange(); };
    if (!p.systeme) { fini(); return; }
    const fond = el("div", { className: "modale-fond" });
    const fermer = (ok) => { fond.remove(); if (ok) fini(); };
    fond.append(el("div", { className: "modale", role: "dialog", "aria-modal": "true" }, el("h3", {}, `Arrêter le processus système « ${p.nom} » ?`),
      el("p", {}, "Arrêter ce processus du système d'exploitation peut rendre l'ordinateur instable ou l'éteindre brutalement, et faire perdre les documents non enregistrés."),
      el("div", { className: "actions" }, el("button", { className: "bouton principal", type: "button", id: "modaleOk", onclick: () => fermer(false) }, "Annuler"), el("button", { className: "bouton secondaire", type: "button", onclick: () => fermer(true) }, "Arrêter quand même"))));
    document.body.append(fond);
    fond.querySelector("#modaleOk").focus();
  }
  detruire() { clearInterval(this.minuteur); this.hote.innerHTML = ""; }
}
