// atelier.js — Activité « programme » (galaxie des 4e) : un éditeur (blocs, Python de l'éditeur ou Python pur) à côté d'un
// simulateur (carte AstroBit + arène du rover ou du drone, ou console Python). Le bouton ▶ exécute le programme en temps réel ;
// la correction, elle, rejoue le programme sur les scénarios des vérifications (AstroPython.verifier), dans le navigateur
// pour les entraînements et côté serveur pour les formatifs.
//   t.langage : "blocs" | "makecode" | "python"
//   t.depart  : programme de départ (texte Python, ou blocs enregistrés pour « blocs »)
//   t.categories : catégories de blocs proposées (blocs) ; t.monde : monde visible { arene | espace | capteurs } ; t.voirPython
import { el, chargerScript, chargerCss } from "../../../noyau/js/outils.js";
import { chargerBlockly, boiteAOutils, versPython, CATEGORIES_PAR_DEFAUT } from "./blocs.js";
import { CarteAstroBit, Arene, ConsolePython, PanneauRadio, Execution, capteursDuCode } from "./simulateur.js";

const chargerMoteur = () => chargerScript("modules/programmation/js/moteur/astro-python.js");
let cm = null;
const chargerCodeMirror = () => (cm = cm || chargerScript("vendor/codemirror/codemirror.js").then(() => window.CodeMirrorBundle));

// Mots proposés à l'autocomplétion (Python de l'éditeur de la carte et Python pur)
const MOTS_MAKECODE = ["basic.show_number()", "basic.show_string()", "basic.show_icon(IconNames.HEART)", "basic.show_leds()", "basic.show_arrow(ArrowNames.NORTH)", "basic.clear_screen()", "basic.pause()", "basic.forever()",
  "input.on_button_pressed(Button.A, )", "input.button_is_pressed(Button.A)", "input.on_gesture(Gesture.SHAKE, )", "input.light_level()", "input.temperature()", "input.sound_level()", "input.compass_heading()", "input.acceleration(Dimension.X)", "input.running_time()", "input.on_logo_event(TouchButtonEvent.PRESSED, )",
  "led.plot()", "led.unplot()", "led.toggle()", "led.point()", "music.play_tone(Note.C, music.beat(BeatFraction.WHOLE))", "music.rest()", "music.beat(BeatFraction.WHOLE)",
  "radio.set_group()", "radio.send_number()", "radio.send_string()", "radio.on_received_number()", "radio.on_received_string()", "randint()",
  "rover.avancer()", "rover.reculer()", "rover.tourner_gauche()", "rover.tourner_droite()", "rover.moteurs()", "rover.arreter()", "rover.distance()", "rover.ligne_gauche()", "rover.ligne_droite()", "rover.phares()",
  "drone.armer()", "drone.decoller()", "drone.atterrir()", "drone.monter()", "drone.descendre()", "drone.avancer()", "drone.reculer()", "drone.gauche()", "drone.droite()", "drone.pivoter()", "drone.altitude()", "drone.batterie()"];
const MOTS_PYTHON = ["print()", "input()", "int()", "float()", "str()", "len()", "range()", "abs()", "round()", "min()", "max()", "sum()", "sorted()", "ord()", "chr()", "import random", "random.randint()", "random.choice()", "import math", "math.sqrt()",
  ".append()", ".upper()", ".lower()", ".split()", ".strip()", ".replace()", ".count()", "True", "False", "None", "while", "for", "in", "if", "elif", "else", "def", "return", "global", "break", "continue", "and", "or", "not"];

export const MEDAILLES = { bronze: { icone: "🥉", nom: "bronze", article: "le bronze" }, argent: { icone: "🥈", nom: "argent", article: "l'argent" }, or: { icone: "🥇", nom: "or", article: "l'or" } };
export const secondes = (ms) => (ms / 1000).toFixed(1).replace(".", ",") + " s";

