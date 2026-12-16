(() => {
  "use strict";

  const STORAGE_KEY = "word_learning_state_v1";
  const LEGACY_STORAGE_KEY = "ielts_c1_app_v1";
  const DAY_LABELS = [
    { day: 1, short: "Lun", full: "Lunedì" },
    { day: 2, short: "Mar", full: "Martedì" },
    { day: 3, short: "Mer", full: "Mercoledì" },
    { day: 4, short: "Gio", full: "Giovedì" },
    { day: 5, short: "Ven", full: "Venerdì" },
    { day: 6, short: "Sab", full: "Sabato" },
    { day: 7, short: "Dom", full: "Domenica" }
  ];

  const BASE_WORDS = Array.isArray(window.IELTS_WORDS) ? window.IELTS_WORDS : [];

  const el = {
    dailyCounter: document.getElementById("dailyCounter"),
    progressFill: document.getElementById("progressFill"),
    dayTabs: document.getElementById("dayTabs"),
    sundayBar: document.getElementById("sundayBar"),
    sundayMode50: document.getElementById("sundayMode50"),
    sundayModeAll: document.getElementById("sundayModeAll"),
    addWordBtn: document.getElementById("addWordBtn"),
    audioBtn: document.getElementById("audioBtn"),
    settingsBtn: document.getElementById("settingsBtn"),

    flashcardSection: document.getElementById("flashcardSection"),
    completeSection: document.getElementById("completeSection"),
    completeTitle: document.getElementById("completeTitle"),
    completeSubtitle: document.getElementById("completeSubtitle"),
    completeStats: document.getElementById("completeStats"),
    repeatHardBtn: document.getElementById("repeatHardBtn"),
    resetDayCompleteBtn: document.getElementById("resetDayCompleteBtn"),

    cardCategory: document.getElementById("cardCategory"),
    mustTypeBanner: document.getElementById("mustTypeBanner"),
    directionHint: document.getElementById("directionHint"),
    promptWord: document.getElementById("promptWord"),
    promptIrregularList: document.getElementById("promptIrregularList"),

    revealBox: document.getElementById("revealBox"),
    revealTag: document.getElementById("revealTag"),
    revealAudioBtn: document.getElementById("revealAudioBtn"),
    revealAnswer: document.getElementById("revealAnswer"),
    revealAttempt: document.getElementById("revealAttempt"),
    revealNotes: document.getElementById("revealNotes"),
    revealIrregularList: document.getElementById("revealIrregularList"),

    controlsDock: document.getElementById("controlsDock"),
    controlsEnIt: document.getElementById("controlsEnIt"),
    btnEnKnow: document.getElementById("btnEnKnow"),
    btnEnDontKnow: document.getElementById("btnEnDontKnow"),

    controlsItEn: document.getElementById("controlsItEn"),
    typeForm: document.getElementById("typeForm"),
    englishInput: document.getElementById("englishInput"),
    btnItHalfKnow: document.getElementById("btnItHalfKnow"),
    btnItDontKnow: document.getElementById("btnItDontKnow"),
    btnItStillForgot: document.getElementById("btnItStillForgot"),

    controlsPostReveal: document.getElementById("controlsPostReveal"),
    btnNextCard: document.getElementById("btnNextCard"),
    btnUndoKnow: document.getElementById("btnUndoKnow"),

    addWordModal: document.getElementById("addWordModal"),
    closeAddWordBtn: document.getElementById("closeAddWordBtn"),
    addWordForm: document.getElementById("addWordForm"),
    newDirEnItBtn: document.getElementById("newDirEnItBtn"),
    newDirItEnBtn: document.getElementById("newDirItEnBtn"),
    newWordEn: document.getElementById("newWordEn"),
    newWordIt: document.getElementById("newWordIt"),
    newWordCat: document.getElementById("newWordCat"),
    newWordNotes: document.getElementById("newWordNotes"),
    addWordFeedback: document.getElementById("addWordFeedback"),
    customWordsCount: document.getElementById("customWordsCount"),
    customWordsList: document.getElementById("customWordsList"),

    settingsModal: document.getElementById("settingsModal"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    modeDefaultBtn: document.getElementById("modeDefaultBtn"),
    modeForceWriteBtn: document.getElementById("modeForceWriteBtn"),
    weeklyStatsText: document.getElementById("weeklyStatsText"),
    exportBackupBtn: document.getElementById("exportBackupBtn"),
    importBackupBtn: document.getElementById("importBackupBtn"),
    importBackupInput: document.getElementById("importBackupInput"),
    resetTodayBtn: document.getElementById("resetTodayBtn"),
    resetAllBtn: document.getElementById("resetAllBtn")
  };

  let state = loadState();
  let uiPhase = "QUESTION"; // "QUESTION" | "REVEALED"
  let lastActionUndoableId = null;
  let newWordDirection = "EN_IT";

  function getLocalDateKey(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getTodayWeekdayNumber() {
    const d = new Date().getDay();
    return d === 0 ? 7 : d;
  }

  function getAllWords() {
    return [...BASE_WORDS, ...(state.customWords || [])];
  }

  function getWordById(id) {
    return getAllWords().find((w) => w.id === id) || null;
  }

  function isWordActiveToday(word, todayKey = getLocalDateKey()) {
    if (!word) return false;
    if (!word.isCustom || !word.addedDate) return true;
    return todayKey > word.addedDate;
  }

  function getActiveWords(todayKey = getLocalDateKey()) {
    return getAllWords().filter((w) => isWordActiveToday(w, todayKey));
  }

  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .trim()
      .replace(/[’‘]/g, "'")
      .replace(/\s+/g, " ");
  }

  function expandSingleEnglish(phrase) {
    const out = new Set();
    const p = normalizeText(phrase);
    if (!p) return out;
    out.add(p);

    const noParens = p.replace(/\s*\([^)]*\)/g, "").trim();
    const withParensText = p.replace(/[()]/g, "").replace(/\s+/g, " ").trim();

    [p, noParens, withParensText].forEach((c) => {
      if (!c) return;
      out.add(c);
      if (c.startsWith("to ")) {
        out.add(c.slice(3).trim());
      }
    });
    return out;
  }

  function expandEnglishVariants(rawEn) {
    const variants = new Set();
    const clean = String(rawEn || "").trim();
    if (!clean) return [];

    variants.add(normalizeText(clean));
    if (clean.includes(" / ")) {
      const parts = clean.split(" / ").map((p) => p.trim()).filter(Boolean);
      [parts.join(" "), parts.join("/"), parts.join(", "), parts.join(" and ")].forEach((combo) => {
        variants.add(normalizeText(combo));
      });
      parts.forEach((p) => {
        expandSingleEnglish(p).forEach((v) => variants.add(v));
      });
    } else {
      expandSingleEnglish(clean).forEach((v) => variants.add(v));
    }
    return Array.from(variants).filter(Boolean).sort();
  }

  function findSmallestDayGroup() {
    const counts = {};
    for (let d = 1; d <= 6; d += 1) counts[d] = 0;

    getAllWords().forEach((w) => {
      if (w.dayGroup >= 1 && w.dayGroup <= 6) {
        counts[w.dayGroup] += 1;
      }
    });

    let bestDay = 1;
    let minCount = counts[1];
    for (let d = 2; d <= 6; d += 1) {
      if (counts[d] < minCount) {
        minCount = counts[d];
        bestDay = d;
      }
    }
    return { dayGroup: bestDay, newTotal: minCount + 1 };
  }

  function getActiveBucketKey() {
    if (state.activeDay === 7) {
      return `7_${state.sundayMode}`;
    }
    return String(state.activeDay);
  }

  function buildInitialIdsForBucket(bucketKey) {
    const activeWords = getActiveWords();
    if (bucketKey === "7_top50") {
      const sorted = [...activeWords].sort((a, b) => {
        const wa = (state.stats[a.id] && state.stats[a.id].timesWrong) || 0;
        const wb = (state.stats[b.id] && state.stats[b.id].timesWrong) || 0;
        if (wb !== wa) return wb - wa;
        return a.id - b.id;
      });
      return sorted.slice(0, 50).map((w) => w.id);
    }
    if (bucketKey === "7_all334") {
      return activeWords.map((w) => w.id);
    }
    const dayNum = Number(bucketKey);
    return activeWords.filter((w) => w.dayGroup === dayNum).map((w) => w.id);
  }

  function syncBucketWithActiveWords(bucketKey, bucket) {
    const activeWords = getActiveWords();
    const activeIdSet = new Set(activeWords.map((w) => w.id));

    if (bucketKey === "7_top50") {
      // Remove deleted custom words if any
      bucket.queue = bucket.queue.filter((id) => activeIdSet.has(id));
      bucket.learnedIds = bucket.learnedIds.filter((id) => activeIdSet.has(id));
      bucket.mustTypeIds = bucket.mustTypeIds.filter((id) => activeIdSet.has(id));
      bucket.wrongThisSessionIds = bucket.wrongThisSessionIds.filter((id) => activeIdSet.has(id));
      bucket.sessionTotal = bucket.queue.length + bucket.learnedIds.length;
      return;
    }

    const expectedIds = bucketKey === "7_all334"
      ? activeWords.map((w) => w.id)
      : activeWords.filter((w) => w.dayGroup === Number(bucketKey)).map((w) => w.id);
    const expectedSet = new Set(expectedIds);

    bucket.queue = bucket.queue.filter((id) => expectedSet.has(id));
    bucket.learnedIds = bucket.learnedIds.filter((id) => expectedSet.has(id));
    bucket.mustTypeIds = bucket.mustTypeIds.filter((id) => expectedSet.has(id));
    bucket.wrongThisSessionIds = bucket.wrongThisSessionIds.filter((id) => expectedSet.has(id));

    const knownInBucket = new Set([...bucket.queue, ...bucket.learnedIds]);
    expectedIds.forEach((id) => {
      if (!knownInBucket.has(id)) {
        bucket.queue.push(id);
      }
    });
    bucket.sessionTotal = expectedIds.length;
  }

  function ensureBucket(bucketKey) {
    if (!state.days[bucketKey]) {
      const ids = buildInitialIdsForBucket(bucketKey);
      state.days[bucketKey] = {
        queue: [...ids],
        learnedIds: [],
        mustTypeIds: [],
        wrongThisSessionIds: [],
        sessionTotal: ids.length
      };
      saveState();
    } else {
      syncBucketWithActiveWords(bucketKey, state.days[bucketKey]);
    }
    return state.days[bucketKey];
  }

  function loadState() {
    const defaultState = {
      activeDay: getTodayWeekdayNumber(),
      sundayMode: "top50",
      directionMode: "default",
      customWords: [],
      nextCustomId: 10001,
      days: {},
      stats: {}
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return defaultState;
      const parsed = JSON.parse(raw);
      return {
        ...defaultState,
        ...parsed,
        customWords: Array.isArray(parsed.customWords) ? parsed.customWords : [],
        nextCustomId: parsed.nextCustomId || 10001,
        days: parsed.days || {},
        stats: parsed.stats || {}
      };
    } catch {
      return defaultState;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getEffectiveCard(word) {
    if (state.directionMode === "force_it_en") {
      if (word.direction === "IT_EN") {
        return {
          direction: "IT_EN",
          prompt: word.prompt,
          answer: word.answer,
          englishText: word.answer,
          acceptedEnglish: word.acceptedEnglish
        };
      }
      return {
        direction: "IT_EN",
        prompt: word.answer,
        answer: word.prompt,
        englishText: word.prompt.replace(/\s*\([^)]*\)/g, "").trim(),
        acceptedEnglish: word.acceptedEnglish
      };
    }

    return {
      direction: word.direction,
      prompt: word.prompt,
      answer: word.answer,
      englishText: word.direction === "EN_IT" ? word.prompt : word.answer,
      acceptedEnglish: word.acceptedEnglish
    };
  }

  function speakEnglish(text) {
    if (!("speechSynthesis" in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/\s*\([^)]*\)/g, "").replace(/\s*\/.*$/, "").trim();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "en-GB";
      utter.rate = 0.94;
      const voices = window.speechSynthesis.getVoices();
      const ukVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en-gb"));
      if (ukVoice) utter.voice = ukVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore TTS errors
    }
  }

  function recordMistake(wordId, bucket) {
    if (!state.stats[wordId]) {
      state.stats[wordId] = { timesWrong: 0, timesLearned: 0 };
    }
    state.stats[wordId].timesWrong += 1;
    if (!bucket.wrongThisSessionIds.includes(wordId)) {
      bucket.wrongThisSessionIds.push(wordId);
    }
  }

  function recordLearned(wordId) {
    if (!state.stats[wordId]) {
      state.stats[wordId] = { timesWrong: 0, timesLearned: 0 };
    }
    state.stats[wordId].timesLearned += 1;
  }

  function requeueFrontCard(bucket) {
    if (bucket.queue.length <= 1) return;
    const currentId = bucket.queue.shift();
    const remaining = bucket.queue.length;
    const minIdx = Math.min(remaining, Math.max(1, Math.floor(remaining * 0.25)));
    const insertAt = minIdx + Math.floor(Math.random() * (remaining - minIdx + 1));
    bucket.queue.splice(insertAt, 0, currentId);
  }

  function renderIrregularChips(container, irregularList) {
    container.innerHTML = "";
    if (!irregularList || irregularList.length === 0) {
      container.classList.add("hidden");
      return;
    }
    irregularList.forEach((item) => {
      const chip = document.createElement("span");
      chip.className = "irregular-chip";
      chip.textContent = `${item.emoji} ${item.detail}`;
      container.appendChild(chip);
    });
    container.classList.remove("hidden");
  }

  function renderDayTabs() {
    el.dayTabs.innerHTML = "";
    const activeWords = getActiveWords();
    DAY_LABELS.forEach(({ day, short }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day-tab";

      const key = day === 7 ? `7_${state.sundayMode}` : String(day);
      const b = state.days[key];
      if (b) syncBucketWithActiveWords(key, b);

      const countLabel = day === 7
        ? (state.sundayMode === "top50" ? "50" : String(activeWords.length))
        : String(activeWords.filter((w) => w.dayGroup === day).length);

      const isDone = b && b.learnedIds.length >= b.sessionTotal && b.sessionTotal > 0;
      if (day === state.activeDay) btn.classList.add("active");
      if (isDone) btn.classList.add("done");

      btn.innerHTML = `<span>${short}</span><span class="day-sub">${isDone ? "✓" : countLabel}</span>`;
      btn.addEventListener("click", () => {
        state.activeDay = day;
        uiPhase = "QUESTION";
        lastActionUndoableId = null;
        saveState();
        render();
      });
      el.dayTabs.appendChild(btn);
    });

    if (state.activeDay === 7) {
      el.sundayBar.classList.remove("hidden");
      el.sundayMode50.classList.toggle("active", state.sundayMode === "top50");
      el.sundayModeAll.classList.toggle("active", state.sundayMode === "all334");
      el.sundayModeAll.textContent = `Ripasso Totale (${activeWords.length})`;
    } else {
      el.sundayBar.classList.add("hidden");
    }
  }

  function render() {
    const bucketKey = getActiveBucketKey();
    const bucket = ensureBucket(bucketKey);

    renderDayTabs();

    const learnedCount = bucket.learnedIds.length;
    const totalCount = bucket.sessionTotal;
    el.dailyCounter.textContent = `${learnedCount} / ${totalCount}`;
    const pct = totalCount > 0 ? Math.round((learnedCount / totalCount) * 100) : 0;
    el.progressFill.style.width = `${pct}%`;

    if (bucket.queue.length === 0) {
      el.flashcardSection.classList.add("hidden");
      el.controlsDock.classList.add("hidden");
      el.completeSection.classList.remove("hidden");
      el.audioBtn.disabled = true;
      el.audioBtn.style.opacity = "0.4";

      const dayName = DAY_LABELS.find((d) => d.day === state.activeDay)?.short || "";
      el.completeTitle.textContent = `Giorno completato (${dayName})!`;
      el.completeSubtitle.textContent = `Hai imparato tutte le ${totalCount} parole previste per questa sessione.`;

      const mistakesCount = bucket.wrongThisSessionIds.length;
      el.completeStats.innerHTML = `
        <div class="stat-box">
          <span class="stat-value">${learnedCount} / ${totalCount}</span>
          <span class="stat-label">Parole imparate</span>
        </div>
        <div class="stat-box">
          <span class="stat-value">${mistakesCount}</span>
          <span class="stat-label">Da ripassare con cura</span>
        </div>
      `;
      el.repeatHardBtn.classList.toggle("hidden", mistakesCount === 0);
      return;
    }

    el.completeSection.classList.add("hidden");
    el.flashcardSection.classList.remove("hidden");
    el.controlsDock.classList.remove("hidden");

    const currentId = bucket.queue[0];
    const word = getWordById(currentId);
    if (!word) return;
    const card = getEffectiveCard(word);
    const mustTypeNow = bucket.mustTypeIds.includes(word.id);

    el.cardCategory.textContent = word.category;
    el.promptWord.textContent = card.prompt;

    if (card.direction === "EN_IT") {
      el.directionHint.textContent = "Cosa significa?";
      el.mustTypeBanner.classList.add("hidden");
      renderIrregularChips(el.promptIrregularList, word.irregular);
      el.audioBtn.disabled = false;
      el.audioBtn.style.opacity = "1";
    } else {
      el.directionHint.textContent = "Traduci in inglese";
      el.mustTypeBanner.classList.toggle("hidden", !mustTypeNow);
      el.promptIrregularList.classList.add("hidden");
      el.audioBtn.disabled = uiPhase === "QUESTION";
      el.audioBtn.style.opacity = uiPhase === "QUESTION" ? "0.4" : "1";
    }

    if (uiPhase === "QUESTION") {
      el.revealBox.classList.add("hidden");
      el.controlsPostReveal.classList.add("hidden");

      if (card.direction === "EN_IT") {
        el.controlsEnIt.classList.remove("hidden");
        el.controlsItEn.classList.add("hidden");
      } else {
        el.controlsEnIt.classList.add("hidden");
        el.controlsItEn.classList.remove("hidden");
        el.englishInput.value = "";

        if (mustTypeNow) {
          el.btnItHalfKnow.classList.add("hidden");
          el.btnItDontKnow.classList.add("hidden");
          el.btnItStillForgot.classList.remove("hidden");
        } else {
          el.btnItHalfKnow.classList.remove("hidden");
          el.btnItDontKnow.classList.remove("hidden");
          el.btnItStillForgot.classList.add("hidden");
        }
      }
    } else {
      el.controlsEnIt.classList.add("hidden");
      el.controlsItEn.classList.add("hidden");
      el.controlsPostReveal.classList.remove("hidden");
      el.btnUndoKnow.classList.toggle("hidden", lastActionUndoableId !== word.id);
    }
  }

  function showReveal({ tone, tag, answerText, attemptText = "", notesText = "", irregular = [], showAudio = false, nextLabel = "Prossima parola →" }) {
    el.revealBox.className = `reveal-box state-${tone}`;
    el.revealTag.textContent = tag;
    el.revealAnswer.textContent = answerText;

    if (attemptText) {
      el.revealAttempt.textContent = attemptText;
      el.revealAttempt.classList.remove("hidden");
    } else {
      el.revealAttempt.classList.add("hidden");
    }

    if (notesText) {
      el.revealNotes.textContent = notesText;
      el.revealNotes.classList.remove("hidden");
    } else {
      el.revealNotes.classList.add("hidden");
    }

    renderIrregularChips(el.revealIrregularList, irregular);
    el.revealAudioBtn.classList.toggle("hidden", !showAudio);
    el.btnNextCard.textContent = nextLabel;
    el.revealBox.classList.remove("hidden");
  }

  // CASE 2: EN_IT (2 buttons)
  el.btnEnKnow.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    const word = getWordById(id);
    const card = getEffectiveCard(word);

    if (!bucket.learnedIds.includes(id)) {
      bucket.learnedIds.push(id);
    }
    bucket.mustTypeIds = bucket.mustTypeIds.filter((x) => x !== id);
    recordLearned(id);

    lastActionUndoableId = id;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "success",
      tag: "Imparata per oggi ✓",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      showAudio: true,
      nextLabel: "Prossima parola →"
    });
  });

  el.btnEnDontKnow.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    const word = getWordById(id);
    const card = getEffectiveCard(word);

    recordMistake(id, bucket);
    lastActionUndoableId = null;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "danger",
      tag: "Da rivedere oggi",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      showAudio: true,
      nextLabel: "Ho letto, riproponimela dopo →"
    });
  });

  el.btnUndoKnow.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    if (lastActionUndoableId !== id) return;

    bucket.learnedIds = bucket.learnedIds.filter((x) => x !== id);
    recordMistake(id, bucket);
    lastActionUndoableId = null;
    requeueFrontCard(bucket);
    uiPhase = "QUESTION";
    saveState();
    render();
  });

  // CASE 1: IT_EN (3 options)
  el.typeForm.addEventListener("submit", (evt) => {
    evt.preventDefault();
    const typed = normalizeText(el.englishInput.value);
    if (!typed) {
      el.englishInput.focus();
      return;
    }

    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    const word = getWordById(id);
    const card = getEffectiveCard(word);

    if (card.acceptedEnglish.includes(typed)) {
      if (!bucket.learnedIds.includes(id)) {
        bucket.learnedIds.push(id);
      }
      bucket.mustTypeIds = bucket.mustTypeIds.filter((x) => x !== id);
      recordLearned(id);
      lastActionUndoableId = null;
      uiPhase = "REVEALED";
      saveState();
      render();
      showReveal({
        tone: "success",
        tag: "Corretto! Imparata per oggi ✓",
        answerText: card.answer,
        notesText: word.notes,
        irregular: word.irregular,
        showAudio: true,
        nextLabel: "Prossima parola →"
      });
    } else {
      if (!bucket.mustTypeIds.includes(id)) {
        bucket.mustTypeIds.push(id);
      }
      recordMistake(id, bucket);
      lastActionUndoableId = null;
      uiPhase = "REVEALED";
      saveState();
      render();
      showReveal({
        tone: "danger",
        tag: "Non esatto — la rivedrai oggi",
        answerText: `Corretto: ${card.answer}`,
        attemptText: `Hai scritto: "${el.englishInput.value.trim()}"`,
        notesText: word.notes,
        irregular: word.irregular,
        showAudio: true,
        nextLabel: "Ho capito, riprovo dopo →"
      });
    }
  });

  el.btnItHalfKnow.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    const word = getWordById(id);
    const card = getEffectiveCard(word);

    if (!bucket.mustTypeIds.includes(id)) {
      bucket.mustTypeIds.push(id);
    }
    lastActionUndoableId = null;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "warning",
      tag: "Per metà imparata — dopo dovrai scriverla",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      showAudio: true,
      nextLabel: "Memorizzato, la scriverò dopo →"
    });
  });

  el.btnItDontKnow.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    const word = getWordById(id);
    const card = getEffectiveCard(word);

    recordMistake(id, bucket);
    lastActionUndoableId = null;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "danger",
      tag: "Da imparare oggi",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      showAudio: true,
      nextLabel: "Ho letto, riproponimela dopo →"
    });
  });

  el.btnItStillForgot.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    const word = getWordById(id);
    const card = getEffectiveCard(word);

    recordMistake(id, bucket);
    lastActionUndoableId = null;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "warning",
      tag: "Ripassa lo spelling — dovrai riscriverla",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      showAudio: true,
      nextLabel: "Ok, riprovo più tardi →"
    });
  });

  el.btnNextCard.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = bucket.queue[0];
    if (bucket.learnedIds.includes(id)) {
      bucket.queue.shift();
    } else {
      requeueFrontCard(bucket);
    }
    lastActionUndoableId = null;
    uiPhase = "QUESTION";
    saveState();
    render();
  });

  // Audio buttons
  el.audioBtn.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const word = getWordById(bucket.queue[0]);
    if (!word) return;
    speakEnglish(getEffectiveCard(word).englishText);
  });

  el.revealAudioBtn.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const word = getWordById(bucket.queue[0]);
    if (!word) return;
    speakEnglish(getEffectiveCard(word).englishText);
  });

  // Sunday switches
  el.sundayMode50.addEventListener("click", () => {
    state.sundayMode = "top50";
    uiPhase = "QUESTION";
    saveState();
    render();
  });

  el.sundayModeAll.addEventListener("click", () => {
    state.sundayMode = "all334";
    uiPhase = "QUESTION";
    saveState();
    render();
  });

  // Completion Actions
  el.repeatHardBtn.addEventListener("click", () => {
    const bucketKey = getActiveBucketKey();
    const bucket = ensureBucket(bucketKey);
    const hardIds = [...bucket.wrongThisSessionIds];
    if (hardIds.length === 0) return;

    state.days[bucketKey] = {
      queue: hardIds,
      learnedIds: [],
      mustTypeIds: [],
      wrongThisSessionIds: [],
      sessionTotal: hardIds.length
    };
    uiPhase = "QUESTION";
    saveState();
    render();
  });

  el.resetDayCompleteBtn.addEventListener("click", () => {
    const bucketKey = getActiveBucketKey();
    delete state.days[bucketKey];
    uiPhase = "QUESTION";
    saveState();
    render();
  });

  // Add Word Modal (+)
  function setNewWordDirection(dir) {
    newWordDirection = dir;
    el.newDirEnItBtn.classList.toggle("active", dir === "EN_IT");
    el.newDirItEnBtn.classList.toggle("active", dir === "IT_EN");
  }

  function renderCustomWordsList() {
    const custom = [...(state.customWords || [])].reverse();
    el.customWordsCount.textContent = String(custom.length);
    el.customWordsList.innerHTML = "";

    if (custom.length === 0) {
      const p = document.createElement("p");
      p.className = "custom-word-empty";
      p.textContent = "Non hai ancora aggiunto nuove parole.";
      el.customWordsList.appendChild(p);
      return;
    }

    const todayKey = getLocalDateKey();
    custom.forEach((w) => {
      const row = document.createElement("div");
      row.className = "custom-word-item";
      const dayShort = DAY_LABELS.find((d) => d.day === w.dayGroup)?.short || "";
      const activeText = isWordActiveToday(w, todayKey) ? "Attiva" : "Attiva da domani";
      const pairText = w.direction === "EN_IT" ? `${w.prompt} → ${w.answer}` : `${w.prompt} → ${w.answer}`;

      row.innerHTML = `
        <div class="custom-word-info">
          <span class="custom-word-title"></span>
          <span class="custom-word-meta"></span>
        </div>
        <button class="delete-custom-btn" type="button" title="Elimina parola" aria-label="Elimina parola">🗑️</button>
      `;
      row.querySelector(".custom-word-title").textContent = pairText;
      row.querySelector(".custom-word-meta").textContent = `${dayShort} · ${w.category} · ${activeText}`;
      row.querySelector(".delete-custom-btn").addEventListener("click", () => {
        deleteCustomWord(w.id);
      });
      el.customWordsList.appendChild(row);
    });
  }

  function deleteCustomWord(wordId) {
    state.customWords = (state.customWords || []).filter((w) => w.id !== wordId);
    Object.keys(state.days).forEach((key) => {
      syncBucketWithActiveWords(key, state.days[key]);
    });
    saveState();
    renderCustomWordsList();
    render();
  }

  function openAddWordModal() {
    el.addWordFeedback.classList.add("hidden");
    setNewWordDirection(newWordDirection);
    renderCustomWordsList();
    el.addWordModal.classList.remove("hidden");
  }

  el.addWordBtn.addEventListener("click", openAddWordModal);
  el.closeAddWordBtn.addEventListener("click", () => el.addWordModal.classList.add("hidden"));
  el.addWordModal.addEventListener("click", (e) => {
    if (e.target === el.addWordModal) el.addWordModal.classList.add("hidden");
  });

  el.newDirEnItBtn.addEventListener("click", () => setNewWordDirection("EN_IT"));
  el.newDirItEnBtn.addEventListener("click", () => setNewWordDirection("IT_EN"));

  el.newWordEn.addEventListener("input", () => {
    if (el.newWordEn.value.trim().toLowerCase().startsWith("to ")) {
      el.newWordCat.value = "Verbi e Phrasal Verbs";
    }
  });

  el.addWordForm.addEventListener("submit", (evt) => {
    evt.preventDefault();
    const enVal = el.newWordEn.value.trim();
    const itVal = el.newWordIt.value.trim();
    const catVal = el.newWordCat.value;
    const notesVal = el.newWordNotes.value.trim();

    if (!enVal || !itVal) return;

    const { dayGroup, newTotal } = findSmallestDayGroup();
    const id = state.nextCustomId || 10001;
    state.nextCustomId = id + 1;

    const todayKey = getLocalDateKey();
    const newEntry = {
      id,
      isCustom: true,
      addedDate: todayKey,
      dayGroup,
      catCode: catVal.startsWith("Verbi") ? "B" : catVal.startsWith("Sostantivi") ? "C" : catVal.startsWith("Aggettivi") ? "D" : "A",
      category: catVal,
      direction: newWordDirection,
      prompt: newWordDirection === "EN_IT" ? enVal : itVal,
      answer: newWordDirection === "EN_IT" ? itVal : enVal,
      acceptedEnglish: expandEnglishVariants(enVal),
      notes: notesVal,
      irregular: []
    };

    state.customWords.push(newEntry);
    saveState();

    const dayFull = DAY_LABELS.find((d) => d.day === dayGroup)?.full || `Giorno ${dayGroup}`;
    el.addWordFeedback.textContent = `Aggiunta a ${dayFull} (${newTotal} parole totali) · Sarà attiva da domani!`;
    el.addWordFeedback.classList.remove("hidden");

    el.newWordEn.value = "";
    el.newWordIt.value = "";
    el.newWordCat.value = "Sostantivi";
    el.newWordNotes.value = "";
    renderCustomWordsList();
    render();
  });

  // Settings Modal
  function openSettings() {
    el.modeDefaultBtn.classList.toggle("active", state.directionMode === "default");
    el.modeForceWriteBtn.classList.toggle("active", state.directionMode === "force_it_en");

    const completedDays = [1, 2, 3, 4, 5, 6].filter((d) => {
      const b = state.days[String(d)];
      return b && b.learnedIds.length >= b.sessionTotal && b.sessionTotal > 0;
    }).length;
    const uniqueLearned = new Set();
    [1, 2, 3, 4, 5, 6].forEach((d) => {
      const b = state.days[String(d)];
      if (b) b.learnedIds.forEach((id) => uniqueLearned.add(id));
    });
    const totalActive = getActiveWords().length;
    const pendingTomorrow = (state.customWords || []).filter((w) => !isWordActiveToday(w)).length;
    el.weeklyStatsText.textContent =
      `Giorni completati Lun–Sab: ${completedDays} / 6 · Parole imparate: ${uniqueLearned.size} / ${totalActive}` +
      (pendingTomorrow > 0 ? ` · Nuove da domani: ${pendingTomorrow}` : "");
    el.settingsModal.classList.remove("hidden");
  }

  el.settingsBtn.addEventListener("click", openSettings);
  el.closeSettingsBtn.addEventListener("click", () => el.settingsModal.classList.add("hidden"));
  el.settingsModal.addEventListener("click", (e) => {
    if (e.target === el.settingsModal) el.settingsModal.classList.add("hidden");
  });

  el.modeDefaultBtn.addEventListener("click", () => {
    state.directionMode = "default";
    uiPhase = "QUESTION";
    saveState();
    openSettings();
    render();
  });

  el.modeForceWriteBtn.addEventListener("click", () => {
    state.directionMode = "force_it_en";
    uiPhase = "QUESTION";
    saveState();
    openSettings();
    render();
  });

  el.exportBackupBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `word-learning-backup-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  el.importBackupBtn.addEventListener("click", () => el.importBackupInput.click());
  el.importBackupInput.addEventListener("change", (evt) => {
    const file = evt.target.files && evt.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result || "{}"));
        if (imported && typeof imported === "object" && imported.days) {
          state = { ...loadState(), ...imported };
          uiPhase = "QUESTION";
          saveState();
          openSettings();
          render();
        }
      } catch {
        // Ignore invalid JSON file
      }
      el.importBackupInput.value = "";
    };
    reader.readAsText(file);
  });

  el.resetTodayBtn.addEventListener("click", () => {
    const bucketKey = getActiveBucketKey();
    delete state.days[bucketKey];
    uiPhase = "QUESTION";
    saveState();
    el.settingsModal.classList.add("hidden");
    render();
  });

  el.resetAllBtn.addEventListener("click", () => {
    state.days = {};
    state.stats = {};
    uiPhase = "QUESTION";
    saveState();
    el.settingsModal.classList.add("hidden");
    render();
  });

  // Desktop keyboard shortcuts
  document.addEventListener("keydown", (evt) => {
    const modalOpen = !el.addWordModal.classList.contains("hidden") || !el.settingsModal.classList.contains("hidden");
    if (modalOpen) {
      if (evt.key === "Escape") {
        el.addWordModal.classList.add("hidden");
        el.settingsModal.classList.add("hidden");
      }
      return;
    }

    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") return;

    if (uiPhase === "REVEALED") {
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        el.btnNextCard.click();
      }
      return;
    }

    if (!el.controlsEnIt.classList.contains("hidden")) {
      if (evt.key === "1") el.btnEnKnow.click();
      if (evt.key === "2") el.btnEnDontKnow.click();
    } else if (!el.controlsItEn.classList.contains("hidden")) {
      if (evt.key === "1") {
        evt.preventDefault();
        el.englishInput.focus();
      } else if (evt.key === "2" && !el.btnItHalfKnow.classList.contains("hidden")) {
        el.btnItHalfKnow.click();
      } else if (evt.key === "3" && !el.btnItDontKnow.classList.contains("hidden")) {
        el.btnItDontKnow.click();
      }
    }
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  render();
})();
