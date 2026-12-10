(() => {
  "use strict";

  const DATA = window.ITE302C_DATA;
  if (!DATA) {
    document.body.innerHTML = "<h2 style='padding:2rem;color:#dc2626'>Không tải được quiz_data.js. Hãy chắc chắn quiz_data.js nằm cùng thư mục với index.html.</h2>";
    return;
  }

  const STORAGE_KEY = "ite302c_quiz_progress_v1";
  const SESSIONS_KEY = "ite302c_sessions_v2";
  const FC_DECKS_KEY = "ite302c_fc_decks_v1";
  const THEME_KEY = "ite302c_eos_theme_v2";
  const VI_CACHE_KEY = "ite302c_vi_cache_v1";
  const VI_AUTO_KEY = "ite302c_vi_auto_v1";
  const SHELF_KEY = "ite302c_exam_shelf_v1";

  const TRANSLATE_SVG = `<svg class="ui-svg-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg>`;
  const EXPAND_SVG = `<svg class="ui-svg-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
  const COLLAPSE_SVG = `<svg class="ui-svg-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;

  const TOPIC_VI = {
    "AI Bias, Fairness & Predictive Models": "Thiên vị AI, Công bằng & Mô hình dự đoán",
    "Privacy, Data Protection & Security": "Quyền riêng tư, Bảo vệ dữ liệu & An ninh",
    "Governance, Culture & Leadership": "Quản trị, Văn hóa & Lãnh đạo đạo đức",
    "Ethical Frameworks & Principles": "Khung đạo đức & Nguyên lý triết học",
    "Communication, Media & Stakeholders": "Truyền thông, Khủng hoảng & Bên liên quan",
    "Data Science Fundamentals & Analytics": "Nền tảng Khoa học dữ liệu & Phân tích",
    "Risk Management & Impact Assessment": "Quản trị rủi ro & Đánh giá tác động (BIA/AIA)",
  };

  // Fast O(1) lookups for both canonical unique questions (Q001..) and exam instances (ITE302c_...)
  const uniqueMap = new Map(DATA.unique_questions.map(q => [q.cid, q]));
  const allById = new Map();
  DATA.unique_questions.forEach(q => allById.set(q.id, q));
  DATA.exam_questions.forEach(q => allById.set(q.id, q));

  const $ = (id) => document.getElementById(id);

  const views = {
    home: $("view-home"),
    quiz: $("view-quiz"),
    flashcard: $("view-flashcard"),
    learn: $("view-learn"),
    result: $("view-result"),
    bank: $("view-bank"),
    history: $("view-history"),
  };

  // ==================== PERSISTENT PROGRESS ====================
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          mastered: p.mastered || {},
          mistakes: p.mistakes || {},
          bookmarks: p.bookmarks || {},
          examBest: p.examBest || {},
          history: p.history || [],
        };
      }
    } catch (e) {}
    return { mastered: {}, mistakes: {}, bookmarks: {}, examBest: {}, history: [] };
  }

  let progress = loadProgress();
  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) {}
  }

  // ==================== EN -> VI TRANSLATION API + PERSISTENT CACHE ====================
  function loadViCache() {
    try {
      const raw = localStorage.getItem(VI_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (e) {}
    return {};
  }

  let viCache = loadViCache();
  let viAutoTranslate = localStorage.getItem(VI_AUTO_KEY) === "1";
  const viPending = new Map();
  const viErrors = new Set();
  const viCardOpen = new Set();

  function saveViCache() {
    try {
      localStorage.setItem(VI_CACHE_KEY, JSON.stringify(viCache));
    } catch (e) {
      // If localStorage is full, prune oldest half of cached entries and retry once
      try {
        const keys = Object.keys(viCache);
        keys.slice(0, Math.floor(keys.length / 2)).forEach(k => delete viCache[k]);
        localStorage.setItem(VI_CACHE_KEY, JSON.stringify(viCache));
      } catch (e2) {}
    }
  }

  function cleanForTranslate(s) {
    return String(s ?? "").replace(/\s*\r?\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
  }

  function viKeyOf(q) {
    return q.cid || q.id;
  }

  function getCachedVi(q) {
    const entry = viCache[viKeyOf(q)];
    if (!entry || !entry.q || !entry.opts) return null;
    for (const rawOpt of Object.values(q.options)) {
      const clean = cleanForTranslate(rawOpt);
      if (!entry.opts[clean]) return null;
    }
    return entry;
  }

  function getOptVi(entry, rawOpt) {
    if (!entry || !entry.opts) return "";
    return entry.opts[cleanForTranslate(rawOpt)] || "";
  }

  async function fetchGtxTranslate(text) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`GTX HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error("Invalid GTX payload");
      const out = data[0].map(seg => (seg && seg[0] ? seg[0] : "")).join("").trim();
      if (!out) throw new Error("Empty GTX output");
      return out;
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchMyMemoryTranslate(text) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const url = `https://api.mymemory.translated.net/get?langpair=en|vi&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
      const data = await res.json();
      const out = data?.responseData?.translatedText;
      if (!out || Number(data?.responseStatus) !== 200) throw new Error("Invalid MyMemory payload");
      return String(out).trim();
    } finally {
      clearTimeout(timer);
    }
  }

  async function translateSingleText(text) {
    if (!text) return "";
    try {
      return await fetchGtxTranslate(text);
    } catch (e) {
      return await fetchMyMemoryTranslate(text);
    }
  }

  function translateQuestionVi(q) {
    const key = viKeyOf(q);
    const cached = getCachedVi(q);
    if (cached) return Promise.resolve(cached);
    if (viPending.has(key)) return viPending.get(key);

    viErrors.delete(key);
    const qClean = cleanForTranslate(q.question);
    const uniqueOpts = [];
    const seen = new Set();
    Object.values(q.options).forEach(raw => {
      const c = cleanForTranslate(raw);
      if (c && !seen.has(c)) { seen.add(c); uniqueOpts.push(c); }
    });
    const items = [qClean, ...uniqueOpts];

    const promise = (async () => {
      let translated = null;
      // Fast path: single batched Google GTX call using double-newline separator
      try {
        const joined = await fetchGtxTranslate(items.join("\n\n"));
        const parts = joined.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
        if (parts.length === items.length) translated = parts;
      } catch (e) {}

      // Fallback: per-item GTX -> MyMemory
      if (!translated) {
        translated = await Promise.all(items.map(translateSingleText));
      }

      const prevOpts = (viCache[key] && viCache[key].opts) ? { ...viCache[key].opts } : {};
      uniqueOpts.forEach((orig, idx) => {
        prevOpts[orig] = translated[idx + 1] || orig;
      });
      const entry = { q: translated[0] || qClean, opts: prevOpts };
      viCache[key] = entry;
      saveViCache();
      return entry;
    })()
      .catch(err => {
        viErrors.add(key);
        throw err;
      })
      .finally(() => {
        viPending.delete(key);
      });

    viPending.set(key, promise);
    return promise;
  }

  let prefetchTimer = null;
  function prefetchViQuestion(q) {
    if (!viAutoTranslate || !q || getCachedVi(q) || viPending.has(viKeyOf(q))) return;
    clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(() => {
      if (viAutoTranslate && !getCachedVi(q)) {
        translateQuestionVi(q).catch(() => {});
      }
    }, 260);
  }

  function setTranslateBtnState(btn, { active = false, loading = false } = {}) {
    if (!btn) return;
    btn.classList.toggle("active", active);
    const label = loading ? "Đang dịch..." : active ? "Đã dịch VI" : "Dịch VI";
    btn.innerHTML = `${TRANSLATE_SVG}<span>${label}</span>`;
  }

  function toggleAutoTranslateVi() {
    viAutoTranslate = !viAutoTranslate;
    try { localStorage.setItem(VI_AUTO_KEY, viAutoTranslate ? "1" : "0"); } catch (e) {}
    const v = activeViewName();
    if (v === "quiz" && session) renderCurrentQuestion({ skipSync: true });
    else if (v === "flashcard" && fc) renderFlashcard({ skipSync: true });
    else if (v === "learn" && learn) renderLearnQuestion({ skipSync: true });
  }

  // ==================== RUNTIME STATES ====================
  let session = null;     // EOS Exam / Practice session
  let fc = null;          // 3D Flashcard session
  let learn = null;       // Smart Learn adaptive session
  let fcFrontMode = "image"; // Default "image" (Ảnh gốc), or "text" (Chữ để copy)
  let bankState = { page: 1, perPage: 25, revealed: {}, search: "", topic: "all", choose: "all", hideAnswers: false };
  let cmdState = { open: false, unlockedInExam: false, results: [], selectedIdx: 0 };
  let isApplyingRoute = false;
  let mobileDrawerOpen = false;
  const MOBILE_MQ = window.matchMedia("(max-width: 960px)");
  const MOBILE_CONTEXT_MAP = {
    flashcard: { elId: "fcToolbar",       hostId: "fcToolbarHost",    title: "Flashcard" },
    learn:     { elId: "learnToolbar",    hostId: "learnToolbarHost", title: "Learn" },
    bank:      { elId: "bankFilterGroup", hostId: "bankFilterHost",   title: "Bộ lọc" },
    quiz:      { elId: "eosPaletteBox",   hostId: "eosPaletteHost",   title: "Bảng câu hỏi" },
  };
  function uiIcon(name, size = "sm") {
    return `<img class="ui-ic ui-ic-${size}" src="icons/ui/${name}.png?v=2" alt="" />`;
  }

  // ==================== SESSION PERSISTENCE (F5-PROOF) ====================
  function serializeQuiz() {
    if (!session || session.finished) return null;
    const ansObj = {};
    Object.entries(session.answers).forEach(([k, set]) => {
      if (set && set.size > 0) ansObj[k] = Array.from(set).sort();
    });
    return {
      title: session.title,
      code: session.code || "",
      mode: session.mode,
      examSlug: session.examSlug || null,
      questions: session.questions.map(q => ({
        id: q.id,
        options: q.options,
        answer: q.answer,
      })),
      index: session.index,
      answers: ansObj,
      checked: session.checked,
      flags: session.flags,
      startedAt: session.startedAt,
      timeLeftSec: session.timeLeftSec,
      durationMin: session.durationMin || 0,
    };
  }

  function deserializeQuiz(raw) {
    if (!raw || !Array.isArray(raw.questions) || !raw.questions.length) return null;
    const questions = [];
    for (const item of raw.questions) {
      const base = allById.get(item.id);
      if (!base) return null;
      questions.push({ ...base, options: item.options || base.options, answer: item.answer || base.answer });
    }
    const answers = {};
    Object.entries(raw.answers || {}).forEach(([k, arr]) => {
      if (Array.isArray(arr) && arr.length) answers[Number(k)] = new Set(arr);
    });
    return {
      title: raw.title,
      code: raw.code || "",
      mode: raw.mode || "practice",
      examSlug: raw.examSlug || null,
      questions,
      index: Math.max(0, Math.min(raw.index || 0, questions.length - 1)),
      answers,
      checked: raw.checked || {},
      flags: raw.flags || {},
      startedAt: raw.startedAt || Date.now(),
      timeLeftSec: typeof raw.timeLeftSec === "number" ? raw.timeLeftSec : (raw.durationMin || 0) * 60,
      durationMin: raw.durationMin || 0,
      timerId: null,
      finished: false,
    };
  }

  function serializeFc() {
    if (!fc) return null;
    return {
      sourceKey: fc.sourceKey,
      allIds: fc.allCards.map(q => q.id),
      queueIds: fc.queue.map(q => q.id),
      idx: fc.idx,
      flipped: fc.flipped,
      knownCount: fc.knownCount,
      reviewCount: fc.reviewCount,
    };
  }

  function deserializeFc(raw) {
    if (!raw || !Array.isArray(raw.allIds)) return null;
    const allCards = raw.allIds.map(id => allById.get(id)).filter(Boolean);
    const queue = (raw.queueIds || []).map(id => allById.get(id)).filter(Boolean);
    if (!allCards.length) return null;
    return {
      sourceKey: raw.sourceKey || "all",
      allCards,
      queue,
      idx: Math.max(0, Math.min(raw.idx || 0, Math.max(0, queue.length - 1))),
      flipped: !!raw.flipped,
      knownCount: raw.knownCount || 0,
      reviewCount: raw.reviewCount || 0,
    };
  }

  // Per-deck persistent Flashcard progress map (saved independently per exam / topic / filter)
  function loadFcDeckSaves() {
    try {
      const raw = localStorage.getItem(FC_DECKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (e) {}
    return {};
  }

  let fcDeckSaves = loadFcDeckSaves();

  function saveFcDeckSaves() {
    try { localStorage.setItem(FC_DECKS_KEY, JSON.stringify(fcDeckSaves)); } catch (e) {}
  }

  function hasFcProgress(deck) {
    return !!(
      deck &&
      Array.isArray(deck.allCards) &&
      deck.allCards.length > 0 &&
      Array.isArray(deck.queue) &&
      deck.queue.length > 0 &&
      (deck.idx > 0 || deck.knownCount > 0 || deck.reviewCount > 0)
    );
  }

  function syncCurrentFcToDeckSaves() {
    if (!fc || !fc.sourceKey) return;
    if (fc.queue.length === 0) {
      if (fcDeckSaves[fc.sourceKey]) {
        delete fcDeckSaves[fc.sourceKey];
        saveFcDeckSaves();
      }
      return;
    }
    if (hasFcProgress(fc)) {
      const snap = serializeFc();
      if (snap) {
        snap.updatedAt = Date.now();
        fcDeckSaves[fc.sourceKey] = snap;
        saveFcDeckSaves();
      }
    }
  }

  function getSavedFcDeck(sourceKey) {
    if (!sourceKey) return null;
    if (fc && fc.sourceKey === sourceKey && hasFcProgress(fc)) return fc;
    const raw = fcDeckSaves[sourceKey];
    if (!raw) return null;
    const dec = deserializeFc(raw);
    return hasFcProgress(dec) ? dec : null;
  }

  function clearSavedFcDeck(sourceKey) {
    if (!sourceKey) return;
    if (fcDeckSaves[sourceKey]) {
      delete fcDeckSaves[sourceKey];
      saveFcDeckSaves();
    }
  }

  function getFcSourceLabel(sourceKey) {
    const sel = $("fcSourceSelect");
    if (sel) {
      const opt = sel.querySelector(`option[value="${CSS.escape(sourceKey)}"]`);
      if (opt) return opt.textContent;
    }
    if (sourceKey && sourceKey.startsWith("exam:")) {
      const slug = sourceKey.slice(5);
      const ex = DATA.exams.find(e => e.slug === slug);
      if (ex) return ex.title;
    }
    if (sourceKey && sourceKey.startsWith("topic:")) {
      const t = sourceKey.slice(6);
      return TOPIC_VI[t] || t;
    }
    return "Flashcard";
  }

  let fcResumePending = null;
  function closeFcResumeModal({ cancelled = false } = {}) {
    const cb = fcResumePending;
    fcResumePending = null;
    $("fcResumeModal").style.display = "none";
    if (cancelled && cb && cb.onCancel) cb.onCancel();
  }

  function openFlashcardDeck(sourceKey, { switchView = true, prevSourceKey = null, forceFresh = false } = {}) {
    syncCurrentFcToDeckSaves();
    const key = sourceKey || "all";

    const applyFresh = () => {
      clearSavedFcDeck(key);
      if (examFolio) examFolio.setFullscreen(false);
      initFlashcardDeck(key, null, { skipSync: switchView });
      if (switchView) showView("flashcard");
    };

    const applyContinue = (savedDeck) => {
      if (examFolio) examFolio.setFullscreen(false);
      fc = {
        sourceKey: savedDeck.sourceKey || key,
        allCards: savedDeck.allCards.slice(),
        queue: savedDeck.queue.slice(),
        idx: Math.max(0, Math.min(savedDeck.idx || 0, Math.max(0, savedDeck.queue.length - 1))),
        flipped: !!savedDeck.flipped,
        knownCount: savedDeck.knownCount || 0,
        reviewCount: savedDeck.reviewCount || 0,
      };
      if ($("fcSourceSelect").querySelector(`option[value="${CSS.escape(key)}"]`)) {
        $("fcSourceSelect").value = key;
      }
      if (switchView) {
        showView("flashcard");
      } else {
        renderFlashcard();
      }
    };

    if (forceFresh) {
      applyFresh();
      return;
    }

    const savedDeck = getSavedFcDeck(key);
    if (!savedDeck) {
      applyFresh();
      return;
    }

    const total = savedDeck.allCards.length;
    const rem = savedDeck.queue.length;
    const curPos = Math.min(savedDeck.idx + 1, rem);
    const pct = Math.round((savedDeck.knownCount / Math.max(1, total)) * 100);
    const label = getFcSourceLabel(key);

    $("fcResumeSummary").innerHTML = `
      <div>Đề / bộ thẻ: <strong>${escHtml(label)}</strong></div>
      <div class="fc-progress-bar" style="margin:0.65rem 0 0.55rem;">
        <div class="fc-progress-fill" style="width:${pct}%"></div>
      </div>
      <div style="color:var(--text-muted); font-size:0.86rem;">
        • Đang dừng ở: <strong style="color:var(--text);">Thẻ ${curPos} / ${rem}</strong> (tổng ${total} thẻ)<br/>
        • Đã nhớ: <strong style="color:var(--ok);">${savedDeck.knownCount}/${total} (${pct}%)</strong> · Ôn lại: <strong style="color:var(--text);">${savedDeck.reviewCount}</strong>
      </div>
    `;

    fcResumePending = {
      onContinue: () => applyContinue(savedDeck),
      onRestart: applyFresh,
      onCancel: () => {
        if (!switchView && prevSourceKey && $("fcSourceSelect").querySelector(`option[value="${CSS.escape(prevSourceKey)}"]`)) {
          $("fcSourceSelect").value = prevSourceKey;
        }
      },
    };
    $("fcResumeModal").style.display = "flex";
  }

  function enterFlashcardTab() {
    if (activeViewName() === "flashcard") return;
    const key = (fc && fc.sourceKey) ? fc.sourceKey : "all";
    openFlashcardDeck(key, { switchView: true });
  }

  function serializeLearn() {
    if (!learn) return null;
    return {
      sourceKey: learn.sourceKey || "all",
      label: learn.label,
      chunkSize: learn.chunkSize,
      roundNum: learn.roundNum,
      poolOffset: learn.poolOffset,
      poolIds: learn.pool.map(q => q.id),
      roundItems: learn.roundItems.map(it => ({ id: it.q.id, streak: it.streak, missedCount: it.missedCount })),
      queue: learn.queue,
      selected: Array.from(learn.selected || []),
      checked: learn.checked,
      lastResult: learn.lastResult,
      roundMistakes: learn.roundMistakes,
    };
  }

  function deserializeLearn(raw) {
    if (!raw || !Array.isArray(raw.poolIds) || !raw.poolIds.length) return null;
    const pool = raw.poolIds.map(id => allById.get(id)).filter(Boolean);
    const roundItems = (raw.roundItems || []).map(it => {
      const q = allById.get(it.id);
      return q ? { q, streak: it.streak || 0, missedCount: it.missedCount || 0 } : null;
    }).filter(Boolean);
    if (!pool.length) return null;
    const validQueue = (raw.queue || []).filter(idx => idx >= 0 && idx < roundItems.length);
    return {
      sourceKey: raw.sourceKey || "all",
      label: raw.label || "Learn thông minh",
      pool,
      chunkSize: raw.chunkSize || 20,
      roundNum: raw.roundNum || 1,
      poolOffset: raw.poolOffset || 0,
      roundItems,
      queue: validQueue,
      selected: new Set(raw.selected || []),
      checked: !!raw.checked,
      lastResult: raw.lastResult || null,
      roundMistakes: raw.roundMistakes || 0,
    };
  }

  const IS_FILE_PROTO = window.location.protocol === "file:";
  const APP_BASE = typeof window.__APP_BASE__ === "string"
    ? window.__APP_BASE__
    : (IS_FILE_PROTO ? "" : "/");

  function getCurrentRouteString() {
    if (window.location.hash && window.location.hash.startsWith("#/")) {
      return window.location.hash.replace(/^#\/?/, "");
    }
    if (IS_FILE_PROTO) {
      const p = new URLSearchParams(window.location.search);
      const v = p.get("v") || "";
      p.delete("v");
      const qs = p.toString();
      return v ? `${v}${qs ? "?" + qs : ""}` : "";
    }
    let sub = window.location.pathname;
    if (APP_BASE && sub.startsWith(APP_BASE)) sub = sub.slice(APP_BASE.length);
    sub = sub.replace(/^\/+|\/+$/g, "");
    if (sub === "index.html") sub = "";
    const search = window.location.search || "";
    return sub || search ? `${sub}${search}` : "";
  }

  function buildCurrentRoute() {
    const v = activeViewName();
    if (v === "quiz" && session && !session.finished) {
      const p = new URLSearchParams();
      p.set("mode", session.mode);
      if (session.examSlug) p.set("slug", session.examSlug);
      p.set("q", String(session.index + 1));
      return `quiz?${p.toString()}`;
    }
    if (v === "flashcard" && fc) {
      const p = new URLSearchParams();
      if (fc.sourceKey && fc.sourceKey !== "all") p.set("src", fc.sourceKey);
      const cardId = fc.queue[fc.idx]?.id || "";
      if (cardId) p.set("card", cardId);
      const qs = p.toString();
      return `flashcard${qs ? "?" + qs : ""}`;
    }
    if (v === "learn" && learn) {
      const p = new URLSearchParams();
      if (learn.sourceKey && learn.sourceKey !== "all") p.set("src", learn.sourceKey);
      if (learn.roundNum > 1) p.set("round", String(learn.roundNum));
      const qId = learn.queue.length ? learn.roundItems[learn.queue[0]]?.q?.id || "" : "";
      if (qId) p.set("q", qId);
      const qs = p.toString();
      return `learn${qs ? "?" + qs : ""}`;
    }
    if (v === "bank") {
      const p = new URLSearchParams();
      if (bankState.page > 1) p.set("p", String(bankState.page));
      if (bankState.topic !== "all") p.set("topic", bankState.topic);
      if (bankState.choose !== "all") p.set("ch", bankState.choose);
      if (bankState.search.trim()) p.set("q", bankState.search.trim());
      const qs = p.toString();
      return `bank${qs ? "?" + qs : ""}`;
    }
    if (v === "history") return "history";
    if (v === "result") return "result";
    return "";
  }

  function syncHash(push = false) {
    if (isApplyingRoute) return;
    const rel = buildCurrentRoute();
    if (!IS_FILE_PROTO) {
      const targetUrl = APP_BASE + rel;
      const currentUrl = window.location.pathname + window.location.search + window.location.hash;
      if (currentUrl !== targetUrl) {
        try {
          if (push) history.pushState(null, "", targetUrl);
          else history.replaceState(null, "", targetUrl);
        } catch (e) {}
      }
    }
    saveSessions(rel);
  }

  function saveSessions(explicitRoute) {
    syncCurrentFcToDeckSaves();
    try {
      const payload = {
        lastRoute: typeof explicitRoute === "string" ? explicitRoute : buildCurrentRoute(),
        fcFrontMode,
        fcHideOpts: $("fcHideOpts").checked,
        quiz: serializeQuiz(),
        fc: serializeFc(),
        learn: serializeLearn(),
        bank: {
          search: bankState.search,
          topic: bankState.topic,
          choose: bankState.choose,
          hideAnswers: bankState.hideAnswers,
          page: bankState.page,
        },
      };
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function loadSessionsRaw() {
    try {
      const raw = localStorage.getItem(SESSIONS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }

  // ==================== HELPERS ====================
  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatExp(s) {
    return escHtml(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function highlightText(raw, tokens) {
    let html = escHtml(raw);
    if (!tokens || !tokens.length) return html;
    const escaped = tokens.filter(Boolean).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!escaped.length) return html;
    const re = new RegExp(`(${escaped.join("|")})`, "gi");
    return html.replace(re, "<mark>$1</mark>");
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("copyToast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function copyToClipboard(text, label = "Đã copy vào clipboard!") {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast("✓ " + label)).catch(() => fallbackCopy(text, label));
    } else {
      fallbackCopy(text, label);
    }
  }
  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast("✓ " + label); } catch (e) { showToast("Không thể copy tự động, hãy bôi đen và Ctrl+C"); }
    document.body.removeChild(ta);
  }

  function formatQuestionPlainText(q, includeAnswer = false) {
    const lines = [q.question];
    Object.keys(q.options).sort().forEach(k => lines.push(`${k}. ${q.options[k]}`));
    if (includeAnswer) {
      lines.push("");
      lines.push(`Đáp án: ${q.answer.split("").join(", ")}`);
      lines.push(`Giải thích: ${q.explanation.replace(/\*\*/g, "")}`);
    }
    return lines.join("\n");
  }

  function activeViewName() {
    for (const [k, el] of Object.entries(views)) {
      if (el.classList.contains("active")) return k;
    }
    return "home";
  }

  function isTimedExamActive() {
    return activeViewName() === "quiz" && session && session.mode === "exam" && !session.finished;
  }

  // ==================== LIQUID GLASS SLIDING INDICATOR ====================
  const GLASS_SLIDER_IDS = ["mainNav", "dockNav", "fcModeToggle"];

  function ensureGlassSlider(container) {
    if (!container) return null;
    let slider = container.querySelector(":scope > .glass-slider");
    if (!slider) {
      slider = document.createElement("span");
      slider.className = "glass-slider";
      slider.setAttribute("aria-hidden", "true");
      const lens = document.createElement("span");
      lens.className = "glass-slider-lens";
      slider.appendChild(lens);
      container.insertBefore(slider, container.firstChild);
      container.classList.add("has-slider");
    }
    return slider;
  }

  function syncGlassSlider(container, { instant = false } = {}) {
    if (!container) return;
    const slider = ensureGlassSlider(container);
    if (!slider) return;

    if (container.offsetWidth === 0 || container.offsetHeight === 0) {
      slider.dataset.ready = "0";
      return;
    }

    const active = container.querySelector(".nav-tab.active, .dock-tab.active, .seg-btn.active");
    if (!active || active.offsetWidth === 0) {
      slider.classList.remove("visible", "is-gliding");
      slider.dataset.ready = "0";
      return;
    }

    let x, y;
    if (active.offsetParent === container) {
      x = active.offsetLeft;
      y = active.offsetTop;
    } else {
      const cr = container.getBoundingClientRect();
      const ar = active.getBoundingClientRect();
      x = ar.left - cr.left + container.scrollLeft - container.clientLeft;
      y = ar.top - cr.top + container.scrollTop - container.clientTop;
    }
    const w = active.offsetWidth;
    const h = active.offsetHeight;

    const prevX = parseFloat(slider.dataset.lastX || "NaN");
    const shouldSnap = instant || slider.dataset.ready !== "1" || Number.isNaN(prevX);

    if (shouldSnap) {
      clearTimeout(slider._glideTimer);
      slider.classList.add("no-anim");
      slider.classList.remove("is-gliding");
      slider.style.setProperty("--gx", `${x}px`);
      slider.style.setProperty("--gy", `${y}px`);
      slider.style.setProperty("--gw", `${w}px`);
      slider.style.setProperty("--gh", `${h}px`);
      slider.classList.add("visible");
      void slider.offsetWidth;
      slider.classList.remove("no-anim");
      slider.dataset.ready = "1";
    } else {
      slider.style.setProperty("--gx", `${x}px`);
      slider.style.setProperty("--gy", `${y}px`);
      slider.style.setProperty("--gw", `${w}px`);
      slider.style.setProperty("--gh", `${h}px`);
      slider.classList.add("visible");

      const dx = x - prevX;
      if (Math.abs(dx) > 1) {
        slider.dataset.dir = dx > 0 ? "right" : "left";
        clearTimeout(slider._glideTimer);
        slider.classList.remove("is-gliding");
        void slider.offsetWidth;
        slider.classList.add("is-gliding");
        slider._glideTimer = setTimeout(() => {
          slider.classList.remove("is-gliding");
        }, 480);
      }
    }

    slider.dataset.lastX = String(x);
  }

  function syncNavSliders({ instant = false } = {}) {
    syncGlassSlider($("mainNav"), { instant });
    syncGlassSlider($("dockNav"), { instant });
  }

  function syncAllGlassSliders({ instant = false } = {}) {
    GLASS_SLIDER_IDS.forEach(id => syncGlassSlider($(id), { instant }));
  }

  let sliderResizeRaf = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(sliderResizeRaf);
    sliderResizeRaf = requestAnimationFrame(() => syncAllGlassSliders({ instant: true }));
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => syncAllGlassSliders({ instant: true }));
  }

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function isDesktopFullscreenCapable() {
    const el = document.documentElement;
    if (!el || (!el.requestFullscreen && !el.webkitRequestFullscreen)) return false;
    const isTouchOnly = window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (isTouchOnly) return false;
    const hasFinePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    return hasFinePointer || !isMobileLayout();
  }

  function requestDocFullscreen() {
    const el = document.documentElement;
    try {
      const res = el.requestFullscreen
        ? el.requestFullscreen()
        : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null);
      if (res && typeof res.catch === "function") {
        res.catch(() => { fcEnteredFullscreen = false; });
      }
    } catch (e) {
      fcEnteredFullscreen = false;
    }
  }

  function exitDocFullscreen() {
    if (!getFullscreenElement()) return;
    try {
      const res = document.exitFullscreen
        ? document.exitFullscreen()
        : (document.webkitExitFullscreen ? document.webkitExitFullscreen() : null);
      if (res && typeof res.catch === "function") res.catch(() => {});
    } catch (e) {}
  }

  let fcFocusMode = false;
  let fcEnteredFullscreen = false;

  function setFcFocusMode(enabled, { syncFullscreen = true } = {}) {
    fcFocusMode = !!enabled;
    document.documentElement.classList.toggle("fc-focus-mode", fcFocusMode);
    document.body.classList.toggle("fc-focus-mode", fcFocusMode);
    ["btnFcExpandFront", "btnFcExpandBack"].forEach(id => {
      const btn = $(id);
      if (!btn) return;
      btn.classList.toggle("active", fcFocusMode);
      btn.setAttribute("aria-pressed", fcFocusMode ? "true" : "false");
      btn.innerHTML = fcFocusMode
        ? `${COLLAPSE_SVG}<span>Thu gọn</span>`
        : `${EXPAND_SVG}<span>Mở rộng</span>`;
    });

    if (syncFullscreen) {
      if (fcFocusMode) {
        if (isDesktopFullscreenCapable() && !getFullscreenElement()) {
          fcEnteredFullscreen = true;
          requestDocFullscreen();
        }
      } else {
        const shouldExitFs = fcEnteredFullscreen && !!getFullscreenElement();
        fcEnteredFullscreen = false;
        if (shouldExitFs) exitDocFullscreen();
      }
    }

    if (!fcFocusMode) {
      requestAnimationFrame(() => syncAllGlassSliders({ instant: true }));
    }
  }

  function handleFullscreenChange() {
    const isFs = !!getFullscreenElement();
    if (!isFs && fcFocusMode && fcEnteredFullscreen) {
      fcEnteredFullscreen = false;
      setFcFocusMode(false, { syncFullscreen: false });
    }
    requestAnimationFrame(() => syncAllGlassSliders({ instant: true }));
  }
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  document.addEventListener("webkitfullscreenchange", handleFullscreenChange);

  function showView(name, { pushHash = true } = {}) {
    if (name !== "flashcard" && fcFocusMode) setFcFocusMode(false);
    if (name !== "flashcard") syncCurrentFcToDeckSaves();
    if (name !== "home" && examFolio) examFolio.onLeaveHome();
    if (name !== "quiz") pauseTimer();
    else if (session && session.mode === "exam" && !session.finished && session.timeLeftSec > 0) startExamTimer();

    Object.entries(views).forEach(([k, el]) => el.classList.toggle("active", k === name));
    document.querySelectorAll(".nav-tab, .drawer-nav-item, .dock-tab").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === name);
    });
    syncNavSliders({ instant: false });

    if (name === "home") {
      renderHome();
      if (examFolio) examFolio.onEnterHome();
    }
    if (name === "bank") renderBank();
    if (name === "history") renderHistory();
    if (name === "flashcard") {
      if (!fc) initFlashcardDeck("all", null, { skipSync: true });
      else if (fc.allCards.length === 0) initFlashcardDeck(fc.sourceKey, null, { skipSync: true });
      else renderFlashcard({ skipSync: true });
    }
    if (name === "learn") {
      if (!learn) initLearnPool("all", { skipSync: true });
      else if (learn.pool.length === 0) initLearnPool(learn.sourceKey, { skipSync: true });
      else renderLearnQuestion({ skipSync: true });
    }

    syncResponsiveToolbars();
    syncGlassSlider($("fcModeToggle"), { instant: true });
    syncHash(pushHash);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // ==================== MOBILE COLLAPSIBLE VERTICAL SIDEBAR ====================
  function isMobileLayout() {
    return MOBILE_MQ.matches;
  }

  function openMobileDrawer(scrollTop = true) {
    if (!isMobileLayout()) return;
    syncResponsiveToolbars();
    mobileDrawerOpen = true;
    $("mobileDrawer").classList.add("open");
    $("mobileDrawer").setAttribute("aria-hidden", "false");
    $("drawerBackdrop").classList.add("open");
    $("drawerBackdrop").setAttribute("aria-hidden", "false");
    $("btnMobileMenu").setAttribute("aria-expanded", "true");
    document.body.classList.add("drawer-open");
    if (scrollTop) $("mobileDrawerBody").scrollTop = 0;
    requestAnimationFrame(() => syncGlassSlider($("fcModeToggle"), { instant: true }));
  }

  function closeMobileDrawer() {
    if (!mobileDrawerOpen) return;
    mobileDrawerOpen = false;
    $("mobileDrawer").classList.remove("open");
    $("mobileDrawer").setAttribute("aria-hidden", "true");
    $("drawerBackdrop").classList.remove("open");
    $("drawerBackdrop").setAttribute("aria-hidden", "true");
    $("btnMobileMenu").setAttribute("aria-expanded", "false");
    document.body.classList.remove("drawer-open");
  }

  function toggleMobileDrawer() {
    if (mobileDrawerOpen) closeMobileDrawer();
    else openMobileDrawer(true);
  }

  function updateMobileSlimBars() {
    // Home EOS options summary
    const hLbl = $("homeMobileOptLabel");
    if (hLbl) {
      const tags = [];
      if ($("optShuffleQ")?.checked) tags.push("Xáo câu");
      if ($("optShuffleOpt")?.checked) tags.push("Xáo A/B/C/D");
      hLbl.textContent = tags.length
        ? `Tùy chọn EOS: ${tags.join(" · ")}`
        : "Tùy chọn đề EOS & Luyện 404 câu";
    }

    // Flashcard slim bar
    const fcSel = $("fcSourceSelect");
    const fcLbl = $("fcMobileDeckLabel");
    if (fcSel && fcLbl) {
      const txt = fcSel.options[fcSel.selectedIndex]?.text || "Toàn bộ 404 câu duy nhất";
      fcLbl.textContent = txt;
    }
    const fcQuick = $("btnFcMobileQuickMode");
    if (fcQuick) {
      fcQuick.innerHTML = fcFrontMode === "image"
        ? `${uiIcon("copy")}<span>Chữ</span>`
        : `${uiIcon("image")}<span>Ảnh</span>`;
    }

    // Learn slim bar
    const lSel = $("learnSourceSelect");
    const lChunk = $("learnChunkSelect");
    const lLbl = $("learnMobileDeckLabel");
    if (lSel && lLbl) {
      const deckTxt = lSel.options[lSel.selectedIndex]?.text || "Toàn bộ 404 câu";
      const chunkTxt = lChunk?.options[lChunk.selectedIndex]?.text || "20 câu/chặng";
      lLbl.textContent = `${deckTxt} · ${chunkTxt}`;
    }

    // Bank filter badge
    const badge = $("bankFilterBadge");
    if (badge) {
      let cnt = 0;
      if ($("bankTopic")?.value && $("bankTopic").value !== "all") cnt++;
      if ($("bankChoose")?.value && $("bankChoose").value !== "all") cnt++;
      if ($("bankHideAnswers")?.checked) cnt++;
      badge.textContent = String(cnt);
      badge.style.display = cnt > 0 ? "inline-grid" : "none";
    }

    // EOS mobile palette counter
    const eosCnt = $("eosMobileQCounter");
    if (eosCnt && session) {
      eosCnt.textContent = `${session.index + 1}/${session.questions.length}`;
    }
  }

  function syncResponsiveToolbars() {
    const mobile = isMobileLayout();
    const curView = activeViewName();
    const activeCfg = mobile ? MOBILE_CONTEXT_MAP[curView] : null;
    const slot = $("drawerContextSlot");
    const section = $("drawerContextSection");

    Object.values(MOBILE_CONTEXT_MAP).forEach(cfg => {
      const el = $(cfg.elId);
      const host = $(cfg.hostId);
      if (!el || !host) return;
      if (activeCfg && cfg.elId === activeCfg.elId) {
        if (el.parentElement !== slot) slot.appendChild(el);
      } else {
        if (el.parentElement !== host) host.appendChild(el);
      }
    });

    if (activeCfg) {
      $("drawerContextTitle").textContent = activeCfg.title;
      section.style.display = "flex";
    } else {
      section.style.display = "none";
    }

    if (!mobile && mobileDrawerOpen) closeMobileDrawer();
    updateMobileSlimBars();
    requestAnimationFrame(() => syncGlassSlider($("fcModeToggle"), { instant: true }));
  }

  function handleViewportModeChange() {
    syncResponsiveToolbars();
    requestAnimationFrame(() => syncNavSliders({ instant: true }));
  }

  if (MOBILE_MQ.addEventListener) {
    MOBILE_MQ.addEventListener("change", handleViewportModeChange);
  } else if (MOBILE_MQ.addListener) {
    MOBILE_MQ.addListener(handleViewportModeChange);
  }

  function getQuestionsBySourceKey(key) {
    if (key === "all") return DATA.unique_questions.slice();
    if (key === "hot") return DATA.unique_questions.filter(q => q.appearances >= 3).sort((a, b) => b.appearances - a.appearances);
    if (key === "mistakes") return DATA.unique_questions.filter(q => progress.mistakes[q.cid]);
    if (key === "bookmarks") return DATA.unique_questions.filter(q => progress.bookmarks[q.cid]);
    if (key === "multi") return DATA.unique_questions.filter(q => q.choose > 1);
    if (key === "unmastered") return DATA.unique_questions.filter(q => !progress.mastered[q.cid]);
    if (key === "mastered") return DATA.unique_questions.filter(q => progress.mastered[q.cid]);
    if (key.startsWith("topic:")) {
      const t = key.slice(6);
      return DATA.unique_questions.filter(q => q.topic === t);
    }
    if (key.startsWith("exam:")) {
      const slug = key.slice(5);
      return DATA.exam_questions.filter(q => q.exam_slug === slug);
    }
    return DATA.unique_questions.slice();
  }

  function populateSourceSelect(selectEl) {
    const hotCnt = DATA.unique_questions.filter(q => q.appearances >= 3).length;
    const multiCnt = DATA.unique_questions.filter(q => q.choose > 1).length;
    selectEl.innerHTML = `
      <optgroup label="Bộ lọc nhanh">
        <option value="all">Toàn bộ 404 câu duy nhất</option>
        <option value="unmastered">Câu chưa thuộc</option>
        <option value="mastered">Câu đã nhớ</option>
        <option value="hot">Câu hay ra thi ≥ 3 đề (${hotCnt} câu)</option>
        <option value="mistakes">Câu từng làm sai</option>
        <option value="bookmarks">Câu đã lưu</option>
        <option value="multi">Câu chọn nhiều đáp án (${multiCnt} câu)</option>
      </optgroup>
      <optgroup label="7 Chuyên đề ITE302c">
        ${DATA.meta.topics.map(t => {
          const cnt = DATA.unique_questions.filter(q => q.topic === t).length;
          return `<option value="topic:${escHtml(t)}">${escHtml(TOPIC_VI[t] || t)} (${cnt})</option>`;
        }).join("")}
      </optgroup>
      <optgroup label="16 Đề thi thật FE/RE (60 câu/đề)">
        ${DATA.exams.map(ex => `<option value="exam:${escHtml(ex.slug)}">${escHtml(ex.title)} (60 câu)</option>`).join("")}
      </optgroup>
    `;
  }

  // ==================== THEME ====================
  function syncThemeButtons(theme) {
    const lbl = $("drawerThemeLabel");
    if (lbl) lbl.textContent = theme === "dark" ? "Sáng" : "Tối";
    $("btnTheme").title = theme === "dark" ? "Chuyển sang Trắng Liquid Glass" : "Chuyển sang Đen Liquid Glass";
  }
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY) || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    syncThemeButtons(saved);
  }
  $("btnTheme").addEventListener("click", () => {
    const html = document.documentElement;
    const cur = html.getAttribute("data-theme");
    const next = cur === "dark" ? "light" : "dark";
    html.classList.add("theme-switching");
    html.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    syncThemeButtons(next);
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove("theme-switching")));
  });

  // ==================== HOME DASHBOARD + RESUME STRIP ====================
  function renderResumeStrip() {
    const strip = $("resumeStrip");
    const chips = [];

    if (session && !session.finished) {
      const done = session.mode === "practice"
        ? Object.keys(session.checked).length
        : Object.values(session.answers).filter(s => s && s.size > 0).length;
      const timerPart = session.mode === "exam" ? ` · ${formatTime(session.timeLeftSec)}` : "";
      chips.push(`
        <div class="resume-chip" data-resume="quiz">
          ${uiIcon("exam")}<span>${escHtml(session.title)} — Câu ${session.index + 1}/${session.questions.length} (${done}${timerPart})</span>
          <span class="resume-chip-close" data-dismiss="quiz" title="Đóng">✕</span>
        </div>
      `);
    }
    if (fc && fc.queue.length > 0 && (fc.idx > 0 || fc.knownCount > 0 || fc.reviewCount > 0)) {
      chips.push(`
        <div class="resume-chip" data-resume="flashcard">
          ${uiIcon("flashcard")}<span>Flashcard — Thẻ ${fc.idx + 1}/${fc.queue.length} (${fc.knownCount}/${fc.allCards.length})</span>
          <span class="resume-chip-close" data-dismiss="flashcard" title="Đóng">✕</span>
        </div>
      `);
    }
    if (learn && learn.queue.length > 0) {
      const done = learn.roundItems.filter(it => it.streak >= 2).length;
      if (done > 0 || learn.roundNum > 1 || learn.roundMistakes > 0 || learn.roundItems.some(it => it.streak > 0)) {
        chips.push(`
          <div class="resume-chip" data-resume="learn">
            ${uiIcon("learn")}<span>Learn Chặng ${learn.roundNum} — ${done}/${learn.roundItems.length}</span>
            <span class="resume-chip-close" data-dismiss="learn" title="Đóng">✕</span>
          </div>
        `);
      }
    }

    if (!chips.length) {
      strip.style.display = "none";
      return;
    }

    strip.style.display = "flex";
    strip.innerHTML = `
      <span class="resume-label">Tiếp tục:</span>
      <div class="resume-chips">${chips.join("")}</div>
    `;

    strip.querySelectorAll(".resume-chip").forEach(el => {
      el.addEventListener("click", (e) => {
        const dis = e.target.closest("[data-dismiss]");
        if (dis) {
          e.stopPropagation();
          const which = dis.dataset.dismiss;
          if (which === "quiz") { pauseTimer(); session = null; }
          if (which === "flashcard") fc = null;
          if (which === "learn") learn = null;
          saveSessions();
          renderResumeStrip();
          return;
        }
        const target = el.dataset.resume;
        if (target === "quiz" && session) {
          mountQuizChrome();
          renderCurrentQuestion({ skipSync: true });
          showView("quiz");
        } else if (target === "flashcard") {
          showView("flashcard");
        } else if (target === "learn") {
          showView("learn");
        }
      });
    });
  }

  // ==================== FOLIO ROOM — 3D BOOK-ORBIT FOR 16 REAL EXAMS ====================
  let examFolio = null;

  const FOLIO_THEMES = [
    { cover: "#ecebe6", spine: "#cfccc4", end: "#1a1a1a", ink: "#141414", accent: "#d62b20", art: "grid" },
    { cover: "#f26b1d", spine: "#c9520f", end: "#141414", ink: "#141414", accent: "#fff8ee", art: "diagonals" },
    { cover: "#efe6d4", spine: "#1f4fd6", end: "#f26b1d", ink: "#141414", accent: "#1f4fd6", art: "concentric" },
    { cover: "#1f4a3a", spine: "#163629", end: "#efe6d4", ink: "#f4f1ea", accent: "#e9c46a", art: "arch" },
    { cover: "#c9b8ee", spine: "#a995d8", end: "#f7d23e", ink: "#141414", accent: "#141414", art: "rings" },
    { cover: "#1d4fd6", spine: "#153ba3", end: "#f4f1ea", ink: "#f4f1ea", accent: "#ffe066", art: "isobars" },
    { cover: "#f0491f", spine: "#c23612", end: "#141414", ink: "#141414", accent: "#f4f1ea", art: "sphere" },
    { cover: "#b9b7b2", spine: "#8f8d88", end: "#141414", ink: "#141414", accent: "#f4f1ea", art: "ortho" },
    { cover: "#ec3d8c", spine: "#bf2a6c", end: "#ffe066", ink: "#141414", accent: "#ffe066", art: "swatches" },
    { cover: "#121212", spine: "#000000", end: "#d7ff3a", ink: "#f4f1ea", accent: "#d7ff3a", art: "slashes" },
    { cover: "#f4f0e6", spine: "#d8d2c3", end: "#d62b20", ink: "#141414", accent: "#d62b20", art: "columns" },
    { cover: "#f5e72d", spine: "#d6c61b", end: "#141414", ink: "#141414", accent: "#141414", art: "waves" },
    { cover: "#243b6b", spine: "#192a4e", end: "#f26b1d", ink: "#f4f1ea", accent: "#ff9f68", art: "bauhaus" },
    { cover: "#d8e4d8", spine: "#b2c4b2", end: "#1f4a3a", ink: "#141414", accent: "#1f4a3a", art: "dots" },
    { cover: "#8b2635", spine: "#681a26", end: "#efe6d4", ink: "#f4f1ea", accent: "#f5e72d", art: "frame" },
    { cover: "#e2d5c3", spine: "#c2b19a", end: "#1d4fd6", ink: "#141414", accent: "#1d4fd6", art: "stripes" },
  ];

  const FOLIO_BASE_TILTS = [-16, 12, -8, 15, -13, 9, -18, 11, -6, 17, -12, 7, -15, 10, -9, 14];
  const FOLIO_THROW_TOASTS = ["Ném đẹp đấy.", "Đề nào rồi cũng quay lại.", "Trọng lực: tùy chọn."];

  function stripAccents(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  function buildCoverArtSvg(theme) {
    const a = theme.accent;
    const k = theme.ink;
    let body = "";
    switch (theme.art) {
      case "grid":
        body = `<g stroke="${k}" stroke-opacity="0.14" stroke-width="1"><line x1="40" y1="0" x2="40" y2="265"/><line x1="80" y1="0" x2="80" y2="265"/><line x1="120" y1="0" x2="120" y2="265"/><line x1="160" y1="0" x2="160" y2="265"/><line x1="0" y1="53" x2="200" y2="53"/><line x1="0" y1="106" x2="200" y2="106"/><line x1="0" y1="159" x2="200" y2="159"/><line x1="0" y1="212" x2="200" y2="212"/></g><rect x="120" y="53" width="40" height="53" fill="${a}" fill-opacity="0.88"/><rect x="160" y="106" width="40" height="53" fill="${k}" fill-opacity="0.12"/>`;
        break;
      case "diagonals":
        body = `<g fill="${a}" fill-opacity="0.24"><polygon points="110,0 200,0 90,265 0,265"/><polygon points="165,0 200,0 200,90 130,265 110,265"/></g><circle cx="156" cy="64" r="24" fill="${k}" fill-opacity="0.16"/>`;
        break;
      case "concentric":
        body = `<g fill="none" stroke="${a}" stroke-opacity="0.34" stroke-width="2"><circle cx="150" cy="76" r="22"/><circle cx="150" cy="76" r="42"/><circle cx="150" cy="76" r="64"/><circle cx="150" cy="76" r="86"/></g><circle cx="150" cy="76" r="10" fill="${a}"/>`;
        break;
      case "arch":
        body = `<path d="M 102 265 L 102 108 A 52 52 0 0 1 206 108 L 206 265 Z" fill="${a}" fill-opacity="0.22"/><path d="M 124 265 L 124 126 A 32 32 0 0 1 188 126 L 188 265 Z" fill="none" stroke="${a}" stroke-opacity="0.65" stroke-width="2"/>`;
        break;
      case "rings":
        body = `<circle cx="155" cy="72" r="54" fill="${a}" fill-opacity="0.10"/><circle cx="122" cy="184" r="68" fill="none" stroke="${a}" stroke-opacity="0.25" stroke-width="10"/><circle cx="164" cy="66" r="14" fill="${theme.end}"/>`;
        break;
      case "isobars":
        body = `<g fill="none" stroke="${a}" stroke-opacity="0.42" stroke-width="1.8"><path d="M -10 190 Q 65 140 120 175 T 215 155"/><path d="M -10 212 Q 70 164 125 198 T 215 178"/><path d="M -10 234 Q 75 188 130 220 T 215 200"/><path d="M -10 80 Q 65 40 130 78 T 215 52"/></g>`;
        break;
      case "sphere":
        body = `<circle cx="145" cy="82" r="56" fill="${a}" fill-opacity="0.9"/><path d="M 145 26 A 56 56 0 0 1 145 138 Z" fill="${k}" fill-opacity="0.20"/><line x1="18" y1="82" x2="190" y2="82" stroke="${k}" stroke-opacity="0.25" stroke-width="1.5"/>`;
        break;
      case "ortho":
        body = `<rect x="118" y="28" width="64" height="118" fill="${a}" fill-opacity="0.34"/><rect x="18" y="168" width="110" height="44" fill="${k}" fill-opacity="0.10"/><line x1="118" y1="0" x2="118" y2="265" stroke="${k}" stroke-opacity="0.2" stroke-width="1.5"/>`;
        break;
      case "swatches":
        body = `<rect x="122" y="22" width="58" height="58" rx="4" fill="${a}" fill-opacity="0.92"/><rect x="148" y="64" width="44" height="44" rx="4" fill="${k}" fill-opacity="0.22"/><rect x="18" y="176" width="164" height="22" rx="3" fill="${a}" fill-opacity="0.32"/>`;
        break;
      case "slashes":
        body = `<g stroke="${a}" stroke-width="7" stroke-linecap="square" stroke-opacity="0.88"><line x1="126" y1="36" x2="178" y2="88"/><line x1="106" y1="56" x2="158" y2="108"/><line x1="86" y1="76" x2="138" y2="128"/></g><line x1="0" y1="196" x2="200" y2="196" stroke="${a}" stroke-opacity="0.32" stroke-width="1.5"/>`;
        break;
      case "columns":
        body = `<g fill="${a}" fill-opacity="0.16"><rect x="20" y="0" width="24" height="265"/><rect x="64" y="0" width="24" height="265"/><rect x="108" y="0" width="24" height="265"/><rect x="152" y="0" width="24" height="265"/></g><rect x="152" y="42" width="24" height="84" fill="${a}" fill-opacity="0.88"/>`;
        break;
      case "waves":
        body = `<g fill="none" stroke="${k}" stroke-opacity="0.22" stroke-width="3"><path d="M 0 60 C 50 30 150 90 200 60"/><path d="M 0 84 C 50 54 150 114 200 84"/><path d="M 0 108 C 50 78 150 138 200 108"/><path d="M 0 198 C 50 168 150 228 200 198"/></g><circle cx="158" cy="56" r="14" fill="${k}"/>`;
        break;
      case "bauhaus":
        body = `<path d="M 200 0 L 200 110 A 110 110 0 0 1 90 0 Z" fill="${a}" fill-opacity="0.82"/><path d="M 0 265 L 0 175 A 90 90 0 0 1 90 265 Z" fill="${k}" fill-opacity="0.14"/>`;
        break;
      case "dots":
        body = `<g fill="${a}" fill-opacity="0.28">${[42,74,106,138,170].map(x => [46,78,110,142,174,206].map(y => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join("")).join("")}</g><circle cx="154" cy="62" r="24" fill="${a}" fill-opacity="0.85"/>`;
        break;
      case "frame":
        body = `<rect x="18" y="20" width="164" height="225" fill="none" stroke="${a}" stroke-opacity="0.48" stroke-width="2"/><polygon points="182,20 182,92 110,20" fill="${a}" fill-opacity="0.85"/>`;
        break;
      default:
        body = `<g fill="${a}" fill-opacity="0.22"><rect x="132" y="0" width="12" height="265"/><rect x="154" y="0" width="12" height="265"/><rect x="176" y="0" width="12" height="265"/></g><rect x="20" y="182" width="96" height="10" fill="${a}" fill-opacity="0.8"/>`;
        break;
    }
    return `<svg class="cv-art" viewBox="0 0 200 265" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
  }

  function createExamFolioRoom() {
    const room = $("examFolioRoom");
    if (!room) return null;

    const stage = $("frStage");
    const shadowsEl = $("frShadows");
    const booksEl = $("frBooks");
    const counterEl = $("frCounter");
    const searchWrap = $("frSearchWrap");
    const searchInput = $("frSearchInput");
    const searchDrop = $("frSearchDrop");
    const shelfWrap = $("frShelfWrap");
    const shelfBtn = $("frShelfBtn");
    const shelfCntEl = $("frShelfCnt");
    const shelfDrop = $("frShelfDrop");
    const fsBtn = $("frFullscreenBtn");
    const miniBookBtn = $("frMiniBook");
    const ctaBtn = $("frToggleLayout");
    const ctaLabel = $("frCtaLabel");
    const chipsEl = $("frChips");
    const closeBtn = $("frFocusClose");
    const panelEl = $("frFocusPanel");
    const prevBtn = $("frPrevBook");
    const nextBtn = $("frNextBook");
    const focusPosEl = $("frFocusPos");
    const modeSwitch = $("frModeSwitch");
    const tooltipEl = $("frTooltip");
    const toastEl = $("frToast");

    // Precompute per-exam metadata + themes
    const items = DATA.exams.map((ex, i) => {
      const qs = DATA.exam_questions.filter(q => q.exam_slug === ex.slug);
      const isRE = ex.title.includes(" - RE");
      const termShort = (ex.term || "").replace(/^([A-Z]{2})20(\d{2})$/, "$1$2") || ex.term || `Đề ${i + 1}`;
      const yearMatch = (ex.term || "").match(/20\d{2}/);
      const year = yearMatch ? yearMatch[0] : "2024";
      const typeLabel = isRE ? "FE - RE" : "FE";
      const multiCnt = qs.filter(q => q.choose > 1).length;
      const hotCnt = qs.filter(q => {
        const u = uniqueMap.get(q.cid);
        return u && u.appearances >= 3;
      }).length;
      const theme = FOLIO_THEMES[i % FOLIO_THEMES.length];
      const baseTilt = FOLIO_BASE_TILTS[i % FOLIO_BASE_TILTS.length];
      const seed = Math.sin(i * 91.7) * 0.5 + 0.5;
      const note = `Đề thi thật EOS kỳ ${ex.term || termShort} (${isRE ? "đợt thi lại FE-RE" : "đợt thi chính FE"}) gồm ${qs.length} câu hỏi, trong đó có ${hotCnt} câu hay ra thi (≥3 đề) và ${multiCnt} câu chọn nhiều đáp án.`;
      const searchHay = stripAccents([ex.title, ex.term, termShort, year, typeLabel, ex.date, ex.code].filter(Boolean).join(" "));
      return {
        idx: i,
        ex,
        qs,
        isRE,
        termShort,
        year,
        typeLabel,
        multiCnt,
        hotCnt,
        theme,
        baseTilt,
        seed,
        note,
        searchHay,
      };
    });

    // Saved shelf persisted in localStorage
    let shelfSlugs = [];
    try {
      const raw = JSON.parse(localStorage.getItem(SHELF_KEY) || "[]");
      if (Array.isArray(raw)) shelfSlugs = raw.filter(s => items.some(it => it.ex.slug === s));
    } catch (e) {}
    function saveShelf() {
      try { localStorage.setItem(SHELF_KEY, JSON.stringify(shelfSlugs)); } catch (e) {}
    }

    // Pre-bake soft Gaussian book shadow sprites once (eliminates 16 live CSS filter:blur passes per frame!)
    function createShadowSprite(color) {
      try {
        const c = document.createElement("canvas");
        const cw = 128;
        const ch = 160;
        c.width = cw;
        c.height = ch;
        const ctx = c.getContext("2d");
        if (!ctx) return "";
        const padX = 22;
        const padY = 22;
        const rw = cw - padX * 2;
        const rh = ch - padY * 2;
        const r = 6;
        const off = 1000;
        const x = padX - off;
        const y = padY;
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 17;
        ctx.shadowOffsetX = off;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + rw - r, y);
        ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
        ctx.lineTo(x + rw, y + rh - r);
        ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
        ctx.lineTo(x + r, y + rh);
        ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return `url("${c.toDataURL("image/png")}")`;
      } catch (e) {
        return "";
      }
    }
    const shLightImg = createShadowSprite("rgba(30, 58, 95, 0.28)");
    const shDarkImg = createShadowSprite("rgba(0, 0, 0, 0.65)");
    if (shLightImg) room.style.setProperty("--fr-shadow-img-light", shLightImg);
    if (shDarkImg) room.style.setProperty("--fr-shadow-img-dark", shDarkImg);

    // State
    let W = room.clientWidth || 1100;
    let H = room.clientHeight || 740;
    let BW = 136;
    let BH = BW * 1.327;
    let BD = BW * 0.085;
    let SS = 1.5;
    let roomRect = null;
    let roomRectDirty = true;

    function getRoomRect() {
      if (roomRectDirty || !roomRect) {
        roomRect = room.getBoundingClientRect();
        roomRectDirty = false;
      }
      return roomRect;
    }

    let layout = "orbit"; // "orbit" | "grid"
    let focusIdx = null;
    let focusOpenManual = null;
    let focusOpenTimer = null;
    let activeFilterChip = null; // null | "2026" | "2025" | "2024" | "FE" | "RE"
    let searchQuery = "";
    let searchSelIdx = 0;
    let isFullscreen = false;
    let ringOrder = items.map((_, i) => i);

    let phase = 0;
    let phaseV = 0;
    let mx = 0.5;
    let my = 0.5;
    let pointerInside = false;
    let isCoarsePointer = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    let hoverIdx = null;
    let tooltipIdx = -1;
    let tooltipVisible = false;

    // Drag book / drag stage state
    let dragBook = null; // { idx, pointerId, startX, startY, lastX, lastY, lastT, vx, vy, moved, curX, curY }
    let dragStage = null; // { pointerId, startX, startY, lastX, moved }

    // Superellipse arc-length table
    let ringSamples = [];
    let ringCum = [];
    const ringPt = { x: 0, y: 0 };
    function rebuildRingPath() {
      const N = 720;
      const rx = (W < 760 ? 0.44 : 0.415) * W;
      const ry = (W < 760 ? 0.39 : 0.38) * H;
      ringSamples = new Array(N + 1);
      ringCum = new Array(N + 1);
      let total = 0;
      for (let i = 0; i <= N; i++) {
        const th = (i / N) * Math.PI * 2;
        const c = Math.cos(th);
        const s = Math.sin(th);
        const x = Math.sign(c) * Math.pow(Math.abs(c), 0.5) * rx;
        const y = Math.sign(s) * Math.pow(Math.abs(s), 0.5) * ry;
        ringSamples[i] = { x, y };
        if (i > 0) {
          const dx = x - ringSamples[i - 1].x;
          const dy = y - ringSamples[i - 1].y;
          total += Math.hypot(dx, dy);
        }
        ringCum[i] = total;
      }
      if (total > 0) {
        for (let i = 0; i <= N; i++) ringCum[i] /= total;
      }
    }

    function sampleRingAt(uRaw, out) {
      const u = ((uRaw % 1) + 1) % 1;
      const N = ringSamples.length - 1;
      if (N <= 0) {
        out.x = 0;
        out.y = 0;
        return out;
      }
      let lo = 0;
      let hi = N;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (ringCum[mid] < u) lo = mid + 1;
        else hi = mid;
      }
      const i1 = Math.max(1, lo);
      const i0 = i1 - 1;
      const span = ringCum[i1] - ringCum[i0] || 1;
      const f = (u - ringCum[i0]) / span;
      const p0 = ringSamples[i0];
      const p1 = ringSamples[i1];
      out.x = p0.x + (p1.x - p0.x) * f;
      out.y = p0.y + (p1.y - p0.y) * f;
      return out;
    }

    function measureStage() {
      const rect = room.getBoundingClientRect();
      roomRect = rect;
      roomRectDirty = false;
      if (rect.width < 40 || rect.height < 40) return;
      W = rect.width;
      H = rect.height;
      if (W < 760) {
        BW = Math.min(W * 0.27, 118);
        SS = 1.25;
      } else if (isFullscreen) {
        BW = Math.max(122, Math.min(W * 0.114, 196));
        SS = 1.5;
      } else {
        BW = Math.max(102, Math.min(W * 0.106, 150));
        SS = 1.5;
      }
      BH = BW * 1.327;
      BD = BW * 0.085;
      room.style.setProperty("--bw", `${BW.toFixed(1)}px`);
      room.style.setProperty("--bh", `${BH.toFixed(1)}px`);
      room.style.setProperty("--bd", `${BD.toFixed(1)}px`);
      room.style.setProperty("--fr-ss", String(SS));
      rebuildRingPath();
    }

    // Launch real ITE302c exam sessions from book buttons
    function launchExam(slug, mode) {
      if (isFullscreen) setFullscreen(false);
      const ex = DATA.exams.find(e => e.slug === slug);
      if (!ex) return;
      const qs = DATA.exam_questions.filter(q => q.exam_slug === slug);
      startSession({
        title: ex.title,
        code: ex.code || ex.slug,
        mode,
        examSlug: slug,
        questions: qs,
        durationMin: mode === "exam" ? 60 : 0,
      });
    }

    function launchExamFc(slug) {
      openFlashcardDeck("exam:" + slug, { switchView: true });
    }

    // Toast helper
    let frToastTimer = null;
    function showFrToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add("show");
      clearTimeout(frToastTimer);
      frToastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
    }

    // Build 16 3D books + 16 floor shadows
    const books = items.map((it, i) => {
      const sh = document.createElement("div");
      sh.className = "fr-shadow";
      shadowsEl.appendChild(sh);

      const el = document.createElement("div");
      el.className = "fr-book";
      el.dataset.idx = String(i);
      el.style.setProperty("--cover-bg", it.theme.cover);
      el.style.setProperty("--spine-bg", it.theme.spine);
      el.style.setProperty("--endpaper-bg", it.theme.end);
      el.style.setProperty("--cover-ink", it.theme.ink);

      const numStr = `NO. ${String(i + 1).padStart(2, "0")}`;
      el.innerHTML = `
        <div class="b3d">
          <div class="b-face b-back"></div>
          <div class="b-face b-spine"><span>ITE302c · ${escHtml(it.termShort)} ${it.isRE ? "RE" : "FE"}</span></div>
          <div class="b-face b-fore"></div>
          <div class="b-face b-top"></div>
          <div class="b-face b-bottom"></div>
          <div class="b-face b-page1">
            <div>
              <div class="p1-kicker">${escHtml(it.ex.term || it.termShort)} · ${escHtml(it.typeLabel)}</div>
              <div class="p1-title">${escHtml(it.ex.title)}</div>
              <div class="p1-note" data-p1-note="${i}"></div>
            </div>
            <div class="p1-actions">
              <div class="p1-btn-row">
                <button type="button" class="p1-btn" data-p1-practice="${escHtml(it.ex.slug)}">${uiIcon("book")}<span>Ôn tập</span></button>
                <button type="button" class="p1-btn primary" data-p1-exam="${escHtml(it.ex.slug)}">${uiIcon("exam")}<span>Thi 60'</span></button>
              </div>
              <button type="button" class="p1-btn" data-p1-fc="${escHtml(it.ex.slug)}">${uiIcon("flashcard")}<span>Flashcard</span></button>
            </div>
            <div class="p1-foot">
              <span>${it.qs.length} câu</span>
              <span data-p1-score="${i}">${escHtml(it.ex.date || it.year)}</span>
            </div>
          </div>
          <div class="b-face b-front">
            <div class="cv">
              ${buildCoverArtSvg(it.theme)}
              <div class="cv-sheen" aria-hidden="true"></div>
              <div class="cv-top">
                <span>${numStr}</span>
                <span class="cv-pill">${escHtml(it.typeLabel)}</span>
              </div>
              <div class="cv-mid">
                <div class="cv-term">${escHtml(it.termShort)}</div>
                <div class="cv-type">${escHtml(it.typeLabel)}</div>
              </div>
              <div class="cv-bot">
                <span>ITE302c · 60c</span>
                <span data-cv-score="${i}"></span>
              </div>
            </div>
            <div class="inside">
              <div class="ex-libris">
                <div class="ex-libris-k">EX LIBRIS · ITE302c</div>
                <div class="ex-libris-t">${escHtml(it.termShort)} ${escHtml(it.typeLabel)}</div>
                <div class="ex-libris-s">${escHtml(it.ex.date || it.year)} · 60 câu</div>
              </div>
            </div>
          </div>
        </div>
      `;

      // Wire page-1 buttons inside the opened hardcover
      el.querySelectorAll(".p1-btn").forEach(btn => {
        btn.addEventListener("pointerdown", e => e.stopPropagation());
      });
      el.querySelector("[data-p1-practice]").addEventListener("click", e => {
        e.stopPropagation();
        launchExam(it.ex.slug, "practice");
      });
      el.querySelector("[data-p1-exam]").addEventListener("click", e => {
        e.stopPropagation();
        launchExam(it.ex.slug, "exam");
      });
      el.querySelector("[data-p1-fc]").addEventListener("click", e => {
        e.stopPropagation();
        launchExamFc(it.ex.slug);
      });

      // Book pointer interactions (hover, drag-to-throw, tap-to-open)
      el.addEventListener("pointerenter", () => {
        if (!isCoarsePointer && dragBook === null && focusIdx === null) hoverIdx = i;
      });
      el.addEventListener("pointerleave", () => {
        if (hoverIdx === i) hoverIdx = null;
      });
      el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        if (e.target.closest(".p1-btn")) return;
        if (!books[i].active && focusIdx !== i) return;
        e.stopPropagation();

        // If already focused on this book, allow clicking closed cover to toggle open/close
        if (focusIdx === i) {
          focusOpenManual = !(focusOpenManual !== null ? focusOpenManual : books[i].p.open > 0.45);
          renderFocusPanel(false);
          return;
        }
        if (focusIdx !== null) return;

        roomRectDirty = true;
        const rect = getRoomRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        dragBook = {
          idx: i,
          pointerId: e.pointerId,
          startX: px,
          startY: py,
          lastX: px,
          lastY: py,
          lastT: performance.now(),
          vx: 0,
          vy: 0,
          moved: false,
          curX: px,
          curY: py,
        };
        hoverIdx = null;
        if (tooltipVisible) {
          tooltipVisible = false;
          tooltipEl.classList.remove("show");
        }
        el.classList.add("is-dragging");
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      });

      el.addEventListener("pointermove", (e) => {
        if (!dragBook || dragBook.idx !== i || dragBook.pointerId !== e.pointerId) return;
        const rect = getRoomRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const now = performance.now();
        const dtMs = Math.max(4, now - dragBook.lastT);
        dragBook.vx = (px - dragBook.lastX) / dtMs * 16.67;
        dragBook.vy = (py - dragBook.lastY) / dtMs * 16.67;
        dragBook.lastX = px;
        dragBook.lastY = py;
        dragBook.lastT = now;
        dragBook.curX = px;
        dragBook.curY = py;
        if (Math.hypot(px - dragBook.startX, py - dragBook.startY) >= 6) {
          dragBook.moved = true;
        }
      });

      const endBookDrag = (e) => {
        if (!dragBook || dragBook.idx !== i || dragBook.pointerId !== e.pointerId) return;
        const info = dragBook;
        dragBook = null;
        el.classList.remove("is-dragging");
        try { el.releasePointerCapture(e.pointerId); } catch (err) {}

        if (!info.moved) {
          openFocus(i);
        } else {
          // Throw velocity (pointer velocity * 60) -> flies & springs back!
          const b = books[i];
          b.v.x = info.vx * 60;
          b.v.y = info.vy * 60;
          b.v.rz += info.vx * 18;
          b.v.z += 220;
          const speed = Math.hypot(info.vx, info.vy);
          if (speed > 2.2) {
            showFrToast(FOLIO_THROW_TOASTS[Math.floor(Math.random() * FOLIO_THROW_TOASTS.length)]);
          }
        }
      };
      el.addEventListener("pointerup", endBookDrag);
      el.addEventListener("pointercancel", endBookDrag);

      booksEl.appendChild(el);

      return {
        idx: i,
        item: it,
        el,
        sh,
        frontEl: el.querySelector(".b-front"),
        sheenEl: el.querySelector(".cv-sheen"),
        active: true,
        baseTilt: it.baseTilt,
        seed: it.seed,
        released: false,
        releaseAt: 0.18 + i * 0.055,
        p: { x: W * 0.5, y: H * 0.52, z: -40, rx: 0, ry: 0, rz: it.baseTilt, s: 0.15, o: 0, open: 0 },
        v: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 0, o: 0, open: 0 },
        t: { x: W * 0.5, y: H * 0.52, z: 0, rx: 0, ry: 0, rz: it.baseTilt, s: 1, o: 1, open: 0 },
        _lastZ: -1,
        _lastO: "",
        _lastOpen: 0,
        _lastGx: 0,
        _lastHidden: false,
        _hasInterior: false,
        _isOpen: false,
        _lastTx: "",
        _lastShO: "",
        _lastShTx: "",
      };
    });

    // Cached active index list & O(1) slot lookup (avoids per-frame filter + indexOf)
    let cachedActiveList = ringOrder.slice();
    const slotOf = new Int16Array(items.length);
    function rebuildActiveCache() {
      cachedActiveList = ringOrder.filter(idx => books[idx].active);
      slotOf.fill(-1);
      for (let s = 0; s < cachedActiveList.length; s++) {
        slotOf[cachedActiveList[s]] = s;
      }
    }
    rebuildActiveCache();

    // Category filter chips
    const chipDefs = [
      { id: "2026", label: "2026", match: it => it.year === "2026" },
      { id: "2025", label: "2025", match: it => it.year === "2025" },
      { id: "2024", label: "2024", match: it => it.year === "2024" },
      { id: "FE", label: "FE", match: it => !it.isRE },
      { id: "RE", label: "FE - RE", match: it => it.isRE },
    ];
    chipsEl.innerHTML = chipDefs.map(c => {
      const cnt = items.filter(c.match).length;
      return `<button type="button" class="fr-chip" data-chip="${c.id}">${escHtml(c.label)}<span>${cnt}</span></button>`;
    }).join("");

    chipsEl.querySelectorAll(".fr-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.chip;
        activeFilterChip = activeFilterChip === id ? null : id;
        chipsEl.querySelectorAll(".fr-chip").forEach(b => b.classList.toggle("active", b.dataset.chip === activeFilterChip));
        applyFilters();
      });
    });

    function getActiveIndices() {
      return cachedActiveList;
    }

    function applyFilters() {
      const qNorm = stripAccents(searchQuery.trim());
      const chipObj = chipDefs.find(c => c.id === activeFilterChip) || null;
      books.forEach(b => {
        const matchChip = !chipObj || chipObj.match(b.item);
        const matchQ = !qNorm || b.item.searchHay.includes(qNorm);
        const wasActive = b.active;
        b.active = matchChip && matchQ;
        b.el.classList.toggle("is-inactive", !b.active);
        if (b.active && !wasActive) {
          b.v.z += 120;
          b.v.rz += (Math.random() - 0.5) * 90;
        }
      });
      rebuildActiveCache();
    }

    // Inline 3D Mini Book in Headline (auto-flips every 2.6s, click shuffles ring!)
    miniBookBtn.innerHTML = `
      <span class="fr-mini-inner" id="frMiniInner">
        <span class="fr-mini-face front" id="frMiniFront"></span>
        <span class="fr-mini-face back" id="frMiniBack"></span>
      </span>
    `;
    const miniInner = $("frMiniInner");
    const miniFront = $("frMiniFront");
    const miniBack = $("frMiniBack");
    let miniIdx = 0;
    let miniFlipCount = 0;

    function paintMiniFace(faceEl, it) {
      faceEl.style.background = it.theme.cover;
      faceEl.style.color = it.theme.ink;
      faceEl.innerHTML = `<span>${escHtml(it.termShort)}</span><span style="opacity:.7;font-size:.75em;">${it.isRE ? "RE" : "FE"}</span>`;
    }
    paintMiniFace(miniFront, items[0]);
    paintMiniFace(miniBack, items[1]);

    let miniTimer = null;
    function stepMiniBook() {
      miniFlipCount += 1;
      miniIdx = (miniIdx + 1) % items.length;
      const isBackShowing = miniFlipCount % 2 === 1;
      paintMiniFace(isBackShowing ? miniBack : miniFront, items[miniIdx]);
      miniInner.style.transform = `rotateY(${miniFlipCount * 180}deg)`;
    }
    function startMiniTimer() {
      stopMiniTimer();
      miniTimer = setInterval(stepMiniBook, 2600);
    }
    function stopMiniTimer() {
      if (miniTimer) { clearInterval(miniTimer); miniTimer = null; }
    }

    miniBookBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      // Shuffle ring order & tilts and kick spring velocities!
      ringOrder = shuffleArray(ringOrder);
      rebuildActiveCache();
      books.forEach(b => {
        b.baseTilt = (Math.random() * 2 - 1) * 19;
        b.v.rz += (Math.random() - 0.5) * 260;
        b.v.z += 120 + Math.random() * 140;
      });
      phaseV += 0.08;
      stepMiniBook();
      showFrToast("Đã xáo trộn kệ đề");
    });

    // Orbit <-> Grid layout toggle
    function setLayout(nextLayout) {
      if (layout === nextLayout) return;
      layout = nextLayout;
      const isGrid = layout === "grid";
      room.classList.toggle("is-grid", isGrid);
      ctaLabel.textContent = isGrid ? "Vòng xoay" : "Dạng lưới";
      modeSwitch.querySelectorAll(".fr-ms-btn").forEach(b => b.classList.toggle("active", b.dataset.frlayout === layout));
      // Energetic morph kick
      books.forEach(b => {
        b.v.rz += (Math.random() - 0.5) * 200;
        b.v.z += 90 + Math.random() * 120;
      });
    }

    ctaBtn.addEventListener("click", () => setLayout(layout === "orbit" ? "grid" : "orbit"));
    modeSwitch.querySelectorAll(".fr-ms-btn").forEach(btn => {
      btn.addEventListener("click", () => setLayout(btn.dataset.frlayout));
    });

    // Fullscreen Folio Room toggle
    function setFullscreen(enabled) {
      isFullscreen = !!enabled;
      room.classList.toggle("is-fullscreen", isFullscreen);
      document.body.classList.toggle("fr-room-fullscreen", isFullscreen);
      fsBtn.innerHTML = isFullscreen
        ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
        : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
      fsBtn.title = isFullscreen ? "Thu nhỏ phòng sách (Esc)" : "Mở rộng phòng sách toàn màn hình";
      syncRunning();
      requestAnimationFrame(() => measureStage());
    }
    fsBtn.addEventListener("click", () => setFullscreen(!isFullscreen));

    // Search with accent-insensitive match + highlight dropdown
    function highlightMatch(raw, query) {
      const qClean = query.trim();
      if (!qClean) return escHtml(raw);
      const normRaw = stripAccents(raw);
      const normQ = stripAccents(qClean);
      const pos = normRaw.indexOf(normQ);
      if (pos < 0) return escHtml(raw);
      return `${escHtml(raw.slice(0, pos))}<mark>${escHtml(raw.slice(pos, pos + normQ.length))}</mark>${escHtml(raw.slice(pos + normQ.length))}`;
    }

    let searchResults = [];
    function renderSearchDrop() {
      const q = searchQuery.trim();
      if (!q) {
        searchDrop.classList.remove("open");
        searchDrop.innerHTML = "";
        searchResults = [];
        return;
      }
      const normQ = stripAccents(q);
      searchResults = items.filter(it => it.searchHay.includes(normQ));
      if (searchSelIdx >= searchResults.length) searchSelIdx = 0;

      if (!searchResults.length) {
        searchDrop.innerHTML = `<div class="fr-s-empty">Không tìm thấy đề phù hợp với "${escHtml(q)}"…</div>`;
        searchDrop.classList.add("open");
        return;
      }
      searchDrop.innerHTML = searchResults.map((it, idx) => {
        const best = progress.examBest[it.ex.slug];
        const scorePart = best ? ` · ${(best.pct / 10).toFixed(1)}đ` : "";
        return `
          <button type="button" class="fr-s-item ${idx === searchSelIdx ? "active" : ""}" data-sidx="${it.idx}">
            <span class="fr-s-thumb" style="background:${it.theme.cover};color:${it.theme.ink};">
              <span>${escHtml(it.termShort)}</span>
              <span style="opacity:.75;">${it.isRE ? "RE" : "FE"}</span>
            </span>
            <span class="fr-s-info">
              <div class="fr-s-title">${highlightMatch(it.ex.title, q)}</div>
              <div class="fr-s-sub">${escHtml(it.ex.term || it.termShort)} · 60 câu${it.ex.date ? " · " + escHtml(it.ex.date) : ""}${scorePart}</div>
            </span>
          </button>
        `;
      }).join("");
      searchDrop.classList.add("open");
      searchDrop.querySelectorAll(".fr-s-item").forEach(btn => {
        btn.addEventListener("click", () => {
          const bookIdx = Number(btn.dataset.sidx);
          searchDrop.classList.remove("open");
          searchInput.blur();
          openFocus(bookIdx);
        });
      });
    }

    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      searchSelIdx = 0;
      applyFilters();
      renderSearchDrop();
    });
    searchInput.addEventListener("focus", () => {
      if (searchQuery.trim()) renderSearchDrop();
    });
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        searchDrop.classList.remove("open");
        searchInput.blur();
        return;
      }
      if (!searchResults.length) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        searchSelIdx = (searchSelIdx + 1) % searchResults.length;
        renderSearchDrop();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        searchSelIdx = (searchSelIdx - 1 + searchResults.length) % searchResults.length;
        renderSearchDrop();
      } else if (e.key === "Enter") {
        e.preventDefault();
        const chosen = searchResults[searchSelIdx];
        if (chosen) {
          searchDrop.classList.remove("open");
          searchInput.blur();
          openFocus(chosen.idx);
        }
      }
    });

    // My Shelf ("Kệ ôn") dropdown + arc flying animation
    function renderShelfUI(bump = false) {
      shelfCntEl.textContent = String(shelfSlugs.length);
      if (bump) {
        shelfBtn.classList.remove("bump");
        void shelfBtn.offsetWidth;
        shelfBtn.classList.add("bump");
      }
      if (!shelfSlugs.length) {
        shelfDrop.innerHTML = `<div class="fr-shelf-empty">Chưa có đề nào trên kệ ôn.<br/>Mở một cuốn sách và bấm <strong>Lưu vào kệ</strong>.</div>`;
        return;
      }
      const savedItems = shelfSlugs.map(slug => items.find(it => it.ex.slug === slug)).filter(Boolean);
      shelfDrop.innerHTML = `
        <div class="fr-shelf-head">Kệ ôn của bạn (${savedItems.length})</div>
        <div class="fr-shelf-grid">
          ${savedItems.map(it => `
            <button type="button" class="fr-shelf-mini" data-shelf-idx="${it.idx}">
              <span class="fr-shelf-cover" style="background:${it.theme.cover};color:${it.theme.ink};">
                <span>${escHtml(it.termShort)}</span>
                <span style="opacity:.75;font-size:8px;">${escHtml(it.typeLabel)}</span>
              </span>
              <span class="fr-shelf-mini-lbl">${escHtml(it.termShort)} ${it.isRE ? "RE" : "FE"}</span>
            </button>
          `).join("")}
        </div>
      `;
      shelfDrop.querySelectorAll(".fr-shelf-mini").forEach(btn => {
        btn.addEventListener("click", () => {
          shelfDrop.classList.remove("open");
          shelfBtn.setAttribute("aria-expanded", "false");
          openFocus(Number(btn.dataset.shelfIdx));
        });
      });
    }

    shelfBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !shelfDrop.classList.contains("open");
      shelfDrop.classList.toggle("open", willOpen);
      shelfBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    function flyCoverToShelf(bookIdx) {
      const b = books[bookIdx];
      const coverEl = b.el.querySelector(".b-front .cv");
      if (!coverEl) return;
      const from = coverEl.getBoundingClientRect();
      const to = shelfCntEl.getBoundingClientRect();
      const clone = document.createElement("div");
      clone.className = "fr-fly-clone";
      clone.style.left = `${from.left}px`;
      clone.style.top = `${from.top}px`;
      clone.style.width = `${Math.max(48, from.width)}px`;
      clone.style.height = `${Math.max(64, from.height)}px`;
      clone.style.background = b.item.theme.cover;
      clone.style.color = b.item.theme.ink;
      clone.style.display = "flex";
      clone.style.flexDirection = "column";
      clone.style.justifyContent = "space-between";
      clone.style.padding = "10px";
      clone.style.fontFamily = '"Inter Tight", sans-serif';
      clone.style.fontWeight = "700";
      clone.innerHTML = `<div style="font-size:11px;opacity:.8;">ITE302c</div><div style="font-size:26px;line-height:.95;letter-spacing:-.04em;">${escHtml(b.item.termShort)}</div><div style="font-size:12px;">${escHtml(b.item.typeLabel)}</div>`;
      document.body.appendChild(clone);

      const x0 = from.left + from.width / 2;
      const y0 = from.top + from.height / 2;
      const x2 = to.left + to.width / 2;
      const y2 = to.top + to.height / 2;
      const cx = (x0 + x2) / 2;
      const cy = Math.min(y0, y2) - 130;
      const t0 = performance.now();
      const dur = 900;

      function tickFly(now) {
        const u = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - u, 3);
        const inv = 1 - ease;
        const x = inv * inv * x0 + 2 * inv * ease * cx + ease * ease * x2;
        const y = inv * inv * y0 + 2 * inv * ease * cy + ease * ease * y2;
        const sc = 1 - ease * 0.92;
        const rot = ease * 380;
        clone.style.transform = `translate3d(${x - x0}px, ${y - y0}px, 0) rotate(${rot}deg) scale(${sc})`;
        clone.style.opacity = String(1 - Math.max(0, (u - 0.72) / 0.28));
        if (u < 1) {
          requestAnimationFrame(tickFly);
        } else {
          clone.remove();
          renderShelfUI(true);
        }
      }
      requestAnimationFrame(tickFly);
    }

    // Focus View (open book + swing cover after 650ms + side panel)
    function renderFocusPanel(animateIn = true) {
      if (focusIdx === null) return;
      const it = items[focusIdx];
      const best = progress.examBest[it.ex.slug];
      const done = it.qs.filter(q => progress.mastered[q.cid]).length;
      const isSaved = shelfSlugs.includes(it.ex.slug);
      const isOpen = focusOpenManual !== null ? focusOpenManual : true;

      const scoreBadge = best
        ? `<span class="fr-p-score-badge ${best.pct < 50 ? "fail" : ""}">${(best.pct / 10).toFixed(1)}đ (${best.score}/${best.total})</span>`
        : "";

      panelEl.classList.remove("in");
      panelEl.innerHTML = `
        <div class="fr-p-eyebrow">
          <span>${escHtml(it.ex.term || it.termShort)} · ${escHtml(it.typeLabel)}${it.ex.date ? " · " + escHtml(it.ex.date) : ""}</span>
          ${scoreBadge}
        </div>
        <h3 class="fr-p-title">${escHtml(it.ex.title)}</h3>
        ${it.ex.code ? `<div class="fr-p-author">${escHtml(it.ex.code)}</div>` : ""}
        <div class="fr-p-meta">
          <div>
            <div class="fr-p-meta-k">Số câu</div>
            <div class="fr-p-meta-v">${it.qs.length} câu</div>
          </div>
          <div>
            <div class="fr-p-meta-k">Đã thuộc</div>
            <div class="fr-p-meta-v">${done}/${it.qs.length}</div>
          </div>
          <div>
            <div class="fr-p-meta-k">Cao nhất</div>
            <div class="fr-p-meta-v">${best ? (best.pct / 10).toFixed(1) + "đ" : "—"}</div>
          </div>
        </div>
        <div class="fr-p-exam-actions">
          <button type="button" class="fr-p-btn" id="frBtnPractice">${uiIcon("book")}<span>Ôn tập</span></button>
          <button type="button" class="fr-p-btn primary" id="frBtnExam">${uiIcon("exam")}<span>Thi 60'</span></button>
          <button type="button" class="fr-p-btn" id="frBtnFc">${uiIcon("flashcard")}<span>Flashcard</span></button>
        </div>
        <div class="fr-p-book-actions">
          <button type="button" class="fr-p-btn subtle" id="frBtnToggleCover">${isOpen ? "Đóng bìa" : "Mở bìa"}</button>
          <button type="button" class="fr-p-btn subtle ${isSaved ? "saved" : ""}" id="frBtnSaveShelf">${isSaved ? "Đã lưu ✓" : "+ Lưu kệ"}</button>
        </div>
      `;

      $("frBtnPractice").addEventListener("click", () => launchExam(it.ex.slug, "practice"));
      $("frBtnExam").addEventListener("click", () => launchExam(it.ex.slug, "exam"));
      $("frBtnFc").addEventListener("click", () => launchExamFc(it.ex.slug));
      $("frBtnToggleCover").addEventListener("click", () => {
        clearTimeout(focusOpenTimer);
        const curOpen = focusOpenManual !== null ? focusOpenManual : books[focusIdx].p.open > 0.45;
        focusOpenManual = !curOpen;
        $("frBtnToggleCover").textContent = focusOpenManual ? "Đóng bìa" : "Mở bìa";
      });
      $("frBtnSaveShelf").addEventListener("click", () => {
        const idxSaved = shelfSlugs.indexOf(it.ex.slug);
        if (idxSaved >= 0) {
          shelfSlugs.splice(idxSaved, 1);
          saveShelf();
          renderShelfUI(false);
          $("frBtnSaveShelf").classList.remove("saved");
          $("frBtnSaveShelf").textContent = "+ Lưu kệ";
          showFrToast("Đã gỡ khỏi kệ");
        } else {
          shelfSlugs.unshift(it.ex.slug);
          saveShelf();
          $("frBtnSaveShelf").classList.add("saved");
          $("frBtnSaveShelf").textContent = "Đã lưu ✓";
          flyCoverToShelf(focusIdx);
          showFrToast("Đã lưu vào kệ");
        }
      });

      const activeList = getActiveIndices();
      const pos = Math.max(0, activeList.indexOf(focusIdx));
      focusPosEl.textContent = `${pos + 1} / ${Math.max(1, activeList.length)}`;

      if (animateIn) {
        requestAnimationFrame(() => requestAnimationFrame(() => panelEl.classList.add("in")));
      } else {
        panelEl.classList.add("in");
      }
    }

    function openFocus(bookIdx) {
      clearTimeout(focusOpenTimer);
      focusIdx = bookIdx;
      focusOpenManual = false; // start closed, swing open at 650ms!
      hoverIdx = null;
      if (tooltipVisible) {
        tooltipVisible = false;
        tooltipEl.classList.remove("show");
      }
      searchDrop.classList.remove("open");
      shelfDrop.classList.remove("open");
      room.classList.add("is-focus");
      renderFocusPanel(true);

      // Smoothly frame the Folio Room if partially scrolled off-screen
      if (!isFullscreen) {
        const r = room.getBoundingClientRect();
        if (r.top < 54 || r.bottom > window.innerHeight + 20) {
          room.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }

      focusOpenTimer = setTimeout(() => {
        if (focusIdx === bookIdx && focusOpenManual === false) {
          focusOpenManual = true;
          const btn = $("frBtnToggleCover");
          if (btn) btn.textContent = "Đóng bìa";
        }
      }, 650);
    }

    function closeFocus() {
      if (focusIdx === null) return;
      clearTimeout(focusOpenTimer);
      focusIdx = null;
      focusOpenManual = null;
      room.classList.remove("is-focus");
      panelEl.classList.remove("in");
    }

    function stepFocus(dir) {
      if (focusIdx === null) return;
      const list = getActiveIndices();
      if (!list.length) return;
      const cur = list.indexOf(focusIdx);
      const next = list[(cur + dir + list.length) % list.length];
      openFocus(next);
    }

    closeBtn.addEventListener("click", closeFocus);
    prevBtn.addEventListener("click", () => stepFocus(-1));
    nextBtn.addEventListener("click", () => stepFocus(1));

    // Empty stage interactions: cursor parallax, drag-to-spin, passive wheel spin, click-bg-to-close
    room.addEventListener("pointerenter", () => {
      roomRectDirty = true;
    });

    room.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const rect = getRoomRect();
      mx = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));
      my = Math.max(0, Math.min(1, (e.clientY - rect.top) / (rect.height || 1)));
      pointerInside = true;

      if (hoverIdx !== null && focusIdx === null && dragBook === null && dragStage === null) {
        if (tooltipIdx !== hoverIdx) {
          tooltipIdx = hoverIdx;
          const it = items[hoverIdx];
          const best = progress.examBest[it.ex.slug];
          tooltipEl.innerHTML = `${escHtml(it.ex.title)}<span>${best ? (best.pct / 10).toFixed(1) + "đ" : "60 câu"}</span>`;
        }
        tooltipEl.style.transform = `translate3d(${(e.clientX - rect.left).toFixed(1)}px, ${(e.clientY - rect.top).toFixed(1)}px, 0) translate(-50%, -135%)`;
        if (!tooltipVisible) {
          tooltipVisible = true;
          tooltipEl.classList.add("show");
        }
      } else if (tooltipVisible) {
        tooltipVisible = false;
        tooltipEl.classList.remove("show");
      }
    });

    room.addEventListener("pointerleave", () => {
      pointerInside = false;
      hoverIdx = null;
      if (tooltipVisible) {
        tooltipVisible = false;
        tooltipEl.classList.remove("show");
      }
    });

    stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (e.target.closest(".fr-book")) return;
      shelfDrop.classList.remove("open");
      searchDrop.classList.remove("open");
      roomRectDirty = true;
      const rect = getRoomRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      dragStage = { pointerId: e.pointerId, startX: px, startY: py, lastX: px, moved: false };
      if (focusIdx === null && layout === "orbit") stage.classList.add("is-spinning");
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    });

    stage.addEventListener("pointermove", (e) => {
      if (!dragStage || dragStage.pointerId !== e.pointerId) return;
      const rect = getRoomRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const dx = px - dragStage.lastX;
      dragStage.lastX = px;
      if (Math.hypot(px - dragStage.startX, py - dragStage.startY) >= 6) dragStage.moved = true;
      if (focusIdx === null && layout === "orbit") {
        phaseV += dx * 0.00055;
      }
    });

    const endStageDrag = (e) => {
      if (!dragStage || dragStage.pointerId !== e.pointerId) return;
      const wasMoved = dragStage.moved;
      dragStage = null;
      stage.classList.remove("is-spinning");
      try { stage.releasePointerCapture(e.pointerId); } catch (err) {}
      if (!wasMoved && focusIdx !== null) closeFocus();
    };
    stage.addEventListener("pointerup", endStageDrag);
    stage.addEventListener("pointercancel", endStageDrag);

    // Wheel spins orbit ring (non-blocking when embedded on Home; locks scroll in Fullscreen!)
    room.addEventListener("wheel", (e) => {
      if (focusIdx !== null || layout !== "orbit") return;
      if (e.target.closest(".fr-search-drop, .fr-shelf-drop")) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      phaseV += delta * 0.00009;
      if (isFullscreen || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
      }
    }, { passive: false });

    // Close dropdowns on outside click
    document.addEventListener("click", (e) => {
      if (!searchWrap.contains(e.target)) searchDrop.classList.remove("open");
      if (!shelfWrap.contains(e.target)) {
        shelfDrop.classList.remove("open");
        shelfBtn.setAttribute("aria-expanded", "false");
      }
    });

    // Update dynamic scores & mastered progress on covers, page 1, counter, and open panel
    function refreshProgress() {
      let doneExams = 0;
      items.forEach((it, i) => {
        const best = progress.examBest[it.ex.slug];
        if (best) doneExams += 1;
        const done = it.qs.filter(q => progress.mastered[q.cid]).length;

        const cvScore = books[i].el.querySelector(`[data-cv-score="${i}"]`);
        if (cvScore) {
          if (best) {
            cvScore.className = `cv-score ${best.pct < 50 ? "fail" : ""}`;
            cvScore.textContent = `${(best.pct / 10).toFixed(1)}đ`;
          } else {
            cvScore.className = "";
            cvScore.textContent = it.ex.date || it.year;
          }
        }

        const p1Note = books[i].el.querySelector(`[data-p1-note="${i}"]`);
        if (p1Note) {
          p1Note.textContent = `Thuộc ${done}/${it.qs.length} · ${it.hotCnt} hay ra thi`;
        }

        const p1Score = books[i].el.querySelector(`[data-p1-score="${i}"]`);
        if (p1Score) {
          p1Score.textContent = best ? `${(best.pct / 10).toFixed(1)}đ` : (it.ex.date || it.year);
        }
      });

      counterEl.textContent = doneExams > 0
        ? `16 đề · Đã thi ${doneExams}/16`
        : `16 đề · 960 câu`;

      tooltipIdx = -1;
      renderShelfUI(false);
      if (focusIdx !== null) renderFocusPanel(false);
    }

    // Pre-allocated depth sort table (zero per-frame allocations)
    const order = items.map((_, i) => ({ i, depth: 0 }));

    let rafId = 0;
    let lastNow = 0;
    let elapsed = 0;
    let isHomeActive = true;
    let isInViewport = true;
    let isPageVisible = !document.hidden;

    function computeTargets(tSec) {
      const nActive = cachedActiveList.length;
      const isMobile = W < 760;
      const cx = W * 0.5;
      const cy = H * 0.53;
      const pxCursor = mx * W;
      const pyCursor = my * H;

      // Grid geometry
      let cols = 8;
      if (isMobile) cols = nActive <= 9 ? 3 : 4;
      else if (W < 1020) cols = Math.min(nActive, 6);
      else cols = nActive <= 4 ? nActive : (nActive <= 6 ? nActive : (nActive <= 8 ? 4 : 8));
      cols = Math.max(1, cols);
      const rows = Math.max(1, Math.ceil(nActive / cols));
      const gridAreaH = isMobile ? H * 0.46 : H * 0.44;
      const gridAreaW = W * (isMobile ? 0.90 : 0.90);
      const gridScale = Math.min(
        isMobile ? 0.68 : 0.78,
        (gridAreaH / rows) / (BH * 1.15),
        (gridAreaW / cols) / (BW * 1.15)
      );
      const cellW = BW * gridScale * 1.16;
      const cellH = BH * gridScale * 1.16;
      const gridTopY = (isMobile ? H * 0.68 : H * 0.695) - ((rows - 1) * cellH) / 2;
      const invActive = 1 / Math.max(1, nActive);
      const phaseNorm = phase / (Math.PI * 2);
      const clearHalfW = 0.24 * W;
      const clearLift = isFullscreen ? (0.12 * H + 0.22 * BH) : (0.06 * H + 0.12 * BH);
      const repelR = 1.25 * BW;

      for (let i = 0; i < books.length; i++) {
        const b = books[i];
        const t = b.t;
        if (!b.released && elapsed >= b.releaseAt) b.released = true;

        // Intro hold at center before staggered burst
        if (!b.released) {
          t.x = W * 0.5;
          t.y = H * 0.52;
          t.z = -40;
          t.rx = 0;
          t.ry = 0;
          t.rz = b.baseTilt;
          t.s = 0.15;
          t.o = 0;
          t.open = 0;
          continue;
        }

        // Dragged book follows pointer tightly
        if (dragBook && dragBook.idx === i) {
          t.x = dragBook.curX;
          t.y = dragBook.curY;
          t.z = 110;
          t.s = 1.1;
          t.o = 1;
          t.rz = b.baseTilt + Math.max(-35, Math.min(35, dragBook.vx * 2.2));
          t.ry = Math.max(-32, Math.min(32, dragBook.vx * 3));
          t.rx = Math.max(-28, Math.min(28, -dragBook.vy * 3));
          t.open = 0.04;
          continue;
        }

        // Focus Mode
        if (focusIdx !== null) {
          if (i === focusIdx) {
            if (isMobile) {
              const sFocus = Math.min(1.18, (0.31 * H) / BH, (0.44 * W) / BW);
              t.s = sFocus;
              t.x = W * 0.5 + (focusOpenManual ? BW * sFocus * 0.44 : 0);
              t.y = H * 0.27;
            } else {
              const maxScaleByWidth = (0.52 * W - 46) / (2.02 * BW);
              const sFocus = Math.min(1.58, (0.55 * H) / BH, maxScaleByWidth);
              t.s = Math.max(0.75, sFocus);
              t.x = Math.max(BW * t.s * 1.48 + 24, 0.52 * W - (BW * t.s) / 2 - 22);
              t.y = H * 0.50;
            }
            t.z = 120;
            t.rz = 0;
            t.rx = (my - 0.5) * -3.5;
            t.ry = -4 + (mx - 0.5) * 6;
            t.o = 1;
            t.open = focusOpenManual ? 0.92 : 0.06;
          } else {
            // Fly other books radially outward and fade out
            const ang = Math.atan2(b.p.y - H * 0.5, b.p.x - W * 0.5) || (i * 0.4);
            t.x = W * 0.5 + Math.cos(ang) * W * 0.68;
            t.y = H * 0.5 + Math.sin(ang) * H * 0.68;
            t.z = -90;
            t.rx = 0;
            t.ry = 0;
            t.rz = b.baseTilt * 1.6;
            t.s = 0.72;
            t.o = 0;
            t.open = 0;
          }
          continue;
        }

        // Filtered-out inactive book falls below screen
        if (!b.active) {
          t.x = t.x || cx;
          t.y = H + BH * 1.25;
          t.z = -120;
          t.rx = 18;
          t.ry = 0;
          t.rz = b.baseTilt * 2.2;
          t.s = 0.6;
          t.o = 0;
          t.open = 0;
          continue;
        }

        const slot = slotOf[i];
        const depth = 0.6 + b.seed * 0.8;

        if (layout === "grid") {
          const r = Math.floor(slot / cols);
          const c = slot % cols;
          const itemsInRow = r === rows - 1 ? (nActive - r * cols) : cols;
          const rowStartX = W * 0.5 - ((itemsInRow - 1) * cellW) / 2;
          let gx = rowStartX + c * cellW + (mx - 0.5) * -12 * depth;
          let gy = gridTopY + r * cellH + (my - 0.5) * -8 * depth;
          let gz = 0;
          let gs = gridScale;
          let grz = b.baseTilt * 0.16;
          let gOpen = 0;

          if (hoverIdx === i) {
            gz = 70;
            gs = gridScale * 1.12;
            grz = 0;
            gOpen = 0.08;
          }
          t.x = gx;
          t.y = gy;
          t.z = gz;
          t.rx = (my - 0.5) * -10;
          t.ry = (mx - 0.5) * 14;
          t.rz = grz;
          t.s = gs;
          t.o = 1;
          t.open = gOpen;
          continue;
        }

        // ORBIT MODE (Arc-length evenly spaced superellipse)
        const u = phaseNorm + slot * invActive;
        sampleRingAt(u, ringPt);
        let ox = ringPt.x;
        let oy = ringPt.y;
        let os = 1;

        // Top clearance for wordmark & pill search (gently rises & parts around search bar)
        if (oy < 0 && Math.abs(ox) < clearHalfW) {
          const k = Math.cos((ox / clearHalfW) * (Math.PI * 0.5));
          oy -= k * clearLift;
          ox += (ox < 0 ? -1 : 1) * k * 0.055 * W;
          os *= (1 - 0.24 * k);
        }

        let x = cx + ox + (mx - 0.5) * -38 * depth;
        let y = cy + oy + (my - 0.5) * -26 * depth + Math.sin(tSec * 0.7 + i * 1.7) * 5;
        let z = (b.seed - 0.5) * 24;
        let rz = b.baseTilt + Math.sin(tSec * 0.55 + i * 1.3) * 2.2;
        let open = 0;

        // Cursor repel inside 1.25 * BW (when not hovering this exact book)
        if (pointerInside && !isCoarsePointer && hoverIdx !== i) {
          const dx = x - pxCursor;
          const dy = y - pyCursor;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.000001 && distSq < repelR * repelR) {
            const dist = Math.sqrt(distSq);
            const push = (1 - dist / repelR) * 0.35 * BW;
            x += (dx / dist) * push;
            y += (dy / dist) * push;
          }
        }

        // Hover lift + straighten + slight cover crack
        if (hoverIdx === i) {
          z = 70;
          os *= 1.07;
          rz *= 0.45;
          open = 0.06;
        }

        t.x = x;
        t.y = y;
        t.z = z;
        t.rx = (my - 0.5) * -16;
        t.ry = (mx - 0.5) * 22;
        t.rz = rz;
        t.s = os;
        t.o = 1;
        t.open = open;
      }
    }

    function tick(now) {
      if (!rafId) return;
      const dt = lastNow ? Math.min(0.033, (now - lastNow) / 1000) : 0.016;
      lastNow = now;
      elapsed += dt;

      if (focusIdx === null && layout === "orbit") {
        phase += 0.035 * dt + phaseV;
        phaseV *= 0.93;
      } else {
        phaseV *= 0.85;
      }

      computeTargets(elapsed);

      // Unrolled 4-substep spring integration (zero dynamic key lookup)
      const sub = dt * 0.25;
      const nBooks = books.length;
      for (let i = 0; i < nBooks; i++) {
        const b = books[i];
        const p = b.p;
        const v = b.v;
        const t = b.t;
        const isDragged = dragBook && dragBook.idx === i;
        if (isDragged) {
          p.x = t.x;
          p.y = t.y;
          v.x = 0;
          v.y = 0;
        }
        for (let step = 0; step < 4; step++) {
          if (!isDragged) {
            v.x += ((t.x - p.x) * 120 - v.x * 17) * sub;
            p.x += v.x * sub;
            v.y += ((t.y - p.y) * 120 - v.y * 17) * sub;
            p.y += v.y * sub;
          }
          v.z += ((t.z - p.z) * 140 - v.z * 20) * sub;
          p.z += v.z * sub;
          v.rx += ((t.rx - p.rx) * 160 - v.rx * 18) * sub;
          p.rx += v.rx * sub;
          v.ry += ((t.ry - p.ry) * 160 - v.ry * 18) * sub;
          p.ry += v.ry * sub;
          v.rz += ((t.rz - p.rz) * 120 - v.rz * 15) * sub;
          p.rz += v.rz * sub;
          v.s += ((t.s - p.s) * 170 - v.s * 21) * sub;
          p.s += v.s * sub;
          v.o += ((t.o - p.o) * 90 - v.o * 19) * sub;
          p.o += v.o * sub;
          v.open += ((t.open - p.open) * 110 - v.open * 20) * sub;
          p.open += v.open * sub;
        }
        order[i].i = i;
        order[i].depth = p.z + (i === focusIdx ? 500 : 0) + (isDragged ? 400 : 0) + (i === hoverIdx ? 200 : 0);
      }

      // In-place depth sort
      order.sort((a, b) => a.depth - b.depth);

      const halfRW = BW * SS * 0.5;
      const halfRH = BH * SS * 0.5;
      const invSS = 1 / SS;
      const halfBWPad = BW * 0.5 + 32;
      const halfBHPad = BH * 0.5 + 32;

      for (let rank = 0; rank < nBooks; rank++) {
        const idx = order[rank].i;
        const b = books[idx];
        const p = b.p;
        const clampedO = p.o <= 0 ? 0 : (p.o >= 1 ? 1 : p.o);

        // Skip DOM updates for fully hidden off-screen / faded-out books
        if (clampedO < 0.004 && b.t.o === 0) {
          if (!b._lastHidden) {
            b._lastHidden = true;
            b.el.style.visibility = "hidden";
            b.sh.style.visibility = "hidden";
          }
          continue;
        }
        if (b._lastHidden) {
          b._lastHidden = false;
          b.el.style.visibility = "";
          b.sh.style.visibility = "";
        }

        const zIdx = 10 + rank;
        if (zIdx !== b._lastZ) {
          b._lastZ = zIdx;
          b.el.style.zIndex = String(zIdx);
        }

        const oStr = clampedO >= 0.996 ? "" : clampedO.toFixed(3);
        if (oStr !== b._lastO) {
          b._lastO = oStr;
          b.el.style.opacity = oStr;
        }

        const sc = Math.max(0.05, p.s) * invSS;
        const tx = `translate3d(${(p.x - halfRW).toFixed(1)}px,${(p.y - halfRH).toFixed(1)}px,${p.z.toFixed(1)}px) rotateZ(${p.rz.toFixed(2)}deg) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) scale3d(${sc.toFixed(4)},${sc.toFixed(4)},${sc.toFixed(4)})`;
        if (tx !== b._lastTx) {
          b._lastTx = tx;
          b.el.style.transform = tx;
        }

        const clampedOpen = p.open <= 0.0015 ? 0 : (p.open >= 1 ? 1 : Math.round(p.open * 1000) * 0.001);
        const needInterior = idx === focusIdx || clampedOpen > 0;
        if (needInterior !== b._hasInterior) {
          b._hasInterior = needInterior;
          b.el.classList.toggle("has-interior", needInterior);
        }

        if (clampedOpen !== b._lastOpen) {
          b._lastOpen = clampedOpen;
          b.frontEl.style.transform = clampedOpen === 0
            ? ""
            : `translateZ(calc(var(--rd) / 2)) rotateY(${(-clampedOpen * 158).toFixed(2)}deg)`;
        }

        const isOpenNow = idx === focusIdx && clampedOpen > 0.45;
        if (isOpenNow !== b._isOpen) {
          b._isOpen = isOpenNow;
          b.el.classList.toggle("is-open", isOpenNow);
        }

        const gx = p.ry * 1.6 - p.rx * 0.8;
        if (Math.abs(gx - b._lastGx) > 0.65) {
          b._lastGx = gx;
          b.sheenEl.style.transform = `translate3d(${gx.toFixed(1)}%,0,0)`;
        }

        // Pre-blurred floor shadow (pure GPU transform + opacity, zero blur shader pass)
        const lift = p.z > 0 ? p.z : 0;
        const sxOff = 10 + lift * 0.22;
        const syOff = 18 + lift * 0.30;
        const shOp = clampedO * Math.max(0.12, 0.78 - lift * 0.0042);
        const shOpStr = shOp.toFixed(2);
        if (shOpStr !== b._lastShO) {
          b._lastShO = shOpStr;
          b.sh.style.opacity = shOpStr;
        }

        const shScale = Math.max(0.05, p.s) * (1 + lift * 0.0012);
        const shTx = `translate3d(${(p.x - halfBWPad + sxOff).toFixed(1)}px,${(p.y - halfBHPad + syOff).toFixed(1)}px,0px) rotateZ(${p.rz.toFixed(2)}deg) scale(${shScale.toFixed(3)})`;
        if (shTx !== b._lastShTx) {
          b._lastShTx = shTx;
          b.sh.style.transform = shTx;
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (rafId) return;
      lastNow = 0;
      rafId = requestAnimationFrame(tick);
    }
    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }
    function syncRunning() {
      if (isHomeActive && (isInViewport || isFullscreen) && isPageVisible) {
        startLoop();
        startMiniTimer();
      } else {
        stopLoop();
        stopMiniTimer();
      }
    }

    // Pause physics & mini-flip whenever scrolled off-screen or tab is backgrounded
    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver((entries) => {
        if (!entries || !entries.length) return;
        isInViewport = entries[0].isIntersecting;
        if (isInViewport) roomRectDirty = true;
        syncRunning();
      }, { threshold: 0.01 });
      io.observe(room);
    }
    document.addEventListener("visibilitychange", () => {
      isPageVisible = !document.hidden;
      syncRunning();
    });
    window.addEventListener("scroll", () => { roomRectDirty = true; }, { passive: true });

    // ResizeObserver keeps stage geometry crisp on resize / viewport switch
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => measureStage());
      ro.observe(room);
    } else {
      window.addEventListener("resize", measureStage);
    }

    // Initialize measurements, positions at center for intro burst, and loops
    measureStage();
    books.forEach(b => {
      b.p.x = W * 0.5;
      b.p.y = H * 0.52;
    });
    refreshProgress();
    syncRunning();

    return {
      refreshProgress,
      setFullscreen,
      isFocus: () => focusIdx !== null,
      isFullscreen: () => isFullscreen,
      isOrbitLayout: () => layout === "orbit",
      stepFocus,
      closeFocus,
      openFirstBook() {
        const list = getActiveIndices();
        if (list.length) openFocus(list[0]);
      },
      toggleBookOpen() {
        if (focusIdx === null) return;
        const cur = focusOpenManual !== null ? focusOpenManual : books[focusIdx].p.open > 0.45;
        focusOpenManual = !cur;
        renderFocusPanel();
      },
      spinOrbit(delta) {
        if (focusIdx === null && layout === "orbit") phaseV += delta;
      },
      rotateOrbit(dPhase) {
        if (focusIdx !== null || layout !== "orbit") return;
        phase += dPhase * 0.72;
        phaseV = phaseV * 0.58 + dPhase * 0.24;
      },
      onEnterHome() {
        isHomeActive = true;
        roomRectDirty = true;
        measureStage();
        refreshProgress();
        syncRunning();
      },
      onLeaveHome() {
        isHomeActive = false;
        if (isFullscreen) setFullscreen(false);
        if (focusIdx !== null) closeFocus();
        searchDrop.classList.remove("open");
        shelfDrop.classList.remove("open");
        if (tooltipVisible) {
          tooltipVisible = false;
          tooltipEl.classList.remove("show");
        }
        syncRunning();
      },
      handleKeydown(e) {
        if (e.key === "/") {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
          return true;
        }
        if (e.key === "Escape") {
          if (focusIdx !== null) { e.preventDefault(); closeFocus(); return true; }
          if (isFullscreen) { e.preventDefault(); setFullscreen(false); return true; }
          if (shelfDrop.classList.contains("open")) { shelfDrop.classList.remove("open"); return true; }
          return false;
        }
        if (focusIdx !== null) {
          if (e.key === "ArrowLeft") { e.preventDefault(); stepFocus(-1); return true; }
          if (e.key === "ArrowRight") { e.preventDefault(); stepFocus(1); return true; }
        }
        return false;
      },
    };
  }

  function renderHome() {
    renderResumeStrip();
    const totalUnique = DATA.unique_questions.length;
    const masteredCnt = Object.keys(progress.mastered).length;
    const mistakesCnt = Object.keys(progress.mistakes).length;
    const bookmarksCnt = Object.keys(progress.bookmarks).length;
    const multiCnt = DATA.unique_questions.filter(q => q.choose > 1).length;
    const hotCnt = DATA.unique_questions.filter(q => q.appearances >= 3).length;
    const pctMastered = Math.round((masteredCnt / totalUnique) * 100);

    $("heroStats").innerHTML = `
      <div class="stat-box">
        <div class="stat-val primary">${DATA.meta.total_exams} đề · ${DATA.meta.total_exam_questions}</div>
        <div class="stat-label">Đề thi thật</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${totalUnique} câu</div>
        <div class="stat-label">Câu duy nhất</div>
      </div>
      <div class="stat-box">
        <div class="stat-val green">${masteredCnt}/${totalUnique} (${pctMastered}%)</div>
        <div class="stat-label">Đã thuộc</div>
      </div>
      <div class="stat-box">
        <div class="stat-val red">${hotCnt} câu</div>
        <div class="stat-label">Hay ra thi (≥3 đề)</div>
      </div>
    `;

    $("hotCountText").textContent = `${hotCnt} câu`;
    $("mistakesCountText").textContent = `${mistakesCnt} câu`;
    $("bookmarksCountText").textContent = `${bookmarksCnt} câu`;
    $("multiCountText").textContent = `${multiCnt} câu`;

    if (!examFolio) examFolio = createExamFolioRoom();
    if (examFolio) examFolio.refreshProgress();

    const topicGroups = {};
    DATA.meta.topics.forEach(t => { topicGroups[t] = []; });
    DATA.unique_questions.forEach(q => {
      if (!topicGroups[q.topic]) topicGroups[q.topic] = [];
      topicGroups[q.topic].push(q);
    });

    $("topicsGrid").innerHTML = Object.entries(topicGroups)
      .sort((a, b) => b[1].length - a[1].length)
      .map(([topic, qs]) => {
        const done = qs.filter(q => progress.mastered[q.cid]).length;
        const pct = Math.round((done / qs.length) * 100);
        return `
          <div class="topic-card">
            <div class="topic-name">${escHtml(TOPIC_VI[topic] || topic)}</div>
            <div>
              <div class="topic-bar-row">
                <span><strong>${qs.length}</strong> câu</span>
                <span>Đã thuộc: ${done}/${qs.length} (${pct}%)</span>
              </div>
              <div class="mini-progress"><span style="width:${pct}%"></span></div>
            </div>
            <div class="topic-actions">
              <button class="btn btn-secondary btn-xs" data-t-practice="${escHtml(topic)}">${uiIcon("book")}<span>Ôn tập</span></button>
              <button class="btn btn-primary btn-xs" data-t-learn="${escHtml(topic)}">${uiIcon("learn")}<span>Learn</span></button>
              <button class="btn btn-outline btn-xs" data-t-fc="${escHtml(topic)}">${uiIcon("flashcard")}<span>Thẻ</span></button>
            </div>
          </div>
        `;
      }).join("");

    $("topicsGrid").querySelectorAll("button[data-t-practice]").forEach(b => {
      b.addEventListener("click", () => {
        const t = b.dataset.tPractice;
        startSession({
          title: `Chuyên đề: ${TOPIC_VI[t] || t}`,
          mode: "practice",
          examSlug: "topic:" + t,
          questions: DATA.unique_questions.filter(q => q.topic === t),
        });
      });
    });
    $("topicsGrid").querySelectorAll("button[data-t-learn]").forEach(b => {
      b.addEventListener("click", () => {
        const key = "topic:" + b.dataset.tLearn;
        $("learnSourceSelect").value = key;
        initLearnPool(key);
        showView("learn");
      });
    });
    $("topicsGrid").querySelectorAll("button[data-t-fc]").forEach(b => {
      b.addEventListener("click", () => {
        openFlashcardDeck("topic:" + b.dataset.tFc, { switchView: true });
      });
    });
  }

  // ==================== FPT EOS PRO SIMULATOR ====================
  function prepareQuestion(rawQ, shuffleOpts) {
    const keys = Object.keys(rawQ.options).sort();
    if (!shuffleOpts) return { ...rawQ, options: { ...rawQ.options } };
    const entries = keys.map(k => ({ origKey: k, text: rawQ.options[k] }));
    const shuffled = shuffleArray(entries);
    const newOpts = {};
    const origToNew = {};
    shuffled.forEach((item, i) => {
      const nk = keys[i];
      newOpts[nk] = item.text;
      origToNew[item.origKey] = nk;
    });
    const newAns = rawQ.answer.split("").map(k => origToNew[k]).sort().join("");
    return { ...rawQ, options: newOpts, answer: newAns };
  }

  function mountQuizChrome() {
    if (!session) return;
    const eosWin = $("eosWindow");
    eosWin.classList.toggle("mode-exam", session.mode === "exam");
    eosWin.classList.toggle("mode-practice", session.mode !== "exam");

    const modeBadge = $("eosModeBadge");
    modeBadge.textContent = session.mode === "exam" ? "THI THẬT EOS" : "ÔN TẬP EOS";
    modeBadge.classList.toggle("exam", session.mode === "exam");

    $("quizTitle").textContent = session.title;
    $("quizMeta").textContent = `${session.questions.length} câu`;
    $("eosProgressLabel").textContent = "Tiến độ:";

    if (session.mode === "exam" && session.durationMin > 0) {
      $("quizTimer").style.display = "inline-flex";
      $("quizScorePill").style.display = "none";
      updateTimerDisplay();
    } else {
      $("quizTimer").style.display = "none";
      $("quizScorePill").style.display = "inline-flex";
    }
  }

  function startExamTimer() {
    pauseTimer();
    if (!session || session.mode !== "exam" || session.finished || session.durationMin <= 0) return;
    updateTimerDisplay();
    session.timerId = setInterval(() => {
      session.timeLeftSec -= 1;
      updateTimerDisplay();
      if (session.timeLeftSec % 5 === 0) saveSessions();
      if (session.timeLeftSec <= 0) {
        pauseTimer();
        finishSession(true);
      }
    }, 1000);
  }

  function pauseTimer() {
    if (session && session.timerId) {
      clearInterval(session.timerId);
      session.timerId = null;
    }
  }

  function startSession({ title, code = "", mode, examSlug, questions, durationMin = 0, forceShuffleQ = false, startIndex = 0 }) {
    if (!questions || questions.length === 0) {
      alert("Không có câu hỏi nào trong mục này!");
      return;
    }
    pauseTimer();
    const doShuffleQ = forceShuffleQ || ($("optShuffleQ").checked && mode !== "exam");
    const doShuffleOpt = $("optShuffleOpt").checked;

    let qList = questions.map(q => prepareQuestion(q, doShuffleOpt));
    if (doShuffleQ) qList = shuffleArray(qList);

    session = {
      title,
      code,
      mode,
      examSlug,
      questions: qList,
      index: Math.max(0, Math.min(startIndex, qList.length - 1)),
      answers: {},
      checked: {},
      flags: {},
      startedAt: Date.now(),
      timeLeftSec: durationMin * 60,
      durationMin,
      timerId: null,
      finished: false,
    };
    cmdState.unlockedInExam = false;

    mountQuizChrome();
    renderCurrentQuestion({ skipSync: true });
    showView("quiz");
  }

  function updateTimerDisplay() {
    if (!session) return;
    const el = $("quizTimer");
    el.textContent = formatTime(session.timeLeftSec);
    el.classList.toggle("danger", session.timeLeftSec <= 300);
  }

  function getSelectedStr(idx) {
    const set = session.answers[idx];
    if (!set || set.size === 0) return "";
    return Array.from(set).sort().join("");
  }

  function isQuestionCorrect(idx) {
    return getSelectedStr(idx) === session.questions[idx].answer;
  }

  function renderCurrentQuestion({ skipSync = false } = {}) {
    if (!session) return;
    const idx = session.index;
    const q = session.questions[idx];
    const total = session.questions.length;
    const selected = session.answers[idx] || new Set();
    const isChecked = !!session.checked[idx];
    const isPractice = session.mode === "practice";
    const optKeys = Object.keys(q.options).sort();
    const ansSet = new Set(q.answer.split(""));

    const doneCount = isPractice
      ? Object.keys(session.checked).length
      : Object.values(session.answers).filter(s => s && s.size > 0).length;
    const pctDone = Math.round((doneCount / total) * 100);
    $("quizProgressFill").style.width = `${pctDone}%`;
    $("navAnsweredCount").textContent = `${doneCount}/${total} (${pctDone}%)`;
    $("paletteMetaCount").textContent = `Câu ${idx + 1} / ${total}`;

    if (isPractice) {
      const checkedIdxs = Object.keys(session.checked).map(Number);
      const right = checkedIdxs.filter(i => isQuestionCorrect(i)).length;
      $("quizScorePill").textContent = `Đúng: ${right}/${checkedIdxs.length}`;
    }

    const chBadge = $("qChooseBadge");
    chBadge.textContent = q.choose > 1 ? `(Choose ${q.choose} answers)` : "(Choose 1 answer)";
    chBadge.classList.toggle("multi", q.choose > 1);

    $("eosCheckboxes").innerHTML = optKeys.map(k => {
      const isSel = selected.has(k);
      let cls = "eos-chk-item";
      let mark = "";
      if (isPractice && isChecked) {
        cls += " disabled";
        if (ansSet.has(k) && isSel) { cls += " correct"; mark = " ✓"; }
        else if (ansSet.has(k) && !isSel) { cls += " missed"; mark = " ✓"; }
        else if (!ansSet.has(k) && isSel) { cls += " wrong"; mark = " ✗"; }
      } else if (isSel) {
        cls += " selected";
      }
      return `
        <label class="${cls}" data-eos-chk="${k}">
          <input type="checkbox" ${isSel ? "checked" : ""} ${isPractice && isChecked ? "disabled" : ""} />
          <span>${k}${mark}</span>
        </label>
      `;
    }).join("");

    $("eosCheckboxes").querySelectorAll("label[data-eos-chk]").forEach(lbl => {
      lbl.addEventListener("click", (e) => {
        e.preventDefault();
        handleSelectOption(lbl.dataset.eosChk);
      });
    });

    const flagBtn = $("btnToggleFlag");
    flagBtn.classList.toggle("active", !!session.flags[idx]);
    flagBtn.textContent = session.flags[idx] ? "Đã gắn cờ" : "Gắn cờ";

    const bmBtn = $("btnToggleBookmark");
    const isBm = !!progress.bookmarks[q.cid];
    bmBtn.classList.toggle("active", isBm);
    bmBtn.innerHTML = `${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span>`;

    $("qNumberBadge").textContent = q.q_num ? `Question ${idx + 1} / ${total} (Gốc #${q.q_num})` : `Question ${idx + 1} / ${total} (${q.cid})`;
    $("qTopicBadge").textContent = TOPIC_VI[q.topic] || q.topic;
    const uInfo = uniqueMap.get(q.cid);
    const appBadge = $("qAppearBadge");
    if (uInfo && uInfo.appearances >= 2) {
      appBadge.style.display = "inline-block";
      appBadge.textContent = `Ra thi ${uInfo.appearances} đề`;
    } else {
      appBadge.style.display = "none";
    }

    const viKey = viKeyOf(q);
    const viEntry = viAutoTranslate ? getCachedVi(q) : null;
    const viLoading = viAutoTranslate && !viEntry && !viErrors.has(viKey);
    setTranslateBtnState($("btnQuizTranslate"), { active: viAutoTranslate, loading: viLoading });

    $("qText").textContent = q.question;
    const qViBox = $("qTextVi");
    if (viAutoTranslate) {
      qViBox.style.display = "block";
      if (viEntry) {
        qViBox.className = "vi-q-box";
        qViBox.innerHTML = `<span class="vi-tag">VI</span>${escHtml(viEntry.q)}`;
      } else if (viErrors.has(viKey)) {
        qViBox.className = "vi-q-box is-error";
        qViBox.textContent = "Không thể kết nối API dịch. Bấm lại Dịch VI để thử lại.";
      } else {
        qViBox.className = "vi-q-box is-loading";
        qViBox.textContent = "Đang dịch câu hỏi và đáp án sang tiếng Việt...";
        translateQuestionVi(q)
          .then(() => {
            if (session && session.questions[session.index] && viKeyOf(session.questions[session.index]) === viKey && activeViewName() === "quiz") {
              renderCurrentQuestion({ skipSync: true });
            }
          })
          .catch(() => {
            if (session && session.questions[session.index] && viKeyOf(session.questions[session.index]) === viKey && activeViewName() === "quiz") {
              renderCurrentQuestion({ skipSync: true });
            }
          });
      }
      if (viEntry && session.questions[idx + 1]) prefetchViQuestion(session.questions[idx + 1]);
    } else {
      qViBox.style.display = "none";
    }

    if (q.has_figure && q.figure_rel) {
      $("qFigureWrap").style.display = "block";
      $("qFigureImg").src = q.figure_rel;
    } else {
      $("qFigureWrap").style.display = "none";
    }

    $("optionsList").innerHTML = optKeys.map(k => {
      const isSel = selected.has(k);
      let cls = "option-btn";
      let statusTxt = "";
      if (isPractice && isChecked) {
        if (ansSet.has(k) && isSel) { cls += " correct"; statusTxt = "✓ Đúng"; }
        else if (ansSet.has(k) && !isSel) { cls += " missed"; statusTxt = "✓ Đáp án đúng"; }
        else if (!ansSet.has(k) && isSel) { cls += " wrong"; statusTxt = "✗ Sai"; }
      } else if (isSel) {
        cls += " selected";
      }
      const optVi = viEntry ? getOptVi(viEntry, q.options[k]) : "";
      return `
        <button class="${cls}" data-opt="${k}" ${isPractice && isChecked ? "disabled" : ""}>
          <span class="opt-key">${k}</span>
          <span class="opt-text">${escHtml(q.options[k])}${optVi ? `<span class="opt-vi">${escHtml(optVi)}</span>` : ""}</span>
          ${statusTxt ? `<span class="opt-status">${statusTxt}</span>` : ""}
        </button>
      `;
    }).join("");

    $("optionsList").querySelectorAll(".option-btn").forEach(btn => {
      btn.addEventListener("click", () => handleSelectOption(btn.dataset.opt));
    });

    const needMultiCheck = isPractice && q.choose > 1 && !isChecked;
    $("qCheckRow").style.display = needMultiCheck ? "flex" : "none";
    $("eosLeftCheckWrap").style.display = needMultiCheck ? "block" : "none";
    if (needMultiCheck) {
      const dis = selected.size === 0;
      const hint = `Đã chọn ${selected.size}/${q.choose} đáp án`;
      $("btnCheckAnswer").disabled = dis;
      $("btnCheckAnswerLeft").disabled = dis;
      $("qCheckHint").textContent = hint;
      $("qCheckHintLeft").textContent = hint;
    }

    const expBox = $("explanationBox");
    if (isPractice && isChecked) {
      const ok = isQuestionCorrect(idx);
      expBox.style.display = "block";
      expBox.className = `explanation-box ${ok ? "is-correct" : "is-wrong"}`;
      $("expHeader").textContent = ok
        ? `✓ Chính xác — Đáp án: ${q.answer.split("").join(", ")}`
        : `✗ Chưa đúng — Đáp án: ${q.answer.split("").join(", ")}`;
      $("expBody").innerHTML = formatExp(q.explanation);
      if (uInfo && uInfo.exams && uInfo.exams.length) {
        $("expAppearances").innerHTML = `<strong>Xuất hiện trong ${uInfo.appearances} đề:</strong> ${uInfo.exams.map(escHtml).join(" · ")}`;
      } else {
        $("expAppearances").textContent = "";
      }
    } else {
      expBox.style.display = "none";
    }

    $("btnPrevQ").disabled = idx === 0;
    $("btnNextQ").textContent = idx === total - 1 ? "Nộp bài ✓" : "Tiếp →";

    renderPalette();
    updateMobileSlimBars();
    if (!skipSync) syncHash(false);
  }

  function handleSelectOption(letter) {
    if (!session || session.finished) return;
    const idx = session.index;
    const q = session.questions[idx];
    if (session.mode === "practice" && session.checked[idx]) return;

    if (!session.answers[idx]) session.answers[idx] = new Set();
    const sel = session.answers[idx];

    if (q.choose === 1) {
      sel.clear();
      sel.add(letter);
      if (session.mode === "practice") {
        checkCurrentPracticeQuestion();
        return;
      }
    } else {
      if (sel.has(letter)) sel.delete(letter);
      else if (sel.size < q.choose) sel.add(letter);
      else {
        const first = sel.values().next().value;
        sel.delete(first);
        sel.add(letter);
      }
    }
    renderCurrentQuestion();
  }

  function checkCurrentPracticeQuestion() {
    const idx = session.index;
    const q = session.questions[idx];
    if (session.checked[idx]) return;
    session.checked[idx] = true;

    const ok = isQuestionCorrect(idx);
    if (ok) {
      progress.mastered[q.cid] = true;
      delete progress.mistakes[q.cid];
    } else {
      progress.mistakes[q.cid] = (progress.mistakes[q.cid] || 0) + 1;
    }
    saveProgress();
    renderCurrentQuestion();
    if (typeof gpRumble === "function") gpRumble(ok ? "ok" : "err");
  }

  function renderPalette() {
    if (!session) return;
    const isPractice = session.mode === "practice";
    $("questionPalette").innerHTML = session.questions.map((_, i) => {
      let cls = "pal-btn";
      if (i === session.index) cls += " current";
      else if (isPractice && session.checked[i]) {
        cls += isQuestionCorrect(i) ? " correct" : " wrong";
      } else if (session.answers[i] && session.answers[i].size > 0) {
        cls += " answered";
      }
      if (session.flags[i]) cls += " flagged";
      return `<button class="${cls}" data-idx="${i}">${i + 1}</button>`;
    }).join("");

    $("questionPalette").querySelectorAll(".pal-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        session.index = Number(btn.dataset.idx);
        renderCurrentQuestion();
        closeMobileDrawer();
      });
    });
  }

  // EOS Finish Confirmation Modal
  function openFinishModal() {
    if (!session || session.finished) return;
    const total = session.questions.length;
    const answered = session.questions.filter((_, i) => getSelectedStr(i).length > 0).length;
    const flagged = Object.values(session.flags).filter(Boolean).length;
    const unanswered = total - answered;
    $("finishModalSummary").innerHTML = `
      <div>Bài làm: <strong>${escHtml(session.title)}</strong></div>
      <div style="margin-top:0.5rem;">
        • Đã trả lời: <strong>${answered}/${total}</strong> câu<br/>
        • Chưa trả lời: <strong>${unanswered}</strong> câu<br/>
        • Đang gắn cờ: <strong>${flagged}</strong> câu
      </div>
    `;
    $("chkConfirmFinish").checked = false;
    $("btnConfirmFinish").disabled = true;
    $("finishModal").style.display = "flex";
  }

  function closeFinishModal() { $("finishModal").style.display = "none"; }

  $("chkConfirmFinish").addEventListener("change", () => {
    $("btnConfirmFinish").disabled = !$("chkConfirmFinish").checked;
  });
  $("btnCloseFinishModal").addEventListener("click", closeFinishModal);
  $("btnCancelFinish").addEventListener("click", closeFinishModal);
  $("btnConfirmFinish").addEventListener("click", () => {
    closeFinishModal();
    finishSession(false);
  });

  function finishSession(autoTimeout = false) {
    if (!session || session.finished) return;
    pauseTimer();
    session.finished = true;
    const total = session.questions.length;
    const durationSec = Math.round((Date.now() - session.startedAt) / 1000);

    let score = 0;
    const wrongQuestions = [];
    const topicStats = {};

    session.questions.forEach((q, i) => {
      if (!topicStats[q.topic]) topicStats[q.topic] = { total: 0, correct: 0 };
      topicStats[q.topic].total += 1;

      const userAns = getSelectedStr(i);
      const isRight = userAns === q.answer;
      if (isRight) {
        score += 1;
        topicStats[q.topic].correct += 1;
        progress.mastered[q.cid] = true;
        delete progress.mistakes[q.cid];
      } else {
        wrongQuestions.push(q);
        if (userAns.length > 0 || session.mode === "exam") {
          progress.mistakes[q.cid] = (progress.mistakes[q.cid] || 0) + 1;
        }
      }
    });

    const pct = Math.round((score / total) * 100);
    const grade10 = (score / total) * 10;

    if (session.examSlug && !session.examSlug.startsWith("topic:")) {
      const prev = progress.examBest[session.examSlug];
      if (!prev || pct >= prev.pct) {
        progress.examBest[session.examSlug] = { score, total, pct, date: new Date().toISOString() };
      }
    }

    progress.history.unshift({
      title: session.title,
      mode: session.mode,
      score,
      total,
      pct,
      durationSec,
      date: new Date().toISOString(),
    });
    if (progress.history.length > 50) progress.history = progress.history.slice(0, 50);
    saveProgress();

    const passed = grade10 >= 5.0;
    $("resultHero").innerHTML = `
      <div class="result-score-circle ${passed ? "" : "fail"}">
        <div class="result-grade">${grade10.toFixed(2)}</div>
        <div class="result-pct">${pct}% (${score}/${total})</div>
      </div>
      <div class="result-summary">
        <div class="hero-pill" style="margin-bottom:0.4rem;">${passed ? "✓ ĐẠT (≥ 5.0 / 10)" : "✗ CHƯA ĐẠT (< 5.0 / 10)"}</div>
        <h2>${escHtml(session.title)}</h2>
        <div class="exam-meta">
          Đúng <strong>${score}</strong> · Sai/Bỏ trống <strong>${total - score}</strong> · Thời gian: <strong>${formatTime(durationSec)}</strong>${autoTimeout ? " (Hết giờ)" : ""}
        </div>
        <div class="result-actions">
          ${wrongQuestions.length > 0 ? `<button class="btn btn-primary" id="btnRetryWrongLearn">${uiIcon("learn")}<span>Learn ${wrongQuestions.length} câu sai</span></button>` : ""}
          ${wrongQuestions.length > 0 ? `<button class="btn btn-secondary" id="btnRetryWrong">${uiIcon("shuffle")}<span>Ôn ${wrongQuestions.length} câu sai</span></button>` : ""}
          <button class="btn btn-outline" id="btnRetrySame">↻ Làm lại</button>
          <button class="btn btn-ghost" id="btnBackHomeResult">${uiIcon("home")}<span>Trang chủ</span></button>
        </div>
      </div>
    `;

    if ($("btnRetryWrongLearn")) {
      $("btnRetryWrongLearn").addEventListener("click", () => {
        initLearnCustom(wrongQuestions, `Learn câu sai: ${session.title}`, "mistakes");
        showView("learn");
      });
    }
    if ($("btnRetryWrong")) {
      $("btnRetryWrong").addEventListener("click", () => {
        startSession({ title: `Ôn câu sai: ${session.title}`, mode: "practice", examSlug: null, questions: wrongQuestions });
      });
    }
    $("btnRetrySame").addEventListener("click", () => {
      startSession({
        title: session.title,
        code: session.code,
        mode: session.mode,
        examSlug: session.examSlug,
        questions: session.questions,
        durationMin: session.mode === "exam" ? 60 : 0,
      });
    });
    $("btnBackHomeResult").addEventListener("click", () => showView("home"));

    $("resultTopicBars").innerHTML = Object.entries(topicStats)
      .sort((a, b) => (a[1].correct / a[1].total) - (b[1].correct / b[1].total))
      .map(([topic, st]) => {
        const p = Math.round((st.correct / st.total) * 100);
        const cls = p < 50 ? "low" : p < 80 ? "mid" : "";
        return `
          <div class="tbar-row">
            <div class="tbar-head">
              <span>${escHtml(TOPIC_VI[topic] || topic)}</span>
              <span>${st.correct}/${st.total} (${p}%)</span>
            </div>
            <div class="tbar-track"><div class="tbar-fill ${cls}" style="width:${p}%"></div></div>
          </div>
        `;
      }).join("");

    renderReviewList("all");
    showView("result");
  }

  function renderReviewList(filter) {
    document.querySelectorAll("#reviewFilterPills .pill").forEach(p => {
      p.classList.toggle("active", p.dataset.rfilter === filter);
    });

    const items = session.questions.map((q, i) => {
      const userAns = getSelectedStr(i);
      const status = userAns === "" ? "unanswered" : userAns === q.answer ? "correct" : "wrong";
      return { q, i, userAns, status };
    }).filter(it => {
      if (filter === "all") return true;
      if (filter === "wrong") return it.status === "wrong" || it.status === "unanswered";
      return it.status === filter;
    });

    if (items.length === 0) {
      $("reviewList").innerHTML = `<div class="empty-state">Không có câu hỏi nào khớp bộ lọc này.</div>`;
      return;
    }

    $("reviewList").innerHTML = items.map(({ q, i, userAns, status }) => {
      const ansSet = new Set(q.answer.split(""));
      const userSet = new Set(userAns.split(""));
      const statusLabel = status === "correct"
        ? "✓ Đúng"
        : status === "unanswered"
          ? "Chưa trả lời"
          : `✗ Bạn chọn: ${userAns.split("").join(", ")}`;
      const rKey = viKeyOf(q);
      const rOpen = viCardOpen.has(rKey);
      const rVi = rOpen ? getCachedVi(q) : null;
      const rLoading = rOpen && !rVi && viPending.has(rKey);
      const optHtml = Object.keys(q.options).sort().map(k => {
        let cls = "bank-opt";
        if (ansSet.has(k)) cls += " is-ans";
        else if (userSet.has(k)) cls += " is-user-wrong";
        const oVi = rVi ? getOptVi(rVi, q.options[k]) : "";
        return `<li class="${cls}"><strong>${k}.</strong> ${escHtml(q.options[k])}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}</li>`;
      }).join("");
      const qViHtml = rOpen
        ? rVi
          ? `<div class="vi-q-box" style="margin:0.45rem 0 0.25rem;"><span class="vi-tag">VI</span>${escHtml(rVi.q)}</div>`
          : viErrors.has(rKey)
            ? `<div class="vi-q-box is-error" style="margin:0.45rem 0 0.25rem;">Lỗi API dịch. Bấm lại Dịch VI để thử lại.</div>`
            : `<div class="vi-q-box is-loading" style="margin:0.45rem 0 0.25rem;">Đang dịch sang tiếng Việt...</div>`
        : "";

      return `
        <div class="review-item r-${status}">
          <div class="q-top-row" style="margin-bottom:0.55rem; padding-bottom:0.5rem;">
            <div class="q-badges">
              <span class="badge badge-primary">Câu ${i + 1}</span>
              <span class="badge badge-choose ${q.choose > 1 ? "multi" : ""}">Đáp án: ${q.answer.split("").join(", ")}</span>
              <span class="badge badge-topic">${statusLabel}</span>
            </div>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              <button class="btn-tool ${rOpen ? "active" : ""}" data-tr-rev="${escHtml(rKey)}">${TRANSLATE_SVG}<span>${rLoading ? "Đang dịch..." : rOpen ? "Đã dịch VI" : "Dịch VI"}</span></button>
              <button class="btn-tool" data-img="${escHtml(q.image_rel)}" data-imgtitle="${escHtml(q.id)}">${uiIcon("image")}<span>Ảnh gốc</span></button>
            </div>
          </div>
          <div style="font-weight:600;font-size:0.98rem;">${escHtml(q.question)}</div>
          ${qViHtml}
          ${q.has_figure && q.figure_rel ? `<div class="q-figure" style="margin-top:0.6rem;"><img src="${escHtml(q.figure_rel)}" alt="Biểu đồ" /></div>` : ""}
          <ul class="bank-opts">${optHtml}</ul>
          <div class="exp-body" style="color:var(--text-muted);font-size:0.87rem;"><strong>Giải thích:</strong> ${formatExp(q.explanation)}</div>
        </div>
      `;
    }).join("");

    $("reviewList").querySelectorAll("button[data-tr-rev]").forEach(btn => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.trRev;
        const target = items.find(it => viKeyOf(it.q) === k)?.q;
        if (!target) return;
        if (viCardOpen.has(k) && !viErrors.has(k)) {
          viCardOpen.delete(k);
          renderReviewList(filter);
          return;
        }
        viCardOpen.add(k);
        viErrors.delete(k);
        if (!getCachedVi(target)) {
          translateQuestionVi(target).finally(() => {
            if (activeViewName() === "result") renderReviewList(filter);
          });
        }
        renderReviewList(filter);
      });
    });

    $("reviewList").querySelectorAll("button[data-img]").forEach(btn => {
      btn.addEventListener("click", () => openImageModal(btn.dataset.img, btn.dataset.imgtitle));
    });
  }

  // ==================== 3D FLASHCARD ENGINE (FRONT = ORIGINAL IMAGE DEFAULT, TOGGLE TO COPYABLE TEXT) ====================
  function setFcFrontMode(mode, { skipSave = false } = {}) {
    fcFrontMode = mode === "text" ? "text" : "image";
    document.querySelectorAll("#fcModeToggle .seg-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.fcmode === fcFrontMode);
    });
    syncGlassSlider($("fcModeToggle"), { instant: skipSave });
    $("fcHideOptsLabel").style.display = fcFrontMode === "text" ? "inline-flex" : "none";
    $("btnFcSwitchMode").innerHTML = fcFrontMode === "image"
      ? `${uiIcon("copy")}<span>Chữ</span>`
      : `${uiIcon("image")}<span>Ảnh</span>`;
    updateMobileSlimBars();
    if (fc) renderFlashcard({ skipSync: skipSave });
    else if (!skipSave) saveSessions();
  }

  function initFlashcardDeck(sourceKey, customList = null, { skipSync = false, jumpCardId = null } = {}) {
    const raw = customList ? customList.slice() : getQuestionsBySourceKey(sourceKey);
    let idx = 0;
    if (jumpCardId) {
      const found = raw.findIndex(q => q.id === jumpCardId || q.cid === jumpCardId);
      if (found >= 0) idx = found;
    }
    fc = {
      sourceKey,
      allCards: raw.slice(),
      queue: raw.slice(),
      idx,
      flipped: false,
      knownCount: 0,
      reviewCount: 0,
    };
    if ($("fcSourceSelect").querySelector(`option[value="${CSS.escape(sourceKey)}"]`)) {
      $("fcSourceSelect").value = sourceKey;
    }
    renderFlashcard({ skipSync });
  }

  function renderFlashcard({ skipSync = false } = {}) {
    if (!fc) return;
    const totalInit = fc.allCards.length;
    if (totalInit === 0) {
      $("fcCardContainer").style.display = "none";
      $("fcCompleteBox").style.display = "block";
      $("fcCompleteBox").innerHTML = `<div>Không có thẻ nào trong bộ lọc này.</div>`;
      $("fcCounterText").textContent = "0 thẻ";
      $("fcStatsText").textContent = "";
      $("fcProgressFill").style.width = "0%";
      if (!skipSync) syncHash(false);
      return;
    }

    if (fc.queue.length === 0) {
      $("fcCardContainer").style.display = "none";
      $("fcCompleteBox").style.display = "block";
      $("fcCompleteBox").innerHTML = `
        <h3 style="margin:0 0 0.4rem;">Hoàn thành ${totalInit} thẻ Flashcard</h3>
        <p style="margin:0 0 1rem;color:var(--text-muted);">Đã thuộc toàn bộ thẻ trong phiên này (ôn lại: ${fc.reviewCount}).</p>
        <button class="btn btn-primary" id="btnFcRestartDone">↻ Học lại</button>
      `;
      $("btnFcRestartDone").addEventListener("click", () => {
        clearSavedFcDeck(fc.sourceKey);
        initFlashcardDeck(fc.sourceKey, fc.allCards);
      });
      $("fcCounterText").textContent = `Hoàn thành ${totalInit}/${totalInit} thẻ`;
      $("fcStatsText").textContent = `Đã nhớ: ${fc.knownCount} · Lượt ôn lại: ${fc.reviewCount}`;
      $("fcProgressFill").style.width = "100%";
      if (!skipSync) syncHash(false);
      return;
    }

    $("fcCardContainer").style.display = "block";
    $("fcCompleteBox").style.display = "none";

    if (fc.idx >= fc.queue.length) fc.idx = 0;
    if (fc.idx < 0) fc.idx = fc.queue.length - 1;

    const q = fc.queue[fc.idx];
    const pct = Math.round((fc.knownCount / totalInit) * 100);
    $("fcCounterText").textContent = `Thẻ ${fc.idx + 1} / ${fc.queue.length}`;
    $("fcStatsText").textContent = `Đã nhớ: ${fc.knownCount}/${totalInit} · Ôn lại: ${fc.reviewCount}`;
    $("fcProgressFill").style.width = `${pct}%`;

    $("fcCard").classList.toggle("flipped", fc.flipped);

    // Front face header
    $("fcFrontBadge").textContent = q.q_num ? `Câu #${q.q_num}` : q.cid;
    const fcCh = $("fcChooseBadge");
    fcCh.textContent = q.choose > 1 ? `Chọn ${q.choose} đáp án` : "Chọn 1 đáp án";
    fcCh.classList.toggle("multi", q.choose > 1);
    $("fcTopicBadge").textContent = TOPIC_VI[q.topic] || q.topic;

    const bmBtn = $("btnFcBookmark");
    const isBm = !!progress.bookmarks[q.cid];
    bmBtn.classList.toggle("active", isBm);
    bmBtn.innerHTML = `${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span>`;

    $("btnFcSwitchMode").innerHTML = fcFrontMode === "image"
      ? `${uiIcon("copy")}<span>Chữ</span>`
      : `${uiIcon("image")}<span>Ảnh</span>`;

    const fcViKey = viKeyOf(q);
    const fcViEntry = viAutoTranslate ? getCachedVi(q) : null;
    const fcViLoading = viAutoTranslate && !fcViEntry && !viErrors.has(fcViKey);
    setTranslateBtnState($("btnFcTranslateFront"), { active: viAutoTranslate, loading: fcViLoading });
    setTranslateBtnState($("btnFcTranslateBack"), { active: viAutoTranslate, loading: fcViLoading });

    if (viAutoTranslate && !fcViEntry && !viErrors.has(fcViKey)) {
      translateQuestionVi(q)
        .then(() => {
          if (fc && fc.queue[fc.idx] && viKeyOf(fc.queue[fc.idx]) === fcViKey && activeViewName() === "flashcard") {
            renderFlashcard({ skipSync: true });
          }
        })
        .catch(() => {
          if (fc && fc.queue[fc.idx] && viKeyOf(fc.queue[fc.idx]) === fcViKey && activeViewName() === "flashcard") {
            renderFlashcard({ skipSync: true });
          }
        });
    } else if (fcViEntry && fc.queue.length > 1) {
      prefetchViQuestion(fc.queue[(fc.idx + 1) % fc.queue.length]);
    }

    // Front body: IMAGE MODE (default, spoiler-free) vs TEXT MODE (easy select/copy)
    const imgViBox = $("fcFrontImgViBox");
    if (fcFrontMode === "image") {
      $("fcFrontImageWrap").style.display = "flex";
      $("fcFrontTextWrap").style.display = "none";
      $("fcFrontOrigImg").src = q.front_image_rel || q.image_rel;
      if (viAutoTranslate) {
        imgViBox.style.display = "block";
        if (fcViEntry) {
          const optRows = Object.keys(q.options).sort().map(k =>
            `<div><strong>${k}.</strong> ${escHtml(getOptVi(fcViEntry, q.options[k]))}</div>`
          ).join("");
          imgViBox.innerHTML = `<div class="vi-fc-q"><span class="vi-tag">VI</span>${escHtml(fcViEntry.q)}</div><div class="vi-fc-opts">${optRows}</div>`;
        } else if (viErrors.has(fcViKey)) {
          imgViBox.innerHTML = `<div style="color:var(--err);">Không thể kết nối API dịch. Bấm lại Dịch VI để thử lại.</div>`;
        } else {
          imgViBox.innerHTML = `<div style="color:var(--text-muted);font-style:italic;">Đang dịch câu hỏi và đáp án sang tiếng Việt...</div>`;
        }
      } else {
        imgViBox.style.display = "none";
      }
    } else {
      $("fcFrontImageWrap").style.display = "none";
      imgViBox.style.display = "none";
      $("fcFrontTextWrap").style.display = "flex";
      $("fcQuestion").textContent = q.question;
      const fcQVi = $("fcQuestionVi");
      if (viAutoTranslate) {
        fcQVi.style.display = "block";
        if (fcViEntry) {
          fcQVi.className = "vi-q-box";
          fcQVi.innerHTML = `<span class="vi-tag">VI</span>${escHtml(fcViEntry.q)}`;
        } else if (viErrors.has(fcViKey)) {
          fcQVi.className = "vi-q-box is-error";
          fcQVi.textContent = "Không thể kết nối API dịch. Bấm lại Dịch VI để thử lại.";
        } else {
          fcQVi.className = "vi-q-box is-loading";
          fcQVi.textContent = "Đang dịch câu hỏi và đáp án sang tiếng Việt...";
        }
      } else {
        fcQVi.style.display = "none";
      }
      if (q.has_figure && q.figure_rel) {
        $("fcFigureWrap").style.display = "block";
        $("fcFigureImg").src = q.figure_rel;
      } else {
        $("fcFigureWrap").style.display = "none";
      }
      const hideOpts = $("fcHideOpts").checked;
      const optWrap = $("fcOptsPreview");
      if (hideOpts) {
        optWrap.style.display = "none";
      } else {
        optWrap.style.display = "grid";
        optWrap.innerHTML = Object.keys(q.options).sort().map(k => {
          const oVi = fcViEntry ? getOptVi(fcViEntry, q.options[k]) : "";
          return `<div class="fc-opt-chip"><strong>${k}.</strong> ${escHtml(q.options[k])}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}</div>`;
        }).join("");
      }
    }

    const uInfo = uniqueMap.get(q.cid);
    const appFront = $("fcAppearFront");
    if (uInfo && uInfo.appearances >= 2) {
      appFront.textContent = `Ra thi ${uInfo.appearances} đề`;
      appFront.style.display = "inline-block";
    } else {
      appFront.textContent = "";
      appFront.style.display = "none";
    }

    // Back face
    $("fcBackCid").textContent = q.cid;
    const ansLetters = q.answer.split("");
    $("fcAnswerLetters").textContent = `ĐÁP ÁN ĐÚNG: ${ansLetters.join(", ")}`;
    $("fcAnswerTexts").innerHTML = ansLetters.map(k => {
      const oVi = fcViEntry ? getOptVi(fcViEntry, q.options[k]) : "";
      return `<div>✓ <strong>${k}.</strong> ${escHtml(q.options[k])}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}</div>`;
    }).join("");
    $("fcExplanation").innerHTML = `<strong>Giải thích:</strong> ${formatExp(q.explanation)}`;
    $("fcAppearBack").innerHTML = uInfo && uInfo.exams
      ? `<strong>Đề có câu này:</strong> ${uInfo.exams.map(escHtml).join(" · ")}`
      : "";

    updateMobileSlimBars();
    if (!skipSync) syncHash(false);
  }

  function fcFlip() {
    if (!fc || !fc.queue.length) return;
    fc.flipped = !fc.flipped;
    $("fcCard").classList.toggle("flipped", fc.flipped);
    saveSessions();
  }

  function fcMarkKnow() {
    if (!fc || !fc.queue.length) return;
    const q = fc.queue[fc.idx];
    progress.mastered[q.cid] = true;
    delete progress.mistakes[q.cid];
    saveProgress();

    fc.queue.splice(fc.idx, 1);
    fc.knownCount += 1;
    fc.flipped = false;
    if (fc.idx >= fc.queue.length) fc.idx = 0;
    renderFlashcard();
  }

  function fcMarkDontKnow() {
    if (!fc || !fc.queue.length) return;
    const q = fc.queue[fc.idx];
    delete progress.mastered[q.cid];
    progress.mistakes[q.cid] = (progress.mistakes[q.cid] || 0) + 1;
    saveProgress();

    const [card] = fc.queue.splice(fc.idx, 1);
    fc.queue.push(card);
    fc.reviewCount += 1;
    fc.flipped = false;
    if (fc.idx >= fc.queue.length) fc.idx = 0;
    renderFlashcard();
  }

  // ==================== SMART LEARN MODE (ADAPTIVE 0/2 -> 1/2 -> 2/2) ====================
  function initLearnPool(sourceKey, { skipSync = false } = {}) {
    const raw = getQuestionsBySourceKey(sourceKey);
    const unmastered = raw.filter(q => !progress.mastered[q.cid]);
    const mastered = raw.filter(q => progress.mastered[q.cid]);
    const ordered = [...shuffleArray(unmastered), ...shuffleArray(mastered)];
    if ($("learnSourceSelect").querySelector(`option[value="${CSS.escape(sourceKey)}"]`)) {
      $("learnSourceSelect").value = sourceKey;
    }
    const label = $("learnSourceSelect").options[$("learnSourceSelect").selectedIndex]?.text || "Learn thông minh";
    initLearnCustom(ordered, label, sourceKey, { skipSync });
  }

  function initLearnCustom(orderedList, label, sourceKey = "custom", { skipSync = false } = {}) {
    const chunkSize = Number($("learnChunkSelect").value) || 20;
    learn = {
      sourceKey,
      label,
      pool: orderedList,
      chunkSize,
      roundNum: 1,
      poolOffset: 0,
      roundItems: [],
      queue: [],
      selected: new Set(),
      checked: false,
      lastResult: null,
      roundMistakes: 0,
    };
    startLearnRound({ skipSync });
  }

  function startLearnRound({ skipSync = false } = {}) {
    if (!learn) return;
    if (learn.pool.length === 0) {
      $("learnCard").style.display = "none";
      $("learnRoundDone").style.display = "block";
      $("learnRoundDone").innerHTML = `<div>Không có câu hỏi nào trong bộ lọc này.</div>`;
      updateLearnMasteryBar();
      if (!skipSync) syncHash(false);
      return;
    }
    const slice = learn.pool.slice(learn.poolOffset, learn.poolOffset + learn.chunkSize);
    if (slice.length === 0) {
      learn.poolOffset = 0;
      learn.roundNum = 1;
      startLearnRound({ skipSync });
      return;
    }
    learn.roundItems = slice.map(q => ({ q, streak: 0, missedCount: 0 }));
    learn.queue = learn.roundItems.map((_, idx) => idx);
    learn.selected = new Set();
    learn.checked = false;
    learn.lastResult = null;
    learn.roundMistakes = 0;
    renderLearnQuestion({ skipSync });
  }

  function updateLearnMasteryBar() {
    if (!learn || !learn.roundItems.length) {
      $("learnRoundTitle").textContent = "Learn thông minh";
      $("learnCntNew").textContent = "Chưa học: 0";
      $("learnCntMid").textContent = "Đang học (1/2): 0";
      $("learnCntDone").textContent = "Đã thuộc (2/2): 0";
      $("learnBarDone").style.width = "0%";
      $("learnBarMid").style.width = "0%";
      return;
    }
    const tot = learn.roundItems.length;
    const c0 = learn.roundItems.filter(it => it.streak === 0).length;
    const c1 = learn.roundItems.filter(it => it.streak === 1).length;
    const c2 = learn.roundItems.filter(it => it.streak >= 2).length;

    const totalRounds = Math.max(1, Math.ceil(learn.pool.length / learn.chunkSize));
    $("learnRoundTitle").textContent = `Chặng ${learn.roundNum}/${totalRounds} · ${learn.label} (${tot} câu)`;
    $("learnCntNew").textContent = `Chưa học: ${c0}`;
    $("learnCntMid").textContent = `Đang học: ${c1}`;
    $("learnCntDone").textContent = `Đã thuộc: ${c2}`;
    $("learnBarDone").style.width = `${(c2 / tot) * 100}%`;
    $("learnBarMid").style.width = `${(c1 / tot) * 100}%`;
  }

  function renderLearnQuestion({ skipSync = false } = {}) {
    updateLearnMasteryBar();
    updateMobileSlimBars();
    if (!learn || !learn.roundItems.length) return;

    if (learn.queue.length === 0) {
      $("learnCard").style.display = "none";
      $("learnRoundDone").style.display = "block";
      const nextOffset = learn.poolOffset + learn.chunkSize;
      const hasMore = nextOffset < learn.pool.length;
      $("learnRoundDone").innerHTML = `
        <h3 style="margin:0 0 0.4rem;">Hoàn thành Chặng ${learn.roundNum} (${learn.roundItems.length}/${learn.roundItems.length})</h3>
        <p style="margin:0 0 1.1rem;color:var(--text-muted);">
          Đã thuộc 100% câu hỏi trong chặng này (số lượt sửa sai: ${learn.roundMistakes}).
        </p>
        <div style="display:flex;gap:0.6rem;justify-content:center;flex-wrap:wrap;">
          ${hasMore ? `<button class="btn btn-primary btn-lg" id="btnLearnNextRound">Sang Chặng ${learn.roundNum + 1} →</button>` : ""}
          <button class="btn btn-secondary" id="btnLearnReplayRound">↻ Ôn lại chặng này</button>
          <button class="btn btn-outline" id="btnLearnBackHome">${uiIcon("home")}<span>Trang chủ</span></button>
        </div>
      `;
      if ($("btnLearnNextRound")) {
        $("btnLearnNextRound").addEventListener("click", () => {
          learn.poolOffset = nextOffset;
          learn.roundNum += 1;
          startLearnRound();
        });
      }
      $("btnLearnReplayRound").addEventListener("click", () => startLearnRound());
      $("btnLearnBackHome").addEventListener("click", () => showView("home"));
      if (!skipSync) syncHash(false);
      return;
    }

    $("learnCard").style.display = "block";
    $("learnRoundDone").style.display = "none";

    const item = learn.roundItems[learn.queue[0]];
    const q = item.q;
    const optKeys = Object.keys(q.options).sort();
    const ansSet = new Set(q.answer.split(""));

    const sp = $("learnStreakPill");
    if (item.missedCount > 0 && item.streak === 0) {
      sp.className = "streak-pill streak-retry";
      sp.textContent = `Ôn lại (0/2)`;
    } else if (item.streak === 1) {
      sp.className = "streak-pill streak-1";
      sp.textContent = `Chuỗi: 1/2`;
    } else {
      sp.className = "streak-pill streak-0";
      sp.textContent = `Chuỗi: 0/2`;
    }

    const chB = $("learnChooseBadge");
    chB.textContent = q.choose > 1 ? `Chọn ${q.choose} đáp án` : "Chọn 1 đáp án";
    chB.classList.toggle("multi", q.choose > 1);
    $("learnTopicBadge").textContent = TOPIC_VI[q.topic] || q.topic;

    const bmBtn = $("btnLearnBookmark");
    const isBm = !!progress.bookmarks[q.cid];
    bmBtn.classList.toggle("active", isBm);
    bmBtn.innerHTML = `${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span>`;

    const lViKey = viKeyOf(q);
    const lViEntry = viAutoTranslate ? getCachedVi(q) : null;
    const lViLoading = viAutoTranslate && !lViEntry && !viErrors.has(lViKey);
    setTranslateBtnState($("btnLearnTranslate"), { active: viAutoTranslate, loading: lViLoading });

    $("learnQText").textContent = q.question;
    const lQViBox = $("learnQTextVi");
    if (viAutoTranslate) {
      lQViBox.style.display = "block";
      if (lViEntry) {
        lQViBox.className = "vi-q-box";
        lQViBox.innerHTML = `<span class="vi-tag">VI</span>${escHtml(lViEntry.q)}`;
      } else if (viErrors.has(lViKey)) {
        lQViBox.className = "vi-q-box is-error";
        lQViBox.textContent = "Không thể kết nối API dịch. Bấm lại Dịch VI để thử lại.";
      } else {
        lQViBox.className = "vi-q-box is-loading";
        lQViBox.textContent = "Đang dịch câu hỏi và đáp án sang tiếng Việt...";
        translateQuestionVi(q)
          .then(() => {
            if (learn && learn.queue.length && viKeyOf(learn.roundItems[learn.queue[0]].q) === lViKey && activeViewName() === "learn") {
              renderLearnQuestion({ skipSync: true });
            }
          })
          .catch(() => {
            if (learn && learn.queue.length && viKeyOf(learn.roundItems[learn.queue[0]].q) === lViKey && activeViewName() === "learn") {
              renderLearnQuestion({ skipSync: true });
            }
          });
      }
      if (lViEntry && learn.queue.length > 1) prefetchViQuestion(learn.roundItems[learn.queue[1]].q);
    } else {
      lQViBox.style.display = "none";
    }

    if (q.has_figure && q.figure_rel) {
      $("learnFigureWrap").style.display = "block";
      $("learnFigureImg").src = q.figure_rel;
    } else {
      $("learnFigureWrap").style.display = "none";
    }

    $("learnOptions").innerHTML = optKeys.map(k => {
      const isSel = learn.selected.has(k);
      let cls = "option-btn";
      let statusTxt = "";
      if (learn.checked) {
        if (ansSet.has(k) && isSel) { cls += " correct"; statusTxt = "✓ Đúng"; }
        else if (ansSet.has(k) && !isSel) { cls += " missed"; statusTxt = "✓ Đáp án đúng"; }
        else if (!ansSet.has(k) && isSel) { cls += " wrong"; statusTxt = "✗ Sai"; }
      } else if (isSel) {
        cls += " selected";
      }
      const oVi = lViEntry ? getOptVi(lViEntry, q.options[k]) : "";
      return `
        <button class="${cls}" data-lopt="${k}" ${learn.checked ? "disabled" : ""}>
          <span class="opt-key">${k}</span>
          <span class="opt-text">${escHtml(q.options[k])}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}</span>
          ${statusTxt ? `<span class="opt-status">${statusTxt}</span>` : ""}
        </button>
      `;
    }).join("");

    $("learnOptions").querySelectorAll(".option-btn").forEach(btn => {
      btn.addEventListener("click", () => handleLearnSelect(btn.dataset.lopt));
    });

    const needMultiCheck = q.choose > 1 && !learn.checked;
    $("learnCheckRow").style.display = needMultiCheck ? "flex" : "none";
    if (needMultiCheck) {
      $("btnLearnCheck").disabled = learn.selected.size === 0;
      $("learnCheckHint").textContent = `Đã chọn ${learn.selected.size}/${q.choose} đáp án`;
    }

    const expBox = $("learnExpBox");
    if (learn.checked) {
      const ok = learn.lastResult === "correct";
      expBox.style.display = "block";
      expBox.className = `explanation-box ${ok ? "is-correct" : "is-wrong"}`;
      if (ok && item.streak >= 2) {
        $("learnExpHeader").textContent = `✓ Đã thuộc 2/2 — Đáp án: ${q.answer.split("").join(", ")}`;
      } else if (ok) {
        $("learnExpHeader").textContent = `✓ Đúng (1/2) — Đáp án: ${q.answer.split("").join(", ")}`;
      } else {
        $("learnExpHeader").textContent = `✗ Sai — Đáp án: ${q.answer.split("").join(", ")}`;
      }
      $("learnExpBody").innerHTML = formatExp(q.explanation);
      const uInfo = uniqueMap.get(q.cid);
      $("learnExpAppear").innerHTML = uInfo && uInfo.exams
        ? `<strong>Xuất hiện trong ${uInfo.appearances} đề:</strong> ${uInfo.exams.map(escHtml).join(" · ")}`
        : "";
    } else {
      expBox.style.display = "none";
    }

    if (!skipSync) syncHash(false);
  }

  function handleLearnSelect(letter) {
    if (!learn || !learn.queue.length || learn.checked) return;
    const q = learn.roundItems[learn.queue[0]].q;
    if (q.choose === 1) {
      learn.selected.clear();
      learn.selected.add(letter);
      checkLearnAnswer();
      return;
    }
    if (learn.selected.has(letter)) learn.selected.delete(letter);
    else if (learn.selected.size < q.choose) learn.selected.add(letter);
    else {
      const first = learn.selected.values().next().value;
      learn.selected.delete(first);
      learn.selected.add(letter);
    }
    renderLearnQuestion();
  }

  function checkLearnAnswer() {
    if (!learn || !learn.queue.length || learn.checked) return;
    const itemIdx = learn.queue[0];
    const item = learn.roundItems[itemIdx];
    const q = item.q;
    const userStr = Array.from(learn.selected).sort().join("");
    const ok = userStr === q.answer;

    learn.checked = true;
    learn.lastResult = ok ? "correct" : "wrong";

    if (ok) {
      item.streak += 1;
      if (item.streak >= 2) {
        progress.mastered[q.cid] = true;
        delete progress.mistakes[q.cid];
      }
    } else {
      item.streak = 0;
      item.missedCount += 1;
      learn.roundMistakes += 1;
      progress.mistakes[q.cid] = (progress.mistakes[q.cid] || 0) + 1;
    }
    saveProgress();
    renderLearnQuestion();
    if (typeof gpRumble === "function") gpRumble(ok ? "ok" : "err");
  }

  function advanceLearnQueue() {
    if (!learn || !learn.queue.length || !learn.checked) return;
    const itemIdx = learn.queue.shift();
    const item = learn.roundItems[itemIdx];

    if (learn.lastResult === "wrong") {
      const pos = Math.min(learn.queue.length, 2 + Math.floor(Math.random() * 2));
      learn.queue.splice(pos, 0, itemIdx);
    } else if (item.streak < 2) {
      const pos = Math.min(learn.queue.length, 4 + Math.floor(Math.random() * 3));
      learn.queue.splice(pos, 0, itemIdx);
    }

    learn.selected = new Set();
    learn.checked = false;
    learn.lastResult = null;
    renderLearnQuestion();
  }

  // ==================== GLOBAL CTRL+K COMMAND PALETTE ====================
  function openCmdPalette() {
    cmdState.open = true;
    $("cmdPaletteModal").style.display = "flex";

    if (isTimedExamActive() && !cmdState.unlockedInExam) {
      $("cmdExamGuard").style.display = "flex";
      $("cmdSplitPane").style.display = "none";
      $("cmdSearchInput").disabled = true;
      return;
    }

    $("cmdExamGuard").style.display = "none";
    $("cmdSplitPane").style.display = "grid";
    $("cmdSearchInput").disabled = false;
    renderCmdResults();
    setTimeout(() => {
      $("cmdSearchInput").focus();
      $("cmdSearchInput").select();
    }, 10);
  }

  function closeCmdPalette() {
    cmdState.open = false;
    $("cmdPaletteModal").style.display = "none";
  }

  function searchUniqueQuestions(rawQuery) {
    const qStr = rawQuery.trim().toLowerCase();
    if (!qStr) return { tokens: [], list: DATA.unique_questions.slice(0, 40), total: DATA.unique_questions.length };
    const tokens = qStr.split(/\s+/).filter(Boolean);
    const scored = [];
    for (const q of DATA.unique_questions) {
      const qLower = q.question.toLowerCase();
      const optsLower = Object.values(q.options).join(" ").toLowerCase();
      const expLower = q.explanation.toLowerCase();
      const metaLower = `${q.cid} ${q.topic} ${TOPIC_VI[q.topic] || ""} ${(q.exams || []).join(" ")}`.toLowerCase();
      const full = `${qLower} ${optsLower} ${expLower} ${metaLower}`;
      if (!tokens.every(t => full.includes(t))) continue;

      let score = 0;
      if (qLower.includes(qStr)) score += 30;
      if (optsLower.includes(qStr)) score += 15;
      if (metaLower.includes(qStr)) score += 10;
      tokens.forEach(t => {
        if (qLower.includes(t)) score += 6;
        if (optsLower.includes(t)) score += 4;
        if (expLower.includes(t)) score += 2;
      });
      score += Math.min(q.appearances, 5);
      scored.push({ q, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return { tokens, list: scored.slice(0, 40).map(s => s.q), total: scored.length };
  }

  function renderCmdResults() {
    const query = $("cmdSearchInput").value;
    const { tokens, list, total } = searchUniqueQuestions(query);
    cmdState.results = list;
    if (cmdState.selectedIdx >= list.length) cmdState.selectedIdx = 0;

    $("cmdCountStatus").textContent = query.trim()
      ? `${total} câu khớp`
      : `${DATA.unique_questions.length} câu`;

    if (list.length === 0) {
      $("cmdResultsList").innerHTML = `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);font-size:0.86rem;">Không tìm thấy "${escHtml(query)}".</div>`;
      $("cmdPreviewPane").innerHTML = `<div style="padding:2rem;text-align:center;color:var(--text-muted);font-size:0.88rem;">Không có kết quả</div>`;
      return;
    }

    $("cmdResultsList").innerHTML = list.map((q, idx) => `
      <button class="cmd-item ${idx === cmdState.selectedIdx ? "active" : ""}" data-cidx="${idx}">
        <div class="cmd-item-head">
          <span><strong>${escHtml(q.cid)}</strong> · Chọn ${q.choose} · Đáp án <strong>${q.answer}</strong></span>
          <span>${q.appearances} đề</span>
        </div>
        <div class="cmd-item-q">${highlightText(q.question, tokens)}</div>
      </button>
    `).join("");

    $("cmdResultsList").querySelectorAll(".cmd-item").forEach(btn => {
      btn.addEventListener("click", () => {
        cmdState.selectedIdx = Number(btn.dataset.cidx);
        renderCmdResults();
      });
    });

    const activeBtn = $("cmdResultsList").querySelector(".cmd-item.active");
    if (activeBtn) activeBtn.scrollIntoView({ block: "nearest" });

    renderCmdPreview(list[cmdState.selectedIdx], tokens);
  }

  function renderCmdPreview(q, tokens) {
    if (!q) return;
    const ansSet = new Set(q.answer.split(""));
    const isBm = !!progress.bookmarks[q.cid];
    const cKey = viKeyOf(q);
    const cOpen = viCardOpen.has(cKey);
    const cVi = cOpen ? getCachedVi(q) : null;
    const cLoading = cOpen && !cVi && viPending.has(cKey);
    const optHtml = Object.keys(q.options).sort().map(k => {
      const oVi = cVi ? getOptVi(cVi, q.options[k]) : "";
      return `
      <li class="bank-opt ${ansSet.has(k) ? "is-ans" : ""}">
        <strong>${k}.</strong> ${highlightText(q.options[k], tokens)}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}
      </li>
    `;
    }).join("");
    const cViHtml = cOpen
      ? cVi
        ? `<div class="vi-q-box" style="margin:0.45rem 0 0.25rem;"><span class="vi-tag">VI</span>${escHtml(cVi.q)}</div>`
        : viErrors.has(cKey)
          ? `<div class="vi-q-box is-error" style="margin:0.45rem 0 0.25rem;">Lỗi API dịch. Bấm lại Dịch VI để thử lại.</div>`
          : `<div class="vi-q-box is-loading" style="margin:0.45rem 0 0.25rem;">Đang dịch sang tiếng Việt...</div>`
      : "";

    $("cmdPreviewPane").innerHTML = `
      <div class="q-top-row" style="margin-bottom:0.65rem; padding-bottom:0.55rem;">
        <div class="q-badges">
          <span class="badge badge-primary">${escHtml(q.cid)}</span>
          <span class="badge badge-choose ${q.choose > 1 ? "multi" : ""}">Chọn ${q.choose} đáp án</span>
          <span class="badge badge-topic">${escHtml(TOPIC_VI[q.topic] || q.topic)}</span>
        </div>
        <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
          <button class="btn-tool ${cOpen ? "active" : ""}" id="btnCmdTranslate">${TRANSLATE_SVG}<span>${cLoading ? "Đang dịch..." : cOpen ? "Đã dịch VI" : "Dịch VI"}</span></button>
          <button class="btn-tool" id="btnCmdCopy">${uiIcon("copy")}<span>Copy</span></button>
          <button class="btn-tool ${isBm ? "active" : ""}" id="btnCmdBm">${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span></button>
          <button class="btn-tool" id="btnCmdImg">${uiIcon("image")}<span>Ảnh gốc</span></button>
        </div>
      </div>
      <div style="font-weight:700;font-size:1rem;line-height:1.5;">${highlightText(q.question, tokens)}</div>
      ${cViHtml}
      ${q.has_figure && q.figure_rel ? `<div class="q-figure" style="margin-top:0.65rem;"><img src="${escHtml(q.figure_rel)}" alt="Biểu đồ" style="max-height:200px;" /></div>` : ""}
      <ul class="bank-opts">${optHtml}</ul>
      <div class="explanation-box is-correct" style="margin-top:0.75rem; padding:0.75rem 0.9rem;">
        <div class="exp-header" style="font-size:0.86rem;">✓ Đáp án: ${q.answer.split("").join(", ")}</div>
        <div class="exp-body" style="font-size:0.86rem;">${formatExp(q.explanation)}</div>
        <div class="exp-appearances"><strong>Đề có câu này (${q.appearances}):</strong> ${q.exams.map(escHtml).join(" · ")}</div>
      </div>
    `;

    $("btnCmdTranslate").addEventListener("click", () => {
      if (viCardOpen.has(cKey) && !viErrors.has(cKey)) {
        viCardOpen.delete(cKey);
        renderCmdPreview(q, tokens);
        return;
      }
      viCardOpen.add(cKey);
      viErrors.delete(cKey);
      if (!getCachedVi(q)) {
        translateQuestionVi(q).finally(() => {
          if (cmdState.open && cmdState.results[cmdState.selectedIdx]?.cid === q.cid) {
            renderCmdPreview(q, tokens);
          }
        });
      }
      renderCmdPreview(q, tokens);
    });
    $("btnCmdCopy").addEventListener("click", () => copyToClipboard(formatQuestionPlainText(q, true), "Đã copy câu hỏi & đáp án!"));
    $("btnCmdBm").addEventListener("click", () => {
      if (progress.bookmarks[q.cid]) delete progress.bookmarks[q.cid];
      else progress.bookmarks[q.cid] = true;
      saveProgress();
      renderCmdPreview(q, tokens);
    });
    $("btnCmdImg").addEventListener("click", () => openImageModal(q.image_rel, `${q.cid} · ${q.exams[0] || ""}`));
  }

  // ==================== STUDY BANK VIEW ====================
  function initBankFilters() {
    const sel = $("bankTopic");
    DATA.meta.topics.forEach(t => {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = TOPIC_VI[t] || t;
      sel.appendChild(opt);
    });
  }

  function getFilteredBankQuestions() {
    const kw = bankState.search.trim().toLowerCase();
    const topic = bankState.topic;
    const ch = bankState.choose;

    return DATA.unique_questions.filter(q => {
      if (topic !== "all" && q.topic !== topic) return false;
      if (ch === "1" && q.choose !== 1) return false;
      if (ch === "multi" && q.choose <= 1) return false;
      if (ch === "hot" && q.appearances < 3) return false;
      if (ch === "mastered" && !progress.mastered[q.cid]) return false;
      if (ch === "mistakes" && !progress.mistakes[q.cid]) return false;
      if (ch === "bookmarks" && !progress.bookmarks[q.cid]) return false;
      if (kw) {
        const hay = [q.cid, q.question, ...Object.values(q.options), q.explanation, q.topic, ...(q.exams || [])].join(" ").toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }

  function renderBank({ skipSync = false } = {}) {
    bankState.search = $("bankSearch").value;
    bankState.topic = $("bankTopic").value;
    bankState.choose = $("bankChoose").value;
    bankState.hideAnswers = $("bankHideAnswers").checked;

    const filtered = getFilteredBankQuestions();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / bankState.perPage));
    if (bankState.page > totalPages) bankState.page = 1;

    const start = (bankState.page - 1) * bankState.perPage;
    const slice = filtered.slice(start, start + bankState.perPage);
    const hideAll = bankState.hideAnswers;

    $("bankCountLabel").textContent = `Tìm thấy ${total} / ${DATA.unique_questions.length} câu hỏi (Trang ${bankState.page}/${totalPages})`;

    const renderPag = (container) => {
      if (totalPages <= 1) { container.innerHTML = ""; return; }
      let html = `<button class="page-btn" data-p="${Math.max(1, bankState.page - 1)}">‹</button>`;
      for (let p = 1; p <= totalPages; p++) {
        if (p === 1 || p === totalPages || Math.abs(p - bankState.page) <= 2) {
          html += `<button class="page-btn ${p === bankState.page ? "active" : ""}" data-p="${p}">${p}</button>`;
        } else if (Math.abs(p - bankState.page) === 3) {
          html += `<span style="padding:0 4px;">…</span>`;
        }
      }
      html += `<button class="page-btn" data-p="${Math.min(totalPages, bankState.page + 1)}">›</button>`;
      container.innerHTML = html;
      container.querySelectorAll(".page-btn").forEach(b => {
        b.addEventListener("click", () => {
          bankState.page = Number(b.dataset.p);
          renderBank();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      });
    };
    renderPag($("bankPaginationTop"));
    renderPag($("bankPaginationBottom"));

    if (slice.length === 0) {
      $("bankList").innerHTML = `<div class="empty-state">Không tìm thấy câu hỏi nào khớp với bộ lọc hiện tại.</div>`;
      if (!skipSync) syncHash(false);
      return;
    }

    $("bankList").innerHTML = slice.map((q, i) => {
      const showAns = !hideAll || !!bankState.revealed[q.cid];
      const ansSet = new Set(q.answer.split(""));
      const isBm = !!progress.bookmarks[q.cid];
      const bKey = viKeyOf(q);
      const bOpen = viCardOpen.has(bKey);
      const bVi = bOpen ? getCachedVi(q) : null;
      const bLoading = bOpen && !bVi && viPending.has(bKey);
      const optHtml = Object.keys(q.options).sort().map(k => {
        const oVi = bVi ? getOptVi(bVi, q.options[k]) : "";
        return `
        <li class="bank-opt ${showAns && ansSet.has(k) ? "is-ans" : ""}">
          <strong>${k}.</strong> ${escHtml(q.options[k])}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}
        </li>
      `;
      }).join("");
      const bViHtml = bOpen
        ? bVi
          ? `<div class="vi-q-box" style="margin:0.45rem 0 0.25rem;"><span class="vi-tag">VI</span>${escHtml(bVi.q)}</div>`
          : viErrors.has(bKey)
            ? `<div class="vi-q-box is-error" style="margin:0.45rem 0 0.25rem;">Lỗi API dịch. Bấm lại Dịch VI để thử lại.</div>`
            : `<div class="vi-q-box is-loading" style="margin:0.45rem 0 0.25rem;">Đang dịch sang tiếng Việt...</div>`
        : "";

      return `
        <div class="bank-card">
          <div class="q-top-row" style="margin-bottom:0.55rem; padding-bottom:0.5rem;">
            <div class="q-badges">
              <span class="badge badge-primary">${escHtml(q.cid)} (#${start + i + 1})</span>
              <span class="badge badge-choose ${q.choose > 1 ? "multi" : ""}">Chọn ${q.choose} đáp án</span>
              <span class="badge badge-topic">${escHtml(TOPIC_VI[q.topic] || q.topic)}</span>
              ${q.appearances >= 2 ? `<span class="badge">Ra thi ${q.appearances} đề</span>` : ""}
            </div>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              ${hideAll ? `<button class="btn-tool" data-reveal="${q.cid}">${showAns ? "Ẩn đáp án" : "Hiện đáp án"}</button>` : ""}
              <button class="btn-tool ${bOpen ? "active" : ""}" data-tr-bank="${escHtml(bKey)}">${TRANSLATE_SVG}<span>${bLoading ? "Đang dịch..." : bOpen ? "Đã dịch VI" : "Dịch VI"}</span></button>
              <button class="btn-tool" data-copy-cid="${q.cid}">${uiIcon("copy")}<span>Copy</span></button>
              <button class="btn-tool ${isBm ? "active" : ""}" data-bm="${q.cid}">${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span></button>
              <button class="btn-tool" data-img="${escHtml(q.image_rel)}" data-imgtitle="${escHtml(q.cid)} · ${escHtml(q.exams[0] || "")}">${uiIcon("image")}<span>Ảnh gốc</span></button>
            </div>
          </div>
          <div style="font-weight:600;font-size:1rem;">${escHtml(q.question)}</div>
          ${bViHtml}
          ${q.has_figure && q.figure_rel ? `<div class="q-figure" style="margin-top:0.6rem;"><img src="${escHtml(q.figure_rel)}" alt="Biểu đồ" /></div>` : ""}
          <ul class="bank-opts">${optHtml}</ul>
          ${showAns ? `<div class="exp-body" style="font-size:0.88rem;color:var(--text-muted);"><strong>✓ Đáp án: ${q.answer.split("").join(", ")}</strong> — ${formatExp(q.explanation)}</div>` : ""}
          <div class="exp-appearances" style="margin-top:0.45rem;"><strong>Đề có câu này:</strong> ${q.exams.map(escHtml).join(" · ")}</div>
        </div>
      `;
    }).join("");

    $("bankList").querySelectorAll("button[data-tr-bank]").forEach(b => {
      b.addEventListener("click", () => {
        const k = b.dataset.trBank;
        const target = uniqueMap.get(k);
        if (!target) return;
        if (viCardOpen.has(k) && !viErrors.has(k)) {
          viCardOpen.delete(k);
          renderBank({ skipSync: true });
          return;
        }
        viCardOpen.add(k);
        viErrors.delete(k);
        if (!getCachedVi(target)) {
          translateQuestionVi(target).finally(() => {
            if (activeViewName() === "bank") renderBank({ skipSync: true });
          });
        }
        renderBank({ skipSync: true });
      });
    });

    $("bankList").querySelectorAll("button[data-reveal]").forEach(b => {
      b.addEventListener("click", () => {
        bankState.revealed[b.dataset.reveal] = !bankState.revealed[b.dataset.reveal];
        renderBank({ skipSync: true });
      });
    });
    $("bankList").querySelectorAll("button[data-copy-cid]").forEach(b => {
      b.addEventListener("click", () => {
        const q = uniqueMap.get(b.dataset.copyCid);
        if (q) copyToClipboard(formatQuestionPlainText(q, !hideAll || !!bankState.revealed[q.cid]), "Đã copy câu hỏi!");
      });
    });
    $("bankList").querySelectorAll("button[data-bm]").forEach(b => {
      b.addEventListener("click", () => {
        const cid = b.dataset.bm;
        if (progress.bookmarks[cid]) delete progress.bookmarks[cid];
        else progress.bookmarks[cid] = true;
        saveProgress();
        renderBank({ skipSync: true });
      });
    });
    $("bankList").querySelectorAll("button[data-img]").forEach(b => {
      b.addEventListener("click", () => openImageModal(b.dataset.img, b.dataset.imgtitle));
    });

    updateMobileSlimBars();
    if (!skipSync) syncHash(false);
  }

  // ==================== HISTORY VIEW ====================
  function renderHistory() {
    if (!progress.history.length) {
      $("historyList").innerHTML = `<div class="empty-state">Bạn chưa hoàn thành bài thi hoặc phiên ôn tập nào. Hãy chọn một đề thi ở Trang chủ để bắt đầu nhé!</div>`;
      return;
    }
    $("historyList").innerHTML = progress.history.map(h => {
      const dateStr = new Date(h.date).toLocaleString("vi-VN");
      const grade = ((h.score / h.total) * 10).toFixed(2);
      const pass = h.pct >= 50;
      return `
        <div class="history-card">
          <div>
            <div style="font-weight:700;font-size:0.98rem;">${escHtml(h.title)}</div>
            <div class="exam-meta">${h.mode === "exam" ? "Thi 60'" : "Ôn tập"} · ${dateStr} · ${formatTime(h.durationSec)}</div>
          </div>
          <span class="exam-score-tag ${pass ? "" : "fail"}" style="font-size:0.88rem;padding:0.28rem 0.65rem;">
            ${grade}đ (${h.score}/${h.total} · ${h.pct}%)
          </span>
        </div>
      `;
    }).join("");
  }

  // ==================== CLEAN HISTORY API ROUTER ====================
  function applyRoute(rawRoute) {
    isApplyingRoute = true;
    try {
      const cleaned = (rawRoute || "").replace(/^#?\/?/, "");
      const [pathPart, queryPart] = cleaned.split("?");
      const segs = (pathPart || "").split("/").filter(Boolean);
      const params = new URLSearchParams(queryPart || "");
      const route = segs[0] || "home";

      if (route === "quiz") {
        const modeRaw = params.get("mode") || segs[1];
        const mode = modeRaw === "exam" ? "exam" : "practice";
        const slugRaw = params.get("slug") || (segs[2] ? decodeURIComponent(segs[2]) : null);
        const slug = slugRaw || "custom";
        const qNum = Math.max(1, Number(params.get("q")) || 1);

        // Reuse saved active session if it matches route (or custom)
        if (session && !session.finished && (slug === "custom" || session.examSlug === slug) && session.mode === mode) {
          session.index = Math.max(0, Math.min(qNum - 1, session.questions.length - 1));
          mountQuizChrome();
          renderCurrentQuestion({ skipSync: true });
          showView("quiz", { pushHash: false });
          return;
        }
        // Otherwise recreate from exam slug or topic slug
        if (slug && slug.startsWith("topic:")) {
          const t = slug.slice(6);
          const qs = DATA.unique_questions.filter(q => q.topic === t);
          if (qs.length) {
            isApplyingRoute = false;
            startSession({ title: `Chuyên đề: ${TOPIC_VI[t] || t}`, mode, examSlug: slug, questions: qs, startIndex: qNum - 1 });
            return;
          }
        } else if (slug && slug !== "custom") {
          const ex = DATA.exams.find(e => e.slug === slug);
          if (ex) {
            const qs = DATA.exam_questions.filter(q => q.exam_slug === slug);
            isApplyingRoute = false;
            startSession({ title: ex.title, code: ex.code || ex.slug, mode, examSlug: slug, questions: qs, durationMin: mode === "exam" ? 60 : 0, startIndex: qNum - 1 });
            return;
          }
        }
        showView("home", { pushHash: false });
        return;
      }

      if (route === "flashcard") {
        const srcKey = params.get("src") || (segs[1] ? decodeURIComponent(segs[1]) : (fc?.sourceKey || "all"));
        const cardId = params.get("card");
        const savedDeck = (fc && fc.sourceKey === srcKey && fc.allCards.length) ? fc : getSavedFcDeck(srcKey);
        if (savedDeck) {
          fc = savedDeck;
          if (cardId) {
            const found = fc.queue.findIndex(q => q.id === cardId || q.cid === cardId);
            if (found >= 0) fc.idx = found;
          }
          if ($("fcSourceSelect").querySelector(`option[value="${CSS.escape(srcKey)}"]`)) {
            $("fcSourceSelect").value = srcKey;
          }
          renderFlashcard({ skipSync: true });
        } else {
          initFlashcardDeck(srcKey, null, { skipSync: true, jumpCardId: cardId });
        }
        showView("flashcard", { pushHash: false });
        return;
      }

      if (route === "learn") {
        const srcKey = params.get("src") || (segs[1] ? decodeURIComponent(segs[1]) : (learn?.sourceKey || "all"));
        if (learn && (learn.sourceKey === srcKey || srcKey === "custom")) {
          if ($("learnSourceSelect").querySelector(`option[value="${CSS.escape(learn.sourceKey)}"]`)) {
            $("learnSourceSelect").value = learn.sourceKey;
          }
          $("learnChunkSelect").value = String(learn.chunkSize);
          renderLearnQuestion({ skipSync: true });
        } else {
          initLearnPool(srcKey, { skipSync: true });
        }
        showView("learn", { pushHash: false });
        return;
      }

      if (route === "bank") {
        if (params.has("q")) $("bankSearch").value = params.get("q");
        if (params.has("topic")) $("bankTopic").value = params.get("topic");
        if (params.has("ch")) $("bankChoose").value = params.get("ch");
        if (params.has("p")) bankState.page = Math.max(1, Number(params.get("p")) || 1);
        renderBank({ skipSync: true });
        showView("bank", { pushHash: false });
        return;
      }

      if (route === "history") {
        showView("history", { pushHash: false });
        return;
      }

      if (route === "result" && session && session.finished) {
        showView("result", { pushHash: false });
        return;
      }

      showView("home", { pushHash: false });
    } finally {
      isApplyingRoute = false;
      saveSessions();
    }
  }

  window.addEventListener("popstate", () => {
    if (!isApplyingRoute) applyRoute(getCurrentRouteString());
  });
  window.addEventListener("hashchange", () => {
    if (!isApplyingRoute && window.location.hash.startsWith("#/")) {
      applyRoute(getCurrentRouteString());
      syncHash(false);
    }
  });

  // ==================== IMAGE LIGHTBOX MODAL ====================
  function openImageModal(src, title) {
    $("modalImageTitle").textContent = `Ảnh đề gốc — ${title || ""}`;
    $("modalImageEl").src = src;
    $("imageModal").style.display = "flex";
  }
  function closeImageModal() {
    $("imageModal").style.display = "none";
    $("modalImageEl").src = "";
  }
  $("btnCloseModal").addEventListener("click", closeImageModal);
  $("imageModal").addEventListener("click", e => { if (e.target === $("imageModal")) closeImageModal(); });

  // ==================== WIRE ALL EVENTS ====================
  // Navigating away preserves active session automatically (no data loss!)
  $("btnHomeLogo").addEventListener("click", () => { closeMobileDrawer(); showView("home"); });
  document.querySelectorAll(".nav-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      if (btn.dataset.view === "flashcard") enterFlashcardTab();
      else showView(btn.dataset.view);
    });
  });

  // Mobile Vertical Sidebar (Drawer) Triggers & Controls
  $("btnMobileMenu").addEventListener("click", toggleMobileDrawer);
  $("btnCloseDrawer").addEventListener("click", closeMobileDrawer);
  $("btnDrawerDone").addEventListener("click", closeMobileDrawer);
  $("drawerBackdrop").addEventListener("click", closeMobileDrawer);
  document.querySelectorAll(".drawer-nav-item, .dock-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      closeMobileDrawer();
      if (btn.dataset.view === "flashcard") enterFlashcardTab();
      else showView(btn.dataset.view);
    });
  });
  document.querySelectorAll(".drawer-quick-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      closeMobileDrawer();
      const act = btn.dataset.quick;
      if (act === "mock") launchRandomMock();
      else if (act === "hot") $("btnHotQuestions").click();
      else if (act === "mistakes") $("btnMistakes").click();
      else if (act === "bookmarks") $("btnBookmarks").click();
    });
  });
  $("btnDrawerCmd").addEventListener("click", () => { closeMobileDrawer(); openCmdPalette(); });
  $("btnDrawerTheme").addEventListener("click", () => $("btnTheme").click());

  // Slim contextual bar triggers on mobile
  $("btnFcOpenDrawer").addEventListener("click", () => openMobileDrawer(true));
  $("btnFcMobileQuickMode").addEventListener("click", () => setFcFrontMode(fcFrontMode === "image" ? "text" : "image"));
  $("btnLearnOpenDrawer").addEventListener("click", () => openMobileDrawer(true));
  $("btnBankOpenFilter").addEventListener("click", () => openMobileDrawer(true));
  $("btnEosMobilePalette").addEventListener("click", () => openMobileDrawer(true));

  $("optShuffleQ").addEventListener("change", updateMobileSlimBars);
  $("optShuffleOpt").addEventListener("change", updateMobileSlimBars);

  // Subtle touch swipe gesture: swipe right from left edge to open, swipe left on drawer to close
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTracking = false;
  document.addEventListener("touchstart", (e) => {
    if (!isMobileLayout() || e.touches.length !== 1) { touchTracking = false; return; }
    const t = e.touches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchTracking = mobileDrawerOpen || touchStartX <= 26;
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!touchTracking || !e.changedTouches.length) return;
    touchTracking = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (!mobileDrawerOpen && dx > 55 && $("imageModal").style.display !== "flex" && !cmdState.open && $("finishModal").style.display !== "flex" && $("fcResumeModal").style.display !== "flex") {
      openMobileDrawer(true);
    } else if (mobileDrawerOpen && dx < -55) {
      closeMobileDrawer();
    }
  }, { passive: true });

  function launchRandomMock() {
    const sample60 = shuffleArray(DATA.unique_questions).slice(0, 60);
    startSession({
      title: "Thi thử EOS ngẫu nhiên ITE302c (60 câu)",
      code: "ITE302c_EOS_MOCK_60",
      mode: "exam",
      examSlug: null,
      questions: sample60,
      durationMin: 60,
    });
  }
  $("btnRandomMock").addEventListener("click", launchRandomMock);
  $("btnStartLearnQuick").addEventListener("click", () => showView("learn"));
  $("btnStartFlashcardQuick").addEventListener("click", enterFlashcardTab);
  $("btnOpenCmd").addEventListener("click", openCmdPalette);

  $("btnPracticeAll").addEventListener("click", () => {
    closeMobileDrawer();
    startSession({ title: `Ngân hàng ${DATA.unique_questions.length} câu duy nhất`, mode: "practice", examSlug: null, questions: DATA.unique_questions });
  });
  $("btnHotQuestions").addEventListener("click", () => {
    const hot = DATA.unique_questions.filter(q => q.appearances >= 3).sort((a, b) => b.appearances - a.appearances);
    startSession({ title: `Câu hay ra thi (≥ 3 đề · ${hot.length} câu)`, mode: "practice", examSlug: null, questions: hot });
  });
  $("btnMistakes").addEventListener("click", () => {
    const qs = DATA.unique_questions.filter(q => progress.mistakes[q.cid]);
    if (!qs.length) { alert("Tuyệt vời! Bạn chưa có câu làm sai nào cần ôn lại."); return; }
    startSession({ title: `Ôn ${qs.length} câu từng làm sai`, mode: "practice", examSlug: null, questions: qs });
  });
  $("btnBookmarks").addEventListener("click", () => {
    const qs = DATA.unique_questions.filter(q => progress.bookmarks[q.cid]);
    if (!qs.length) { alert("Bạn chưa lưu câu nào."); return; }
    startSession({ title: `Câu đã lưu (${qs.length} câu)`, mode: "practice", examSlug: null, questions: qs });
  });
  $("btnMultiSelect").addEventListener("click", () => {
    const qs = DATA.unique_questions.filter(q => q.choose > 1);
    startSession({ title: `Câu chọn nhiều đáp án (${qs.length} câu)`, mode: "practice", examSlug: null, questions: qs });
  });

  // EOS Quiz Controls
  $("btnExitQuiz").addEventListener("click", () => showView("home"));
  $("btnSubmitQuiz").addEventListener("click", openFinishModal);
  $("btnCheckAnswer").addEventListener("click", checkCurrentPracticeQuestion);
  $("btnCheckAnswerLeft").addEventListener("click", checkCurrentPracticeQuestion);
  $("btnPrevQ").addEventListener("click", () => { if (session.index > 0) { session.index--; renderCurrentQuestion(); } });
  $("btnNextQ").addEventListener("click", () => {
    if (session.index < session.questions.length - 1) { session.index++; renderCurrentQuestion(); }
    else openFinishModal();
  });
  $("btnToggleFlag").addEventListener("click", () => { session.flags[session.index] = !session.flags[session.index]; renderCurrentQuestion(); });
  $("btnToggleBookmark").addEventListener("click", () => {
    const q = session.questions[session.index];
    if (progress.bookmarks[q.cid]) delete progress.bookmarks[q.cid];
    else progress.bookmarks[q.cid] = true;
    saveProgress();
    renderCurrentQuestion();
  });
  function handleMainTranslateClick(q) {
    if (viAutoTranslate && q && viErrors.has(viKeyOf(q))) {
      viErrors.delete(viKeyOf(q));
      const v = activeViewName();
      if (v === "quiz" && session) renderCurrentQuestion({ skipSync: true });
      else if (v === "flashcard" && fc) renderFlashcard({ skipSync: true });
      else if (v === "learn" && learn) renderLearnQuestion({ skipSync: true });
      return;
    }
    toggleAutoTranslateVi();
  }

  $("btnQuizTranslate").addEventListener("click", () => {
    const q = session ? session.questions[session.index] : null;
    handleMainTranslateClick(q);
  });
  $("btnViewImage").addEventListener("click", () => {
    const q = session.questions[session.index];
    openImageModal(q.image_rel, q.exam_title ? `${q.exam_title} — Câu ${q.q_num}` : q.cid);
  });

  // Flashcard Resume Modal Controls
  $("btnCloseFcResume").addEventListener("click", () => closeFcResumeModal({ cancelled: true }));
  $("fcResumeModal").addEventListener("click", (e) => {
    if (e.target === $("fcResumeModal")) closeFcResumeModal({ cancelled: true });
  });
  $("btnFcResumeContinue").addEventListener("click", () => {
    const fn = fcResumePending?.onContinue;
    closeFcResumeModal({ cancelled: false });
    if (fn) fn();
  });
  $("btnFcResumeRestart").addEventListener("click", () => {
    const fn = fcResumePending?.onRestart;
    closeFcResumeModal({ cancelled: false });
    if (fn) fn();
  });

  // Flashcard Controls (including Image <-> Text Copy Switch & Copy buttons)
  $("fcSourceSelect").addEventListener("change", () => {
    const nextKey = $("fcSourceSelect").value;
    const prevKey = fc?.sourceKey || "all";
    closeMobileDrawer();
    openFlashcardDeck(nextKey, { switchView: false, prevSourceKey: prevKey });
  });
  document.querySelectorAll("#fcModeToggle .seg-btn").forEach(btn => {
    btn.addEventListener("click", () => setFcFrontMode(btn.dataset.fcmode));
  });
  $("btnFcSwitchMode").addEventListener("click", (e) => {
    e.stopPropagation();
    setFcFrontMode(fcFrontMode === "image" ? "text" : "image");
  });
  $("btnFcCopyFront").addEventListener("click", (e) => {
    e.stopPropagation();
    if (!fc || !fc.queue.length) return;
    copyToClipboard(formatQuestionPlainText(fc.queue[fc.idx], false), "Đã copy câu hỏi & phương án!");
  });
  $("btnFcCopyBack").addEventListener("click", (e) => {
    e.stopPropagation();
    if (!fc || !fc.queue.length) return;
    copyToClipboard(formatQuestionPlainText(fc.queue[fc.idx], true), "Đã copy đáp án & giải thích!");
  });
  const onFcTranslateClick = (e) => {
    e.stopPropagation();
    const q = fc && fc.queue.length ? fc.queue[fc.idx] : null;
    handleMainTranslateClick(q);
  };
  $("btnFcTranslateFront").addEventListener("click", onFcTranslateClick);
  $("btnFcTranslateBack").addEventListener("click", onFcTranslateClick);
  // Prevent accidental flip when clicking/dragging inside text copy zones!
  $("fcFrontTextWrap").addEventListener("click", (e) => e.stopPropagation());
  $("fcFrontImgViBox").addEventListener("click", (e) => e.stopPropagation());
  $("fcBackCopyZone").addEventListener("click", (e) => e.stopPropagation());

  $("fcHideOpts").addEventListener("change", () => { renderFlashcard(); });
  $("btnFcShuffle").addEventListener("click", () => {
    if (!fc) return;
    fc.queue = shuffleArray(fc.queue);
    fc.idx = 0;
    fc.flipped = false;
    renderFlashcard();
    closeMobileDrawer();
  });
  $("btnFcReset").addEventListener("click", () => {
    const key = $("fcSourceSelect").value;
    clearSavedFcDeck(key);
    initFlashcardDeck(key);
    closeMobileDrawer();
  });
  $("fcScene").addEventListener("click", () => {
    const sel = window.getSelection ? window.getSelection().toString() : "";
    if (sel && sel.length > 0) return;
    fcFlip();
  });
  $("btnFcFlip").addEventListener("click", fcFlip);
  $("btnFcKnow").addEventListener("click", fcMarkKnow);
  $("btnFcDontKnow").addEventListener("click", fcMarkDontKnow);
  $("btnFcPrev").addEventListener("click", () => { if (fc && fc.queue.length) { fc.idx = (fc.idx - 1 + fc.queue.length) % fc.queue.length; fc.flipped = false; renderFlashcard(); } });
  $("btnFcNext").addEventListener("click", () => { if (fc && fc.queue.length) { fc.idx = (fc.idx + 1) % fc.queue.length; fc.flipped = false; renderFlashcard(); } });
  $("btnFcBookmark").addEventListener("click", (e) => {
    e.stopPropagation();
    if (!fc || !fc.queue.length) return;
    const q = fc.queue[fc.idx];
    if (progress.bookmarks[q.cid]) delete progress.bookmarks[q.cid];
    else progress.bookmarks[q.cid] = true;
    saveProgress();
    renderFlashcard();
  });
  const openFcImg = (e) => {
    e.stopPropagation();
    if (!fc || !fc.queue.length) return;
    const q = fc.queue[fc.idx];
    // On front (not flipped), open spoiler-free image; on back, open raw original image
    const imgSrc = fc.flipped ? q.image_rel : (q.front_image_rel || q.image_rel);
    openImageModal(imgSrc, q.exam_title ? `${q.exam_title} — Câu ${q.q_num}` : q.cid);
  };
  $("btnFcImageFront").addEventListener("click", openFcImg);
  $("btnFcImageBack").addEventListener("click", openFcImg);
  const onFcExpandClick = (e) => {
    e.stopPropagation();
    setFcFocusMode(!fcFocusMode);
  };
  $("btnFcExpandFront").addEventListener("click", onFcExpandClick);
  $("btnFcExpandBack").addEventListener("click", onFcExpandClick);

  // Learn Mode Controls
  $("learnSourceSelect").addEventListener("change", () => { initLearnPool($("learnSourceSelect").value); closeMobileDrawer(); });
  $("learnChunkSelect").addEventListener("change", () => { initLearnPool($("learnSourceSelect").value); closeMobileDrawer(); });
  $("btnLearnStartNew").addEventListener("click", () => { initLearnPool($("learnSourceSelect").value); closeMobileDrawer(); });
  $("btnLearnCheck").addEventListener("click", checkLearnAnswer);
  $("btnLearnContinue").addEventListener("click", advanceLearnQueue);
  $("btnLearnTranslate").addEventListener("click", () => {
    const q = learn && learn.queue.length ? learn.roundItems[learn.queue[0]].q : null;
    handleMainTranslateClick(q);
  });
  $("btnLearnBookmark").addEventListener("click", () => {
    if (!learn || !learn.queue.length) return;
    const q = learn.roundItems[learn.queue[0]].q;
    if (progress.bookmarks[q.cid]) delete progress.bookmarks[q.cid];
    else progress.bookmarks[q.cid] = true;
    saveProgress();
    renderLearnQuestion();
  });
  $("btnLearnImage").addEventListener("click", () => {
    if (!learn || !learn.queue.length) return;
    const q = learn.roundItems[learn.queue[0]].q;
    openImageModal(q.image_rel, q.exam_title ? `${q.exam_title} — Câu ${q.q_num}` : q.cid);
  });

  // Command Palette Controls
  $("btnCloseCmd").addEventListener("click", closeCmdPalette);
  $("cmdPaletteModal").addEventListener("click", e => { if (e.target === $("cmdPaletteModal")) closeCmdPalette(); });
  $("btnCmdGuardCancel").addEventListener("click", closeCmdPalette);
  $("btnCmdGuardUnlock").addEventListener("click", () => {
    cmdState.unlockedInExam = true;
    openCmdPalette();
  });
  let cmdTimer = null;
  $("cmdSearchInput").addEventListener("input", () => {
    clearTimeout(cmdTimer);
    cmdTimer = setTimeout(() => { cmdState.selectedIdx = 0; renderCmdResults(); }, 80);
  });

  // Review, Bank, History Controls
  document.querySelectorAll("#reviewFilterPills .pill").forEach(btn => {
    btn.addEventListener("click", () => renderReviewList(btn.dataset.rfilter));
  });
  let searchTimer = null;
  $("bankSearch").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { bankState.page = 1; renderBank(); }, 120); });
  $("bankTopic").addEventListener("change", () => { bankState.page = 1; renderBank(); });
  $("bankChoose").addEventListener("change", () => { bankState.page = 1; renderBank(); });
  $("bankHideAnswers").addEventListener("change", () => { bankState.revealed = {}; renderBank(); });
  $("btnQuizFromFilter").addEventListener("click", () => {
    const qs = getFilteredBankQuestions();
    startSession({ title: `Luyện bộ lọc (${qs.length} câu)`, mode: "practice", examSlug: null, questions: qs });
  });
  $("btnLearnFromFilter").addEventListener("click", () => {
    const qs = getFilteredBankQuestions();
    if (!qs.length) { alert("Không có câu hỏi nào trong bộ lọc!"); return; }
    initLearnCustom(qs, `Bộ lọc Tra cứu (${qs.length} câu)`, "custom");
    showView("learn");
  });
  $("btnResetProgress").addEventListener("click", () => {
    if (!confirm("Xóa toàn bộ lịch sử thi, thống kê câu đúng/sai, câu đã lưu và phiên học đang lưu?")) return;
    progress = { mastered: {}, mistakes: {}, bookmarks: {}, examBest: {}, history: [] };
    pauseTimer();
    session = null;
    fc = null;
    learn = null;
    saveProgress();
    fcDeckSaves = {};
    localStorage.removeItem(SESSIONS_KEY);
    localStorage.removeItem(FC_DECKS_KEY);
    renderHistory();
  });

  // Save timer/state right before tab close/reload
  window.addEventListener("beforeunload", () => saveSessions());

  // ==================== GLOBAL KEYBOARD SHORTCUTS ====================
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdState.open) closeCmdPalette();
      else openCmdPalette();
      return;
    }
    if ($("imageModal").style.display === "flex") {
      if (e.key === "Escape") closeImageModal();
      return;
    }
    if ($("finishModal").style.display === "flex") {
      if (e.key === "Escape") closeFinishModal();
      return;
    }
    if ($("gamepadHelpModal") && $("gamepadHelpModal").style.display === "flex") {
      if (e.key === "Escape") { e.preventDefault(); closeGamepadHelpModal(); }
      return;
    }
    if ($("fcResumeModal").style.display === "flex") {
      if (e.key === "Escape") { e.preventDefault(); closeFcResumeModal({ cancelled: true }); }
      else if (e.key === "Enter") { e.preventDefault(); $("btnFcResumeContinue").click(); }
      return;
    }
    if (mobileDrawerOpen) {
      if (e.key === "Escape") { e.preventDefault(); closeMobileDrawer(); }
      return;
    }
    if (cmdState.open) {
      if (e.key === "Escape") { e.preventDefault(); closeCmdPalette(); return; }
      if ($("cmdSplitPane").style.display === "none") return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (cmdState.results.length) { cmdState.selectedIdx = (cmdState.selectedIdx + 1) % cmdState.results.length; renderCmdResults(); }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (cmdState.results.length) { cmdState.selectedIdx = (cmdState.selectedIdx - 1 + cmdState.results.length) % cmdState.results.length; renderCmdResults(); }
      } else if (e.key === "Enter") {
        const cur = cmdState.results[cmdState.selectedIdx];
        if (cur) { e.preventDefault(); openImageModal(cur.image_rel, `${cur.cid} · ${cur.exams[0] || ""}`); }
      }
      return;
    }

    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;

    const view = activeViewName();
    const key = e.key.toLowerCase();
    const mapNum = { "1": "A", "2": "B", "3": "C", "4": "D", "a": "A", "b": "B", "c": "C", "d": "D" };

    if (view === "home" && examFolio) {
      if (examFolio.handleKeydown(e)) return;
    }

    if (view === "quiz" && session && !session.finished) {
      if (mapNum[key]) {
        const q = session.questions[session.index];
        if (q.options[mapNum[key]]) { e.preventDefault(); handleSelectOption(mapNum[key]); }
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (session.index < session.questions.length - 1) { session.index++; renderCurrentQuestion(); }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (session.index > 0) { session.index--; renderCurrentQuestion(); }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const idx = session.index;
        const q = session.questions[idx];
        if (session.mode === "practice" && q.choose > 1 && !session.checked[idx] && getSelectedStr(idx).length > 0) {
          checkCurrentPracticeQuestion();
        } else if (idx < session.questions.length - 1) {
          session.index++;
          renderCurrentQuestion();
        }
      } else if (key === "f") {
        e.preventDefault();
        $("btnToggleBookmark").click();
      } else if (key === "i") {
        e.preventDefault();
        $("btnViewImage").click();
      } else if (key === "v") {
        e.preventDefault();
        $("btnQuizTranslate").click();
      }
      return;
    }

    if (view === "flashcard") {
      if (e.key === "Escape" && fcFocusMode) { e.preventDefault(); setFcFocusMode(false); return; }
      if (key === "f") { e.preventDefault(); setFcFocusMode(!fcFocusMode); return; }
      if (!fc || !fc.queue.length) return;
      if (e.key === " " || e.code === "Space") { e.preventDefault(); fcFlip(); }
      else if (key === "t") { e.preventDefault(); setFcFrontMode(fcFrontMode === "image" ? "text" : "image"); }
      else if (key === "1") { e.preventDefault(); fcMarkDontKnow(); }
      else if (key === "2") { e.preventDefault(); fcMarkKnow(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); $("btnFcPrev").click(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); $("btnFcNext").click(); }
      else if (key === "i") { e.preventDefault(); $("btnFcImageFront").click(); }
      else if (key === "v") { e.preventDefault(); $("btnFcTranslateFront").click(); }
      return;
    }

    if (view === "learn" && learn && learn.queue.length) {
      const q = learn.roundItems[learn.queue[0]].q;
      if (!learn.checked && mapNum[key] && q.options[mapNum[key]]) {
        e.preventDefault();
        handleLearnSelect(mapNum[key]);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (learn.checked) advanceLearnQueue();
        else if (q.choose > 1 && learn.selected.size > 0) checkLearnAnswer();
      } else if (key === "i") {
        e.preventDefault();
        $("btnLearnImage").click();
      } else if (key === "v") {
        e.preventDefault();
        $("btnLearnTranslate").click();
      }
    }
  });

  // ==================== AUTO-DETECT XBOX / GAMEPAD CONTROLLER ENGINE ====================
  const GP_TAB_ORDER = ["home", "learn", "flashcard", "bank", "history"];
  const GP_BTN_NAMES = {
    0: "A (Chọn / Lật)",
    1: "B (Lưu / Đóng)",
    2: "X (Ảnh / Chữ)",
    3: "Y (Dịch VI / Tìm)",
    4: "LB (Trước ←)",
    5: "RB (Tiếp →)",
    6: "LT (Tab trái)",
    7: "RT (Tab phải)",
    8: "View ⧉",
    9: "Menu ≡ (Sơ đồ phím)",
    10: "L3 (Về nhà)",
    11: "R3 (Mở rộng / Kiểm tra)",
    12: "D-Pad ▲",
    13: "D-Pad ▼",
    14: "D-Pad ◀",
    15: "D-Pad ▶",
  };

  function xbIcon(name, extraCls = "") {
    return `<img class="xb-ic ${extraCls}" src="icons/xbox/${name}.svg" alt="${name.toUpperCase()}" />`;
  }

  let gpConnectedIndex = null;
  let gpConnectedName = "";
  let gpActive = false;
  let gpHudHiddenByUser = false;
  let gpIntroShown = false;
  let gpHelpIgnoreCloseUntil = 0;
  let gpFocusEl = null;
  let gpRafId = 0;
  let gpIdleTimer = 0;
  let gpLastHudKey = "";
  let gpLiveTimer = 0;
  let gpPinTimer = 0;
  const gpPrevBtns = new Array(18).fill(false);
  const gpRepeatState = { dir: null, source: null, nextAt: 0 };
  const gpRightStickState = { prevAngle: null, mode: null };
  let gpStickLockUntil = 0;

  function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    if (gpConnectedIndex !== null && pads[gpConnectedIndex] && pads[gpConnectedIndex].connected) {
      return pads[gpConnectedIndex];
    }
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        gpConnectedIndex = i;
        return pads[i];
      }
    }
    return null;
  }

  function formatGamepadName(rawId) {
    const s = String(rawId || "").trim();
    if (!s) return "Tay cầm chuẩn Xbox";
    if (/xbox/i.test(s) || /xinput/i.test(s)) return "Xbox Controller";
    if (/dualsense|ps5/i.test(s)) return "DualSense (Layout Xbox)";
    if (/dualshock|ps4|054c/i.test(s)) return "PlayStation (Layout Xbox)";
    if (/pro controller|nintendo/i.test(s)) return "Switch Pro (Layout Xbox)";
    return s.replace(/\s*\([^)]*\)\s*/g, " ").trim().slice(0, 28) || "Gamepad";
  }

  function gpRumble(preset = "tick") {
    if (!gpActive) return;
    const gp = getActiveGamepad();
    if (!gp || !gp.vibrationActuator || typeof gp.vibrationActuator.playEffect !== "function") return;
    try {
      if (preset === "tick") {
        gp.vibrationActuator.playEffect("dual-rumble", { duration: 22, strongMagnitude: 0.0, weakMagnitude: 0.18 });
      } else if (preset === "ok") {
        gp.vibrationActuator.playEffect("dual-rumble", { duration: 48, strongMagnitude: 0.14, weakMagnitude: 0.34 });
      } else if (preset === "err") {
        gp.vibrationActuator.playEffect("dual-rumble", { duration: 60, strongMagnitude: 0.36, weakMagnitude: 0.45 });
        setTimeout(() => {
          const g2 = getActiveGamepad();
          if (g2 && g2.vibrationActuator) {
            g2.vibrationActuator.playEffect("dual-rumble", { duration: 60, strongMagnitude: 0.36, weakMagnitude: 0.45 }).catch(() => {});
          }
        }, 95);
      }
    } catch (e) {}
  }

  function setGpActive(on) {
    gpActive = !!on;
    document.body.classList.toggle("gamepad-active", gpActive);
    if (!gpActive) clearGpFocus();
  }

  function clearGpFocus() {
    if (gpFocusEl) {
      gpFocusEl.classList.remove("gp-focus");
      gpFocusEl = null;
    }
  }

  function setGpFocus(el, { scroll = true } = {}) {
    if (gpFocusEl === el) return;
    clearGpFocus();
    if (!el || !el.isConnected) return;
    gpFocusEl = el;
    gpFocusEl.classList.add("gp-focus");
    if (scroll) {
      try {
        gpFocusEl.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      } catch (e) {}
    }
  }

  function isElementVisibleForGp(el) {
    if (!el || el.disabled) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    if (el.classList.contains("is-inactive")) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.pointerEvents === "none" || parseFloat(cs.opacity) < 0.05) {
      return false;
    }
    return true;
  }

  function getActiveGpScope() {
    if ($("gamepadHelpModal") && $("gamepadHelpModal").style.display === "flex") return $("gamepadHelpModal");
    if ($("imageModal") && $("imageModal").style.display === "flex") return $("imageModal");
    if ($("finishModal") && $("finishModal").style.display === "flex") return $("finishModal");
    if ($("fcResumeModal") && $("fcResumeModal").style.display === "flex") return $("fcResumeModal");
    if ($("cmdPaletteModal") && $("cmdPaletteModal").style.display === "flex") return $("cmdPaletteModal");
    if (mobileDrawerOpen) return $("mobileDrawer");
    const v = activeViewName();
    if (v === "home" && examFolio && examFolio.isFocus()) return $("examFolioRoom");
    return views[v] || document.body;
  }

  function getFocusableInScope(scope) {
    if (!scope) return [];
    const selector = [
      "button:not([disabled])",
      "select:not([disabled])",
      "input[type='checkbox']:not([disabled])",
      "input[type='text']:not([disabled])",
      "input[type='search']:not([disabled])",
      "a[href]",
      ".eos-chk-item:not(.disabled)",
      ".fr-book:not(.is-inactive)",
    ].join(",");

    const raw = Array.from(scope.querySelectorAll(selector));
    return raw.filter(el => {
      // Skip checkbox inside .eos-chk-item (the label itself is the clickable target)
      if (el.tagName === "INPUT" && el.closest(".eos-chk-item")) return false;
      // In Flashcard, skip buttons on the back face when not flipped (and front face when flipped)
      if (activeViewName() === "flashcard" && scope === views.flashcard && fc) {
        if (fc.flipped && el.closest(".fc-front")) return false;
        if (!fc.flipped && el.closest(".fc-back")) return false;
      }
      // In 3D Folio Focus mode, skip the other non-focused 3D books
      if (scope === $("examFolioRoom") && examFolio && examFolio.isFocus() && el.classList.contains("fr-book")) {
        return false;
      }
      return isElementVisibleForGp(el);
    });
  }

  function moveSpatialFocus(dir) {
    const scope = getActiveGpScope();
    const list = getFocusableInScope(scope);
    if (!list.length) return false;

    if (!gpFocusEl || !gpFocusEl.isConnected || !list.includes(gpFocusEl)) {
      // Smart default first target per view
      let first = list[0];
      const v = activeViewName();
      if (scope === views.quiz) {
        first = scope.querySelector("#optionsList .option-btn:not([disabled])") || list[0];
      } else if (scope === views.learn) {
        first = (learn && learn.checked ? $("btnLearnContinue") : scope.querySelector("#learnOptions .option-btn:not([disabled])")) || list[0];
      } else if (scope === views.flashcard) {
        first = dir === "up" ? (scope.querySelector(".fc-head-tools .btn-tool") || list[0]) : ($("btnFcFlip") || list[0]);
      } else if (scope === $("fcResumeModal")) {
        first = $("btnFcResumeContinue") || list[0];
      } else if (scope === $("finishModal")) {
        first = $("chkConfirmFinish") || list[0];
      }
      setGpFocus(first);
      gpRumble("tick");
      return true;
    }

    const curRect = gpFocusEl.getBoundingClientRect();
    const cx = curRect.left + curRect.width / 2;
    const cy = curRect.top + curRect.height / 2;

    let best = null;
    let bestScore = Infinity;

    for (const el of list) {
      if (el === gpFocusEl) continue;
      const r = el.getBoundingClientRect();
      const ex = r.left + r.width / 2;
      const ey = r.top + r.height / 2;
      const dx = ex - cx;
      const dy = ey - cy;

      let primary = 0;
      let ortho = 0;
      if (dir === "up") {
        if (dy >= -4) continue;
        primary = -dy;
        ortho = Math.abs(dx);
      } else if (dir === "down") {
        if (dy <= 4) continue;
        primary = dy;
        ortho = Math.abs(dx);
      } else if (dir === "left") {
        if (dx >= -4) continue;
        primary = -dx;
        ortho = Math.abs(dy);
      } else if (dir === "right") {
        if (dx <= 4) continue;
        primary = dx;
        ortho = Math.abs(dy);
      }

      // Strongly prefer aligned elements in the chosen direction cone
      const score = primary + ortho * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    // Wrap cleanly inside option lists (Learn/Quiz) or fallback linear step
    if (!best) {
      const idx = list.indexOf(gpFocusEl);
      if (dir === "down" || dir === "right") best = list[(idx + 1) % list.length];
      else best = list[(idx - 1 + list.length) % list.length];
    }

    if (best) {
      setGpFocus(best);
      gpRumble("tick");
      return true;
    }
    return false;
  }

  function activateGpFocusEl() {
    if (!gpFocusEl || !gpFocusEl.isConnected || !isElementVisibleForGp(gpFocusEl)) return false;
    const el = gpFocusEl;
    if (el.tagName === "SELECT") {
      if (el.options.length > 0) {
        el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        const txt = el.options[el.selectedIndex]?.text || "";
        if (txt) showToast(`Đã chọn: ${txt}`);
        gpRumble("tick");
      }
      return true;
    }
    if (el.tagName === "INPUT" && (el.type === "text" || el.type === "search")) {
      el.focus();
      return true;
    }
    el.click();
    gpRumble("tick");
    return true;
  }

  function openGamepadHelpModal() {
    const modal = $("gamepadHelpModal");
    if (!modal) return;
    $("gpModalDeviceName").textContent = gpConnectedName || "Chưa kết nối tay cầm";
    $("btnGpToggleHud").textContent = gpHudHiddenByUser ? "Hiện thanh gợi ý" : "Ẩn thanh gợi ý";
    modal.style.display = "flex";
    clearGpFocus();
    updateGpHud(true);
  }

  function closeGamepadHelpModal() {
    const modal = $("gamepadHelpModal");
    if (!modal) return;
    modal.style.display = "none";
    clearGpFocus();
    updateGpHud(true);
  }

  function flashGpLiveReadout(label, pinId = null) {
    const modal = $("gamepadHelpModal");
    if (!modal || modal.style.display !== "flex") return;
    const pill = $("gpLiveButtonPill");
    if (pill) {
      pill.textContent = label;
      pill.classList.add("pulse");
      clearTimeout(gpLiveTimer);
      gpLiveTimer = setTimeout(() => pill.classList.remove("pulse"), 240);
    }
    if (pinId !== null) {
      modal.querySelectorAll(".gp-pin.is-pressed").forEach(el => el.classList.remove("is-pressed"));
      const targetPin = modal.querySelector(`.gp-pin[data-gp-pin="${pinId}"]`);
      if (targetPin) {
        targetPin.classList.add("is-pressed");
        clearTimeout(gpPinTimer);
        gpPinTimer = setTimeout(() => targetPin.classList.remove("is-pressed"), 450);
      }
    }
  }

  function updateGpHud(force = false) {
    const hud = $("gamepadHud");
    if (!hud) return;
    const connected = gpConnectedIndex !== null;
    if (!connected || gpHudHiddenByUser) {
      hud.style.display = "none";
      gpLastHudKey = "";
      return;
    }
    hud.style.display = "inline-flex";

    const v = activeViewName();
    let modeKey = v;
    if ($("gamepadHelpModal").style.display === "flex") modeKey = "gphelp";
    else if ($("imageModal").style.display === "flex") modeKey = "img";
    else if ($("finishModal").style.display === "flex") modeKey = "finish";
    else if ($("fcResumeModal").style.display === "flex") modeKey = "fcresume";
    else if (cmdState.open) modeKey = "cmd";
    else if (v === "home" && examFolio && examFolio.isFocus()) modeKey = "bookfocus";
    else if (v === "learn" && learn && learn.checked) modeKey = "learn_checked";
    else if (v === "flashcard" && fcFocusMode) modeKey = "fc_focus";

    if (!force && modeKey === gpLastHudKey) return;
    gpLastHudKey = modeKey;

    const hint = (iconsHtml, txt) => `<span class="gp-hint-item">${iconsHtml}<span>${txt}</span></span>`;
    let html = "";
    if (modeKey === "gphelp") {
      html = hint(xbIcon("a") + xbIcon("b"), "Đóng") + hint(xbIcon("dpad"), "Chọn nút");
    } else if (modeKey === "img") {
      html = hint(xbIcon("b"), "Đóng ảnh") + hint(xbIcon("rs"), "Cuộn");
    } else if (modeKey === "finish" || modeKey === "fcresume") {
      html = hint(xbIcon("dpad"), "Chọn") + hint(xbIcon("a"), "Xác nhận") + hint(xbIcon("b"), "Hủy");
    } else if (modeKey === "cmd") {
      html = hint(xbIcon("dpad-ud"), "Chọn câu") + hint(xbIcon("y"), "Dịch VI") + hint(xbIcon("x"), "Ảnh") + hint(xbIcon("b"), "Đóng");
    } else if (modeKey === "bookfocus") {
      html = hint(xbIcon("lb", "xb-w") + xbIcon("rb", "xb-w"), "Đổi đề") + hint(xbIcon("x"), "Mở bìa") + hint(xbIcon("a"), "Chọn") + hint(xbIcon("b"), "Đóng");
    } else if (modeKey === "flashcard" || modeKey === "fc_focus") {
      html =
        hint(xbIcon("a"), "Lật") +
        hint(xbIcon("b"), "Lưu") +
        hint(xbIcon("dpad-lr"), "Chưa/Đã nhớ") +
        hint(xbIcon("lb", "xb-w") + xbIcon("rb", "xb-w"), "Thẻ") +
        hint(xbIcon("y"), "Dịch VI") +
        hint(xbIcon("x"), "Ảnh/Chữ") +
        hint(xbIcon("r3"), fcFocusMode ? "Thu gọn" : "Mở rộng") +
        hint(xbIcon("menu"), "Phím");
    } else if (modeKey === "learn" || modeKey === "learn_checked") {
      html =
        hint(xbIcon("dpad-ud"), "Đáp án") +
        hint(xbIcon("a"), modeKey === "learn_checked" ? "Tiếp tục" : "Chọn") +
        hint(xbIcon("b"), "Lưu") +
        hint(xbIcon("y"), "Dịch VI") +
        hint(xbIcon("x"), "Ảnh") +
        hint(xbIcon("lt", "xb-t") + xbIcon("rt", "xb-t"), "Tab") +
        hint(xbIcon("menu"), "Phím");
    } else if (modeKey === "quiz") {
      html =
        hint(xbIcon("dpad-ud"), "Đáp án") +
        hint(xbIcon("a"), "Chọn") +
        hint(xbIcon("b"), "Lưu") +
        hint(xbIcon("lb", "xb-w") + xbIcon("rb", "xb-w"), "Câu") +
        hint(xbIcon("y"), "Dịch VI") +
        hint(xbIcon("x"), "Ảnh") +
        hint(xbIcon("r3"), "Kiểm tra/Nộp") +
        hint(xbIcon("menu"), "Phím");
    } else if (modeKey === "bank" || modeKey === "result") {
      html =
        hint(xbIcon("dpad"), "Chọn") +
        hint(xbIcon("a"), "Mở") +
        hint(xbIcon("b"), modeKey === "bank" ? "Lưu" : "Trang chủ") +
        hint(xbIcon("y"), "Dịch VI") +
        hint(xbIcon("lb", "xb-w") + xbIcon("rb", "xb-w"), modeKey === "bank" ? "Trang" : "Bộ lọc") +
        hint(xbIcon("lt", "xb-t") + xbIcon("rt", "xb-t"), "Tab") +
        hint(xbIcon("menu"), "Phím");
    } else {
      html =
        hint(xbIcon("dpad"), "Chọn") +
        hint(xbIcon("a"), "Mở") +
        hint(xbIcon("lt", "xb-t") + xbIcon("rt", "xb-t"), "Chuyển tab") +
        hint(xbIcon("y"), "Tìm nhanh") +
        hint(xbIcon("rs"), "Cuộn") +
        hint(xbIcon("menu"), "Phím");
    }
    $("gpHudHints").innerHTML = html;
  }

  function switchMainTabByDelta(delta) {
    const cur = activeViewName();
    let idx = GP_TAB_ORDER.indexOf(cur);
    if (idx < 0) idx = 0;
    const next = GP_TAB_ORDER[(idx + delta + GP_TAB_ORDER.length) % GP_TAB_ORDER.length];
    clearGpFocus();
    showView(next);
    gpRumble("tick");
    updateGpHud(true);
  }

  function handleGamepadDirection(dir, source = "dpad") {
    setGpActive(true);
    const prefix = source === "stick" ? "L-Stick" : "D-Pad";
    flashGpLiveReadout(
      `${prefix} ${dir === "up" ? "▲ Lên" : dir === "down" ? "▼ Xuống" : dir === "left" ? "◀ Trái" : "▶ Phải"}`,
      source === "stick" ? 10 : 12
    );

    // Command Palette rapid list navigation
    if (cmdState.open && $("cmdSplitPane").style.display !== "none") {
      if (dir === "down" && cmdState.results.length) {
        cmdState.selectedIdx = (cmdState.selectedIdx + 1) % cmdState.results.length;
        renderCmdResults();
        gpRumble("tick");
        return;
      }
      if (dir === "up" && cmdState.results.length) {
        cmdState.selectedIdx = (cmdState.selectedIdx - 1 + cmdState.results.length) % cmdState.results.length;
        renderCmdResults();
        gpRumble("tick");
        return;
      }
    }

    // Check if any blocking modal is open -> always spatial nav inside modal
    const modalOpen =
      $("gamepadHelpModal").style.display === "flex" ||
      $("imageModal").style.display === "flex" ||
      $("finishModal").style.display === "flex" ||
      $("fcResumeModal").style.display === "flex" ||
      cmdState.open ||
      mobileDrawerOpen;

    if (modalOpen) {
      moveSpatialFocus(dir);
      return;
    }

    const v = activeViewName();

    // Flashcard fast D-Pad left/right = Chưa nhớ / Đã nhớ (Left Stick stays strictly for menu/button focus!)
    if (source === "dpad" && v === "flashcard" && fc && fc.queue.length) {
      const inTopControls = gpFocusEl && gpFocusEl.isConnected && !!gpFocusEl.closest("#fcToolbar, .fc-head-tools, #fcMobileBar");
      if (!inTopControls && (dir === "left" || dir === "right")) {
        clearGpFocus();
        if (dir === "left") {
          fcMarkDontKnow();
          gpRumble("err");
          showToast("Chưa nhớ — sẽ ôn lại sau");
        } else {
          fcMarkKnow();
          gpRumble("ok");
          showToast("Đã nhớ ✓");
        }
        return;
      }
    }

    moveSpatialFocus(dir);
  }

  function handleGamepadButton(btnIdx) {
    setGpActive(true);
    flashGpLiveReadout(`Đã bấm: ${GP_BTN_NAMES[btnIdx] || `Nút ${btnIdx}`}`, btnIdx);

    // Menu (9): always toggles the Xbox Controls Help modal
    if (btnIdx === 9) {
      if ($("gamepadHelpModal").style.display === "flex") {
        if (performance.now() >= gpHelpIgnoreCloseUntil) closeGamepadHelpModal();
      } else {
        openGamepadHelpModal();
      }
      gpRumble("tick");
      return;
    }

    // 1. Gamepad Help Modal open (highlight pressed buttons live; A/B/L3 closes after brief guard)
    if ($("gamepadHelpModal").style.display === "flex") {
      if (performance.now() < gpHelpIgnoreCloseUntil) return;
      if (btnIdx === 1 || btnIdx === 10) { closeGamepadHelpModal(); gpRumble("tick"); }
      else if (btnIdx === 0) { if (!activateGpFocusEl()) closeGamepadHelpModal(); }
      return;
    }

    // 2. Image Lightbox Modal open
    if ($("imageModal").style.display === "flex") {
      if (btnIdx === 1 || btnIdx === 2 || btnIdx === 0 || btnIdx === 8 || btnIdx === 10) {
        closeImageModal();
        gpRumble("tick");
        updateGpHud(true);
      }
      return;
    }

    // 3. Finish Exam Confirm Modal open
    if ($("finishModal").style.display === "flex") {
      if (btnIdx === 1 || btnIdx === 10) { closeFinishModal(); gpRumble("tick"); updateGpHud(true); }
      else if (btnIdx === 0) {
        if (!activateGpFocusEl()) {
          const chk = $("chkConfirmFinish");
          if (!chk.checked) { chk.checked = true; chk.dispatchEvent(new Event("change")); setGpFocus($("btnConfirmFinish")); }
          else $("btnConfirmFinish").click();
        }
      }
      return;
    }

    // 4. Flashcard Resume Prompt Modal open
    if ($("fcResumeModal").style.display === "flex") {
      if (btnIdx === 1 || btnIdx === 10) { closeFcResumeModal({ cancelled: true }); gpRumble("tick"); updateGpHud(true); }
      else if (btnIdx === 0) {
        if (!activateGpFocusEl()) $("btnFcResumeContinue").click();
      }
      return;
    }

    // 5. Command Palette (Ctrl+K) open
    if (cmdState.open) {
      if (btnIdx === 1 || btnIdx === 10) { closeCmdPalette(); gpRumble("tick"); updateGpHud(true); return; }
      if ($("cmdSplitPane").style.display === "none") {
        if (btnIdx === 0) { if (!activateGpFocusEl()) $("btnCmdGuardUnlock").click(); }
        return;
      }
      // LB (4) / RB (5): step results up / down
      if (btnIdx === 4 && cmdState.results.length) {
        cmdState.selectedIdx = (cmdState.selectedIdx - 1 + cmdState.results.length) % cmdState.results.length;
        renderCmdResults(); gpRumble("tick"); return;
      }
      if (btnIdx === 5 && cmdState.results.length) {
        cmdState.selectedIdx = (cmdState.selectedIdx + 1) % cmdState.results.length;
        renderCmdResults(); gpRumble("tick"); return;
      }
      if (btnIdx === 3 && $("btnCmdTranslate")) { $("btnCmdTranslate").click(); gpRumble("tick"); return; }
      if (btnIdx === 2 && $("btnCmdImg")) { $("btnCmdImg").click(); gpRumble("tick"); return; }
      if (btnIdx === 11 && $("btnCmdBm")) { $("btnCmdBm").click(); gpRumble("tick"); return; }
      if (btnIdx === 0) {
        if (!activateGpFocusEl() && $("btnCmdImg")) $("btnCmdImg").click();
      }
      return;
    }

    // 6. Mobile Drawer open
    if (mobileDrawerOpen) {
      if (btnIdx === 1 || btnIdx === 10) { closeMobileDrawer(); gpRumble("tick"); return; }
      if (btnIdx === 0) activateGpFocusEl();
      return;
    }

    const v = activeViewName();

    // 7. Home 3D Book-Orbit Focus View
    if (v === "home" && examFolio && examFolio.isFocus()) {
      if (btnIdx === 1 || btnIdx === 10) { examFolio.closeFocus(); clearGpFocus(); gpRumble("tick"); updateGpHud(true); return; }
      if (btnIdx === 4 || btnIdx === 6) { examFolio.stepFocus(-1); clearGpFocus(); gpRumble("tick"); return; }
      if (btnIdx === 5 || btnIdx === 7) { examFolio.stepFocus(1); clearGpFocus(); gpRumble("tick"); return; }
      if (btnIdx === 2) { examFolio.toggleBookOpen(); gpRumble("tick"); return; }
      if (btnIdx === 0) { if (!activateGpFocusEl() && $("frBtnPractice")) $("frBtnPractice").click(); return; }
      return;
    }

    // Global LT (6) / RT (7): Switch 5 Main Views (with Liquid Glass slide!)
    if (btnIdx === 6) { switchMainTabByDelta(-1); return; }
    if (btnIdx === 7) { switchMainTabByDelta(1); return; }

    // 8. FLASHCARD 3D
    if (v === "flashcard") {
      if (btnIdx === 11) { setFcFocusMode(!fcFocusMode); gpRumble("tick"); updateGpHud(true); return; }
      if (btnIdx === 10) {
        if (fcFocusMode) { setFcFocusMode(false); gpRumble("tick"); updateGpHud(true); }
        else if (gpFocusEl) { clearGpFocus(); gpRumble("tick"); }
        else { showView("home"); gpRumble("tick"); }
        return;
      }
      if (!fc || !fc.queue.length) {
        if (btnIdx === 0) activateGpFocusEl();
        return;
      }
      if (btnIdx === 1) {
        $("btnFcBookmark").click();
        const savedNow = !!progress.bookmarks[fc.queue[fc.idx]?.cid];
        showToast(savedNow ? "Đã lưu thẻ ★" : "Đã bỏ lưu thẻ");
        gpRumble("tick");
        return;
      }
      if (btnIdx === 4) { $("btnFcPrev").click(); gpRumble("tick"); return; }
      if (btnIdx === 5) { $("btnFcNext").click(); gpRumble("tick"); return; }
      if (btnIdx === 3) { $("btnFcTranslateFront").click(); gpRumble("tick"); return; }
      if (btnIdx === 2) { setFcFrontMode(fcFrontMode === "image" ? "text" : "image"); gpRumble("tick"); return; }
      if (btnIdx === 8) { $("btnFcImageFront").click(); gpRumble("tick"); updateGpHud(true); return; }
      if (btnIdx === 0) {
        const onFocusedBtn = gpFocusEl && gpFocusEl.isConnected && !gpFocusEl.closest("#fcScene");
        if (onFocusedBtn) activateGpFocusEl();
        else { fcFlip(); gpRumble("tick"); }
        return;
      }
      return;
    }

    // 9. SMART LEARN
    if (v === "learn") {
      if (btnIdx === 10) { showView("home"); clearGpFocus(); gpRumble("tick"); return; }
      if (btnIdx === 8) { $("btnTheme").click(); gpRumble("tick"); return; }
      if (!learn || !learn.queue.length) {
        if (btnIdx === 0) activateGpFocusEl();
        return;
      }
      if (btnIdx === 1) {
        $("btnLearnBookmark").click();
        const curQ = learn.roundItems[learn.queue[0]]?.q;
        showToast(curQ && progress.bookmarks[curQ.cid] ? "Đã lưu câu hỏi ★" : "Đã bỏ lưu câu hỏi");
        gpRumble("tick");
        return;
      }
      if (btnIdx === 3) { $("btnLearnTranslate").click(); gpRumble("tick"); return; }
      if (btnIdx === 2) { $("btnLearnImage").click(); gpRumble("tick"); updateGpHud(true); return; }
      if (btnIdx === 5 || btnIdx === 11) {
        if (learn.checked) {
          advanceLearnQueue();
          clearGpFocus();
          gpRumble("tick");
          updateGpHud(true);
        } else if (learn.selected.size > 0) {
          checkLearnAnswer();
          updateGpHud(true);
        }
        return;
      }
      if (btnIdx === 0) {
        if (learn.checked) {
          const onTool = gpFocusEl && gpFocusEl.isConnected && !!gpFocusEl.closest("#learnToolbar, .q-top-row");
          if (onTool) { activateGpFocusEl(); return; }
          advanceLearnQueue();
          clearGpFocus();
          gpRumble("tick");
          updateGpHud(true);
          return;
        }
        if (!activateGpFocusEl()) {
          const firstOpt = $("learnOptions")?.querySelector(".option-btn:not([disabled])");
          if (firstOpt) setGpFocus(firstOpt);
        }
        updateGpHud(true);
        return;
      }
      return;
    }

    // 10. QUIZ / EOS SIMULATOR
    if (v === "quiz" && session) {
      if (btnIdx === 10) { showView("home"); clearGpFocus(); gpRumble("tick"); return; }
      if (btnIdx === 1) {
        $("btnToggleBookmark").click();
        const curQ = session.questions[session.index];
        showToast(curQ && progress.bookmarks[curQ.cid] ? "Đã lưu câu hỏi ★" : "Đã bỏ lưu câu hỏi");
        gpRumble("tick");
        return;
      }
      if (btnIdx === 4) { $("btnPrevQ").click(); clearGpFocus(); gpRumble("tick"); return; }
      if (btnIdx === 5) { $("btnNextQ").click(); clearGpFocus(); gpRumble("tick"); return; }
      if (btnIdx === 3) { $("btnQuizTranslate").click(); gpRumble("tick"); return; }
      if (btnIdx === 2) { $("btnViewImage").click(); gpRumble("tick"); updateGpHud(true); return; }
      if (btnIdx === 8) { $("btnToggleFlag").click(); gpRumble("tick"); return; }
      if (btnIdx === 11) {
        const idx = session.index;
        const q = session.questions[idx];
        if (session.mode === "practice" && q.choose > 1 && !session.checked[idx] && getSelectedStr(idx).length > 0) {
          checkCurrentPracticeQuestion();
        } else {
          openFinishModal();
          updateGpHud(true);
        }
        gpRumble("tick");
        return;
      }
      if (btnIdx === 0) {
        if (!activateGpFocusEl()) {
          const firstOpt = $("optionsList")?.querySelector(".option-btn:not([disabled])");
          if (firstOpt) setGpFocus(firstOpt);
        }
        return;
      }
      return;
    }

    // 11. HOME / BANK / RESULT / HISTORY
    if (btnIdx === 8) { $("btnTheme").click(); gpRumble("tick"); return; }
    if (btnIdx === 11 && v === "home" && examFolio && isExamFolioVisibleOnScreen()) {
      examFolio.setFullscreen(!examFolio.isFullscreen());
      gpRumble("tick");
      return;
    }
    if (btnIdx === 10) {
      if (v === "home" && examFolio && examFolio.isFullscreen()) { examFolio.setFullscreen(false); gpRumble("tick"); return; }
      if (v !== "home") { showView("home"); clearGpFocus(); gpRumble("tick"); }
      return;
    }
    if (btnIdx === 1) {
      // B: Bookmark focused card in Study Bank, else exit fullscreen / back to Home
      const card = gpFocusEl && gpFocusEl.isConnected ? gpFocusEl.closest(".bank-card") : null;
      const bmBtn = card ? card.querySelector("button[data-bm]") : null;
      if (bmBtn) { bmBtn.click(); gpRumble("tick"); showToast("Đã cập nhật lưu câu hỏi"); return; }
      if (v === "home" && examFolio && examFolio.isFullscreen()) { examFolio.setFullscreen(false); gpRumble("tick"); return; }
      if (v !== "home") { showView("home"); clearGpFocus(); gpRumble("tick"); }
      return;
    }
    if (btnIdx === 3) {
      // Y: Translate focused card in Bank/Result, or open Quick Search (Ctrl+K)
      const card = gpFocusEl && gpFocusEl.isConnected ? gpFocusEl.closest(".bank-card, .review-item") : null;
      const trBtn = card ? card.querySelector("button[data-tr-bank], button[data-tr-rev]") : null;
      if (trBtn) { trBtn.click(); gpRumble("tick"); return; }
      openCmdPalette();
      gpRumble("tick");
      updateGpHud(true);
      return;
    }
    if (btnIdx === 2) {
      // X: Open image of focused card in Bank/Result, or open first 3D exam book on Home
      const card = gpFocusEl && gpFocusEl.isConnected ? gpFocusEl.closest(".bank-card, .review-item") : null;
      const imgBtn = card ? card.querySelector("button[data-img]") : null;
      if (imgBtn) { imgBtn.click(); gpRumble("tick"); updateGpHud(true); return; }
      if (v === "home" && examFolio) { examFolio.openFirstBook(); gpRumble("tick"); updateGpHud(true); return; }
      return;
    }
    if (btnIdx === 4 || btnIdx === 5) {
      if (v === "bank") {
        const navBtn = $("bankPaginationTop")?.querySelector(btnIdx === 4 ? ".page-btn:first-child" : ".page-btn:last-child");
        if (navBtn) { navBtn.click(); gpRumble("tick"); }
        return;
      }
      if (v === "result") {
        const pills = Array.from(document.querySelectorAll("#reviewFilterPills .pill"));
        const ai = pills.findIndex(p => p.classList.contains("active"));
        if (pills.length) {
          const nextIdx = (ai + (btnIdx === 5 ? 1 : -1) + pills.length) % pills.length;
          pills[nextIdx].click();
          gpRumble("tick");
        }
        return;
      }
      if (v === "home" && examFolio) {
        examFolio.spinOrbit(btnIdx === 5 ? -0.022 : 0.022);
        gpRumble("tick");
        return;
      }
    }
    if (btnIdx === 0) {
      if (!activateGpFocusEl()) moveSpatialFocus("down");
    }
  }

  function isExamFolioVisibleOnScreen() {
    if (activeViewName() !== "home" || !examFolio || examFolio.isFocus() || !examFolio.isOrbitLayout()) return false;
    if (
      $("gamepadHelpModal").style.display === "flex" ||
      $("imageModal").style.display === "flex" ||
      $("finishModal").style.display === "flex" ||
      $("fcResumeModal").style.display === "flex" ||
      cmdState.open ||
      mobileDrawerOpen
    ) return false;
    if (examFolio.isFullscreen()) return true;
    const room = $("examFolioRoom");
    if (!room) return false;
    const r = room.getBoundingClientRect();
    if (r.height <= 0) return false;
    const visH = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    return visH >= Math.min(280, r.height * 0.45);
  }

  function handleGamepadRightStick(rx, ry) {
    const absY = Math.abs(ry);
    const absX = Math.abs(rx);
    const mag = Math.hypot(rx, ry);

    if (mag < 0.24) {
      gpRightStickState.prevAngle = null;
      gpRightStickState.mode = null;
      return;
    }

    setGpActive(true);

    // Live readout when Help Modal is open
    if ($("gamepadHelpModal").style.display === "flex") {
      flashGpLiveReadout(
        absY >= absX ? (ry < 0 ? "R-Stick ▲ Cuộn lên" : "R-Stick ▼ Cuộn xuống") : (rx < 0 ? "R-Stick ◀ Xoay trái" : "R-Stick ▶ Xoay phải"),
        11
      );
      if (absY > 0.22) {
        const scroller = $("gamepadHelpModal").querySelector(".modal-body");
        if (scroller) scroller.scrollTop += (ry - Math.sign(ry) * 0.22) * 20;
      }
      return;
    }

    // 3D Book-Orbit Circular Rotation when #examFolioRoom is visible on screen
    if (isExamFolioVisibleOnScreen()) {
      const angle = Math.atan2(ry, rx);
      let dAngle = 0;
      if (gpRightStickState.prevAngle !== null) {
        dAngle = angle - gpRightStickState.prevAngle;
        if (dAngle > Math.PI) dAngle -= Math.PI * 2;
        if (dAngle < -Math.PI) dAngle += Math.PI * 2;
      }
      gpRightStickState.prevAngle = angle;

      if (examFolio.isFullscreen()) {
        gpRightStickState.mode = "orbit";
      } else if (gpRightStickState.mode === null) {
        if ((Math.abs(dAngle) > 0.03 && mag > 0.38) || (absX > absY * 1.1 && absX > 0.28)) {
          gpRightStickState.mode = "orbit";
        } else if (absY > 0.58 && absX < 0.24) {
          gpRightStickState.mode = "scroll";
        } else {
          // Wait 1-2 frames as user initiates stick movement so rotating through top/bottom doesn't jerk the page
          return;
        }
      }

      if (gpRightStickState.mode === "orbit") {
        if (Math.abs(dAngle) > 0.006 && mag > 0.34) {
          // True 360° circular crank rotation — matches exact clockwise / counter-clockwise twist of Right Stick!
          examFolio.rotateOrbit(dAngle * 0.85);
        } else if (absX > 0.32) {
          // Continuous spin when holding Right Stick left or right
          examFolio.spinOrbit(rx * 0.0042);
        }
        return;
      }
    } else {
      gpRightStickState.prevAngle = null;
      gpRightStickState.mode = "scroll";
    }

    // Standard smooth 60fps vertical scrolling
    if (absY > 0.22) {
      const dy = (ry - Math.sign(ry) * 0.22) * 22;
      let scroller = null;
      if (cmdState.open) scroller = $("cmdPreviewPane");
      else if (mobileDrawerOpen) scroller = $("mobileDrawerBody");
      else if (activeViewName() === "flashcard" && fcFocusMode) scroller = document.querySelector("#fcCard .fc-face-body");
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) {
        scroller.scrollTop += dy;
      } else {
        window.scrollBy(0, dy);
      }
    }
  }

  function pollGamepadLoop(now) {
    const gp = getActiveGamepad();
    if (!gp) {
      gpRafId = 0;
      if (gpConnectedIndex !== null) onGamepadDisconnected();
      return;
    }

    // 1. Edge-detected buttons (including analog LT=6 / RT=7)
    const btns = gp.buttons || [];
    for (let i = 0; i < Math.min(btns.length, 16); i++) {
      const b = btns[i];
      const isDown = !!(b && (b.pressed || ((i === 6 || i === 7) && b.value > 0.45)));
      const wasDown = gpPrevBtns[i];
      gpPrevBtns[i] = isDown;
      if (isDown && !wasDown) {
        if (i === 10 || i === 11) gpStickLockUntil = now + 240;
        if (i >= 12 && i <= 15) {
          const dMap = { 12: "up", 13: "down", 14: "left", 15: "right" };
          gpRepeatState.dir = dMap[i];
          gpRepeatState.source = "dpad";
          gpRepeatState.nextAt = now + 360;
          handleGamepadDirection(dMap[i], "dpad");
        } else {
          handleGamepadButton(i);
        }
      }
    }

    // 2. D-Pad hold repeat + Left Stick navigation (separated so L-Stick never triggers D-Pad shortcuts)
    const ax = gp.axes || [];
    const lx = ax[0] || 0;
    const ly = ax[1] || 0;
    let dpadDir = null;
    if (gpPrevBtns[12]) dpadDir = "up";
    else if (gpPrevBtns[13]) dpadDir = "down";
    else if (gpPrevBtns[14]) dpadDir = "left";
    else if (gpPrevBtns[15]) dpadDir = "right";

    let stickDir = null;
    if (now >= gpStickLockUntil) {
      if (Math.abs(ly) >= Math.abs(lx)) {
        if (ly < -0.45) stickDir = "up";
        else if (ly > 0.45) stickDir = "down";
      } else {
        if (lx < -0.45) stickDir = "left";
        else if (lx > 0.45) stickDir = "right";
      }
    }

    const heldDir = dpadDir || stickDir;
    const heldSource = dpadDir ? "dpad" : stickDir ? "stick" : null;

    if (heldDir) {
      if (gpRepeatState.dir !== heldDir || gpRepeatState.source !== heldSource) {
        gpRepeatState.dir = heldDir;
        gpRepeatState.source = heldSource;
        gpRepeatState.nextAt = now + 360;
        if (heldSource === "stick") handleGamepadDirection(heldDir, "stick");
      } else if (now >= gpRepeatState.nextAt) {
        gpRepeatState.nextAt = now + 135;
        handleGamepadDirection(heldDir, heldSource);
      }
    } else {
      gpRepeatState.dir = null;
      gpRepeatState.source = null;
    }

    // 3. Analog Right Stick smooth scroll / 360° 3D book-orbit rotation
    const rx = ax[2] || 0;
    const ry = ax[3] || 0;
    if (now >= gpStickLockUntil) {
      handleGamepadRightStick(rx, ry);
    } else {
      gpRightStickState.prevAngle = null;
      gpRightStickState.mode = null;
    }

    updateGpHud(false);
    gpRafId = requestAnimationFrame(pollGamepadLoop);
  }

  function onGamepadConnected(gp) {
    if (!gp) return;
    const alreadyConnected = gpConnectedIndex === gp.index;
    gpConnectedIndex = gp.index;
    gpConnectedName = formatGamepadName(gp.id);
    // Snapshot currently held buttons so the wake-up press doesn't accidentally fire/close the intro guide
    const btns = gp.buttons || [];
    for (let i = 0; i < Math.min(btns.length, 16); i++) {
      const b = btns[i];
      gpPrevBtns[i] = !!(b && (b.pressed || ((i === 6 || i === 7) && b.value > 0.45)));
    }
    document.body.classList.add("gamepad-connected");
    if ($("gpModalDeviceName")) $("gpModalDeviceName").textContent = gpConnectedName;
    updateGpHud(true);
    if (!alreadyConnected) {
      showToast(`Đã nhận tay cầm: ${gpConnectedName}`);
      if (!gpIntroShown && !isTimedExamActive()) {
        gpIntroShown = true;
        gpHelpIgnoreCloseUntil = performance.now() + 450;
        openGamepadHelpModal();
      }
    }
    if (!gpRafId) gpRafId = requestAnimationFrame(pollGamepadLoop);
  }

  function onGamepadDisconnected() {
    gpConnectedIndex = null;
    gpConnectedName = "";
    gpPrevBtns.fill(false);
    gpRepeatState.dir = null;
    setGpActive(false);
    document.body.classList.remove("gamepad-connected");
    updateGpHud(true);
    showToast("Đã ngắt kết nối tay cầm");
  }

  function initGamepadController() {
    if (!("getGamepads" in navigator)) return;

    window.addEventListener("gamepadconnected", (e) => onGamepadConnected(e.gamepad));
    window.addEventListener("gamepaddisconnected", (e) => {
      if (e.gamepad && e.gamepad.index === gpConnectedIndex) {
        const another = getActiveGamepad();
        if (another && another.index !== e.gamepad.index) onGamepadConnected(another);
        else onGamepadDisconnected();
      }
    });

    // Silently hide focus ring when user returns to mouse or touch (keeps gamepad ready!)
    window.addEventListener("pointerdown", () => {
      if (gpActive) setGpActive(false);
    }, { passive: true });

    // Wire HUD & Help Modal UI buttons
    if ($("btnGpHudOpen")) $("btnGpHudOpen").addEventListener("click", openGamepadHelpModal);
    if ($("btnGpHudHide")) {
      $("btnGpHudHide").addEventListener("click", () => {
        gpHudHiddenByUser = true;
        updateGpHud(true);
        showToast("Đã ẩn thanh gợi ý · Bấm Menu (≡) trên tay cầm để mở bảng phím");
      });
    }
    if ($("btnCloseGpHelp")) $("btnCloseGpHelp").addEventListener("click", closeGamepadHelpModal);
    if ($("btnGpHelpOk")) $("btnGpHelpOk").addEventListener("click", closeGamepadHelpModal);
    if ($("gamepadHelpModal")) {
      $("gamepadHelpModal").addEventListener("click", (e) => {
        if (e.target === $("gamepadHelpModal")) closeGamepadHelpModal();
      });
    }
    if ($("btnGpQuickSearch")) {
      $("btnGpQuickSearch").addEventListener("click", () => { closeGamepadHelpModal(); openCmdPalette(); });
    }
    if ($("btnGpQuickTheme")) {
      $("btnGpQuickTheme").addEventListener("click", () => $("btnTheme").click());
    }
    if ($("btnGpToggleHud")) {
      $("btnGpToggleHud").addEventListener("click", () => {
        gpHudHiddenByUser = !gpHudHiddenByUser;
        $("btnGpToggleHud").textContent = gpHudHiddenByUser ? "Hiện thanh gợi ý" : "Ẩn thanh gợi ý";
        updateGpHud(true);
      });
    }

    // Idle check for already-connected controllers (browsers populate getGamepads() on first button press)
    const scanOnce = () => {
      if (gpConnectedIndex !== null) return;
      const gp = getActiveGamepad();
      if (gp) onGamepadConnected(gp);
    };
    scanOnce();
    gpIdleTimer = setInterval(scanOnce, 1000);
  }

  // ==================== BOOT & RESTORE SAVED SESSIONS / ROUTE ====================
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  initTheme();
  initBankFilters();
  populateSourceSelect($("fcSourceSelect"));
  populateSourceSelect($("learnSourceSelect"));

  const saved = loadSessionsRaw();
  if (saved) {
    fcFrontMode = saved.fcFrontMode === "text" ? "text" : "image";
    $("fcHideOpts").checked = !!saved.fcHideOpts;
    if (saved.quiz) session = deserializeQuiz(saved.quiz);
    if (saved.fc) fc = deserializeFc(saved.fc);
    if (saved.learn) learn = deserializeLearn(saved.learn);
    if (saved.bank) {
      bankState.search = saved.bank.search || "";
      bankState.topic = saved.bank.topic || "all";
      bankState.choose = saved.bank.choose || "all";
      bankState.hideAnswers = !!saved.bank.hideAnswers;
      bankState.page = saved.bank.page || 1;
      $("bankSearch").value = bankState.search;
      $("bankTopic").value = bankState.topic;
      $("bankChoose").value = bankState.choose;
      $("bankHideAnswers").checked = bankState.hideAnswers;
    }
  }
  setFcFrontMode(fcFrontMode, { skipSave: true });

  const urlRoute = getCurrentRouteString();
  const savedRoute = (saved?.lastRoute || "").replace(/^#?\/?/, "");
  const initialRoute = urlRoute || (savedRoute && savedRoute !== "home" ? savedRoute : "");
  applyRoute(initialRoute);
  syncResponsiveToolbars();
  syncAllGlassSliders({ instant: true });
  initGamepadController();
  syncHash(false);
  window.scrollTo(0, 0);
})();