export class Atelier {
  constructor(t, { onChange = () => {}, lectureSeule = false } = {}) {
    this.t = t; this.onChange = onChange; this.lectureSeule = lectureSeule;
    this.langage = t.langage || "makecode";
    this.execution = null; this.ws = null; this.vue = null;
    this.etatBlocs = this.langage === "blocs" ? t.depart || null : null;
    this.texte = this.langage === "blocs" ? "" : String(t.depart || "");
    this.boutonLancer = el("button", { type: "button", className: "bouton principal petit ap-lancer", onclick: () => this.lancer() }, "▶ Exécuter");
    this.boutonArreter = el("button", { type: "button", className: "bouton secondaire petit ap-arreter", disabled: true, onclick: () => this.arreter() }, "■ Arrêter");
    this.boutonDepart = el("button", { type: "button", className: "bouton secondaire petit", onclick: () => this.reprendreDepart() }, "↺ Programme de départ");
    this.zoneEditeur = el("div", { className: "ap-editeur ap-editeur-" + this.langage });
    this.zoneSim = el("div", { className: "ap-sim" });
    this.message = el("div", { className: "ap-message", "aria-live": "polite" });
    this.pythonTexte = el("pre", { className: "ap-python-code" });
    this.zonePython = this.langage === "blocs" ? el("details", { className: "ap-python", open: !!t.voirPython }, el("summary", {}, "🐍 Voir ce programme en Python"), this.pythonTexte) : null;
    // Mission chronométrée (rover, drone) : bronze = mission réussie, argent et or = sous un temps donné
    this.record = el("span", { className: "ap-record" });
    this.bandeauMission = t.medailles && !lectureSeule ? el("p", { className: "ap-mission" },
      el("strong", {}, "🏁 Mission chronométrée"), el("span", {}, "🥉 mission réussie"), el("span", {}, "🥈 en moins de " + secondes(t.medailles.argent)), el("span", {}, "🥇 en moins de " + secondes(t.medailles.or)), this.record) : null;
    this.noeud = el("div", { className: "atelier-prog langage-" + this.langage },
      this.bandeauMission,
      el("div", { className: "ap-barre" }, this.boutonLancer, this.boutonArreter, lectureSeule ? null : this.boutonDepart,
        el("span", { className: "ap-langage" }, { blocs: "🧩 Blocs", makecode: "🐍 Python de l'éditeur", python: "🐍 Python" }[this.langage])),
      el("div", { className: "ap-corps" }, this.zoneEditeur, el("div", { className: "ap-droite" }, this.zoneSim, this.message)),
      this.zonePython);
    this.creerSimulateur();
  }
  /** Meilleure médaille déjà gagnée pour cette mission (« bronze », « argent », « or » ou rien). */
  montrerRecord(niveau) {
    if (!this.bandeauMission) return;
    this.record.textContent = niveau ? "Ton record : " + MEDAILLES[niveau].icone + " " + MEDAILLES[niveau].nom : "";
    this.record.dataset.niveau = niveau || "";
  }

  creerSimulateur() {
    const monde = this.t.monde || {};
    if (this.langage === "python") { this.console = new ConsolePython(this.zoneSim); return; }
    const robot = !!(monde.arene || monde.espace);
    // Avec un robot, l'arène passe devant : c'est elle qu'on regarde ; la carte (montée sur le robot) devient plus petite
    if (robot) { this.arene = new Arene(this.zoneSim, monde); this.zoneSim.classList.add("avec-arene"); }
    const envoyer = (ev) => this.execution && this.execution.evenement(ev);
    // Capteurs de base : ceux de l'activité (t.capteurs = liste), sinon lumière et température ; rien avec un robot.
    // Ceux dont le programme se sert (boussole, inclinaison, bruit…) s'ajoutent tout seuls.
    this.capteursBase = Array.isArray(this.t.capteurs) ? this.t.capteurs : this.t.capteurs === false || robot ? [] : ["lumiere", "temperature"];
    this.carte = new CarteAstroBit(this.zoneSim, { onEvenement: envoyer, capteurs: this.capteursBase });
    this.radio = new PanneauRadio(this.zoneSim, { onEvenement: envoyer });
    this.apercuMonde();
  }
  /** Montre les curseurs des capteurs et le panneau radio dont le programme a besoin. */
  majOutils(code) {
    if (!this.carte) return;
    const c = code === undefined ? this.code() : code;
    this.carte.montrerCapteurs([...new Set([...this.capteursBase, ...capteursDuCode(c)])]);
    this.radio.montrer(!!this.t.radio || /\bradio\./.test(c));
  }
  apercuMonde() { // état de départ du monde (avant ▶)
    if (!window.AstroPython) { chargerMoteur().then(() => this.apercuMonde()); return; }
    const m = new window.AstroPython.Machine("", { scenario: JSON.parse(JSON.stringify(this.t.monde || {})) });
    if (this.carte) { this.carte.afficher(m.monde.grille); this.carte.capteursDe(m.monde); }
    if (this.arene) { this.arene.sonar = m.monde.rover ? m.monde.rover.distance() : 0; this.arene.dessiner(m.monde, 0); }
  }

