// astro-python.test.js — Moteur AstroPython (galaxie des 4e) : sous-ensemble de Python, API de la carte, rover, drone,
// temps virtuel, messages d'erreur en français et vérifications utilisées par la correction.
const assert = require("assert");
const A = require("../modules/programmation/js/moteur/astro-python.js");
let n = 0; function t(name, fn) { try { fn(); n++; } catch (e) { console.error("ÉCHEC:", name, "\n ", e.stack); process.exitCode = 1; } }
const py = (code, sc) => A.executer(code, { mode: "python", scenario: sc || {} });
const mc = (code, sc) => A.executer(code, { mode: "makecode", scenario: sc || {} });
const sortie = (m) => m.lignesSortie();

t("Python : nombres, textes, listes, f-strings", () => {
  assert.deepStrictEqual(sortie(py('print(7 / 2, 6 / 2, 7 // 2, 2 ** 10, 7 % 5)\nprint(f"{3 + 4} planètes")\nl = [3, 1, 2]\nl.append(5)\nprint(len(l), sorted(l), max(l), sum(l))\nprint("ab" * 3, "Mars".upper(), "a b".split())')),
    ["3.5 3.0 3 1024 2", "7 planètes", "4 [1, 2, 3, 5] 5 11", "ababab MARS ['a', 'b']"]);
});
t("Python : conditions, boucles, fonctions, compréhensions", () => {
  const m = py("def f(n):\n    if n % 2 == 0:\n        return 'pair'\n    elif n < 0:\n        return 'négatif'\n    return 'impair'\nfor i in range(3):\n    print(i, f(i))\nk = 0\nwhile True:\n    k += 1\n    if k > 4:\n        break\nprint(k, [x * x for x in range(4) if x > 1])");
  assert.deepStrictEqual(sortie(m), ["0 pair", "1 impair", "2 pair", "5 [4, 9]"]);
});
t("Python : input avec entrées du scénario, lignes de saisie ignorées par la vérification", () => {
  const tache = { langage: "python", verifs: [{ type: "sortie", attendu: ["Salut Lina", "15"], scenario: { entrees: ["Lina", "14"] } }] };
  const code = 'n = input("Nom ? ")\na = int(input("Âge ? "))\nprint("Salut", n)\nprint(a + 1)';
  assert.ok(A.verifier(tache, { code }).ok);
  assert.ok(!A.verifier(tache, { code: code.replace("a + 1", "a") }).ok);
});
t("import : random et math, module inconnu refusé, « import this » affiche le Zen de Python (19 principes)", () => {
  assert.deepStrictEqual(sortie(py("import math\nprint(math.floor(3.7))")), ["3"]);
  const m = py("import turtle"); assert.ok(m.erreur && /turtle/.test(m.erreur.texte()));
  const zen = sortie(py("import this"));
  assert.strictEqual(zen[0], "Le Zen de Python, par Tim Peters");
  assert.strictEqual(zen.filter((l) => l && l !== zen[0]).length, 19);
  assert.ok(zen.includes("La lisibilité compte.") && zen.includes("Le simple vaut mieux que le complexe."));
  assert.ok(mc("import this").erreur, "pas dans l'éditeur de la carte");
});
t("erreurs en français, avec numéro de ligne", () => {
  let m = py('age = input("Âge ? ")\nprint(age + 1)', { entrees: ["3"] });
  assert.ok(m.erreur && /ligne 2/i.test(m.erreur.texte()) && /texte|str/.test(m.erreur.texte()), m.erreur && m.erreur.texte());
  m = py("if x = 3:\n    print(x)"); assert.ok(m.erreur && /==/.test(m.erreur.texte()));
  m = py("def f()\n    return 1"); assert.ok(m.erreur && /ligne 1/i.test(m.erreur.texte()));
  m = mc("score = 0\ndef on_a():\n    score += 1\ninput.on_button_pressed(Button.A, on_a)", { evenements: [{ t: 100, bouton: "A" }] });
  assert.ok(m.erreur && /global/.test(m.erreur.texte()), m.erreur && m.erreur.texte());
});
t("boucle infinie arrêtée", () => {
  const m = py("while True:\n    pass");
  assert.ok(m.erreur && /boucle|limite|trop/i.test(m.erreur.texte()), m.erreur && m.erreur.texte());
});
t("carte : affichages, évènements, capteurs, LED, sons, radio", () => {
  let m = mc("basic.show_number(3)\nbasic.show_icon(IconNames.HEART)\nbasic.show_string(\"Hi\")");
  assert.deepStrictEqual(m.monde.affichages.map((a) => String(a.valeur)), ["3", "HEART", "Hi"]);
  m = mc("n = 0\ndef on_a():\n    global n\n    n += 1\n    basic.show_number(n)\ninput.on_button_pressed(Button.A, on_a)\ndef on_b():\n    basic.show_number(input.temperature())\ninput.on_button_pressed(Button.B, on_b)",
    { capteurs: { temperature: 27 }, evenements: [{ t: 100, bouton: "A" }, { t: 1500, bouton: "A" }, { t: 3000, bouton: "B" }] });
  assert.deepStrictEqual(m.monde.affichages.map((a) => String(a.valeur)), ["1", "2", "27"]);
  m = mc("for i in range(5):\n    led.plot(i, i)\nmusic.play_tone(Note.C, music.beat(BeatFraction.WHOLE))\nradio.set_group(4)\nradio.send_number(9)");
  assert.strictEqual(m.monde.grilleA(Infinity), "9000009000009000009000009");
  assert.strictEqual(m.monde.sons[0].f, 262);
  assert.deepStrictEqual(m.monde.radioEnvois.map((e) => [e.valeur, e.groupe]), [[9, 4]]);
});
t("rover : avancer, capteur d'obstacle, suivi de ligne", () => {
  const arene = { l: 220, h: 150, depart: { x: 20, y: 75, cap: 0 }, murs: [{ x: 170, y: 20, l: 10, h: 110 }], zones: [{ id: "z", x: 150, y: 75, r: 13 }] };
  let m = mc("def f():\n    if rover.distance() < 15:\n        rover.arreter()\n    else:\n        rover.avancer(40)\nbasic.forever(f)", { arene, duree: 12000 });
  const r = m.monde.rover; assert.ok(r.zones.z !== undefined && r.collisions === 0 && r.vg === 0, JSON.stringify({ x: r.x, c: r.collisions }));
  m = mc("rover.avancer(50)\nbasic.pause(5000)", { arene });
  assert.ok(m.monde.rover.collisions > 0, "le mur arrête le rover");
  const piste = { l: 240, h: 160, depart: { x: 20, y: 120, cap: 0 }, piste: [[20, 120], [110, 120], [160, 70], [220, 70]], largeurPiste: 3, zones: [{ id: "fin", x: 215, y: 70, r: 12 }] };
  m = mc("def f():\n    g = rover.ligne_gauche()\n    d = rover.ligne_droite()\n    if g and d:\n        rover.avancer(40)\n    elif g:\n        rover.moteurs(0, 40)\n    elif d:\n        rover.moteurs(40, 0)\n    else:\n        rover.avancer(20)\nbasic.forever(f)", { arene: piste, duree: 15000 });
  assert.ok(m.monde.rover.zones.fin !== undefined);
});
t("drone : sécurité, vol, balises, atterrissage, crash", () => {
  const espace = { l: 400, h: 240, depart: { x: 60, y: 120 }, plafond: 220, balises: [{ id: "b", x: 210, y: 120, z: 80, r: 25 }] };
  let m = mc("drone.decoller()", { espace }); assert.ok(m.erreur && /armé/.test(m.erreur.texte()));
  m = mc("drone.armer()\ndrone.decoller()\ndrone.avancer(150)\ndrone.atterrir()", { espace, duree: 20000 });
  const d = m.monde.drone; assert.ok(!m.erreur && d.balises.b !== undefined && !d.enVol && d.atterrissages === 1);
  m = mc("drone.armer()\ndrone.decoller()\ndrone.monter(300)", { espace, duree: 20000 });
  assert.ok(m.monde.drone.crash && /haut/.test(m.monde.drone.crash));
});
t("rover : il accélère et freine (inertie), arrêt dans une zone, mission chronométrée et médailles", () => {
  const arene = { l: 240, h: 120, depart: { x: 20, y: 60, cap: 0 }, zones: [{ id: "quai", x: 80, y: 60, r: 6 }] };
  // 1 s à 100 % : 60 cm/s en régime, mais 0,25 s de montée en vitesse → 52,5 cm au lieu de 60
  let m = mc("rover.avancer(100)\nbasic.pause(1000)", { arene, duree: 1000 });
  assert.ok(Math.abs(m.monde.rover.x - 72.5) < 1.5, "x = " + m.monde.rover.x);
  // moteurs coupés : il roule encore pendant le freinage (≈ 7,5 cm) puis s'immobilise
  m = mc("rover.avancer(100)\nbasic.pause(1000)\nrover.arreter()", { arene });
  const r = m.monde.rover;
  assert.ok(Math.abs(r.x - 80) < 1.5 && r.rg === 0 && r.rd === 0, JSON.stringify({ x: r.x, rg: r.rg }));
  const tache = (extra) => ({ langage: "makecode", monde: { arene }, verifs: [{ type: "rover", arretDans: "quai", scenario: { arene }, message: "Arrête-toi sur le quai." }], ...extra });
  assert.ok(A.verifier(tache(), { code: "rover.avancer(100)\nbasic.pause(1000)\nrover.arreter()" }).ok);
  const loin = A.verifier(tache(), { code: "rover.avancer(100)\nbasic.pause(1400)\nrover.arreter()" }, { detail: true });
  assert.ok(!loin.ok && /cm du centre/.test(loin.message), loin.message);
  assert.ok(!A.verifier(tache(), { code: "rover.avancer(100)\nbasic.pause(5000)" }).ok, "traverser la zone sans s'arrêter ne suffit pas");
  // médailles : seuils en millisecondes, mesurés par la simulation (entrée dans la dernière zone)
  const v = A.verifier(tache({ medailles: { or: 1500, argent: 2500 } }), { code: "rover.avancer(100)\nbasic.pause(1000)\nrover.arreter()" });
  assert.ok(v.ok && v.mesure && v.mesure.medaille === "or" && v.mesure.temps > 800 && v.mesure.temps < 1100, JSON.stringify(v.mesure));
  const lent = A.verifier(tache({ medailles: { or: 1500, argent: 2500 } }), { code: "rover.avancer(40)\nbasic.pause(2500)\nrover.arreter()" });
  assert.ok(lent.ok && lent.mesure.medaille === "argent", JSON.stringify(lent.mesure || lent.message));
  assert.strictEqual(A.medailleDe({ or: 1000, argent: 2000 }, 1000), "or");
  assert.strictEqual(A.medailleDe({ or: 1000, argent: 2000 }, 1001), "argent");
  assert.strictEqual(A.medailleDe({ or: 1000, argent: 2000 }, 2001), "bronze");
  assert.strictEqual(A.tempsMission(mc("basic.pause(100)", { arene })), null, "zone jamais atteinte : pas de temps");
  assert.strictEqual(A.verifier(tache({ medailles: { or: 1500, argent: 2500 } }), { code: "basic.pause(100)" }).mesure, undefined);
});
t("vérifications : structure, fonction, garde", () => {
  const tache = { langage: "python", verifs: [{ type: "structure", contient: "for" }, { type: "fonction", nom: "carre", appels: [{ args: [3], retour: 9 }, { args: [-2], retour: 4 }] }, { type: "structure", contient: "appel:sum", min: 0, max: 0, garde: true }] };
  const v = A.verifier(tache, { code: "def carre(n):\n    for _ in range(1):\n        pass\n    return n * n" });
  assert.ok(v.ok, JSON.stringify(v));
  assert.ok(!A.verifier(tache, { code: "def carre(n):\n    return n + n" }).ok);
  assert.ok(A.verifier(tache, { code: "" }).vide);
});
console.log(n + " tests moteur AstroPython réussis");
