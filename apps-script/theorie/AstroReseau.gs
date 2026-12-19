// AstroReseau.gs — COPIE AUTOMATIQUE de modules/reseau/js/moteur/astro-reseau.js (ne pas modifier ici : lancer node tools/sync-engine.js)
/*
 * astro-reseau.js — Simulateur de réseau AstroRéseau (galaxie des 6e, planète « Réseau ») : calcul de ce qui marche ou pas
 * dans un réseau dessiné par l'élève (câbles, adresses IP, masques, passerelles, routeurs, DHCP, DNS) et correction des
 * activités « reseau ».
 *
 * Ce fichier est PARTAGÉ entre :
 *   - le site (chargé par <script src="modules/reseau/js/moteur/astro-reseau.js">) ;
 *   - Google Apps Script (copie identique dans apps-script/theorie/AstroReseau.gs, par tools/sync-engine.js).
 * Il ne doit donc utiliser ni DOM, ni modules ES, ni API propre au navigateur.
 *
 * Réseau : { appareils: [appareil], cables: [câble] }
 *   appareil : { id, type, nom, x, y (0 à 100, position sur le plan), cfg }
 *     type : pc, portable, serveur (une carte réseau « eth0 », ou « wifi0 » pour le portable)
 *            switch (8 ports p1…p8), hub (4 ports), ap (point d'accès : 4 ports + sans-fil), routeur (3 interfaces g0, g1, g2)
 *     cfg d'un hôte : { mode: "statique" | "dhcp", ip, masque, passerelle, dns }
 *       + services d'un serveur : { dhcp: { debut, fin, masque, passerelle, dns }, dns: [{ nom, ip }], web: true }
 *     cfg d'un routeur : { interfaces: { g0: { ip, masque }, … }, routes: [{ reseau, masque, via }], dhcp: { debut, fin, masque, passerelle, dns } }
 *   câble : { a, pa, b, pb, type: "droit" | "croise" | "fibre" | "wifi" } (pa, pb : ports ; choisis tout seuls s'ils manquent)
 *
 * Règles du simulateur (comme le vrai matériel ancien, sans détection automatique) :
 *   - câble droit entre appareils de familles différentes (hôte, routeur ou point d'accès ↔ switch ou hub) ;
 *   - câble croisé entre appareils de la même famille (PC ↔ PC, switch ↔ switch, PC ↔ routeur) ;
 *   - fibre entre deux équipements réseau (switch, routeur) ; sans-fil entre un portable et un point d'accès.
 *   Un mauvais câble = lien éteint (rouge sur le plan).
 *
 * Activité « reseau » : { depart: réseau de départ, palette: [types ajoutables], verifs: [vérification] }   réponse : réseau
 *   vérification : { type, message, garde? } ; types : ping, joignables, appareils, relie, etoile, cablesCorrects, ipDans,
 *   config, ipUniques, dhcp, nomResolu, maille, liensActifs.
 */
