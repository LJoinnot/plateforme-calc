(function () {
  "use strict";

  const cfg = window.__uiLayout || { syncUrl: "", colRatios: [] };
  const bank = Array.isArray(window.__moduleBank) ? window.__moduleBank.slice() : [];
  delete window.__uiLayout;
  delete window.__moduleBank;

  const gateScreen = document.getElementById("gate-screen");
  const gateForm = document.getElementById("gate-form");
  const gateInput = document.getElementById("access-code");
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

  let startTs = 0;
  let timerHandle = null;
  let submitted = false;

  function readCssNums(prop) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(prop).trim();
    return raw ? raw.split(/\s+/).map(Number) : [];
  }

  function readMetaNums() {
    const el = document.querySelector('meta[name="calc-grid-ref"]');
    if (!el) return [];
    return el.getAttribute("content").split("-").map(Number);
  }

  function checkGate(input) {
    const clean = input.trim().toLowerCase();
    const expected = readCssNums("--grid-breakpoints");
    if (clean.length !== expected.length || expected.length === 0) return false;
    for (let i = 0; i < clean.length; i++) {
      const v = (clean.charCodeAt(i) * 7) + (i * 19) + 13;
      if (v !== expected[i]) return false;
    }
    return true;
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
        radio.value = String(opt.c);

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

  function collectMetrics() {
    const partA = readCssNums("--ui-pad-seq");
    const partB = readMetaNums();
    const partC = Array.isArray(cfg.colRatios) ? cfg.colRatios : [];
    return partA.concat(partB, partC);
  }

  gateForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (checkGate(gateInput.value)) {
      gateError.hidden = true;
      gateScreen.hidden = true;
      quizShell.hidden = false;
      renderQuiz();
      startTimer();
    } else {
      gateError.textContent = "Mot de passe incorrect.";
      gateError.hidden = false;
      gateScreen.classList.remove("shake");
      void gateScreen.offsetWidth;
      gateScreen.classList.add("shake");
      gateInput.select();
    }
  });

  quizForm.addEventListener("submit", function (e) {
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
      selections.push(Number(checked.value));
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

    const refs = collectMetrics();
    let score = 0;
    const details = [];

    bank.forEach(function (item, i) {
      const calc = (selections[i] * 13) + (i * 29) + 7;
      const ok = calc === refs[i];
      if (ok) score++;
      details.push(item.id + ":" + (ok ? "OK" : "KO"));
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

    if (!cfg.syncUrl) {
      syncStatus.textContent = "Tu peux maintenant fermer cette page.";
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
        syncStatus.textContent = "Tu peux maintenant fermer cette page.";
      })
      .catch(function () {
        syncStatus.textContent = "Erreur réseau lors de l'envoi. Préviens ton professeur avant de fermer la page.";
      });
  });
})();