// blocs.js — Éditeur par blocs de la planète Blocs (Blockly, Apache 2.0, dans vendor/blockly/).
// Les blocs ressemblent à ceux de l'éditeur de la classe (mêmes catégories, mêmes couleurs, mêmes mots) et se traduisent
// en Python de l'éditeur (basic.show_number, input.on_button_pressed…) : c'est ce code que le simulateur exécute et que le
// serveur corrige. Le rover et le drone ont des blocs aux noms inventés (Astro-Rover, Astro-Drone).
import { chargerScript } from "../../../noyau/js/outils.js";

let chargement = null;
export function chargerBlockly() {
  if (!chargement) chargement = chargerScript("vendor/blockly/blockly_compressed.js")
    .then(() => chargerScript("vendor/blockly/blocks_compressed.js"))
    .then(() => chargerScript("vendor/blockly/fr.js"))
    .then(() => { definirBlocs(window.Blockly); return window.Blockly; });
  return chargement;
}

export const COULEURS = { base: "#1E90FF", entrees: "#D400D4", musique: "#E63022", led: "#5C2D91", radio: "#E3008C", boucles: "#00AA00", logique: "#00A4A6", variables: "#DC143C", maths: "#9400D3", texte: "#B8860B", rover: "#F59E0B", drone: "#0EA5E9" };
const ICONES = [["cœur", "HEART"], ["petit cœur", "SMALL_HEART"], ["oui", "YES"], ["non", "NO"], ["content", "HAPPY"], ["triste", "SAD"], ["perplexe", "CONFUSED"], ["fâché", "ANGRY"], ["endormi", "ASLEEP"], ["surpris", "SURPRISED"], ["idiot", "SILLY"], ["fabuleux", "FABULOUS"], ["bof", "MEH"], ["t-shirt", "TSHIRT"], ["patin", "ROLLERSKATE"], ["canard", "DUCK"], ["maison", "HOUSE"], ["tortue", "TORTOISE"], ["papillon", "BUTTERFLY"], ["bonhomme", "STICK_FIGURE"], ["fantôme", "GHOST"], ["épée", "SWORD"], ["girafe", "GIRAFFE"], ["crâne", "SKULL"], ["parapluie", "UMBRELLA"], ["serpent", "SNAKE"], ["lapin", "RABBIT"], ["vache", "COW"], ["noire", "QUARTER_NOTE"], ["croche", "EIGHTH_NOTE"], ["fourche", "PITCHFORK"], ["cible", "TARGET"], ["triangle", "TRIANGLE"], ["triangle gauche", "LEFT_TRIANGLE"], ["damier", "CHESSBOARD"], ["diamant", "DIAMOND"], ["petit diamant", "SMALL_DIAMOND"], ["carré", "SQUARE"], ["petit carré", "SMALL_SQUARE"], ["ciseaux", "SCISSORS"]];
const FLECHES = [["Nord", "NORTH"], ["Nord-Est", "NORTH_EAST"], ["Est", "EAST"], ["Sud-Est", "SOUTH_EAST"], ["Sud", "SOUTH"], ["Sud-Ouest", "SOUTH_WEST"], ["Ouest", "WEST"], ["Nord-Ouest", "NORTH_WEST"]];
const NOTES = [["Do", "C"], ["Ré", "D"], ["Mi", "E"], ["Fa", "F"], ["Sol", "G"], ["La", "A"], ["Si", "B"], ["Do aigu", "C5"], ["Ré aigu", "D5"], ["Mi aigu", "E5"], ["Sol grave", "G3"]];
const DUREES = [["1 temps", "WHOLE"], ["1/2 temps", "HALF"], ["1/4 temps", "QUARTER"], ["1/8 temps", "EIGHTH"], ["2 temps", "DOUBLE"], ["4 temps", "BREVE"]];
const MELODIES = [["dadadadum", "DADADADUM"], ["power up", "POWER_UP"], ["power down", "POWER_DOWN"], ["ba ding", "BA_DING"], ["wawawawaa", "WAWAWAWAA"], ["saut en haut", "JUMP_UP"], ["saut en bas", "JUMP_DOWN"], ["anniversaire", "BIRTHDAY"], ["ode", "ODE"], ["prélude", "PRELUDE"]];
const GESTES = [["secouer", "SHAKE"], ["logo vers le haut", "LOGO_UP"], ["logo vers le bas", "LOGO_DOWN"], ["écran vers le haut", "SCREEN_UP"], ["écran vers le bas", "SCREEN_DOWN"], ["incliner à gauche", "TILT_LEFT"], ["incliner à droite", "TILT_RIGHT"], ["chute libre", "FREE_FALL"]];

