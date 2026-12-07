(function () {
  "use strict";

  const cfg = window.__uiLayout || { syncUrl: "" };
  const vault = window.__moduleVault || null;
  delete window.__uiLayout;
  delete window.__moduleVault;

  const gateScreen = document.getElementById("gate-screen");
  const gateForm = document.getElementById("gate-form");
  const gateInput = document.getElementById("access-code");
  const gateBtn = document.getElementById("gate-btn");
  const gateError = document.getElementById("gate-error");

  const quizShell = document.getElementById("quiz-shell");
  const quizForm = document.getElementById("quiz-form");
  const questionsMount = document.getElementById("questions-mount");
  const progressLabel = document.getElementById("progress-label");
  const progressFill = document.getElementById("progress-fill");
  const timerLabel = document.getElementById("timer-label");
  const formError = document.getElementById("form-error");
  const resultPanel = document.getElementById("result-panel");
  const syncStatus = document.getElementById("sync-status");

  let bank = [];
  let startTs = 0;
  let timerHandle = null;
  let submitted = false;

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map(function (b) { return b.toString(16).padStart(2, "0"); })
      .join("");
  }

  async function unlockVault(password) {
    if (!vault || !vault.salt || !vault.iv || !vault.ct) {
      throw new Error("Données chiffrées introuvables.");
    }
    const clean = password.trim().toLowerCase();
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(clean),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    const aesKey = await crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: base64ToBytes(vault.salt),
        iterations: vault.iter || 150000,
        hash: "SHA-256"
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBytes(vault.iv) },
      aesKey,
      base64ToBytes(vault.ct)
    );
    const jsonText = new TextDecoder().decode(plainBuf);
    return JSON.parse(jsonText);
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return m + ":" + s;
  }

  function startTimer() {
    startTs = Date.now();
    timerHandle = setInterval(function () {
      const elapsed = Math.floor((Date.now() - startTs) / 1000);
      timerLabel.textContent = formatTime(elapsed);
    }, 1000);
  }

  function updateProgress() {
    const answered = quizForm.querySelectorAll('input[type="radio"]:checked').length;
    const total = bank.length;
    progressLabel.textContent = "Progression : " + answered + " / " + total;
    progressFill.style.width = Math.round((answered / total) * 100) + "%";
  }

  function renderQuiz() {
    questionsMount.innerHTML = "";
    const frag = document.createDocumentFragment();

    bank.forEach(function (item, idx) {
      const card = document.createElement("section");
      card.className = "card q-card";
      card.dataset.idx = String(idx);

      const head = document.createElement("div");
      head.className = "q-head";

      const num = document.createElement("span");
      num.className = "q-num";
      num.textContent = "Question " + (idx + 1) + " / " + bank.length;
      head.appendChild(num);

      const qText = document.createElement("p");
      qText.className = "q-text";
      qText.innerHTML = item.q;

      const optWrap = document.createElement("div");
      optWrap.className = "options-grid";

      const mixed = shuffle(item.o);
      mixed.forEach(function (opt) {
        const lbl = document.createElement("label");
        lbl.className = "opt-label";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "q_" + idx;
        radio.value = opt.id;

        radio.addEventListener("change", function () {
          optWrap.querySelectorAll(".opt-label").forEach(function (el) {
            el.classList.remove("selected");
          });
          lbl.classList.add("selected");
          updateProgress();
        });

        const span = document.createElement("span");
        span.innerHTML = opt.t;

        lbl.appendChild(radio);
        lbl.appendChild(span);
        optWrap.appendChild(lbl);
      });

      card.appendChild(head);
      card.appendChild(qText);
      card.appendChild(optWrap);
      frag.appendChild(card);
    });

    questionsMount.appendChild(frag);
    updateProgress();
  }

  gateForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    gateBtn.disabled = true;
    gateError.hidden = true;

    try {
      const decrypted = await unlockVault(gateInput.value);
      bank = shuffle(decrypted);
      gateInput.value = "";
      gateScreen.hidden = true;
      quizShell.hidden = false;
      renderQuiz();
      startTimer();
    } catch (_err) {
      gateError.textContent = "Mot de passe incorrect.";
      gateError.hidden = false;
      gateScreen.classList.remove("shake");
      void gateScreen.offsetWidth;
      gateScreen.classList.add("shake");
      gateInput.select();
    } finally {
      gateBtn.disabled = false;
    }
  });

  quizForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (submitted) return;

    const nom = document.getElementById("student-nom").value.trim();
    const prenom = document.getElementById("student-prenom").value.trim();
    const classe = document.getElementById("student-classe").value.trim();

    if (!nom || !prenom) {
      formError.textContent = "Merci de compléter ton nom et ton prénom avant d'envoyer.";
      formError.hidden = false;
      document.getElementById("student-nom").focus();
      return;
    }

    const selections = [];
    for (let i = 0; i < bank.length; i++) {
      const checked = quizForm.querySelector('input[name="q_' + i + '"]:checked');
      if (!checked) {
        formError.textContent = "Il reste au moins une question sans réponse (Question " + (i + 1) + ").";
        formError.hidden = false;
        const target = questionsMount.querySelector('[data-idx="' + i + '"]');
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      selections.push(checked.value);
    }

    formError.hidden = true;
    submitted = true;
    clearInterval(timerHandle);
    const dureeSecondes = Math.max(1, Math.floor((Date.now() - startTs) / 1000));

    quizForm.querySelectorAll("input, button").forEach(function (el) {
      el.disabled = true;
    });
    quizForm.querySelectorAll(".opt-label").forEach(function (el) {
      el.classList.add("locked");
    });

    let score = 0;
    const rawDetails = [];

    for (let i = 0; i < bank.length; i++) {
      const item = bank[i];
      const digest = await sha256Hex(item.id + ":" + selections[i] + ":" + item.s);
      const ok = digest === item.h;
      if (ok) score++;
      rawDetails.push({ id: item.id, ok: ok });
    }

    rawDetails.sort(function (a, b) {
      return a.id.localeCompare(b.id);
    });

    const details = rawDetails.map(function (d) {
      return d.id + ":" + (d.ok ? "OK" : "KO");
    });

    const total = bank.length;
    const pct = Math.round((score / total) * 100);

    const payload = {
      horodatage: new Date().toLocaleString("fr-BE"),
      classe: classe,
      nom: nom,
      prenom: prenom,
      score: score,
      total: total,
      pourcentage: pct,
      dureeSecondes: dureeSecondes,
      details: details.join(" | ")
    };

    quizForm.hidden = true;
    resultPanel.hidden = false;
    resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });

    const QUIT_URL = "https://ljoinnot.github.io/testCalc/merci.html";

    if (!cfg.syncUrl) {
      syncStatus.textContent = "Fermeture de Safe Exam Browser...";
      setTimeout(function () {
        window.location.href = QUIT_URL;
      }, 1500);
      return;
    }

    syncStatus.textContent = "Transmission en cours...";
    fetch(cfg.syncUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    })
      .then(function () {
        syncStatus.textContent = "Réponses enregistrées. Fermeture de Safe Exam Browser...";
        setTimeout(function () {
          window.location.href = QUIT_URL;
        }, 1500);
      })
      .catch(function () {
        syncStatus.textContent = "Erreur réseau lors de l'envoi. Préviens ton professeur avant de fermer la page.";
      });
  });
})();