  async monter() {
    await chargerMoteur();
    if (this.langage === "blocs") await this.monterBlocs(); else await this.monterCode();
    this.majPython();
    this.majOutils();
  }
  async monterBlocs() {
    const B = await chargerBlockly();
    await chargerCss("modules/programmation/css/programmation.css");
    const div = el("div", { className: "ap-blockly" });
    this.zoneEditeur.append(div);
    const theme = B.Theme.defineTheme("astro4e", {
      base: B.Themes.Classic, name: "astro4e",
      componentStyles: { workspaceBackgroundColour: "#0b1426", toolboxBackgroundColour: "#0e1a31", toolboxForegroundColour: "#e2e8f0", flyoutBackgroundColour: "#13223e", flyoutForegroundColour: "#e2e8f0", flyoutOpacity: 0.96, scrollbarColour: "#2b4f85", insertionMarkerColour: "#ffffff", insertionMarkerOpacity: 0.3, cursorColour: "#7dd3fc" },
      fontStyle: { family: "system-ui, sans-serif", weight: "600", size: 12 },
    });
    this.ws = B.inject(div, {
      toolbox: this.lectureSeule ? undefined : boiteAOutils(this.t.categories || CATEGORIES_PAR_DEFAUT),
      theme, renderer: "zelos", sounds: false, trashcan: !this.lectureSeule, readOnly: this.lectureSeule, media: "vendor/blockly/media/",
      zoom: { controls: true, wheel: false, startScale: this.lectureSeule ? 0.8 : 0.85, maxScale: 2, minScale: 0.4 }, move: { scrollbars: true, drag: true, wheel: true },
      grid: { spacing: 24, length: 2, colour: "#1d3357", snap: true },
    });
    if (this.etatBlocs) try { B.serialization.workspaces.load(this.etatBlocs, this.ws); } catch (e) { console.warn("Blocs illisibles", e); }
    if (!this.etatBlocs && !this.lectureSeule) {
      const a = this.ws.newBlock("mb_au_demarrage"); a.initSvg(); a.render(); a.moveBy(24, 24);
      const b = this.ws.newBlock("mb_toujours"); b.initSvg(); b.render(); b.moveBy(260, 24);
    }
    this.ws.addChangeListener((e) => {
      if (e.isUiEvent) return;
      clearTimeout(this.minuteur);
      this.minuteur = setTimeout(() => { this.majPython(); this.majOutils(); this.onChange(); }, 250);
    });
    requestAnimationFrame(() => { B.svgResize(this.ws); if (this.lectureSeule) this.ws.zoomToFit && this.ws.scrollCenter(); });
    this.redim = new ResizeObserver(() => B.svgResize(this.ws));
    this.redim.observe(div);
  }
  async monterCode() {
    const CM = await chargerCodeMirror();
    const { EditorView, EditorState, keymap, lineNumbers, highlightActiveLine, drawSelection, history, historyKeymap, defaultKeymap, indentWithTab,
      indentOnInput, bracketMatching, closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap, syntaxHighlighting, HighlightStyle, tags, indentUnit, python, lintGutter, Compartment } = CM;
    const couleurs = HighlightStyle.define([
      { tag: tags.keyword, color: "#c586c0" }, { tag: [tags.string, tags.special(tags.string)], color: "#ce9178" }, { tag: tags.comment, color: "#6a9955", fontStyle: "italic" },
      { tag: tags.number, color: "#b5cea8" }, { tag: [tags.bool, tags.null], color: "#569cd6" }, { tag: tags.function(tags.variableName), color: "#dcdcaa" },
      { tag: tags.propertyName, color: "#9cdcfe" }, { tag: tags.variableName, color: "#9cdcfe" }, { tag: tags.operator, color: "#d4d4d4" }, { tag: tags.definition(tags.variableName), color: "#4fc1ff" },
    ]);
    const mots = this.langage === "python" ? MOTS_PYTHON : MOTS_MAKECODE.concat(MOTS_PYTHON.filter((m) => !/^(print|input)/.test(m)));
    const completer = (ctx) => {
      const m = ctx.matchBefore(/[\w.]+/);
      if (!m || (m.from === m.to && !ctx.explicit)) return null;
      return { from: m.from, options: mots.filter((w) => w.startsWith(m.text) || w.split(".").pop().startsWith(m.text)).map((w) => ({ label: w.replace(/\(\)$/, "()"), apply: w, type: /\(/.test(w) ? "function" : "keyword" })) };
    };
    this.lecture = new Compartment();
    this.vue = new EditorView({
      parent: this.zoneEditeur,
      state: EditorState.create({
        doc: this.texte,
        extensions: [lineNumbers(), highlightActiveLine(), drawSelection(), history(), indentOnInput(), bracketMatching(), closeBrackets(), indentUnit.of("    "), EditorState.tabSize.of(4),
          python(), syntaxHighlighting(couleurs), autocompletion({ override: [completer] }), lintGutter(),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...completionKeymap, indentWithTab]),
          this.lecture.of(EditorState.readOnly.of(this.lectureSeule)),
          EditorView.updateListener.of((u) => { if (u.docChanged) { this.texte = u.state.doc.toString(); this.effacerErreur(); clearTimeout(this.minuteur); this.minuteur = setTimeout(() => { this.majOutils(); this.onChange(); }, 300); } }),
          EditorView.theme({ "&": { height: "100%", backgroundColor: "#0b1020", color: "#d4d4d4" }, ".cm-gutters": { backgroundColor: "#0e1628", color: "#64748b", border: "none" }, ".cm-activeLine": { backgroundColor: "#ffffff0d" }, ".cm-activeLineGutter": { backgroundColor: "#ffffff12" }, "&.cm-focused .cm-cursor": { borderLeftColor: "#7dd3fc" }, ".cm-scroller": { fontFamily: "var(--police-code, monospace)", fontSize: "14px" }, ".cm-tooltip": { backgroundColor: "#13223e", color: "#e2e8f0" } }, { dark: true }),
        ],
      }),
    });
    this.CM = CM;
  }

  code() {
    if (this.langage !== "blocs") return this.vue ? this.vue.state.doc.toString() : this.texte;
    if (!this.ws) return "";
    const r = versPython(this.ws);
    this.avertissements = r.avertissements;
    return r.code;
  }
  majPython() {
    if (this.langage !== "blocs") return;
    this.pythonTexte.textContent = this.code() || "# (aucun bloc)";
  }
  valeur() {
    const v = { code: this.code() };
    if (this.langage === "blocs" && this.ws) v.blocs = window.Blockly.serialization.workspaces.save(this.ws);
    return v;
  }
  restaurer(v) {
    if (!v || typeof v !== "object") return;
    if (this.langage === "blocs") {
      if (!v.blocs) return;
      this.etatBlocs = v.blocs;
      if (this.ws) { this.ws.clear(); try { window.Blockly.serialization.workspaces.load(v.blocs, this.ws); } catch (e) { /* ancien brouillon */ } this.majPython(); this.majOutils(); }
    } else if (typeof v.code === "string") {
      this.texte = v.code;
      if (this.vue) this.vue.dispatch({ changes: { from: 0, to: this.vue.state.doc.length, insert: v.code } });
      this.majOutils(v.code);
    }
  }
  reprendreDepart() {
    if (this.langage === "blocs") { this.restaurer({ blocs: this.t.depart || { blocks: { languageVersion: 0, blocks: [] } } }); if (!this.t.depart && this.ws) this.ws.clear(); }
    else this.restaurer({ code: String(this.t.depart || "") });
    this.onChange();
  }
  verrouiller(oui) {
    this.verrou = oui;
    this.boutonDepart.disabled = oui;
    if (this.vue) this.vue.dispatch({ effects: this.lecture.reconfigure(this.CM.EditorState.readOnly.of(oui || this.lectureSeule)) });
    if (this.ws && this.ws.setIsReadOnly) this.ws.setIsReadOnly(oui || this.lectureSeule);
  }

  effacerErreur() {
    this.message.replaceChildren(); this.missionAnnoncee = false;
    if (this.vue && this.CM) this.vue.dispatch(this.CM.setDiagnostics(this.vue.state, []));
  }
  montrerErreur(err) {
    const texte = err.texte ? err.texte() : String(err);
    this.message.replaceChildren(el("p", { className: "ap-erreur" }, "⚠️ " + texte));
    if (this.vue && err.ligne && this.CM) {
      const doc = this.vue.state.doc;
      if (err.ligne <= doc.lines) { const l = doc.line(err.ligne); this.vue.dispatch(this.CM.setDiagnostics(this.vue.state, [{ from: l.from, to: l.to, severity: "error", message: err.message }])); }
    }
  }
  lancer() {
    this.arreter();
    this.effacerErreur();
    const code = this.code();
    if (this.langage === "blocs") { this.majPython(); if (this.avertissements && this.avertissements.length) this.message.append(...this.avertissements.map((a) => el("p", { className: "ap-avert" }, "ℹ️ " + a))); }
    if (!code.trim()) { this.message.append(el("p", { className: "ap-avert" }, "Le programme est vide.")); return; }
    if (this.console) this.console.vider();
    if (this.radio) this.radio.vider();
    this.majOutils(code);
    this.boutonLancer.textContent = "↻ Relancer"; this.boutonArreter.disabled = false;
    this.noeud.classList.add("en-cours");
    this.execution = new Execution(code, {
      mode: this.langage === "python" ? "python" : "makecode",
      monde: this.t.monde || {},
      vues: { carte: this.carte, arene: this.arene, console: this.console, radio: this.radio },
      mission: (temps) => this.annoncerMission(temps),
      fin: (erreur) => {
        this.noeud.classList.remove("en-cours"); this.boutonArreter.disabled = true;
        if (erreur) this.montrerErreur(erreur);
        else if (this.console) this.console.ecrire("\n— Fin du programme —\n", "console-fin");
      },
    });
  }
  /** La mission du monde visible vient d'être accomplie (dernière zone atteinte, drone posé) : temps et médaille visée. */
  annoncerMission(temps) {
    const m = this.t.medailles;
    if (this.lectureSeule || this.missionAnnoncee || !m) return;
    this.missionAnnoncee = true;
    const niveau = MEDAILLES[window.AstroPython.medailleDe(m, temps)];
    this.message.append(el("p", { className: "ap-info" }, `🏁 Mission accomplie en ${secondes(temps)} : de quoi viser ${niveau.icone} ${niveau.article}. Clique sur « Vérifier » pour la faire valider.`));
  }
  arreter() {
    if (this.execution) { this.execution.arreter(); this.execution = null; }
    this.noeud.classList.remove("en-cours"); this.boutonArreter.disabled = true;
  }
  detruire() { this.arreter(); if (this.redim) this.redim.disconnect(); if (this.ws) this.ws.dispose(); if (this.vue) this.vue.destroy(); }
}

/** Fabrique pour activites.js (type « programme »). */
export function activiteProgramme(t, opts) {
  chargerCss("modules/programmation/css/programmation.css");
  const a = new Atelier(t, { onChange: opts.onChange });
  return {
    noeud: a.noeud,
    valeur: () => a.valeur(),
    restaurer: (v) => a.restaurer(v),
    verrouiller: (oui) => a.verrouiller(oui),
    monter: () => a.monter(),
    detruire: () => a.detruire(),
    atelier: a,
  };
}