(function (root) {
  "use strict";

  var HOTES = { pc: 1, portable: 1, serveur: 1 };
  var NIVEAU2 = { "switch": 1, hub: 1, ap: 1 };
  var PORTS = { pc: ["eth0"], portable: ["wifi0", "eth0"], serveur: ["eth0"], "switch": ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"], hub: ["p1", "p2", "p3", "p4"], ap: ["p1", "p2", "p3", "p4", "wifi"], routeur: ["g0", "g1", "g2"] };
  var NOMS_TYPES = { pc: "PC", portable: "Portable", serveur: "Serveur", "switch": "Switch", hub: "Hub", ap: "Point d'accès", routeur: "Routeur" };
  var TYPES_CABLES = { droit: 1, croise: 1, fibre: 1, wifi: 1 };
  var NOMS_CABLES = { droit: "câble droit", croise: "câble croisé", fibre: "fibre optique", wifi: "liaison sans fil" };

  function tableau(v) { return Object.prototype.toString.call(v) === "[object Array]" ? v : []; }
  function texte(v, n) { return String(v == null ? "" : v).slice(0, n || 60); }
  function liste(noms) { return noms.length <= 1 ? noms.join("") : noms.slice(0, -1).join(", ") + " et " + noms[noms.length - 1]; }

  // ---------------------------------------------------------------------------------------------- adresses IPv4
  function ipVersNombre(ip) {
    var m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*$/.exec(String(ip == null ? "" : ip));
    if (!m) return null;
    var n = 0;
    for (var i = 1; i <= 4; i++) { var o = Number(m[i]); if (o > 255 || (m[i].length > 1 && m[i].charAt(0) === "0")) return null; n = n * 256 + o; }
    return n;
  }
  function nombreVersIp(n) { return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join("."); }
  /** Masque : « 255.255.255.0 » ou « /24 » ou « 24 » → nombre de bits (null si invalide). */
  function bitsMasque(m) {
    var s = String(m == null ? "" : m).trim();
    if (/^\/?\d{1,2}$/.test(s)) { var b = Number(s.replace("/", "")); return b >= 0 && b <= 32 ? b : null; }
    var n = ipVersNombre(s);
    if (n === null) return null;
    for (var k = 0; k <= 32; k++) if (n === masqueDeBits(k)) return k;
    return null; // masque non contigu
  }
  function masqueDeBits(b) { return b === 0 ? 0 : (Math.pow(2, 32) - Math.pow(2, 32 - b)); }
  function masqueTexte(b) { return nombreVersIp(masqueDeBits(b)); }
  function reseauDe(ipN, b) { var t = Math.pow(2, 32 - b); return Math.floor(ipN / t) * t; }
  function diffusionDe(ipN, b) { return reseauDe(ipN, b) + Math.pow(2, 32 - b) - 1; }
  function nbHotes(b) { return b >= 31 ? 0 : Math.pow(2, 32 - b) - 2; }
  function memeReseau(a, b, bits) { return reseauDe(a, bits) === reseauDe(b, bits); }
  /** « 192.168.1.0/24 » → { reseau, bits } */
  function lireCidr(s) {
    var m = /^\s*([\d.]+)\s*\/\s*(\d{1,2})\s*$/.exec(String(s || ""));
    if (!m) return null;
    var n = ipVersNombre(m[1]), b = Number(m[2]);
    return n === null || b > 32 ? null : { reseau: reseauDe(n, b), bits: b };
  }
  function classePrivee(n) {
    return (n >= ipVersNombre("10.0.0.0") && n <= ipVersNombre("10.255.255.255")) || (n >= ipVersNombre("172.16.0.0") && n <= ipVersNombre("172.31.255.255")) ||
      (n >= ipVersNombre("192.168.0.0") && n <= ipVersNombre("192.168.255.255"));
  }
  function binaire(n, l) { var s = Number(n).toString(2); while (s.length < (l || 8)) s = "0" + s; return s; }
  function ipBinaire(ip) { var n = ipVersNombre(ip); return n === null ? "" : nombreVersIp(n).split(".").map(function (o) { return binaire(Number(o)); }).join("."); }

  // ---------------------------------------------------------------------------------------------- nettoyage
  function nettoyerCfg(type, c) {
    c = c && typeof c === "object" ? c : {};
    if (HOTES[type]) {
      var h = { mode: c.mode === "dhcp" ? "dhcp" : "statique", ip: texte(c.ip, 20), masque: texte(c.masque, 20), passerelle: texte(c.passerelle, 20), dns: texte(c.dns, 20) };
      if (type === "serveur") {
        if (c.dhcp && typeof c.dhcp === "object") h.dhcp = nettoyerDhcp(c.dhcp);
        h.annuaire = tableau(c.annuaire).slice(0, 20).map(function (e) { return { nom: texte(e && e.nom, 60).toLowerCase().trim(), ip: texte(e && e.ip, 20) }; }).filter(function (e) { return e.nom; });
        h.web = !!c.web;
        if (!h.annuaire.length) delete h.annuaire;
        if (!h.web) delete h.web;
      }
      return h;
    }
    if (type === "routeur") {
      var r = { interfaces: {}, routes: [] };
      PORTS.routeur.forEach(function (p) { var i = c.interfaces && c.interfaces[p]; if (i) r.interfaces[p] = { ip: texte(i.ip, 20), masque: texte(i.masque, 20) }; });
      r.routes = tableau(c.routes).slice(0, 10).map(function (x) { return { reseau: texte(x && x.reseau, 20), masque: texte(x && x.masque, 20), via: texte(x && x.via, 20) }; });
      if (c.dhcp && typeof c.dhcp === "object") r.dhcp = nettoyerDhcp(c.dhcp);
      return r;
    }
    return {};
  }
  function nettoyerDhcp(d) { return { debut: texte(d.debut, 20), fin: texte(d.fin, 20), masque: texte(d.masque, 20), passerelle: texte(d.passerelle, 20), dns: texte(d.dns, 20) }; }

  /** Réseau propre (taille bornée, ports choisis, câbles impossibles retirés). */
  function nettoyer(etat) {
    etat = etat && typeof etat === "object" ? etat : {};
    var vus = {}, appareils = [];
    tableau(etat.appareils).slice(0, 40).forEach(function (a) {
      if (!a || !PORTS[a.type]) return;
      var id = texte(a.id, 20).replace(/[^\w-]/g, "");
      if (!id || vus[id]) return;
      vus[id] = 1;
      appareils.push({ id: id, type: a.type, nom: texte(a.nom || id, 30), x: Math.max(0, Math.min(100, Number(a.x) || 0)), y: Math.max(0, Math.min(100, Number(a.y) || 0)), cfg: nettoyerCfg(a.type, a.cfg) });
    });
    var parId = {};
    appareils.forEach(function (a) { parId[a.id] = a; });
    var occupes = {}, cables = [];
    function libre(id, voulu, wifi) {
      var ports = PORTS[parId[id].type];
      if (voulu && ports.indexOf(voulu) >= 0 && !occupes[id + ":" + voulu]) return voulu;
      for (var i = 0; i < ports.length; i++) {
        var p = ports[i], estWifi = p.indexOf("wifi") === 0;
        if (wifi !== estWifi) continue;
        if (p === "wifi" && wifi) return p; // un point d'accès accepte plusieurs portables
        if (!occupes[id + ":" + p]) return p;
      }
      return null;
    }
    tableau(etat.cables).slice(0, 80).forEach(function (c) {
      if (!c || !parId[c.a] || !parId[c.b] || c.a === c.b) return;
      var type = TYPES_CABLES[c.type] ? c.type : "droit", wifi = type === "wifi";
      if (wifi && !((parId[c.a].type === "portable" && parId[c.b].type === "ap") || (parId[c.b].type === "portable" && parId[c.a].type === "ap"))) return;
      var pa = libre(c.a, c.pa, wifi), pb = libre(c.b, c.pb, wifi);
      if (!pa || !pb) return;
      occupes[c.a + ":" + pa] = 1; occupes[c.b + ":" + pb] = 1;
      cables.push({ a: c.a, pa: pa, b: c.b, pb: pb, type: type });
    });
    return { appareils: appareils, cables: cables };
  }

  // ---------------------------------------------------------------------------------------------- liens et segments
  // Familles pour le choix du câble : B = switch et hub ; A = hôtes, routeurs et point d'accès (sa prise réseau se branche comme un PC).
  function famille(type) { return type === "switch" || type === "hub" ? "B" : "A"; }
  /** Le câble convient-il ? { ok, raison } */
  function cableCorrect(r, c) {
    var A = trouverAppareil(r, c.a), B = trouverAppareil(r, c.b);
    if (!A || !B) return { ok: false, raison: "appareil manquant" };
    if (c.type === "wifi") return { ok: true };
    if (c.type === "fibre") {
      var eq = function (t) { return t === "switch" || t === "routeur"; };
      return eq(A.type) && eq(B.type) ? { ok: true } : { ok: false, raison: "la fibre relie ici deux switchs ou un switch et un routeur" };
    }
    var meme = famille(A.type) === famille(B.type);
    if (meme && c.type === "droit") return { ok: false, raison: NOMS_TYPES[A.type] + " ↔ " + NOMS_TYPES[B.type] + " : il faut un câble croisé" };
    if (!meme && c.type === "croise") return { ok: false, raison: NOMS_TYPES[A.type] + " ↔ " + NOMS_TYPES[B.type] + " : il faut un câble droit" };
    return { ok: true };
  }
  function trouverAppareil(r, id) {
    for (var i = 0; i < r.appareils.length; i++) if (r.appareils[i].id === id) return r.appareils[i];
    var k = String(id || "").toLowerCase();
    for (var j = 0; j < r.appareils.length; j++) if (r.appareils[j].nom.toLowerCase() === k) return r.appareils[j];
    return null;
  }

  /** Segments de niveau 2 (domaines de diffusion) : chaque interface « id:port » reliée → numéro de segment. */
  function segments(r) {
    var parent = {};
    function cle(id, p) { return id + ":" + p; }
    function racine(x) { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; }
    function unir(x, y) { parent[racine(x)] = racine(y); }
    r.appareils.forEach(function (a) { PORTS[a.type].forEach(function (p) { parent[cle(a.id, p)] = cle(a.id, p); }); });
    r.appareils.forEach(function (a) { if (NIVEAU2[a.type]) { var ps = PORTS[a.type]; for (var i = 1; i < ps.length; i++) unir(cle(a.id, ps[i]), cle(a.id, ps[0])); } });
    r.cables.forEach(function (c) { if (cableCorrect(r, c).ok) unir(cle(c.a, c.pa), cle(c.b, c.pb)); });
    var seg = {};
    Object.keys(parent).forEach(function (k) { seg[k] = racine(k); });
    return seg;
  }
  function portsRelies(r) {
    var p = {};
    r.cables.forEach(function (c) { if (cableCorrect(r, c).ok) { p[c.a + ":" + c.pa] = c; p[c.b + ":" + c.pb] = c; } });
    return p;
  }

  // ---------------------------------------------------------------------------------------------- configuration effective
  /** Interfaces de niveau 3 : [{ appareil, port, ip (nombre), bits, passerelle, dns, dhcp?, apipa? }] après DHCP. */
  function interfaces(r) {
    if (r._interfaces) return r._interfaces;
    var seg = segments(r), relies = portsRelies(r), res = [], hotesDhcp = [];
    r.appareils.forEach(function (a) {
      if (HOTES[a.type]) {
        var port = a.type === "portable" ? (relies[a.id + ":wifi0"] ? "wifi0" : "eth0") : "eth0";
        var c = a.cfg;
        var i = { appareil: a.id, port: port, relie: !!relies[a.id + ":" + port], seg: seg[a.id + ":" + port], ip: null, bits: null, passerelle: null, dns: null };
        if (c.mode === "dhcp") hotesDhcp.push(i);
        else { i.ip = ipVersNombre(c.ip); i.bits = bitsMasque(c.masque); i.passerelle = ipVersNombre(c.passerelle); i.dns = ipVersNombre(c.dns); if (i.ip === null || i.bits === null) i.ip = null; }
        res.push(i);
      } else if (a.type === "routeur") {
        PORTS.routeur.forEach(function (p) {
          var x = a.cfg.interfaces[p];
          if (!x) return;
          var ip = ipVersNombre(x.ip), b = bitsMasque(x.masque);
          if (ip === null || b === null) return;
          res.push({ appareil: a.id, port: p, relie: !!relies[a.id + ":" + p], seg: seg[a.id + ":" + p], ip: ip, bits: b, routeur: true });
        });
      }
    });
    // DHCP : un serveur (ou un routeur) distribue des adresses aux hôtes de SON domaine de diffusion (les routeurs arrêtent la diffusion)
    var fournisseurs = [];
    r.appareils.forEach(function (a) {
      var d = a.cfg && a.cfg.dhcp;
      if (!d) return;
      var debut = ipVersNombre(d.debut), fin = ipVersNombre(d.fin), b = bitsMasque(d.masque);
      if (debut === null || fin === null || b === null || fin < debut) return;
      var segs = res.filter(function (i) { return i.appareil === a.id && i.ip !== null && i.relie && (a.type !== "routeur" || memeReseau(i.ip, debut, i.bits)); }).map(function (i) { return i.seg; });
      if (segs.length) fournisseurs.push({ seg: segs[0], debut: debut, fin: fin, bits: b, passerelle: ipVersNombre(d.passerelle), dns: ipVersNombre(d.dns), suivant: debut, par: a.id });
    });
    hotesDhcp.sort(function (x, y) { return x.appareil < y.appareil ? -1 : 1; });
    hotesDhcp.forEach(function (i) {
      var f = i.relie ? fournisseurs.filter(function (x) { return x.seg === i.seg; })[0] : null;
      if (f) {
        while (f.suivant <= f.fin && res.some(function (j) { return j.ip === f.suivant && j.seg === f.seg; })) f.suivant++;
        if (f.suivant <= f.fin) { i.ip = f.suivant++; i.bits = f.bits; i.passerelle = f.passerelle; i.dns = f.dns; i.dhcp = f.par; return; }
      }
      // Pas de serveur DHCP joignable : adresse automatique privée (169.254.x.y), comme un vrai ordinateur
      var h = 0, s = i.appareil;
      for (var k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) % 65000;
      i.ip = ipVersNombre("169.254.0.0") + 256 + h; i.bits = 16; i.apipa = true;
    });
    Object.defineProperty(r, "_interfaces", { value: res, enumerable: false, configurable: true });
    return res;
  }
  function interfaceHote(r, id) { return interfaces(r).filter(function (i) { return i.appareil === id && !i.routeur; })[0] || null; }

  // ---------------------------------------------------------------------------------------------- chemin physique
  /** Chemin d'appareils entre deux interfaces du même segment (traverse switchs, hubs et points d'accès). */
  function cheminNiveau2(r, deId, dePort, versId, versPort) {
    var depart = deId + ":" + dePort, but = versId + ":" + versPort;
    var voisins = {};
    function lier(x, y) { (voisins[x] = voisins[x] || []).push(y); (voisins[y] = voisins[y] || []).push(x); }
    r.cables.forEach(function (c) { if (cableCorrect(r, c).ok) lier(c.a + ":" + c.pa, c.b + ":" + c.pb); });
    r.appareils.forEach(function (a) { if (NIVEAU2[a.type]) { var ps = PORTS[a.type]; for (var i = 0; i < ps.length; i++) for (var j = i + 1; j < ps.length; j++) lier(a.id + ":" + ps[i], a.id + ":" + ps[j]); } });
    var prec = {}, file = [depart];
    prec[depart] = null;
    while (file.length) {
      var x = file.shift();
      if (x === but) break;
      (voisins[x] || []).forEach(function (y) { if (!(y in prec)) { prec[y] = x; file.push(y); } });
    }
    if (!(but in prec)) return null;
    var ids = [], k = but;
    while (k !== null) { var id = k.split(":")[0]; if (ids[0] !== id) ids.unshift(id); k = prec[k]; }
    return ids;
  }

  // ---------------------------------------------------------------------------------------------- envoi d'un paquet
  /**
   * Un paquet de l'interface « src » vers l'adresse « dst » (nombre). Renvoie { ok, chemin: [ids d'appareils], sauts: [ids des routeurs],
   * arrivee (interface), erreur: "pas-ip" | "debranche" | "pas-passerelle" | "passerelle-ailleurs" | "delai" | "injoignable" | "ttl", par (routeur qui répond) }.
   */
  function envoyer(r, src, dst) {
    var its = interfaces(r), chemin = [src.appareil], sauts = [];
    if (src.ip === null) return { ok: false, erreur: "pas-ip", chemin: chemin };
    var local = its.filter(function (i) { return i.appareil === src.appareil && i.ip === dst; })[0];
    if (local) return { ok: true, chemin: chemin, sauts: sauts, arrivee: local };
    if (!src.relie && !src.routeur) return { ok: false, erreur: "debranche", chemin: chemin };
    // Décision d'un routeur : par quelle interface sortir, vers quel prochain saut ?
    function router(routeur) {
      var sorties = its.filter(function (i) { return i.appareil === routeur && i.relie; });
      var direct = sorties.filter(function (i) { return memeReseau(i.ip, dst, i.bits); })[0];
      if (direct) return { appareil: routeur, port: direct.port, seg: direct.seg, ip: direct.ip, bits: direct.bits, routeur: true, suivant: dst };
      var app = trouverAppareil(r, routeur), meilleure = null;
      tableau(app.cfg.routes).forEach(function (rt) {
        var n = ipVersNombre(rt.reseau), b = bitsMasque(rt.masque), via = ipVersNombre(rt.via);
        if (n === null || b === null || via === null || !memeReseau(n, dst, b)) return;
        if (!meilleure || b > meilleure.b) meilleure = { b: b, via: via };
      });
      if (!meilleure) return null;
      var sortie = sorties.filter(function (i) { return memeReseau(i.ip, meilleure.via, i.bits); })[0];
      return sortie ? { appareil: routeur, port: sortie.port, seg: sortie.seg, ip: sortie.ip, bits: sortie.bits, routeur: true, suivant: meilleure.via } : null;
    }
    var cour = src, ttl = 16;
    if (src.routeur) { cour = router(src.appareil); if (!cour) return { ok: false, erreur: "injoignable", chemin: chemin, par: src.appareil }; }
    while (ttl-- > 0) {
      var suivant, estRouteur = !!cour.routeur;
      if (!estRouteur) {
        if (memeReseau(cour.ip, dst, cour.bits)) suivant = dst;
        else if (cour.passerelle === null || cour.passerelle === undefined) return { ok: false, erreur: "pas-passerelle", chemin: chemin };
        else if (!memeReseau(cour.ip, cour.passerelle, cour.bits)) return { ok: false, erreur: "passerelle-ailleurs", chemin: chemin };
        else suivant = cour.passerelle;
      } else suivant = cour.suivant;
      // « ARP » : qui, dans mon segment, porte l'adresse du prochain saut ?
      var depuis = cour;
      var cible = its.filter(function (i) { return i.seg === depuis.seg && i.relie && i.ip === suivant && !(i.appareil === depuis.appareil && i.port === depuis.port); })[0];
      if (!cible) return { ok: false, erreur: "delai", chemin: chemin, par: estRouteur ? cour.appareil : null };
      var morceau = cheminNiveau2(r, cour.appareil, cour.port, cible.appareil, cible.port) || [cour.appareil, cible.appareil];
      chemin = chemin.concat(morceau.slice(1));
      if (cible.ip === dst) return { ok: true, chemin: chemin, sauts: sauts, arrivee: cible };
      if (!cible.routeur) return { ok: false, erreur: "delai", chemin: chemin };
      var routeur = cible.appareil;
      sauts.push(routeur);
      var sienne = its.filter(function (i) { return i.appareil === routeur && i.ip === dst; })[0];
      if (sienne) return { ok: true, chemin: chemin, sauts: sauts, arrivee: sienne };
      cour = router(routeur);
      if (!cour) return { ok: false, erreur: "injoignable", chemin: chemin, par: routeur };
    }
    return { ok: false, erreur: "ttl", chemin: chemin };
  }

  /** Résolution d'un nom par le serveur DNS de l'hôte. */
  function resoudre(r, src, nom) {
    nom = String(nom || "").toLowerCase().trim();
    if (src.dns === null || src.dns === undefined) return { ok: false, erreur: "pas-dns" };
    var aller = envoyer(r, src, src.dns);
    if (!aller.ok) return { ok: false, erreur: "dns-injoignable" };
    var serveur = trouverAppareil(r, aller.arrivee.appareil);
    var retour = envoyer(r, aller.arrivee, src.ip);
    if (!serveur || !retour.ok) return { ok: false, erreur: "dns-injoignable" };
    var e = tableau(serveur.cfg.annuaire).filter(function (x) { return x.nom === nom; })[0];
    if (!e) return { ok: false, erreur: "nom-inconnu" };
    var ip = ipVersNombre(e.ip);
    return ip === null ? { ok: false, erreur: "nom-inconnu" } : { ok: true, ip: ip };
  }

  /** Cible d'un ping : adresse IP, nom DNS ou (pour la correction seulement) identifiant d'appareil. */
  function cibleDe(r, src, vers, parIdentifiant) {
    var n = ipVersNombre(vers);
    if (n !== null) return { ip: n };
    if (parIdentifiant) {
      var a = trouverAppareil(r, vers), i = a && (interfaceHote(r, a.id) || interfaces(r).filter(function (x) { return x.appareil === a.id; })[0]);
      if (i && i.ip !== null) return { ip: i.ip };
      if (a) return { erreur: "cible-sans-ip" };
    }
    var d = resoudre(r, src, vers);
    return d.ok ? { ip: d.ip, nom: String(vers).toLowerCase() } : { erreur: d.erreur };
  }

  /** Ping complet (aller + retour). { ok, aller, retour, erreur, lignes: [texte de la console] } */
  function ping(etat, deId, vers, opts) {
    opts = opts || {};
    var r = etat && etat._propre ? etat : propre(etat);
    var src = interfaceHote(r, deId) || interfaces(r).filter(function (i) { return i.appareil === deId; })[0];
    var lignes = [], affiche = String(vers || "");
    if (!src) return { ok: false, erreur: "pas-ip", lignes: ["Échec de la transmission. Défaillance générale."] };
    var c = cibleDe(r, src, vers, opts.parIdentifiant);
    if (c.erreur) {
      lignes.push(c.erreur === "cible-sans-ip" ? "Cet appareil n'a pas d'adresse IP." : "La requête Ping n'a pas pu trouver l'hôte " + affiche + ". Vérifiez le nom et essayez à nouveau.");
      return { ok: false, erreur: c.erreur, lignes: lignes };
    }
    var ip = nombreVersIp(c.ip);
    var aller = envoyer(r, src, c.ip), retour = aller.ok ? envoyer(r, aller.arrivee, src.ip) : null;
    var ok = aller.ok && retour.ok;
    lignes.push("Envoi d'une requête 'Ping'  " + (c.nom ? c.nom + " [" + ip + "]" : ip) + " avec 32 octets de données :");
    var ligne;
    if (ok) ligne = "Réponse de " + ip + " : octets=32 temps<1ms TTL=" + (128 - aller.sauts.length);
    else {
      var e = aller.ok ? retour.erreur : aller.erreur, par = aller.ok ? retour.par : aller.par;
      if (e === "pas-ip" || e === "debranche") ligne = "Échec de la transmission. Défaillance générale.";
      else if (e === "pas-passerelle" || e === "passerelle-ailleurs") ligne = "Échec de la transmission. Hôte de destination inaccessible.";
      else if (e === "injoignable" && par && !aller.ok) { var ir = interfaces(r).filter(function (i) { return i.appareil === par; })[0]; ligne = "Réponse de " + (ir ? nombreVersIp(ir.ip) : "?") + " : Impossible de joindre l'hôte de destination."; }
      else ligne = "Délai d'attente de la demande dépassé.";
    }
    for (var k = 0; k < 4; k++) lignes.push(ligne);
    lignes.push("", "Statistiques Ping pour " + ip + ":", "    Paquets : envoyés = 4, reçus = " + (ok ? 4 : 0) + ", perdus = " + (ok ? 0 : 4) + " (perte " + (ok ? 0 : 100) + "%),");
    return { ok: ok, aller: aller, retour: retour, erreur: ok ? "" : (aller.ok ? retour.erreur : aller.erreur), lignes: lignes, ip: ip };
  }

  function tracert(etat, deId, vers) {
    var r = propre(etat), src = interfaceHote(r, deId);
    if (!src) return { lignes: ["Impossible : cet appareil n'a pas de carte réseau configurée."] };
    var c = cibleDe(r, src, vers, false);
    if (c.erreur) return { lignes: ["Impossible de résoudre le nom du système cible " + vers + "."] };
    var aller = envoyer(r, src, c.ip), lignes = ["Détermination de l'itinéraire vers " + nombreVersIp(c.ip) + " avec un maximum de 30 sauts.", ""];
    var n = 0;
    (aller.sauts || []).forEach(function (rt) {
      n++;
      var i = interfaces(r).filter(function (x) { return x.appareil === rt; })[0];
      lignes.push("  " + n + "    <1 ms    <1 ms    <1 ms  " + (i ? nombreVersIp(i.ip) : "?") + "  [" + trouverAppareil(r, rt).nom + "]");
    });
    if (aller.ok) lignes.push("  " + (n + 1) + "    <1 ms    <1 ms    <1 ms  " + nombreVersIp(c.ip));
    else lignes.push("  " + (n + 1) + "     *        *        *     Délai d'attente de la demande dépassé.");
    lignes.push("", "Itinéraire déterminé.");
    return { lignes: lignes, ok: aller.ok, chemin: aller.chemin };
  }

  function ipconfig(etat, id, tout) {
    var r = propre(etat), a = trouverAppareil(r, id), i = a && interfaceHote(r, a.id);
    if (!a || !HOTES[a.type]) return { lignes: ["Commande disponible sur un PC, un portable ou un serveur."] };
    var l = ["Configuration IP", "", "Carte " + (i.port === "wifi0" ? "réseau sans fil Wi-Fi" : "Ethernet") + " :"];
    if (!i.relie) { l.push("  Statut du média. . . . : Média déconnecté"); return { lignes: l }; }
    if (tout) l.push("  DHCP activé. . . . . . : " + (a.cfg.mode === "dhcp" ? "Oui" : "Non"));
    if (i.ip === null) { l.push("  (aucune adresse IP valide)"); return { lignes: l }; }
    l.push("  Adresse IPv4 . . . . . : " + nombreVersIp(i.ip) + (i.apipa ? " (adresse automatique, aucun serveur DHCP trouvé)" : ""));
    l.push("  Masque de sous-réseau  : " + masqueTexte(i.bits));
    l.push("  Passerelle par défaut  : " + (i.passerelle !== null && i.passerelle !== undefined ? nombreVersIp(i.passerelle) : ""));
    if (tout) {
      l.push("  Serveur DHCP . . . . . : " + (i.dhcp ? (interfaces(r).filter(function (x) { return x.appareil === i.dhcp; }).map(function (x) { return nombreVersIp(x.ip); })[0] || "") : ""));
      l.push("  Serveurs DNS . . . . . : " + (i.dns !== null && i.dns !== undefined ? nombreVersIp(i.dns) : ""));
      l.push("  Adresse physique . . . : " + adresseMac(a.id));
    }
    return { lignes: l };
  }
  /** Adresse MAC inventée mais stable pour un appareil. */
  function adresseMac(id) {
    var h = 7;
    for (var k = 0; k < id.length; k++) h = (h * 131 + id.charCodeAt(k)) % 16777216;
    var o = [0x02, 0xa5, 0x7e, Math.floor(h / 65536), Math.floor(h / 256) % 256, h % 256];
    return o.map(function (x) { return (x < 16 ? "0" : "") + x.toString(16).toUpperCase(); }).join("-");
  }

  function propre(etat) {
    if (etat && etat._propre) return etat;
    var r = nettoyer(etat);
    Object.defineProperty(r, "_propre", { value: true, enumerable: false });
    return r;
  }

  /** Bilan d'un réseau pour l'affichage : liens (actif ou non, raison), interfaces effectives, conflits d'adresses. */
  function bilan(etat) {
    var r = propre(etat), its = interfaces(r);
    var liens = r.cables.map(function (c) { var k = cableCorrect(r, c); return { a: c.a, b: c.b, pa: c.pa, pb: c.pb, type: c.type, ok: k.ok, raison: k.raison || "" }; });
    var conflits = [];
    its.forEach(function (i, n) { its.forEach(function (j, m) { if (m > n && i.ip !== null && i.ip === j.ip && i.seg === j.seg) conflits.push(nombreVersIp(i.ip)); }); });
    var adresses = {};
    its.forEach(function (i) { if (i.ip !== null) (adresses[i.appareil] = adresses[i.appareil] || []).push({ port: i.port, ip: nombreVersIp(i.ip), cidr: "/" + i.bits, apipa: !!i.apipa, dhcp: !!i.dhcp }); });
    return { liens: liens, conflits: conflits, adresses: adresses };
  }

  // ---------------------------------------------------------------------------------------------- vérifications
  function hotesDe(r) { return r.appareils.filter(function (a) { return HOTES[a.type]; }).map(function (a) { return a.id; }); }
  function relieDirect(r, a, b) {
    return r.cables.some(function (c) { return cableCorrect(r, c).ok && ((c.a === a && c.b === b) || (c.a === b && c.b === a)); });
  }
  function verif(v, r) {
    var its = interfaces(r), A, i, n;
    switch (v.type) {
      case "ping": { var p = ping(r, (trouverAppareil(r, v.de) || {}).id, v.vers, { parIdentifiant: !/^[\d.]+$/.test(String(v.vers)) && !!trouverAppareil(r, v.vers) }); return v.ok === false ? !p.ok : p.ok; }
      case "joignables": {
        var ids = tableau(v.appareils).length ? tableau(v.appareils) : hotesDe(r);
        if (ids.length < 2) return false;
        for (var x = 0; x < ids.length; x++) for (var y = 0; y < ids.length; y++) if (x !== y && !ping(r, (trouverAppareil(r, ids[x]) || {}).id, ids[y], { parIdentifiant: true }).ok) return false;
        return true;
      }
      case "appareils": n = r.appareils.filter(function (a) { return !v.typeAppareil || a.type === v.typeAppareil; }).length; return n >= (v.min || 0) && (v.max == null || n <= v.max);
      case "relie": {
        A = trouverAppareil(r, v.a);
        if (!A) return false;
        if (v.b) { var B = trouverAppareil(r, v.b); return !!B && relieDirect(r, A.id, B.id); }
        return r.appareils.some(function (z) { return z.type === v.typeB && relieDirect(r, A.id, z.id); });
      }
      case "etoile": { // tous les hôtes reliés par UN câble à un même switch (ou point d'accès), et à rien d'autre
        var hs = hotesDe(r);
        if (hs.length < (v.min || 3)) return false;
        return r.appareils.some(function (c) {
          if (!(c.type === "switch" || c.type === "hub" || c.type === "ap")) return false;
          return hs.every(function (h) { var cs = r.cables.filter(function (k) { return k.a === h || k.b === h; }); return cs.length === 1 && relieDirect(r, h, c.id); });
        });
      }
      case "maille": { // chaque équipement réseau relié à au moins deux autres équipements réseau
        var eqs = r.appareils.filter(function (z) { return z.type === "switch" || z.type === "routeur"; });
        if (eqs.length < (v.min || 3)) return false;
        return eqs.every(function (z) { return eqs.filter(function (w) { return w !== z && relieDirect(r, z.id, w.id); }).length >= 2; });
      }
      case "cablesCorrects": return r.cables.length > 0 && r.cables.every(function (c) { return cableCorrect(r, c).ok; });
      case "liensActifs": return r.cables.filter(function (c) { return cableCorrect(r, c).ok; }).length >= (v.min || 1);
      case "ipDans": {
        A = trouverAppareil(r, v.appareil); var cidr = lireCidr(v.reseau);
        if (!A || !cidr) return false;
        i = its.filter(function (z) { return z.appareil === A.id && (!v.port || z.port === v.port) && z.ip !== null; })[0];
        return !!i && i.bits === cidr.bits && reseauDe(i.ip, cidr.bits) === cidr.reseau && i.ip !== cidr.reseau && i.ip !== diffusionDe(cidr.reseau, cidr.bits);
      }
      case "config": {
        A = trouverAppareil(r, v.appareil);
        if (!A) return false;
        i = its.filter(function (z) { return z.appareil === A.id && (!v.port || z.port === v.port); })[0];
        if (v.champ === "mode") return A.cfg.mode === v.valeur;
        if (!i || i.ip === null) return false;
        if (v.champ === "ip") return i.ip === ipVersNombre(v.valeur);
        if (v.champ === "masque") return i.bits === bitsMasque(v.valeur);
        if (v.champ === "passerelle") return i.passerelle === ipVersNombre(v.valeur);
        if (v.champ === "dns") return i.dns === ipVersNombre(v.valeur);
        return false;
      }
      case "ipUniques": {
        var vues = {};
        return its.filter(function (z) { return z.ip !== null; }).every(function (z) { var k = z.ip; if (vues[k]) return false; vues[k] = 1; return true; });
      }
      case "dhcp": A = trouverAppareil(r, v.appareil); i = A && interfaceHote(r, A.id); return !!i && !!i.dhcp;
      case "nomResolu": A = trouverAppareil(r, v.de); i = A && interfaceHote(r, A.id); return !!i && i.ip !== null && resoudre(r, i, v.nom).ok;
    }
    return false;
  }

  /** Correction d'une activité « reseau » : { vide, resultats: [{ ok, garde, message }] } */
  function verifier(t, reponse) {
    var r = propre(reponse && reponse.appareils ? reponse : t.depart || {});
    var vide = !r.appareils.length;
    var resultats = tableau(t.verifs).map(function (v) {
      var ok = false;
      try { ok = !vide && verif(v, r); } catch (e) { ok = false; }
      return { ok: ok, garde: !!v.garde, message: v.message || "Une condition n'est pas remplie." };
    });
    return { vide: vide, resultats: resultats };
  }

  var AstroReseau = {
    nettoyer: nettoyer, propre: propre, bilan: bilan, ping: ping, tracert: tracert, ipconfig: ipconfig, verifier: verifier,
    cableCorrect: function (etat, c) { return cableCorrect(propre(etat), c); },
    interfaces: function (etat) { return interfaces(propre(etat)); },
    adresseMac: adresseMac,
    resoudreNom: function (etat, id, nom) { var r = propre(etat), i = interfaceHote(r, id); return i ? resoudre(r, i, nom) : { ok: false }; },
    ipVersNombre: ipVersNombre, nombreVersIp: nombreVersIp, bitsMasque: bitsMasque, masqueTexte: masqueTexte, reseauDe: reseauDe, diffusionDe: diffusionDe,
    nbHotes: nbHotes, lireCidr: lireCidr, classePrivee: classePrivee, binaire: binaire, ipBinaire: ipBinaire,
    PORTS: PORTS, NOMS_TYPES: NOMS_TYPES, NOMS_CABLES: NOMS_CABLES, HOTES: HOTES, liste: liste,
  };
  root.AstroReseau = AstroReseau;
  if (typeof module !== "undefined" && module.exports) module.exports = AstroReseau;
})(typeof globalThis !== "undefined" ? globalThis : this);
