(() => {
  "use strict";

  const STORAGE_KEY = "word_learning_state_v1";
  const LEGACY_STORAGE_KEY = "ielts_c1_app_v1";
  const DAY_LABELS = [
    { day: 1, short: "Mon", full: "Monday" },
    { day: 2, short: "Tue", full: "Tuesday" },
    { day: 3, short: "Wed", full: "Wednesday" },
    { day: 4, short: "Thu", full: "Thursday" },
    { day: 5, short: "Fri", full: "Friday" },
    { day: 6, short: "Sat", full: "Saturday" },
    { day: 7, short: "Sun", full: "Sunday" }
  ];

  const BASE_WORDS = Array.isArray(window.IELTS_WORDS) ? window.IELTS_WORDS : [];
  const CATEGORY_ALIASES = {
    "Connectors & Adverbs": "Connectors & Adverbs",
    "Verbs & Phrasal Verbs": "Verbs & Phrasal Verbs",
    "Nouns": "Nouns",
    "Adjectives": "Adjectives",
    "Connettivi e Avverbi": "Connectors & Adverbs",
    "Verbi e Phrasal Verbs": "Verbs & Phrasal Verbs",
    "Sostantivi": "Nouns",
    "Aggettivi": "Adjectives"
  };
  const ALLOWED_CATEGORIES = new Set([
    "Connectors & Adverbs",
    "Verbs & Phrasal Verbs",
    "Nouns",
    "Adjectives"
  ]);
  const VALID_BUCKET_KEYS = new Set(["1", "2", "3", "4", "5", "6", "7_top50", "7_all334"]);
  const MAX_WORD_LEN = 120;
  const MAX_NOTES_LEN = 240;
  const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

  const el = {
    dailyCounter: document.getElementById("dailyCounter"),
    progressFill: document.getElementById("progressFill"),
    dayTabs: document.getElementById("dayTabs"),
    sundayBar: document.getElementById("sundayBar"),
    sundayMode50: document.getElementById("sundayMode50"),
    sundayModeAll: document.getElementById("sundayModeAll"),
    analyticsBtn: document.getElementById("analyticsBtn"),
    addWordBtn: document.getElementById("addWordBtn"),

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

    analyticsModal: document.getElementById("analyticsModal"),
    closeAnalyticsBtn: document.getElementById("closeAnalyticsBtn"),
    analyticsSummary: document.getElementById("analyticsSummary"),
    analyticsDayTabs: document.getElementById("analyticsDayTabs"),
    analyticsDayHeading: document.getElementById("analyticsDayHeading"),
    analyticsWordsList: document.getElementById("analyticsWordsList"),
    clearDayAnalyticsBtn: document.getElementById("clearDayAnalyticsBtn")
  };

  let state = loadState();
  let uiPhase = "QUESTION"; // "QUESTION" | "REVEALED"
  let revealedCardId = null;
  let lastActionUndoableId = null;
  let lastActionWasFirstTry = false;
  let analyticsSelectedDay = state.activeDay;
  let newWordDirection = "EN_IT";
  let wordIndexCache = null;

  function rebuildWordIndex() {
    wordIndexCache = new Map();
    BASE_WORDS.forEach((w) => wordIndexCache.set(w.id, w));
    (state.customWords || []).forEach((w) => wordIndexCache.set(w.id, w));
  }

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
    if (!wordIndexCache) rebuildWordIndex();
    return wordIndexCache.get(id) || null;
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

  function uniqueIntList(arr) {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    for (const v of arr) {
      if (Number.isInteger(v) && v > 0 && !seen.has(v)) {
        seen.add(v);
        out.push(v);
      }
    }
    return out;
  }

  function sanitizeCustomWord(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = Number(raw.id);
    const dayGroup = Number(raw.dayGroup);
    if (!Number.isInteger(id) || id < 10000) return null;
    if (!Number.isInteger(dayGroup) || dayGroup < 1 || dayGroup > 6) return null;

    const direction = raw.direction === "IT_EN" ? "IT_EN" : "EN_IT";
    const category = CATEGORY_ALIASES[raw.category] || "Nouns";
    const prompt = String(raw.prompt || "").trim().slice(0, MAX_WORD_LEN);
    const answer = String(raw.answer || "").trim().slice(0, MAX_WORD_LEN);
    if (!prompt || !answer) return null;

    const enSource = direction === "EN_IT" ? prompt : answer;
    const addedDate = DATE_KEY_RE.test(String(raw.addedDate || "")) ? String(raw.addedDate) : getLocalDateKey();
    const notes = String(raw.notes || "").trim().slice(0, MAX_NOTES_LEN);

    return {
      id,
      isCustom: true,
      addedDate,
      dayGroup,
      catCode: category.startsWith("Verbs") ? "B" : category === "Nouns" ? "C" : category === "Adjectives" ? "D" : "A",
      category,
      direction,
      prompt,
      answer,
      acceptedEnglish: expandEnglishVariants(enSource),
      notes,
      irregular: []
    };
  }

  function syncBucketWithActiveWords(bucketKey, bucket) {
    const activeWords = getActiveWords();
    const activeIdSet = new Set(activeWords.map((w) => w.id));

    if (bucketKey === "7_top50") {
      bucket.queue = uniqueIntList(bucket.queue).filter((id) => activeIdSet.has(id));
      bucket.learnedIds = uniqueIntList(bucket.learnedIds).filter((id) => activeIdSet.has(id));
      bucket.mustTypeIds = uniqueIntList(bucket.mustTypeIds).filter((id) => activeIdSet.has(id));
      bucket.wrongThisSessionIds = uniqueIntList(bucket.wrongThisSessionIds).filter((id) => activeIdSet.has(id));
      bucket.sessionTotal = bucket.queue.length + bucket.learnedIds.length;
      return;
    }

    const expectedIds = bucketKey === "7_all334"
      ? activeWords.map((w) => w.id)
      : activeWords.filter((w) => w.dayGroup === Number(bucketKey)).map((w) => w.id);
    const expectedSet = new Set(expectedIds);

    const learnedSet = new Set();
    bucket.learnedIds = uniqueIntList(bucket.learnedIds).filter((id) => {
      if (!expectedSet.has(id)) return false;
      learnedSet.add(id);
      return true;
    });
    bucket.queue = uniqueIntList(bucket.queue).filter((id) => expectedSet.has(id) && !learnedSet.has(id));
    bucket.mustTypeIds = uniqueIntList(bucket.mustTypeIds).filter((id) => expectedSet.has(id) && !learnedSet.has(id));
    bucket.wrongThisSessionIds = uniqueIntList(bucket.wrongThisSessionIds).filter((id) => expectedSet.has(id));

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
      customWords: [],
      nextCustomId: 10001,
      days: {},
      stats: {},
      dailyAnalytics: {}
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return defaultState;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return defaultState;

      const activeDay = Number.isInteger(parsed.activeDay) && parsed.activeDay >= 1 && parsed.activeDay <= 7
        ? parsed.activeDay
        : getTodayWeekdayNumber();
      const sundayMode = parsed.sundayMode === "all334" ? "all334" : "top50";

      const customWords = [];
      let maxCustomId = 10000;
      if (Array.isArray(parsed.customWords)) {
        for (const item of parsed.customWords) {
          const clean = sanitizeCustomWord(item);
          if (clean) {
            customWords.push(clean);
            if (clean.id > maxCustomId) maxCustomId = clean.id;
          }
        }
      }

      const nextCustomId = Number.isInteger(parsed.nextCustomId) && parsed.nextCustomId > maxCustomId
        ? parsed.nextCustomId
        : maxCustomId + 1;

      const days = {};
      if (parsed.days && typeof parsed.days === "object" && !Array.isArray(parsed.days)) {
        for (const key of Object.keys(parsed.days)) {
          if (!VALID_BUCKET_KEYS.has(key)) continue;
          const b = parsed.days[key];
          if (!b || typeof b !== "object" || Array.isArray(b)) continue;
          const queue = uniqueIntList(b.queue);
          const learnedIds = uniqueIntList(b.learnedIds);
          days[key] = {
            queue,
            learnedIds,
            mustTypeIds: uniqueIntList(b.mustTypeIds),
            wrongThisSessionIds: uniqueIntList(b.wrongThisSessionIds),
            sessionTotal: Number.isInteger(b.sessionTotal) && b.sessionTotal >= 0
              ? b.sessionTotal
              : queue.length + learnedIds.length
          };
        }
      }

      const stats = {};
      if (parsed.stats && typeof parsed.stats === "object" && !Array.isArray(parsed.stats)) {
        for (const key of Object.keys(parsed.stats)) {
          if (!/^\d+$/.test(key)) continue;
          const entry = parsed.stats[key];
          if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
          stats[key] = {
            timesWrong: Number.isInteger(entry.timesWrong) && entry.timesWrong >= 0 ? entry.timesWrong : 0,
            timesLearned: Number.isInteger(entry.timesLearned) && entry.timesLearned >= 0 ? entry.timesLearned : 0
          };
        }
      }

      const dailyAnalytics = {};
      if (parsed.dailyAnalytics && typeof parsed.dailyAnalytics === "object" && !Array.isArray(parsed.dailyAnalytics)) {
        for (const key of Object.keys(parsed.dailyAnalytics)) {
          if (!/^[1-7]$/.test(key)) continue;
          const entry = parsed.dailyAnalytics[key];
          if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
          const seenIds = uniqueIntList(entry.seenIds);
          const seenSet = new Set(seenIds);
          const redIds = uniqueIntList(entry.redIds).filter((id) => seenSet.has(id));
          dailyAnalytics[key] = { seenIds, redIds };
        }
      }

      return { activeDay, sundayMode, customWords, nextCustomId, days, stats, dailyAnalytics };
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
    return {
      direction: word.direction,
      prompt: word.prompt,
      answer: word.answer,
      acceptedEnglish: word.acceptedEnglish
    };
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

  function ensureDayAnalytics(dayNum) {
    const key = String(dayNum);
    if (!state.dailyAnalytics[key]) {
      state.dailyAnalytics[key] = { seenIds: [], redIds: [] };
    }
    return state.dailyAnalytics[key];
  }

  // Logs the outcome only on the very first time a word is seen on that weekday.
  // Returns true if this was the first encounter for that weekday.
  function recordFirstTry(wordId, wasRed) {
    const entry = ensureDayAnalytics(state.activeDay);
    if (entry.seenIds.includes(wordId)) return false;
    entry.seenIds.push(wordId);
    if (wasRed && !entry.redIds.includes(wordId)) {
      entry.redIds.push(wordId);
    }
    return true;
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
    container.replaceChildren();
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
    el.dayTabs.replaceChildren();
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

      const spanShort = document.createElement("span");
      spanShort.textContent = short;
      const spanSub = document.createElement("span");
      spanSub.className = "day-sub";
      spanSub.textContent = isDone ? "✓" : countLabel;
      btn.append(spanShort, spanSub);

      btn.addEventListener("click", () => {
        state.activeDay = day;
        uiPhase = "QUESTION";
        revealedCardId = null;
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
      el.sundayModeAll.textContent = `Full Review (${activeWords.length})`;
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

    if (uiPhase === "QUESTION" && bucket.queue.length === 0) {
      el.flashcardSection.classList.add("hidden");
      el.controlsDock.classList.add("hidden");
      el.completeSection.classList.remove("hidden");

      const dayName = DAY_LABELS.find((d) => d.day === state.activeDay)?.short || "";
      el.completeTitle.textContent = `Day complete (${dayName})!`;
      el.completeSubtitle.textContent = `You've learned all ${totalCount} words scheduled for this session.`;

      const mistakesCount = bucket.wrongThisSessionIds.length;
      el.completeStats.replaceChildren();
      [
        { value: `${learnedCount} / ${totalCount}`, label: "Words learned" },
        { value: String(mistakesCount), label: "Need extra review" }
      ].forEach(({ value, label }) => {
        const box = document.createElement("div");
        box.className = "stat-box";
        const valSpan = document.createElement("span");
        valSpan.className = "stat-value";
        valSpan.textContent = value;
        const lblSpan = document.createElement("span");
        lblSpan.className = "stat-label";
        lblSpan.textContent = label;
        box.append(valSpan, lblSpan);
        el.completeStats.appendChild(box);
      });
      el.repeatHardBtn.classList.toggle("hidden", mistakesCount === 0);
      return;
    }

    const currentId = uiPhase === "REVEALED" && revealedCardId !== null ? revealedCardId : bucket.queue[0];
    const word = getWordById(currentId);
    if (!word) {
      uiPhase = "QUESTION";
      revealedCardId = null;
      return;
    }

    el.completeSection.classList.add("hidden");
    el.flashcardSection.classList.remove("hidden");
    el.controlsDock.classList.remove("hidden");
    const card = getEffectiveCard(word);
    const mustTypeNow = bucket.mustTypeIds.includes(word.id);

    el.cardCategory.textContent = word.category;
    el.promptWord.textContent = card.prompt;

    if (card.direction === "EN_IT") {
      el.directionHint.textContent = "What does it mean?";
      el.mustTypeBanner.classList.add("hidden");
      renderIrregularChips(el.promptIrregularList, word.irregular);
    } else {
      el.directionHint.textContent = "Translate into English";
      el.mustTypeBanner.classList.toggle("hidden", !mustTypeNow);
      el.promptIrregularList.classList.add("hidden");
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

  function showReveal({ tone, tag, answerText, attemptText = "", notesText = "", irregular = [], nextLabel = "Next word →" }) {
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
    el.btnNextCard.textContent = nextLabel;
    el.revealBox.classList.remove("hidden");
  }

  // CASE 2: EN_IT (2 buttons)
  el.btnEnKnow.addEventListener("click", () => {
    if (uiPhase !== "QUESTION") return;
    const bucket = ensureBucket(getActiveBucketKey());
    if (bucket.queue.length === 0) return;
    const id = bucket.queue[0];
    const word = getWordById(id);
    if (!word) return;
    const card = getEffectiveCard(word);

    if (!bucket.learnedIds.includes(id)) {
      bucket.learnedIds.push(id);
    }
    bucket.queue = bucket.queue.filter((x) => x !== id);
    bucket.mustTypeIds = bucket.mustTypeIds.filter((x) => x !== id);
    recordLearned(id);
    lastActionWasFirstTry = recordFirstTry(id, false);

    revealedCardId = id;
    lastActionUndoableId = id;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "success",
      tag: "Learned for today ✓",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      nextLabel: "Next word →"
    });
  });

  el.btnEnDontKnow.addEventListener("click", () => {
    if (uiPhase !== "QUESTION") return;
    const bucket = ensureBucket(getActiveBucketKey());
    if (bucket.queue.length === 0) return;
    const id = bucket.queue[0];
    const word = getWordById(id);
    if (!word) return;
    const card = getEffectiveCard(word);

    recordFirstTry(id, true);
    recordMistake(id, bucket);
    requeueFrontCard(bucket);
    revealedCardId = id;
    lastActionUndoableId = null;
    lastActionWasFirstTry = false;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "danger",
      tag: "Review again today",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      nextLabel: "Got it, ask me again later →"
    });
  });

  el.btnUndoKnow.addEventListener("click", () => {
    const bucket = ensureBucket(getActiveBucketKey());
    const id = lastActionUndoableId;
    if (id === null) return;

    bucket.learnedIds = bucket.learnedIds.filter((x) => x !== id);
    if (lastActionWasFirstTry) {
      const entry = ensureDayAnalytics(state.activeDay);
      if (!entry.redIds.includes(id)) {
        entry.redIds.push(id);
      }
    }
    recordMistake(id, bucket);
    bucket.queue = bucket.queue.filter((x) => x !== id);
    bucket.queue.unshift(id);
    requeueFrontCard(bucket);
    revealedCardId = null;
    lastActionUndoableId = null;
    lastActionWasFirstTry = false;
    uiPhase = "QUESTION";
    saveState();
    render();
  });

  // CASE 1: IT_EN (3 options)
  el.typeForm.addEventListener("submit", (evt) => {
    evt.preventDefault();
    if (uiPhase !== "QUESTION") return;
    const typed = normalizeText(el.englishInput.value);
    if (!typed) {
      el.englishInput.focus();
      return;
    }

    const bucket = ensureBucket(getActiveBucketKey());
    if (bucket.queue.length === 0) return;
    const id = bucket.queue[0];
    const word = getWordById(id);
    if (!word) return;
    const card = getEffectiveCard(word);

    if (card.acceptedEnglish.includes(typed)) {
      if (!bucket.learnedIds.includes(id)) {
        bucket.learnedIds.push(id);
      }
      bucket.queue = bucket.queue.filter((x) => x !== id);
      bucket.mustTypeIds = bucket.mustTypeIds.filter((x) => x !== id);
      recordLearned(id);
      recordFirstTry(id, false);
      revealedCardId = id;
      lastActionUndoableId = null;
      lastActionWasFirstTry = false;
      uiPhase = "REVEALED";
      saveState();
      render();
      showReveal({
        tone: "success",
        tag: "Correct! Learned for today ✓",
        answerText: card.answer,
        notesText: word.notes,
        irregular: word.irregular,
        nextLabel: "Next word →"
      });
    } else {
      if (!bucket.mustTypeIds.includes(id)) {
        bucket.mustTypeIds.push(id);
      }
      recordFirstTry(id, true);
      recordMistake(id, bucket);
      requeueFrontCard(bucket);
      revealedCardId = id;
      lastActionUndoableId = null;
      lastActionWasFirstTry = false;
      uiPhase = "REVEALED";
      saveState();
      render();
      showReveal({
        tone: "danger",
        tag: "Not quite — you'll see it again today",
        answerText: `Correct: ${card.answer}`,
        attemptText: `You wrote: "${el.englishInput.value.trim()}"`,
        notesText: word.notes,
        irregular: word.irregular,
        nextLabel: "Got it, I'll try again later →"
      });
    }
  });

  el.btnItHalfKnow.addEventListener("click", () => {
    if (uiPhase !== "QUESTION") return;
    const bucket = ensureBucket(getActiveBucketKey());
    if (bucket.queue.length === 0) return;
    const id = bucket.queue[0];
    const word = getWordById(id);
    if (!word) return;
    const card = getEffectiveCard(word);

    if (!bucket.mustTypeIds.includes(id)) {
      bucket.mustTypeIds.push(id);
    }
    recordFirstTry(id, false);
    requeueFrontCard(bucket);
    revealedCardId = id;
    lastActionUndoableId = null;
    lastActionWasFirstTry = false;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "warning",
      tag: "Half-learned — you'll have to type it later",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      nextLabel: "Memorised, I'll type it later →"
    });
  });

  el.btnItDontKnow.addEventListener("click", () => {
    if (uiPhase !== "QUESTION") return;
    const bucket = ensureBucket(getActiveBucketKey());
    if (bucket.queue.length === 0) return;
    const id = bucket.queue[0];
    const word = getWordById(id);
    if (!word) return;
    const card = getEffectiveCard(word);

    recordFirstTry(id, true);
    recordMistake(id, bucket);
    requeueFrontCard(bucket);
    revealedCardId = id;
    lastActionUndoableId = null;
    lastActionWasFirstTry = false;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "danger",
      tag: "To learn today",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      nextLabel: "Got it, ask me again later →"
    });
  });

  el.btnItStillForgot.addEventListener("click", () => {
    if (uiPhase !== "QUESTION") return;
    const bucket = ensureBucket(getActiveBucketKey());
    if (bucket.queue.length === 0) return;
    const id = bucket.queue[0];
    const word = getWordById(id);
    if (!word) return;
    const card = getEffectiveCard(word);

    recordFirstTry(id, true);
    recordMistake(id, bucket);
    requeueFrontCard(bucket);
    revealedCardId = id;
    lastActionUndoableId = null;
    lastActionWasFirstTry = false;
    uiPhase = "REVEALED";
    saveState();
    render();
    showReveal({
      tone: "warning",
      tag: "Check the spelling — you'll need to type it",
      answerText: card.answer,
      notesText: word.notes,
      irregular: word.irregular,
      nextLabel: "Okay, I'll try again later →"
    });
  });

  el.btnNextCard.addEventListener("click", () => {
    revealedCardId = null;
    lastActionUndoableId = null;
    lastActionWasFirstTry = false;
    uiPhase = "QUESTION";
    render();
  });

  // Sunday switches
  el.sundayMode50.addEventListener("click", () => {
    state.sundayMode = "top50";
    uiPhase = "QUESTION";
    revealedCardId = null;
    lastActionUndoableId = null;
    saveState();
    render();
  });

  el.sundayModeAll.addEventListener("click", () => {
    state.sundayMode = "all334";
    uiPhase = "QUESTION";
    revealedCardId = null;
    lastActionUndoableId = null;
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
    revealedCardId = null;
    lastActionUndoableId = null;
    saveState();
    render();
  });

  el.resetDayCompleteBtn.addEventListener("click", () => {
    const bucketKey = getActiveBucketKey();
    delete state.days[bucketKey];
    uiPhase = "QUESTION";
    revealedCardId = null;
    lastActionUndoableId = null;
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
    el.customWordsList.replaceChildren();

    if (custom.length === 0) {
      const p = document.createElement("p");
      p.className = "custom-word-empty";
      p.textContent = "You haven't added any new words yet.";
      el.customWordsList.appendChild(p);
      return;
    }

    const todayKey = getLocalDateKey();
    custom.forEach((w) => {
      const row = document.createElement("div");
      row.className = "custom-word-item";
      const dayShort = DAY_LABELS.find((d) => d.day === w.dayGroup)?.short || "";
      const activeText = isWordActiveToday(w, todayKey) ? "Active" : "Active tomorrow";
      const pairText = `${w.prompt} → ${w.answer}`;

      const infoDiv = document.createElement("div");
      infoDiv.className = "custom-word-info";

      const titleSpan = document.createElement("span");
      titleSpan.className = "custom-word-title";
      titleSpan.textContent = pairText;

      const metaSpan = document.createElement("span");
      metaSpan.className = "custom-word-meta";
      metaSpan.textContent = `${dayShort} · ${w.category} · ${activeText}`;

      infoDiv.append(titleSpan, metaSpan);

      const delBtn = document.createElement("button");
      delBtn.className = "delete-custom-btn";
      delBtn.type = "button";
      delBtn.title = "Delete word";
      delBtn.setAttribute("aria-label", "Delete word");
      delBtn.textContent = "🗑️";
      delBtn.addEventListener("click", () => {
        deleteCustomWord(w.id);
      });

      row.append(infoDiv, delBtn);
      el.customWordsList.appendChild(row);
    });
  }

  function deleteCustomWord(wordId) {
    state.customWords = (state.customWords || []).filter((w) => w.id !== wordId);
    if (revealedCardId === wordId) {
      revealedCardId = null;
      lastActionUndoableId = null;
      lastActionWasFirstTry = false;
      uiPhase = "QUESTION";
    }
    Object.keys(state.dailyAnalytics || {}).forEach((k) => {
      const a = state.dailyAnalytics[k];
      if (!a) return;
      a.seenIds = a.seenIds.filter((id) => id !== wordId);
      a.redIds = a.redIds.filter((id) => id !== wordId);
    });
    rebuildWordIndex();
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
      el.newWordCat.value = "Verbs & Phrasal Verbs";
    }
  });

  el.addWordForm.addEventListener("submit", (evt) => {
    evt.preventDefault();
    const enVal = el.newWordEn.value.trim().slice(0, MAX_WORD_LEN);
    const itVal = el.newWordIt.value.trim().slice(0, MAX_WORD_LEN);
    const catVal = ALLOWED_CATEGORIES.has(el.newWordCat.value) ? el.newWordCat.value : "Nouns";
    const notesVal = el.newWordNotes.value.trim().slice(0, MAX_NOTES_LEN);
    const safeDir = newWordDirection === "IT_EN" ? "IT_EN" : "EN_IT";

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
      catCode: catVal.startsWith("Verbs") ? "B" : catVal === "Nouns" ? "C" : catVal === "Adjectives" ? "D" : "A",
      category: catVal,
      direction: safeDir,
      prompt: safeDir === "EN_IT" ? enVal : itVal,
      answer: safeDir === "EN_IT" ? itVal : enVal,
      acceptedEnglish: expandEnglishVariants(enVal),
      notes: notesVal,
      irregular: []
    };

    state.customWords.push(newEntry);
    rebuildWordIndex();
    saveState();

    const dayFull = DAY_LABELS.find((d) => d.day === dayGroup)?.full || `Day ${dayGroup}`;
    el.addWordFeedback.textContent = `Added to ${dayFull} (${newTotal} words total) · Active from tomorrow!`;
    el.addWordFeedback.classList.remove("hidden");

    el.newWordEn.value = "";
    el.newWordIt.value = "";
    el.newWordCat.value = "Nouns";
    el.newWordNotes.value = "";
    renderCustomWordsList();
    render();
  });

  // Weekly Analytics Modal (📊)
  function renderAnalyticsModal() {
    let totalSeen = 0;
    let totalRed = 0;
    DAY_LABELS.forEach(({ day }) => {
      const entry = state.dailyAnalytics[String(day)];
      if (entry) {
        totalSeen += entry.seenIds.length;
        totalRed += entry.redIds.length;
      }
    });

    const accuracy = totalSeen > 0
      ? `${Math.round(((totalSeen - totalRed) / totalSeen) * 100)}%`
      : "—";

    el.analyticsSummary.replaceChildren();
    [
      { value: String(totalRed), label: "First-try misses" },
      { value: accuracy, label: "First-try accuracy" }
    ].forEach(({ value, label }) => {
      const box = document.createElement("div");
      box.className = "stat-box";
      const valSpan = document.createElement("span");
      valSpan.className = "stat-value";
      valSpan.textContent = value;
      const lblSpan = document.createElement("span");
      lblSpan.className = "stat-label";
      lblSpan.textContent = label;
      box.append(valSpan, lblSpan);
      el.analyticsSummary.appendChild(box);
    });

    el.analyticsDayTabs.replaceChildren();
    DAY_LABELS.forEach(({ day, short }) => {
      const entry = state.dailyAnalytics[String(day)];
      const redCount = entry ? entry.redIds.length : 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "analytics-day-tab";
      if (day === analyticsSelectedDay) btn.classList.add("active");
      if (redCount > 0) btn.classList.add("has-misses");

      const spanShort = document.createElement("span");
      spanShort.textContent = short;
      const spanSub = document.createElement("span");
      spanSub.className = "day-sub";
      spanSub.textContent = String(redCount);
      btn.append(spanShort, spanSub);

      btn.addEventListener("click", () => {
        analyticsSelectedDay = day;
        renderAnalyticsModal();
      });
      el.analyticsDayTabs.appendChild(btn);
    });

    const dayMeta = DAY_LABELS.find((d) => d.day === analyticsSelectedDay);
    const dayEntry = state.dailyAnalytics[String(analyticsSelectedDay)] || { seenIds: [], redIds: [] };
    const redWords = dayEntry.redIds.map((id) => getWordById(id)).filter(Boolean);

    el.analyticsDayHeading.textContent = `${dayMeta ? dayMeta.full : "Day"} · ${redWords.length} first-try ${redWords.length === 1 ? "miss" : "misses"}`;
    el.clearDayAnalyticsBtn.classList.toggle("hidden", dayEntry.seenIds.length === 0 && dayEntry.redIds.length === 0);

    el.analyticsWordsList.replaceChildren();
    if (redWords.length === 0) {
      const p = document.createElement("p");
      p.className = "custom-word-empty";
      p.textContent = `No first-try misses recorded for ${dayMeta ? dayMeta.full : "this day"} yet.`;
      el.analyticsWordsList.appendChild(p);
      return;
    }

    redWords.forEach((w) => {
      const row = document.createElement("div");
      row.className = "analytics-word-item";
      const infoDiv = document.createElement("div");
      infoDiv.className = "custom-word-info";

      const titleSpan = document.createElement("span");
      titleSpan.className = "custom-word-title";
      titleSpan.textContent = `${w.prompt} → ${w.answer}`;

      const metaSpan = document.createElement("span");
      metaSpan.className = "custom-word-meta";
      metaSpan.textContent = w.category;

      infoDiv.append(titleSpan, metaSpan);
      row.appendChild(infoDiv);
      el.analyticsWordsList.appendChild(row);
    });
  }

  function openAnalyticsModal() {
    analyticsSelectedDay = state.activeDay;
    renderAnalyticsModal();
    el.analyticsModal.classList.remove("hidden");
  }

  el.analyticsBtn.addEventListener("click", openAnalyticsModal);
  el.closeAnalyticsBtn.addEventListener("click", () => el.analyticsModal.classList.add("hidden"));
  el.analyticsModal.addEventListener("click", (e) => {
    if (e.target === el.analyticsModal) el.analyticsModal.classList.add("hidden");
  });
  el.clearDayAnalyticsBtn.addEventListener("click", () => {
    delete state.dailyAnalytics[String(analyticsSelectedDay)];
    saveState();
    renderAnalyticsModal();
  });

  // Desktop keyboard shortcuts
  document.addEventListener("keydown", (evt) => {
    const modalOpen =
      !el.addWordModal.classList.contains("hidden") ||
      !el.analyticsModal.classList.contains("hidden");
    if (modalOpen) {
      if (evt.key === "Escape") {
        el.addWordModal.classList.add("hidden");
        el.analyticsModal.classList.add("hidden");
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
