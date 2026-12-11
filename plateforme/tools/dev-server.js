/*
 * dev-server.js — Serveur local de test : sert le site et simule Apps Script (classeur en mémoire).
 *   node tools/dev-server.js [port]
 * Puis ouvrir http://localhost:8080/?api=/api
 * Les codes (enseignant + 2 élèves de démonstration) sont affichés au démarrage.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const gas = require("./gas-harness.js")();

const racine = path.join(__dirname, "..");
const port = Number(process.argv[2]) || 8080;
gas.run("initialiserClasseur");
const cfg = Object.fromEntries(gas.rows("Configuration").map((r) => [r[0], r[1]]));
const imp = gas.post({ action: "admin.eleves.importer", code: cfg.CodeProfesseur, liste: "Dupont;Camille;3TID\nMartin;Léa;3TID" });
console.log("Code enseignant :", cfg.CodeProfesseur);
imp.messages.forEach((m) => console.log("Élève", m.prenom, ":", m.code));
fs.writeFileSync(path.join(__dirname, ".codes-dev.json"), JSON.stringify({ prof: cfg.CodeProfesseur, eleves: imp.messages.map((m) => m.code) }));

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
http.createServer((req, res) => {
  if (req.method === "POST" && req.url.startsWith("/api")) {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const out = gas.context.doPost({ postData: { contents: body } }).getContent();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(out);
    });
    return;
  }
  const url = decodeURIComponent(req.url.split("?")[0]);
  let f = path.join(racine, url === "/" ? "index.html" : url);
  if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end("404"); return; }
  res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log(`Site : http://localhost:${port}/?api=/api`));
