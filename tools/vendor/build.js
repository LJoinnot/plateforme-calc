/*
 * build.js — Construit vendor/univer/univer.js (un seul fichier) avec esbuild, en retouchant
 * quelques fichiers sources d'Univer au passage :
 *
 * 1. Allègement : Univer embarque les dictionnaires de césure de 77 langues (≈ 7 Mo) et un
 *    détecteur de langue (franc-min). Ils ne servent qu'à couper les mots dans les documents
 *    texte, jamais dans une cellule de tableur : on les retire du paquet.
 * 2. Aide des fonctions « à la Calc » : dans la bulle d'aide qui s'affiche pendant la saisie
 *    d'une formule, les arguments sont séparés par « ; » (et non « , ») et les arguments
 *    répétables s'écrivent « [Nombre 2; …] ».
 *
 * Chaque retouche vérifie qu'elle a bien trouvé son texte : si Univer change, la construction
 * s'arrête avec un message clair au lieu de produire un paquet à moitié retouché.
 */
const path = require("path");
const esbuild = require("esbuild");

const RETOUCHES = [
  {
    fichier: /@univerjs[\\/]engine-render[\\/]lib[\\/]es[\\/]doc-skeleton-[^\\/]+\.js$/,
    remplacements: [
      // Chargeurs des dictionnaires de césure (un import() par langue) : aucun.
      [/const PATTERN_LOADERS = \{[^}]*\};/, "const PATTERN_LOADERS = {};"],
      // Détecteur de langue : toujours « langue inconnue » (pas de césure).
      ['import { franc } from "franc-min";', 'const franc = () => "und";'],
    ],
  },
  {
    fichier: /@univerjs[\\/]sheets-formula-ui[\\/]lib[\\/]es[\\/]index\.js$/,
    remplacements: [
      ["return `[${param.name},...]`;", "return `[${param.name}; …]`;"],
      ["return `${param.name},...`;", "return `${param.name}; …`;"],
      ['i === value.length - 1 ? "" : ","', 'i === value.length - 1 ? "" : "; "', 2],
      ['.map((item) => item.example).join(",")', '.map((item) => item.example).filter((x) => x != null && x !== "").join(";")', 2],
    ],
  },
];

const vus = new Set();
const retoucher = {
  name: "retouches-univer",
  setup(build) {
    for (const r of RETOUCHES) {
      build.onLoad({ filter: r.fichier }, async (args) => {
        let src = await require("fs").promises.readFile(args.path, "utf8");
        for (const [avant, apres, nb = 1] of r.remplacements) {
          const trouves = typeof avant === "string" ? src.split(avant).length - 1 : (src.match(new RegExp(avant.source, "g")) || []).length;
          if (trouves !== nb) throw new Error(`Retouche impossible dans ${path.basename(args.path)} : « ${String(avant).slice(0, 60)} » trouvé ${trouves} fois (attendu ${nb}). Univer a changé : adapter tools/vendor/build.js.`);
          src = typeof avant === "string" ? src.split(avant).join(apres) : src.replace(avant, apres);
        }
        vus.add(r);
        return { contents: src, loader: "js" };
      });
    }
  },
};

esbuild.build({
  entryPoints: [path.join(__dirname, "entry.js")],
  bundle: true,
  format: "iife",
  minify: true,
  legalComments: "linked",
  define: { "process.env.NODE_ENV": '"production"' },
  outfile: path.join(__dirname, "..", "..", "vendor", "univer", "univer.js"),
  plugins: [retoucher],
  logLevel: "info",
}).then(() => {
  const oublies = RETOUCHES.filter((r) => !vus.has(r));
  if (oublies.length) { console.error("Fichier(s) Univer introuvable(s) pour les retouches : " + oublies.map((r) => r.fichier).join(", ")); process.exit(1); }
}).catch(() => process.exit(1));
