/*
 * Crypto.gs — Vérification des signatures ECDSA P-256 / SHA-256 (sommatif lié au PC de départ).
 *
 * Au début de l'épreuve, le navigateur crée une paire de clés dont la partie privée est « non extractable » :
 * elle ne peut ni être lue ni copiée, même par la page, et ne quitte jamais l'ordinateur. Seule la partie
 * publique est envoyée ici. Chaque sauvegarde et la copie sont signées ; le serveur vérifie la signature.
 * Apps Script ne sait pas vérifier une signature ECDSA : tout est calculé ici en JavaScript pur (BigInt).
 * Aucun littéral BigInt (123n) : le fichier reste lisible même par un moteur qui ne connaît pas BigInt.
 */
var CryptoEpreuve = (function () {
  var disponible = typeof BigInt === "function";

  // ---------- UTF-8 (identique à TextEncoder : surrogate isolé → U+FFFD) ----------
  function utf8(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length && s.charCodeAt(i + 1) >= 0xdc00 && s.charCodeAt(i + 1) < 0xe000) {
        var cp = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(i + 1) - 0xdc00);
        i++;
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else if (c >= 0xd800 && c < 0xe000) out.push(0xef, 0xbf, 0xbd);
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  // ---------- SHA-256 ----------
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(octets) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = octets.length, m = octets.slice();
    m.push(0x80);
    while (m.length % 64 !== 56) m.push(0);
    var bits = l * 8;
    for (var b = 7; b >= 0; b--) m.push(b >= 4 ? Math.floor(bits / Math.pow(2, 8 * b)) & 255 : (bits >>> (8 * b)) & 255);
    var w = new Array(64);
    for (var off = 0; off < m.length; off += 64) {
      for (var t = 0; t < 16; t++) w[t] = (m[off + 4 * t] << 24) | (m[off + 4 * t + 1] << 16) | (m[off + 4 * t + 2] << 8) | m[off + 4 * t + 3];
      for (t = 16; t < 64; t++) {
        var x = w[t - 15], y = w[t - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (t = 0; t < 64; t++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[t] + w[t]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = [];
    h.forEach(function (v) { out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); });
    return out;
  }
  function hex(octets) { return octets.map(function (o) { return (o < 16 ? "0" : "") + o.toString(16); }).join(""); }

  // ---------- base64url ----------
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function deBase64url(s) {
    s = String(s || "").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
    var out = [], acc = 0, n = 0;
    for (var i = 0; i < s.length; i++) {
      acc = (acc << 6) | B64.indexOf(s.charAt(i)); n += 6;
      if (n >= 8) { n -= 8; out.push((acc >> n) & 255); }
    }
    return out;
  }

  // ---------- Courbe P-256 ----------
  var B = disponible ? BigInt : null;
  var Z0, Z1, Z2, Z3, Z4, Z8, P, N, CB, GX, GY;
  if (disponible) {
    Z0 = B(0); Z1 = B(1); Z2 = B(2); Z3 = B(3); Z4 = B(4); Z8 = B(8);
    P = B("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff");
    N = B("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
    CB = B("0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b");
    GX = B("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296");
    GY = B("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5");
  }
  function md(a, m) { var r = a % m; return r < Z0 ? r + m : r; }
  function puissance(b, e, m) {
    var r = Z1; b = md(b, m);
    while (e > Z0) { if (e & Z1) r = (r * b) % m; b = (b * b) % m; e = e >> Z1; }
    return r;
  }
  function inverse(a, m) { return puissance(a, m - Z2, m); } // m premier
  function enEntier(octets) { var v = Z0; for (var i = 0; i < octets.length; i++) v = (v << Z8) + B(octets[i]); return v; }

  // Coordonnées jacobiennes [X, Y, Z] ; null = point à l'infini. a = -3.
  function doubler(p1) {
    if (!p1 || p1[1] === Z0) return null;
    var X = p1[0], Y = p1[1], Z = p1[2];
    var delta = md(Z * Z, P), gamma = md(Y * Y, P), beta = md(X * gamma, P);
    var alpha = md(Z3 * md((X - delta) * (X + delta), P), P);
    var X3 = md(alpha * alpha - Z8 * beta, P);
    var Z3b = md((Y + Z) * (Y + Z) - gamma - delta, P);
    var Y3 = md(alpha * (Z4 * beta - X3) - Z8 * md(gamma * gamma, P), P);
    return [X3, Y3, Z3b];
  }
  function additionner(p1, p2) {
    if (!p1) return p2;
    if (!p2) return p1;
    var Z1Z1 = md(p1[2] * p1[2], P), Z2Z2 = md(p2[2] * p2[2], P);
    var U1 = md(p1[0] * Z2Z2, P), U2 = md(p2[0] * Z1Z1, P);
    var S1 = md(p1[1] * p2[2] * Z2Z2, P), S2 = md(p2[1] * p1[2] * Z1Z1, P);
    if (U1 === U2) return S1 === S2 ? doubler(p1) : null;
    var H = md(U2 - U1, P), I = md(Z4 * H * H, P), J = md(H * I, P), r = md(Z2 * (S2 - S1), P), V = md(U1 * I, P);
    var X3 = md(r * r - J - Z2 * V, P);
    var Y3 = md(r * (V - X3) - Z2 * S1 * J, P);
    var Z3b = md(md((p1[2] + p2[2]) * (p1[2] + p2[2]) - Z1Z1 - Z2Z2, P) * H, P);
    return [X3, Y3, Z3b];
  }
  function surLaCourbe(x, y) {
    if (x < Z0 || x >= P || y < Z0 || y >= P) return false;
    return md(y * y, P) === md(x * x * x - Z3 * x + CB, P);
  }

  /** Vérifie une signature ECDSA P-256/SHA-256 au format WebCrypto (r||s, 64 octets, base64url). */
  function verifier(xB64, yB64, message, signatureB64) {
    if (!disponible) return false;
    var xo = deBase64url(xB64), yo = deBase64url(yB64), so = deBase64url(signatureB64);
    if (!xo || !yo || !so || xo.length !== 32 || yo.length !== 32 || so.length !== 64) return false;
    var qx = enEntier(xo), qy = enEntier(yo);
    if (!surLaCourbe(qx, qy)) return false;
    var r = enEntier(so.slice(0, 32)), s = enEntier(so.slice(32));
    if (r < Z1 || r >= N || s < Z1 || s >= N) return false;
    var e = enEntier(sha256(utf8(String(message))));
    var w = inverse(s, N), u1 = md(e * w, N), u2 = md(r * w, N);
    var G = [GX, GY, Z1], Q = [qx, qy, Z1], GQ = additionner(G, Q);
    var R = null;
    for (var i = 255; i >= 0; i--) {
      R = doubler(R);
      var bi = B(i), b1 = (u1 >> bi) & Z1, b2 = (u2 >> bi) & Z1;
      if (b1 === Z1 && b2 === Z1) R = additionner(R, GQ);
      else if (b1 === Z1) R = additionner(R, G);
      else if (b2 === Z1) R = additionner(R, Q);
    }
    if (!R) return false;
    var zi = inverse(R[2], P);
    var x = md(R[0] * zi * zi, P);
    return md(x, N) === r;
  }

  /** Clé publique plausible (deux coordonnées de 32 octets, point de la courbe). */
  function clePublique(xB64, yB64) {
    if (!disponible) { var a = deBase64url(xB64), b = deBase64url(yB64); return !!(a && b && a.length === 32 && b.length === 32); }
    var xo = deBase64url(xB64), yo = deBase64url(yB64);
    return !!(xo && yo && xo.length === 32 && yo.length === 32 && surLaCourbe(enEntier(xo), enEntier(yo)));
  }

  return { disponible: disponible, verifier: verifier, clePublique: clePublique, sha256Hex: function (s) { return hex(sha256(utf8(String(s)))); } };
})();
