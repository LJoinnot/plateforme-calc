/*
 * build.js — Copie Blockly (Apache 2.0) dans vendor/blockly/ : cœur, blocs standard, messages français, images.
 *   cd tools/vendor-blockly && npm install && npm run build
 * Les sons ne sont pas copiés (la plateforme a sa propre musique ; Blockly est créé avec sounds: false).
 */
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "node_modules", "blockly");
const dst = path.join(__dirname, "..", "..", "vendor", "blockly");
fs.mkdirSync(path.join(dst, "media"), { recursive: true });
for (const f of ["blockly_compressed.js", "blocks_compressed.js", "LICENSE"]) fs.copyFileSync(path.join(src, f), path.join(dst, f));
fs.copyFileSync(path.join(src, "msg", "fr.js"), path.join(dst, "fr.js"));
for (const f of fs.readdirSync(path.join(src, "media"))) if (!/\.(mp3|ogg|wav)$/.test(f)) fs.copyFileSync(path.join(src, "media", f), path.join(dst, "media", f));
// Retire la ligne sourceMappingURL (les .map ne sont pas copiés)
for (const f of ["blockly_compressed.js", "blocks_compressed.js"]) {
  const p = path.join(dst, f);
  fs.writeFileSync(p, fs.readFileSync(p, "utf8").replace(/\n\/\/# sourceMappingURL=.*$/m, ""));
}
console.log("vendor/blockly/ construit.");
