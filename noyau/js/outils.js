// outils.js — petites fonctions partagées (DOM, chargement, formats)
export function el(tag, props = {}, ...enfants) {
  const n = document.createElement(tag);
  Object.entries(props || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === false) return;
    if (k === "className") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "dataset") Object.assign(n.dataset, v);
    else if (k in n && k !== "list") { try { n[k] = v; } catch (e) { n.setAttribute(k, v); } }
    else n.setAttribute(k, v === true ? "" : v);
  });
  enfants.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return n;
}

export function chargerScript(src) {
  return new Promise((ok, ko) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement("script");
    s.src = src; s.onload = () => ok(); s.onerror = () => ko(new Error("Impossible de charger " + src));
    document.head.append(s);
  });
}

export function chargerCss(href) {
  return new Promise((ok) => {
    if (document.querySelector(`link[href="${href}"]`)) return ok();
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = href; l.onload = () => ok(); l.onerror = () => ok();
    document.head.append(l);
  });
}

export async function chargerJson(chemin) {
  const r = await fetch(chemin, { cache: "no-cache" });
  if (!r.ok) throw new Error("Contenu introuvable : " + chemin);
  return r.json();
}

export function nombre(n) {
  if (n === null || n === undefined || n === "") return "";
  return String(Math.round(Number(n) * 100) / 100).replace(".", ",");
}

export function notifier(texte, type = "info") {
  const zone = document.getElementById("notifications");
  const n = el("div", { className: "notification notification-" + type, role: "status" }, texte);
  zone.append(n);
  setTimeout(() => n.classList.add("sortie"), 4000);
  setTimeout(() => n.remove(), 4600);
}

/** Boîte de confirmation dans la page (pas de alert/confirm du navigateur). */
export function confirmer(titre, texte, libelleOk = "Confirmer") {
  return new Promise((ok) => {
    const fond = el("div", { className: "modale-fond" });
    const fermer = (v) => { fond.remove(); ok(v); };
    fond.append(el("div", { className: "modale", role: "dialog", "aria-modal": "true" },
      el("h3", {}, titre), el("p", {}, texte),
      el("div", { className: "actions" },
        el("button", { className: "bouton secondaire", type: "button", onclick: () => fermer(false) }, "Annuler"),
        el("button", { className: "bouton principal", type: "button", id: "modaleOk", onclick: () => fermer(true) }, libelleOk))));
    document.body.append(fond);
    fond.querySelector("#modaleOk").focus();
  });
}

export function copier(texte) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texte);
  const t = el("textarea", { value: texte, style: "position:fixed;opacity:0" });
  document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
  return Promise.resolve();
}
