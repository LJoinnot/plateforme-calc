/*
 * build.js — Construit vendor/codemirror/codemirror.js (CodeMirror 6, MIT) en un seul fichier.
 *   cd tools/vendor-codemirror && npm install && npm run build
 */
const path = require("path");
require("esbuild").buildSync({
  entryPoints: [path.join(__dirname, "entry.js")],
  bundle: true, minify: true, format: "iife", globalName: "CodeMirrorBundle", target: "es2019",
  outfile: path.join(__dirname, "..", "..", "vendor", "codemirror", "codemirror.js"),
  legalComments: "eof",
});
console.log("vendor/codemirror/codemirror.js construit.");