function definirBlocs(B) {
  if (B.Blocks.mb_toujours) return;
  const c = COULEURS;
  B.common.defineBlocksWithJsonArray([
    // --- Base ---------------------------------------------------------------------------------------
    { type: "mb_au_demarrage", message0: "au démarrage %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], colour: c.base, tooltip: "Ce qui est dedans s'exécute une seule fois, quand la carte démarre.", hat: "cap" },
    { type: "mb_toujours", message0: "toujours %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], colour: c.base, tooltip: "Ce qui est dedans se répète sans fin, tant que la carte est allumée.", hat: "cap" },
    { type: "mb_montrer_nombre", message0: "montrer nombre %1", args0: [{ type: "input_value", name: "NOMBRE", check: ["Number", "Boolean"] }], previousStatement: null, nextStatement: null, colour: c.base, tooltip: "Affiche un nombre sur les LED (il défile s'il a plusieurs chiffres)." },
    { type: "mb_montrer_texte", message0: "montrer texte %1", args0: [{ type: "input_value", name: "TEXTE" }], previousStatement: null, nextStatement: null, colour: c.base, tooltip: "Fait défiler un texte sur les LED." },
    { type: "mb_montrer_icone", message0: "montrer l'icône %1", args0: [{ type: "field_dropdown", name: "ICONE", options: ICONES }], previousStatement: null, nextStatement: null, colour: c.base },
    { type: "mb_montrer_fleche", message0: "montrer la flèche %1", args0: [{ type: "field_dropdown", name: "FLECHE", options: FLECHES }], previousStatement: null, nextStatement: null, colour: c.base },
    { type: "mb_effacer", message0: "effacer l'écran", previousStatement: null, nextStatement: null, colour: c.base },
    { type: "mb_pause", message0: "pause (ms) %1", args0: [{ type: "input_value", name: "MS", check: "Number" }], previousStatement: null, nextStatement: null, colour: c.base, tooltip: "Attend ce nombre de millisecondes (1000 ms = 1 seconde)." },
    // --- Entrées ------------------------------------------------------------------------------------
    { type: "mb_quand_bouton", message0: "lorsque le bouton %1 est pressé %2 %3", args0: [{ type: "field_dropdown", name: "BOUTON", options: [["A", "A"], ["B", "B"], ["A+B", "AB"]] }, { type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], colour: c.entrees },
    { type: "mb_quand_geste", message0: "lorsque %1 %2 %3", args0: [{ type: "field_dropdown", name: "GESTE", options: GESTES }, { type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], colour: c.entrees },
    { type: "mb_quand_logo", message0: "lorsque le logo est touché %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], colour: c.entrees },
    { type: "mb_bouton_presse", message0: "bouton %1 est pressé", args0: [{ type: "field_dropdown", name: "BOUTON", options: [["A", "A"], ["B", "B"], ["A+B", "AB"]] }], output: "Boolean", colour: c.entrees },
    { type: "mb_lumiere", message0: "niveau d'intensité lumineuse", output: "Number", colour: c.entrees, tooltip: "De 0 (noir) à 255 (très lumineux)." },
    { type: "mb_temperature", message0: "température (°C)", output: "Number", colour: c.entrees },
    { type: "mb_son", message0: "niveau sonore", output: "Number", colour: c.entrees, tooltip: "Le bruit mesuré par le microphone : de 0 (silence) à 255 (très fort)." },
    { type: "mb_boussole", message0: "direction de la boussole (°)", output: "Number", colour: c.entrees },
    { type: "mb_acceleration", message0: "accélération (mg) %1", args0: [{ type: "field_dropdown", name: "AXE", options: [["x", "X"], ["y", "Y"], ["z", "Z"], ["force", "STRENGTH"]] }], output: "Number", colour: c.entrees },
    { type: "mb_temps", message0: "temps écoulé (ms)", output: "Number", colour: c.entrees },
    // --- Musique ------------------------------------------------------------------------------------
    { type: "mb_jouer_note", message0: "jouer la note %1 pendant %2", args0: [{ type: "field_dropdown", name: "NOTE", options: NOTES }, { type: "field_dropdown", name: "DUREE", options: DUREES }], previousStatement: null, nextStatement: null, colour: c.musique },
    { type: "mb_silence", message0: "silence pendant %1", args0: [{ type: "field_dropdown", name: "DUREE", options: DUREES }], previousStatement: null, nextStatement: null, colour: c.musique },
    { type: "mb_melodie", message0: "jouer la mélodie %1", args0: [{ type: "field_dropdown", name: "MELODIE", options: MELODIES }], previousStatement: null, nextStatement: null, colour: c.musique },
    // --- LED ----------------------------------------------------------------------------------------
    { type: "mb_allumer", message0: "allumer x %1 y %2", args0: [{ type: "input_value", name: "X", check: "Number" }, { type: "input_value", name: "Y", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.led },
    { type: "mb_eteindre", message0: "éteindre x %1 y %2", args0: [{ type: "input_value", name: "X", check: "Number" }, { type: "input_value", name: "Y", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.led },
    { type: "mb_inverser", message0: "basculer x %1 y %2", args0: [{ type: "input_value", name: "X", check: "Number" }, { type: "input_value", name: "Y", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.led },
    { type: "mb_point", message0: "point x %1 y %2 allumé", args0: [{ type: "input_value", name: "X", check: "Number" }, { type: "input_value", name: "Y", check: "Number" }], inputsInline: true, output: "Boolean", colour: c.led },
    // --- Radio --------------------------------------------------------------------------------------
    { type: "mb_radio_groupe", message0: "radio définir groupe %1", args0: [{ type: "input_value", name: "N", check: "Number" }], previousStatement: null, nextStatement: null, colour: c.radio },
    { type: "mb_radio_envoyer_nombre", message0: "radio envoyer nombre %1", args0: [{ type: "input_value", name: "N", check: "Number" }], previousStatement: null, nextStatement: null, colour: c.radio },
    { type: "mb_radio_envoyer_texte", message0: "radio envoyer texte %1", args0: [{ type: "input_value", name: "T" }], previousStatement: null, nextStatement: null, colour: c.radio },
    { type: "mb_radio_recu_nombre", message0: "quand une donnée est reçue par radio : nombre reçu %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], colour: c.radio },
    { type: "mb_radio_recu_texte", message0: "quand un texte est reçu par radio %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], colour: c.radio },
    { type: "mb_radio_nombre", message0: "nombre reçu", output: "Number", colour: c.radio },
    { type: "mb_radio_texte", message0: "texte reçu", output: "String", colour: c.radio },
    // --- Boucles ------------------------------------------------------------------------------------
    { type: "mb_repeter", message0: "répéter %1 fois %2 %3", args0: [{ type: "input_value", name: "N", check: "Number" }, { type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], previousStatement: null, nextStatement: null, colour: c.boucles },
    { type: "mb_tant_que", message0: "tant que %1 %2 faire %3", args0: [{ type: "input_value", name: "COND", check: "Boolean" }, { type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], previousStatement: null, nextStatement: null, colour: c.boucles },
    { type: "mb_pour", message0: "pour %1 de 0 à %2 %3 %4", args0: [{ type: "field_variable", name: "VAR", variable: "index" }, { type: "input_value", name: "FIN", check: "Number" }, { type: "input_dummy" }, { type: "input_statement", name: "CORPS" }], previousStatement: null, nextStatement: null, colour: c.boucles },
    // --- Maths et texte -----------------------------------------------------------------------------
    { type: "mb_aleatoire", message0: "choisir au hasard de %1 à %2", args0: [{ type: "input_value", name: "A", check: "Number" }, { type: "input_value", name: "B", check: "Number" }], inputsInline: true, output: "Number", colour: c.maths },
    { type: "mb_joindre", message0: "joindre %1 %2", args0: [{ type: "input_value", name: "A" }, { type: "input_value", name: "B" }], inputsInline: true, output: "String", colour: c.texte, tooltip: "Colle deux morceaux en un seul texte (les nombres sont transformés en texte)." },
    // --- Rover --------------------------------------------------------------------------------------
    { type: "mb_rover_avancer", message0: "🚗 rover avancer à %1 %%", args0: [{ type: "input_value", name: "V", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.rover, tooltip: "Les deux roues tournent vers l'avant à la même vitesse (0 à 100 %)." },
    { type: "mb_rover_reculer", message0: "🚗 rover reculer à %1 %%", args0: [{ type: "input_value", name: "V", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.rover },
    { type: "mb_rover_tourner", message0: "🚗 rover tourner %1 à %2 %%", args0: [{ type: "field_dropdown", name: "SENS", options: [["à gauche", "gauche"], ["à droite", "droite"]] }, { type: "input_value", name: "V", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.rover, tooltip: "Les roues tournent en sens opposés : le rover pivote sur place." },
    { type: "mb_rover_moteurs", message0: "🚗 moteurs gauche %1 %% droite %2 %%", args0: [{ type: "input_value", name: "G", check: "Number" }, { type: "input_value", name: "D", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.rover, tooltip: "Règle chaque roue (−100 à 100 %). Une roue plus rapide que l'autre = un virage." },
    { type: "mb_rover_arreter", message0: "🚗 rover s'arrêter", previousStatement: null, nextStatement: null, colour: c.rover },
    { type: "mb_rover_distance", message0: "🚗 distance de l'obstacle (cm)", output: "Number", colour: c.rover, tooltip: "Capteur à ultrasons à l'avant (jusqu'à 255 cm)." },
    { type: "mb_rover_ligne", message0: "🚗 capteur de ligne %1 voit du noir", args0: [{ type: "field_dropdown", name: "COTE", options: [["gauche", "gauche"], ["droit", "droite"]] }], output: "Boolean", colour: c.rover },
    { type: "mb_rover_phares", message0: "🚗 phares %1", args0: [{ type: "field_dropdown", name: "COULEUR", options: [["rouges", "rouge"], ["verts", "vert"], ["bleus", "bleu"], ["blancs", "blanc"]] }], previousStatement: null, nextStatement: null, colour: c.rover },
    // --- Drone --------------------------------------------------------------------------------------
    { type: "mb_drone_armer", message0: "🚁 armer les moteurs", previousStatement: null, nextStatement: null, colour: c.drone, tooltip: "Sécurité : un drone ne décolle que s'il a été armé." },
    { type: "mb_drone_decoller", message0: "🚁 décoller", previousStatement: null, nextStatement: null, colour: c.drone, tooltip: "Le drone monte à 80 cm et reste en vol stationnaire." },
    { type: "mb_drone_atterrir", message0: "🚁 atterrir", previousStatement: null, nextStatement: null, colour: c.drone },
    { type: "mb_drone_deplacer", message0: "🚁 %1 de %2 cm", args0: [{ type: "field_dropdown", name: "SENS", options: [["monter", "monter"], ["descendre", "descendre"], ["avancer", "avancer"], ["reculer", "reculer"], ["aller à gauche", "gauche"], ["aller à droite", "droite"]] }, { type: "input_value", name: "N", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.drone },
    { type: "mb_drone_pivoter", message0: "🚁 pivoter de %1 °", args0: [{ type: "input_value", name: "N", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: c.drone, tooltip: "Positif : vers la droite (sens des aiguilles d'une montre)." },
    { type: "mb_drone_altitude", message0: "🚁 altitude (cm)", output: "Number", colour: c.drone },
    { type: "mb_drone_batterie", message0: "🚁 batterie (%%)", output: "Number", colour: c.drone },
  ]);
  // « montrer LEDs » : grille de 5 × 5 cases à cocher (construite à la main, plus lisible)
  B.Blocks.mb_montrer_leds = {
    init() {
      this.appendDummyInput().appendField("montrer LEDs");
      for (let y = 0; y < 5; y++) { const i = this.appendDummyInput(); for (let x = 0; x < 5; x++) i.appendField(new B.FieldCheckbox(false), `L${x}${y}`); }
      this.setPreviousStatement(true); this.setNextStatement(true); this.setColour(COULEURS.base);
      this.setTooltip("Coche les LED à allumer.");
    },
  };
  // Tous les blocs « chapeau » commencent un programme : pas de bloc au-dessus
  for (const t of ["mb_au_demarrage", "mb_toujours", "mb_quand_bouton", "mb_quand_geste", "mb_quand_logo", "mb_radio_recu_nombre", "mb_radio_recu_texte"]) {
    const init = B.Blocks[t].init;
    B.Blocks[t].init = function () { init.call(this); this.hat = "cap"; };
  }
  // Couleurs MakeCode pour les blocs standard de Blockly réutilisés
  const recolorer = (types, couleur) => types.forEach((t) => { const b = B.Blocks[t]; if (!b) return; const init = b.init; b.init = function () { init.call(this); this.setColour(couleur); }; });
  recolorer(["controls_if", "logic_compare", "logic_operation", "logic_negate", "logic_boolean"], COULEURS.logique);
  recolorer(["math_number", "math_arithmetic", "math_modulo"], COULEURS.maths);
  recolorer(["variables_get", "variables_set", "math_change"], COULEURS.variables);
  recolorer(["text", "text_length"], COULEURS.texte);
}

// ============================================================================================ Boîte à outils
const ombre = (type, champs) => ({ shadow: { type, fields: champs } });
const nb = (n) => ombre("math_number", { NUM: n });
const CATEGORIES = {
  base: { name: "Base", colour: COULEURS.base, contents: [
    { kind: "block", type: "mb_au_demarrage" }, { kind: "block", type: "mb_toujours" },
    { kind: "block", type: "mb_montrer_nombre", inputs: { NOMBRE: nb(0) } }, { kind: "block", type: "mb_montrer_texte", inputs: { TEXTE: ombre("text", { TEXT: "Bonjour !" }) } },
    { kind: "block", type: "mb_montrer_icone" }, { kind: "block", type: "mb_montrer_leds" }, { kind: "block", type: "mb_montrer_fleche" },
    { kind: "block", type: "mb_effacer" }, { kind: "block", type: "mb_pause", inputs: { MS: nb(100) } }] },
  entrees: { name: "Entrées", colour: COULEURS.entrees, contents: [
    { kind: "block", type: "mb_quand_bouton" }, { kind: "block", type: "mb_quand_geste" }, { kind: "block", type: "mb_quand_logo" },
    { kind: "block", type: "mb_bouton_presse" }, { kind: "block", type: "mb_lumiere" }, { kind: "block", type: "mb_temperature" }, { kind: "block", type: "mb_son" },
    { kind: "block", type: "mb_acceleration" }, { kind: "block", type: "mb_boussole" }, { kind: "block", type: "mb_temps" }] },
  musique: { name: "Musique", colour: COULEURS.musique, contents: [{ kind: "block", type: "mb_jouer_note" }, { kind: "block", type: "mb_silence" }, { kind: "block", type: "mb_melodie" }] },
  led: { name: "LED", colour: COULEURS.led, contents: ["mb_allumer", "mb_eteindre", "mb_inverser", "mb_point"].map((type) => ({ kind: "block", type, inputs: { X: nb(0), Y: nb(0) } })) },
  radio: { name: "Radio", colour: COULEURS.radio, contents: [
    { kind: "block", type: "mb_radio_groupe", inputs: { N: nb(1) } }, { kind: "block", type: "mb_radio_envoyer_nombre", inputs: { N: nb(0) } },
    { kind: "block", type: "mb_radio_envoyer_texte", inputs: { T: ombre("text", { TEXT: "salut" }) } },
    { kind: "block", type: "mb_radio_recu_nombre" }, { kind: "block", type: "mb_radio_nombre" }, { kind: "block", type: "mb_radio_recu_texte" }, { kind: "block", type: "mb_radio_texte" }] },
  boucles: { name: "Boucles", colour: COULEURS.boucles, contents: [
    { kind: "block", type: "mb_repeter", inputs: { N: nb(4) } }, { kind: "block", type: "mb_tant_que", inputs: { COND: ombre("logic_boolean", { BOOL: "TRUE" }) } },
    { kind: "block", type: "mb_pour", inputs: { FIN: nb(4) } }] },
  logique: { name: "Logique", colour: COULEURS.logique, contents: [
    { kind: "block", type: "controls_if" }, { kind: "block", type: "controls_if", extraState: { hasElse: true } },
    { kind: "block", type: "logic_compare", inputs: { A: nb(0), B: nb(0) } }, { kind: "block", type: "logic_operation" }, { kind: "block", type: "logic_negate" }, { kind: "block", type: "logic_boolean" }] },
  variables: { name: "Variables", colour: COULEURS.variables, custom: "VARIABLE" },
  maths: { name: "Maths", colour: COULEURS.maths, contents: [
    { kind: "block", type: "math_number" }, { kind: "block", type: "math_arithmetic", inputs: { A: nb(0), B: nb(0) } },
    { kind: "block", type: "mb_aleatoire", inputs: { A: nb(0), B: nb(10) } }, { kind: "block", type: "math_modulo", inputs: { DIVIDEND: nb(0), DIVISOR: nb(1) } }] },
  texte: { name: "Texte", colour: COULEURS.texte, contents: [{ kind: "block", type: "text" }, { kind: "block", type: "mb_joindre", inputs: { A: ombre("text", { TEXT: "Score : " }), B: nb(0) } }, { kind: "block", type: "text_length", inputs: { VALUE: ombre("text", { TEXT: "abc" }) } }] },
  rover: { name: "Rover", colour: COULEURS.rover, contents: [
    { kind: "block", type: "mb_rover_avancer", inputs: { V: nb(50) } }, { kind: "block", type: "mb_rover_reculer", inputs: { V: nb(50) } },
    { kind: "block", type: "mb_rover_tourner", inputs: { V: nb(30) } }, { kind: "block", type: "mb_rover_moteurs", inputs: { G: nb(50), D: nb(20) } },
    { kind: "block", type: "mb_rover_arreter" }, { kind: "block", type: "mb_rover_distance" }, { kind: "block", type: "mb_rover_ligne" }, { kind: "block", type: "mb_rover_phares" }] },
  drone: { name: "Drone", colour: COULEURS.drone, contents: [
    { kind: "block", type: "mb_drone_armer" }, { kind: "block", type: "mb_drone_decoller" }, { kind: "block", type: "mb_drone_atterrir" },
    { kind: "block", type: "mb_drone_deplacer", inputs: { N: nb(50) } }, { kind: "block", type: "mb_drone_pivoter", inputs: { N: nb(90) } },
    { kind: "block", type: "mb_drone_altitude" }, { kind: "block", type: "mb_drone_batterie" }] },
};
export const CATEGORIES_PAR_DEFAUT = ["base", "entrees", "musique", "led", "boucles", "logique", "variables", "maths", "texte"];
export function boiteAOutils(categories = CATEGORIES_PAR_DEFAUT) {
  return { kind: "categoryToolbox", contents: categories.filter((c) => CATEGORIES[c]).map((c) => ({ kind: "category", ...CATEGORIES[c] })) };
}

// ============================================================================================ Traduction en Python
// Précédences (plus petit = plus prioritaire) pour ne mettre des parenthèses que là où il faut
const P = { atome: 0, puissance: 1, unaire: 2, mul: 3, add: 4, cmp: 5, not: 6, and: 7, or: 8 };
const CHAPEAUX = ["mb_au_demarrage", "mb_toujours", "mb_quand_bouton", "mb_quand_geste", "mb_quand_logo", "mb_radio_recu_nombre", "mb_radio_recu_texte"];

function nomVariable(nom) {
  let n = String(nom).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  if (!n) n = "variable";
  if (/^\d/.test(n)) n = "v" + n;
  if (/^(and|or|not|if|else|elif|while|for|in|def|return|global|import|from|pass|break|continue|True|False|None|is|lambda|class|try|except|with|as|del)$/.test(n)) n += "_";
  return n;
}
function texteLitteral(s) { return JSON.stringify(String(s)).replace(/\\u([\dA-F]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))); }

/** Traduit un espace de travail Blockly en Python de l'éditeur. Renvoie { code, avertissements[] }. */
export function versPython(ws) {
  const avert = [];
  const valeur = (bloc, nom, defaut = "0") => {
    const b = bloc.getInputTargetBlock(nom);
    return b ? expr(b) : [defaut, P.atome];
  };
  const par = ([code, p], max) => (p > max ? "(" + code + ")" : code);
  function expr(b) {
    switch (b.type) {
      case "math_number": { const n = Number(b.getFieldValue("NUM")); return [String(n), n < 0 ? P.unaire : P.atome]; }
      case "text": return [texteLitteral(b.getFieldValue("TEXT")), P.atome];
      case "logic_boolean": return [b.getFieldValue("BOOL") === "TRUE" ? "True" : "False", P.atome];
      case "variables_get": return [nomVariable(b.getField("VAR").getText()), P.atome];
      case "math_arithmetic": {
        const op = { ADD: ["+", P.add], MINUS: ["-", P.add], MULTIPLY: ["*", P.mul], DIVIDE: ["/", P.mul], POWER: ["**", P.puissance] }[b.getFieldValue("OP")];
        return [par(valeur(b, "A"), op[1]) + " " + op[0] + " " + par(valeur(b, "B"), op[1] - (op[0] === "-" || op[0] === "/" || op[0] === "**" ? 1 : 0)), op[1]];
      }
      case "math_modulo": return [par(valeur(b, "DIVIDEND"), P.mul) + " % " + par(valeur(b, "DIVISOR"), P.mul - 1), P.mul];
      case "logic_compare": {
        const op = { EQ: "==", NEQ: "!=", LT: "<", LTE: "<=", GT: ">", GTE: ">=" }[b.getFieldValue("OP")];
        return [par(valeur(b, "A"), P.add) + " " + op + " " + par(valeur(b, "B"), P.add), P.cmp];
      }
      case "logic_operation": {
        const et = b.getFieldValue("OP") === "AND";
        const pr = et ? P.and : P.or;
        return [par(valeur(b, "A", "False"), pr) + (et ? " and " : " or ") + par(valeur(b, "B", "False"), pr), pr];
      }
      case "logic_negate": return ["not " + par(valeur(b, "BOOL", "False"), P.not), P.not];
      case "mb_aleatoire": return ["randint(" + valeur(b, "A")[0] + ", " + valeur(b, "B")[0] + ")", P.atome];
      case "mb_joindre": {
        const morceau = (nom) => { const x = b.getInputTargetBlock(nom); if (!x) return '""'; const [c] = expr(x); return x.type === "text" || x.type === "mb_joindre" || x.type === "mb_radio_texte" ? c : "str(" + c + ")"; };
        return [morceau("A") + " + " + morceau("B"), P.add];
      }
      case "text_length": return ["len(" + valeur(b, "VALUE", '""')[0] + ")", P.atome];
      case "mb_bouton_presse": return ["input.button_is_pressed(Button." + b.getFieldValue("BOUTON") + ")", P.atome];
      case "mb_lumiere": return ["input.light_level()", P.atome];
      case "mb_temperature": return ["input.temperature()", P.atome];
      case "mb_son": return ["input.sound_level()", P.atome];
      case "mb_boussole": return ["input.compass_heading()", P.atome];
      case "mb_acceleration": return ["input.acceleration(Dimension." + b.getFieldValue("AXE") + ")", P.atome];
      case "mb_temps": return ["input.running_time()", P.atome];
      case "mb_point": return ["led.point(" + valeur(b, "X")[0] + ", " + valeur(b, "Y")[0] + ")", P.atome];
      case "mb_radio_nombre": return ["receivedNumber", P.atome];
      case "mb_radio_texte": return ["receivedString", P.atome];
      case "mb_rover_distance": return ["rover.distance()", P.atome];
      case "mb_rover_ligne": return ["rover.ligne_" + b.getFieldValue("COTE") + "()", P.atome];
      case "mb_drone_altitude": return ["drone.altitude()", P.atome];
      case "mb_drone_batterie": return ["drone.batterie()", P.atome];
    }
    avert.push("Bloc « " + b.type + " » non traduit.");
    return ["0", P.atome];
  }
  function instructions(b, ind) {
    const lignes = [];
    for (let x = b; x; x = x.getNextBlock()) lignes.push(...instruction(x, ind));
    return lignes;
  }
  function corps(b, nom, ind) {
    const l = instructions(b.getInputTargetBlock(nom), ind);
    return l.length ? l : [ind + "pass"];
  }
  function instruction(b, ind) {
    const I = ind + "    ";
    switch (b.type) {
      case "mb_montrer_nombre": return [ind + "basic.show_number(" + valeur(b, "NOMBRE")[0] + ")"];
      case "mb_montrer_texte": return [ind + "basic.show_string(" + valeur(b, "TEXTE", '""')[0] + ")"];
      case "mb_montrer_icone": return [ind + "basic.show_icon(IconNames." + b.getFieldValue("ICONE") + ")"];
      case "mb_montrer_fleche": return [ind + "basic.show_arrow(ArrowNames." + b.getFieldValue("FLECHE") + ")"];
      case "mb_montrer_leds": {
        const r = [ind + 'basic.show_leds("""'];
        for (let y = 0; y < 5; y++) r.push(I + [0, 1, 2, 3, 4].map((x) => (b.getFieldValue(`L${x}${y}`) === "TRUE" ? "#" : ".")).join(" "));
        r.push(I + '""")');
        return r;
      }
      case "mb_effacer": return [ind + "basic.clear_screen()"];
      case "mb_pause": return [ind + "basic.pause(" + valeur(b, "MS")[0] + ")"];
      case "mb_jouer_note": return [ind + "music.play_tone(Note." + b.getFieldValue("NOTE") + ", music.beat(BeatFraction." + b.getFieldValue("DUREE") + "))"];
      case "mb_silence": return [ind + "music.rest(music.beat(BeatFraction." + b.getFieldValue("DUREE") + "))"];
      case "mb_melodie": return [ind + "music.start_melody(music.built_in_melody(Melodies." + b.getFieldValue("MELODIE") + "), MelodyOptions.ONCE)"];
      case "mb_allumer": return [ind + "led.plot(" + valeur(b, "X")[0] + ", " + valeur(b, "Y")[0] + ")"];
      case "mb_eteindre": return [ind + "led.unplot(" + valeur(b, "X")[0] + ", " + valeur(b, "Y")[0] + ")"];
      case "mb_inverser": return [ind + "led.toggle(" + valeur(b, "X")[0] + ", " + valeur(b, "Y")[0] + ")"];
      case "mb_radio_groupe": return [ind + "radio.set_group(" + valeur(b, "N")[0] + ")"];
      case "mb_radio_envoyer_nombre": return [ind + "radio.send_number(" + valeur(b, "N")[0] + ")"];
      case "mb_radio_envoyer_texte": return [ind + "radio.send_string(" + valeur(b, "T", '""')[0] + ")"];
      case "mb_repeter": return [ind + "for index in range(" + valeur(b, "N")[0] + "):", ...corps(b, "CORPS", I)];
      case "mb_tant_que": return [ind + "while " + valeur(b, "COND", "False")[0] + ":", ...corps(b, "CORPS", I)];
      case "mb_pour": {
        const v = nomVariable(b.getField("VAR").getText()), fin = valeur(b, "FIN");
        const borne = /^-?\d+$/.test(fin[0]) ? String(Number(fin[0]) + 1) : par(fin, P.add) + " + 1";
        return [ind + "for " + v + " in range(" + borne + "):", ...corps(b, "CORPS", I)];
      }
      case "controls_if": {
        const r = [];
        let n = 0;
        while (b.getInput("IF" + n)) {
          r.push(ind + (n ? "elif " : "if ") + valeur(b, "IF" + n, "False")[0] + ":", ...corps(b, "DO" + n, I));
          n++;
        }
        if (b.getInput("ELSE")) r.push(ind + "else:", ...corps(b, "ELSE", I));
        return r;
      }
      case "variables_set": return [ind + nomVariable(b.getField("VAR").getText()) + " = " + valeur(b, "VALUE")[0]];
      case "math_change": return [ind + nomVariable(b.getField("VAR").getText()) + " += " + valeur(b, "DELTA", "1")[0]];
      case "mb_rover_avancer": return [ind + "rover.avancer(" + valeur(b, "V")[0] + ")"];
      case "mb_rover_reculer": return [ind + "rover.reculer(" + valeur(b, "V")[0] + ")"];
      case "mb_rover_tourner": return [ind + "rover.tourner_" + b.getFieldValue("SENS") + "(" + valeur(b, "V")[0] + ")"];
      case "mb_rover_moteurs": return [ind + "rover.moteurs(" + valeur(b, "G")[0] + ", " + valeur(b, "D")[0] + ")"];
      case "mb_rover_arreter": return [ind + "rover.arreter()"];
      case "mb_rover_phares": return [ind + 'rover.phares("' + b.getFieldValue("COULEUR") + '")'];
      case "mb_drone_armer": return [ind + "drone.armer()"];
      case "mb_drone_decoller": return [ind + "drone.decoller()"];
      case "mb_drone_atterrir": return [ind + "drone.atterrir()"];
      case "mb_drone_deplacer": return [ind + "drone." + b.getFieldValue("SENS") + "(" + valeur(b, "N")[0] + ")"];
      case "mb_drone_pivoter": return [ind + "drone.pivoter(" + valeur(b, "N")[0] + ")"];
    }
    if (b.outputConnection) { avert.push("Un bloc rond (une valeur) est posé seul : il doit aller dans le trou d'un autre bloc."); return []; }
    avert.push("Bloc « " + b.type + " » non traduit.");
    return [];
  }
  // Variables modifiées dans un bloc (pour « global » dans les fonctions d'évènements)
  const modifiees = (b) => {
    const s = new Set();
    b.getDescendants(false).forEach((d) => { if (d.type === "variables_set" || d.type === "math_change" || d.type === "mb_pour") s.add(nomVariable(d.getField("VAR").getText())); });
    return [...s];
  };
  const fonction = (nom, params, b) => {
    const g = modifiees(b).filter((v) => !params.includes(v));
    return ["def " + nom + "(" + params.join(", ") + "):", ...(g.length ? ["    global " + g.join(", ")] : []), ...corps(b, "CORPS", "    ")];
  };
  const hauts = ws.getTopBlocks(true);
  const demarrage = [], evenements = [], toujours = [];
  const dejaVus = new Set();
  hauts.forEach((b) => {
    if (!CHAPEAUX.includes(b.type)) {
      if (b.isEnabled && b.isEnabled()) avert.push(b.outputConnection ? "Un bloc rond (une valeur) est posé seul : il doit aller dans le trou d'un autre bloc." : "Des blocs ne sont accrochés à aucun bloc de départ (« au démarrage », « toujours », « lorsque… ») : ils ne s'exécutent pas.");
      return;
    }
    const cle = b.type + (b.getFieldValue("BOUTON") || b.getFieldValue("GESTE") || "");
    if (dejaVus.has(cle) && b.type !== "mb_au_demarrage") avert.push("Le même bloc de départ est posé deux fois : seul le dernier compte.");
    dejaVus.add(cle);
    switch (b.type) {
      case "mb_au_demarrage": demarrage.push(...instructions(b.getInputTargetBlock("CORPS"), "")); break;
      case "mb_toujours": { const n = toujours.length ? "on_forever" + (toujours.length + 1) : "on_forever"; toujours.push([...fonction(n, [], b), "basic.forever(" + n + ")"]); break; }
      case "mb_quand_bouton": { const v = b.getFieldValue("BOUTON"), n = "on_button_pressed_" + v.toLowerCase(); evenements.push([...fonction(n, [], b), "input.on_button_pressed(Button." + v + ", " + n + ")"]); break; }
      case "mb_quand_geste": { const v = b.getFieldValue("GESTE"), n = "on_gesture_" + v.toLowerCase(); evenements.push([...fonction(n, [], b), "input.on_gesture(Gesture." + v + ", " + n + ")"]); break; }
      case "mb_quand_logo": evenements.push([...fonction("on_logo_pressed", [], b), "input.on_logo_event(TouchButtonEvent.PRESSED, on_logo_pressed)"]); break;
      case "mb_radio_recu_nombre": evenements.push([...fonction("on_received_number", ["receivedNumber"], b), "radio.on_received_number(on_received_number)"]); break;
      case "mb_radio_recu_texte": evenements.push([...fonction("on_received_string", ["receivedString"], b), "radio.on_received_string(on_received_string)"]); break;
    }
  });
  // Variables utilisées mais jamais remplies « au démarrage » : 0 au départ (comme dans l'éditeur de la classe)
  const initialisees = new Set();
  hauts.filter((b) => b.type === "mb_au_demarrage").forEach((b) => b.getDescendants(false).forEach((d) => { if (d.type === "variables_set") initialisees.add(nomVariable(d.getField("VAR").getText())); }));
  const utilisees = new Set();
  hauts.filter((b) => CHAPEAUX.includes(b.type)).forEach((b) => b.getDescendants(false).forEach((d) => { if (d.type === "variables_get" || d.type === "variables_set" || d.type === "math_change") utilisees.add(nomVariable(d.getField("VAR").getText())); }));
  const aZero = [...utilisees].filter((v) => !initialisees.has(v));
  const morceaux = [];
  evenements.forEach((e) => morceaux.push(e.join("\n")));
  const debut = aZero.map((v) => v + " = 0").concat(demarrage);
  if (debut.length) morceaux.push(debut.join("\n"));
  toujours.forEach((t) => morceaux.push(t.join("\n")));
  return { code: morceaux.join("\n\n") + (morceaux.length ? "\n" : ""), avertissements: [...new Set(avert)] };
}
