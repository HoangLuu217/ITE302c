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
  const LEGACY_VI_CACHE_KEY = "ite302c_vi_cache_v1";
  const VI_AUTO_KEY = "ite302c_vi_auto_v1";

  const CONFUSING_SVG = `<svg class="ui-svg-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>`;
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

  // Curated confusing question pairs / clusters (from confusing_data.js)
  const CONFUSING_RAW = window.ITE302C_CONFUSING || { tiers: {}, groups: [] };
  const CONFUSING_GROUPS = (CONFUSING_RAW.groups || [])
    .map(g => ({
      ...g,
      items: (g.items || []).filter(it => uniqueMap.has(it.cid)),
    }))
    .filter(g => g.items.length >= 2);
  const confusingGroupMap = new Map(CONFUSING_GROUPS.map(g => [g.id, g]));
  const confusingByCid = new Map();
  const confusingCidSet = new Set();
  const confusingTier1CidSet = new Set();
  const confusingTier2CidSet = new Set();
  CONFUSING_GROUPS.forEach(g => {
    g.items.forEach(it => {
      confusingByCid.set(it.cid, { group: g, item: it });
      confusingCidSet.add(it.cid);
      if (g.tier === 1) confusingTier1CidSet.add(it.cid);
      else confusingTier2CidSet.add(it.cid);
    });
  });

  function getConfusingQuestions(tier = "all") {
    const out = [];
    const seen = new Set();
    CONFUSING_GROUPS.forEach(g => {
      if (tier === "1" && g.tier !== 1) return;
      if (tier === "2" && g.tier !== 2) return;
      g.items.forEach(it => {
        if (seen.has(it.cid)) return;
        const q = uniqueMap.get(it.cid);
        if (!q) return;
        if (tier === "unmastered" && progress.mastered[q.cid]) return;
        seen.add(it.cid);
        out.push(q);
      });
    });
    return out;
  }

  const $ = (id) => document.getElementById(id);

  const views = {
    home: $("view-home"),
    quiz: $("view-quiz"),
    flashcard: $("view-flashcard"),
    learn: $("view-learn"),
    confusing: $("view-confusing"),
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
          fcHistory: (p.fcHistory && typeof p.fcHistory === "object") ? p.fcHistory : {},
        };
      }
    } catch (e) {}
    return { mastered: {}, mistakes: {}, bookmarks: {}, examBest: {}, history: [], fcHistory: {} };
  }

  let progress = loadProgress();
  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) {}
  }

  // ==================== PRE-SAVED AI EN -> VI TRANSLATIONS (translations_vi.json / .js) ====================
  // Clear legacy Google Translate localStorage cache so users always see accurate AI translations
  try { localStorage.removeItem(LEGACY_VI_CACHE_KEY); } catch (e) {}

  let viDict = (window.ITE302C_VI && typeof window.ITE302C_VI === "object")
    ? (window.ITE302C_VI.translations || window.ITE302C_VI)
    : {};
  let viJsonPromise = null;
  let viAutoTranslate = localStorage.getItem(VI_AUTO_KEY) === "1";
  const viPending = new Map();
  const viErrors = new Set();
  const viCardOpen = new Set();

  function cleanForTranslate(s) {
    return String(s ?? "").replace(/\s*\r?\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
  }

  function viKeyOf(q) {
    return q.cid || q.id;
  }

  function getCachedVi(q) {
    const entry = viDict[viKeyOf(q)];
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

  function ensureViJsonLoaded() {
    if (viDict && Object.keys(viDict).length > 0) return Promise.resolve(viDict);
    if (viJsonPromise) return viJsonPromise;
    viJsonPromise = fetch("translations_vi.json")
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        const map = (data && data.translations && typeof data.translations === "object") ? data.translations : data;
        if (!map || typeof map !== "object") throw new Error("Invalid translations_vi.json");
        viDict = map;
        return viDict;
      })
      .finally(() => {
        viJsonPromise = null;
      });
    return viJsonPromise;
  }

  function translateQuestionVi(q) {
    const key = viKeyOf(q);
    const cached = getCachedVi(q);
    if (cached) return Promise.resolve(cached);
    if (viPending.has(key)) return viPending.get(key);

    viErrors.delete(key);
    const promise = ensureViJsonLoaded()
      .then(() => {
        const entry = getCachedVi(q);
        if (!entry) throw new Error(`Missing translation for ${key}`);
        return entry;
      })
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

  function prefetchViQuestion(q) {
    if (!viAutoTranslate || !q || getCachedVi(q)) return;
    translateQuestionVi(q).catch(() => {});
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
  let confState = { tier: "all", search: "", hideAnswers: false, revealed: {}, expandedOpts: {}, modalGroupId: null, modalFocusCid: null };
  let resultState = { filter: "all" };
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
    const queueRaw = (raw.queueIds || []).map(id => allById.get(id)).filter(Boolean);
    const seen = new Set(queueRaw.map(q => q.id));
    const queue = [...queueRaw, ...allCards.filter(q => !seen.has(q.id))];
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
      deck.idx > 0
    );
  }

  function syncCurrentFcToDeckSaves() {
    if (!fc || !fc.sourceKey) return;
    recordFcHistoryProgress(fc);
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
    } else if (fc.idx === 0 && fcDeckSaves[fc.sourceKey]) {
      delete fcDeckSaves[fc.sourceKey];
      saveFcDeckSaves();
    }
  }

  function recordFcHistoryProgress(deck, { forceRecord = false } = {}) {
    if (!deck || !deck.sourceKey) return;
    const total = (Array.isArray(deck.queue) && deck.queue.length > 0)
      ? deck.queue.length
      : (Array.isArray(deck.allCards) ? deck.allCards.length : 0);
    if (total <= 0) return;

    const key = deck.sourceKey;
    if (!progress.fcHistory || typeof progress.fcHistory !== "object") {
      progress.fcHistory = {};
    }
    const prev = progress.fcHistory[key] || null;
    const queueDone = Array.isArray(deck.queue) && deck.queue.length === 0 && Array.isArray(deck.allCards) && deck.allCards.length > 0;
    const curPos = queueDone ? total : Math.max(1, Math.min((deck.idx || 0) + 1, total));
    const wrappedBack = !!deck._wrappedBack;
    if (deck._wrappedBack) deck._wrappedBack = false;

    // Don't record a fresh deck just from landing on card 1 without interacting
    if (!prev && !forceRecord && !queueDone && (deck.idx || 0) === 0 && !deck.flipped && total > 1) {
      return;
    }

    const prevMax = prev ? Math.min(prev.maxPos || 0, total) : 0;
    let nextMax;
    let nextCompleted;
    if (wrappedBack) {
      nextMax = prev ? Math.max(prevMax, 1) : 1;
      nextCompleted = !!(prev && prev.completed);
    } else {
      nextMax = Math.max(prevMax, curPos);
      nextCompleted = !!(prev && prev.completed) || queueDone || nextMax >= total;
    }
    if (nextCompleted) nextMax = total;

    const now = Date.now();
    progress.fcHistory[key] = {
      sourceKey: key,
      label: getFcSourceLabel(key),
      total,
      currentPos: curPos,
      maxPos: nextMax,
      completed: nextCompleted,
      completedAt: nextCompleted ? ((prev && prev.completedAt) || now) : null,
      updatedAt: now,
    };
    saveProgress();
  }

  function backfillFcHistoryFromDeckSaves() {
    if (!progress.fcHistory || typeof progress.fcHistory !== "object") {
      progress.fcHistory = {};
    }
    let changed = false;
    Object.entries(fcDeckSaves).forEach(([key, raw]) => {
      if (!raw || typeof raw !== "object") return;
      const total = (Array.isArray(raw.queueIds) && raw.queueIds.length)
        ? raw.queueIds.length
        : (Array.isArray(raw.allIds) ? raw.allIds.length : 0);
      const idx = raw.idx || 0;
      if (total <= 0 || idx <= 0) return;
      const pos = Math.min(idx + 1, total);
      if (!progress.fcHistory[key]) {
        const ts = raw.updatedAt || Date.now();
        const done = pos >= total;
        progress.fcHistory[key] = {
          sourceKey: key,
          label: getFcSourceLabel(key),
          total,
          currentPos: pos,
          maxPos: done ? total : pos,
          completed: done,
          completedAt: done ? ts : null,
          updatedAt: ts,
        };
        changed = true;
      }
    });
    if (changed) saveProgress();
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
    const presetLabels = {
      all: "Tất cả câu hỏi",
      mistakes: "Câu từng làm sai",
      bookmarks: "Câu đã lưu",
      unmastered: "Câu chưa thuộc",
      confusing: "Câu dễ nhầm lẫn",
      "confusing:1": "Câu dễ nhầm lẫn (Mức 1)",
      "confusing:2": "Câu dễ nhầm lẫn (Mức 2)",
    };
    if (presetLabels[sourceKey]) return presetLabels[sourceKey];
    return "Flashcard";
  }

  backfillFcHistoryFromDeckSaves();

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
      initFlashcardDeck(key, null, { skipSync: switchView });
      if (switchView) showView("flashcard");
    };

    const applyContinue = (savedDeck) => {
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

    const rem = savedDeck.queue.length;
    const curPos = Math.min(savedDeck.idx + 1, rem);
    const pct = Math.round((curPos / Math.max(1, rem)) * 100);
    const label = getFcSourceLabel(key);

    $("fcResumeSummary").innerHTML = `
      <div>Đề / bộ thẻ: <strong>${escHtml(label)}</strong></div>
      <div class="fc-progress-bar" style="margin:0.65rem 0 0.55rem;">
        <div class="fc-progress-fill" style="width:${pct}%"></div>
      </div>
      <div style="color:var(--text-muted); font-size:0.86rem;">
        • Đang dừng ở: <strong style="color:var(--text);">Thẻ ${curPos} / ${rem} (${pct}%)</strong>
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
    if (v === "confusing") {
      const p = new URLSearchParams();
      if (confState.tier && confState.tier !== "all") p.set("tier", confState.tier);
      if (confState.search.trim()) p.set("q", confState.search.trim());
      const qs = p.toString();
      return `confusing${qs ? "?" + qs : ""}`;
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

  function highlightPhrases(raw, phrases, cls = "diff-hl") {
    const text = String(raw ?? "");
    if (!phrases || !phrases.length) return escHtml(text);
    const lower = text.toLowerCase();
    const spans = [];
    phrases.filter(Boolean).forEach(p => {
      const needle = String(p).toLowerCase();
      if (!needle) return;
      let pos = 0;
      while (true) {
        const idx = lower.indexOf(needle, pos);
        if (idx === -1) break;
        spans.push([idx, idx + needle.length]);
        pos = idx + needle.length;
      }
    });
    if (!spans.length) return escHtml(text);
    spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const merged = [];
    for (const s of spans) {
      if (!merged.length || s[0] > merged[merged.length - 1][1]) merged.push([s[0], s[1]]);
      else if (s[1] > merged[merged.length - 1][1]) merged[merged.length - 1][1] = s[1];
    }
    let out = "";
    let cursor = 0;
    for (const [start, end] of merged) {
      if (start > cursor) out += escHtml(text.slice(cursor, start));
      out += `<mark class="${cls}">${escHtml(text.slice(start, end))}</mark>`;
      cursor = end;
    }
    if (cursor < text.length) out += escHtml(text.slice(cursor));
    return out;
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

  function syncBookmarkBtn(btn, isBm) {
    if (!btn) return;
    btn.classList.add("btn-bm");
    btn.classList.toggle("active", isBm);
    btn.classList.toggle("is-saved", isBm);
    btn.setAttribute("aria-pressed", isBm ? "true" : "false");
    btn.title = isBm ? "Đã lưu — Bấm để bỏ lưu" : "Lưu câu này";
    btn.innerHTML = `${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span>`;
  }

  function toggleBookmark(cid) {
    if (!cid) return false;
    const nowSaved = !progress.bookmarks[cid];
    if (nowSaved) progress.bookmarks[cid] = true;
    else delete progress.bookmarks[cid];
    saveProgress();
    const totalBm = Object.keys(progress.bookmarks).length;
    if ($("bookmarksCountText")) $("bookmarksCountText").textContent = `${totalBm} câu`;
    showToast(nowSaved ? `★ Đã lưu ${cid} (${totalBm} câu đã lưu)` : `Đã bỏ lưu ${cid}`);
    // Sync underlying active view's bookmark button when toggled inside a modal
    const v = activeViewName();
    if (v === "quiz" && session && session.questions[session.index]?.cid === cid) {
      syncBookmarkBtn($("btnToggleBookmark"), nowSaved);
    } else if (v === "flashcard" && fc && fc.queue[fc.idx]?.cid === cid) {
      syncBookmarkBtn($("btnFcBookmark"), nowSaved);
    } else if (v === "learn" && learn && learn.queue.length && learn.roundItems[learn.queue[0]]?.q?.cid === cid) {
      syncBookmarkBtn($("btnLearnBookmark"), nowSaved);
    } else if (v === "bank" && ($("confusingModal")?.style.display === "flex" || cmdState.open)) {
      renderBank({ skipSync: true });
    } else if (v === "confusing" && ($("confusingModal")?.style.display === "flex" || cmdState.open)) {
      renderConfusing({ skipSync: true });
    }
    return nowSaved;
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

  let appFocusMode = false;
  let fcFocusMode = false;
  let fcEnteredFullscreen = false;

  const EXPANDABLE_VIEWS = new Set(["quiz", "learn", "flashcard"]);
  const FOCUS_FIT_VIEWS = new Set(["learn", "quiz"]);

  function isExpandableView(viewName = activeViewName()) {
    return EXPANDABLE_VIEWS.has(viewName);
  }

  function syncFocusModeViewClasses(viewName = activeViewName()) {
    const canExpand = isExpandableView(viewName);
    const effectiveFocus = appFocusMode && canExpand;
    const isFc = viewName === "flashcard";
    const fcActive = effectiveFocus && isFc;
    const pageActive = effectiveFocus && !isFc;
    const fitActive = effectiveFocus && FOCUS_FIT_VIEWS.has(viewName);
    fcFocusMode = fcActive;

    document.documentElement.classList.toggle("fc-focus-mode", fcActive);
    document.body.classList.toggle("fc-focus-mode", fcActive);
    document.documentElement.classList.toggle("page-focus-mode", pageActive);
    document.body.classList.toggle("page-focus-mode", pageActive);
    document.documentElement.classList.toggle("focus-fit-mode", fitActive);
    document.body.classList.toggle("focus-fit-mode", fitActive);

    const globalBtn = $("btnGlobalExpand");
    if (globalBtn) globalBtn.style.display = canExpand ? "" : "none";
    const drawerBtn = $("btnDrawerExpand");
    if (drawerBtn) drawerBtn.style.display = canExpand ? "" : "none";

    document.querySelectorAll("[data-expand-toggle]").forEach(btn => {
      btn.classList.toggle("active", effectiveFocus);
      btn.setAttribute("aria-pressed", effectiveFocus ? "true" : "false");
      if (btn.dataset.expandIconOnly === "1") {
        btn.innerHTML = effectiveFocus ? COLLAPSE_SVG : EXPAND_SVG;
        btn.title = effectiveFocus ? "Thu gọn (Phím F / Esc)" : "Mở rộng toàn màn hình (Phím F / Esc)";
        btn.setAttribute("aria-label", effectiveFocus ? "Thu gọn" : "Mở rộng toàn màn hình");
      } else {
        btn.innerHTML = effectiveFocus
          ? `${COLLAPSE_SVG}<span>Thu gọn</span>`
          : `${EXPAND_SVG}<span>Mở rộng</span>`;
      }
    });
  }

  function setAppFocusMode(enabled, { syncFullscreen = true } = {}) {
    const curView = activeViewName();
    appFocusMode = !!enabled && isExpandableView(curView);
    syncFocusModeViewClasses(curView);

    if (syncFullscreen) {
      if (appFocusMode) {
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

    if (!appFocusMode) {
      requestAnimationFrame(() => syncAllGlassSliders({ instant: true }));
    }
  }

  function setFcFocusMode(enabled, opts) {
    setAppFocusMode(enabled, opts);
  }

  function handleFullscreenChange() {
    const isFs = !!getFullscreenElement();
    if (!isFs && appFocusMode && fcEnteredFullscreen) {
      fcEnteredFullscreen = false;
      setAppFocusMode(false, { syncFullscreen: false });
    }
    requestAnimationFrame(() => syncAllGlassSliders({ instant: true }));
  }
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  document.addEventListener("webkitfullscreenchange", handleFullscreenChange);

  function showView(name, { pushHash = true } = {}) {
    if (name !== "flashcard") syncCurrentFcToDeckSaves();
    if (name !== "quiz") pauseTimer();
    else if (session && session.mode === "exam" && !session.finished && session.timeLeftSec > 0) startExamTimer();

    Object.entries(views).forEach(([k, el]) => el.classList.toggle("active", k === name));
    document.querySelectorAll(".nav-tab, .drawer-nav-item, .dock-tab").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === name);
    });
    if (appFocusMode && !isExpandableView(name)) {
      setAppFocusMode(false);
    } else {
      syncFocusModeViewClasses(name);
    }
    syncNavSliders({ instant: false });

    if (name === "home") renderHome();
    if (name === "confusing") renderConfusing({ skipSync: true });
    if (name === "bank") renderBank();
    if (name === "result" && session) renderReviewList(resultState.filter);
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
    if (key === "confusing") return getConfusingQuestions("all");
    if (key === "confusing:1") return getConfusingQuestions("1");
    if (key === "confusing:2") return getConfusingQuestions("2");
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
        <option value="confusing">Câu dễ nhầm — Tất cả (${confusingCidSet.size} câu)</option>
        <option value="confusing:1">Dễ nhầm · Mức 1: Khác vài chữ (${confusingTier1CidSet.size} câu)</option>
        <option value="confusing:2">Dễ nhầm · Mức 2: Cùng khung &amp; bẫy (${confusingTier2CidSet.size} câu)</option>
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
    if (fc && fc.queue.length > 0 && fc.idx > 0) {
      const pct = Math.round(((fc.idx + 1) / fc.queue.length) * 100);
      chips.push(`
        <div class="resume-chip" data-resume="flashcard">
          ${uiIcon("flashcard")}<span>Flashcard — Thẻ ${fc.idx + 1}/${fc.queue.length} (${pct}%)</span>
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

  // ==================== 16 REAL EXAMS — CLEAN FAST GRID ====================
  let examFilterMode = "all"; // "all" | "2026" | "2025" | "2024" | "FE" | "RE"
  let examSearchText = "";
  let examGridReady = false;
  let examItemsCache = null;

  function stripAccents(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  function getExamItems() {
    if (examItemsCache) return examItemsCache;
    examItemsCache = DATA.exams.map((ex, i) => {
      const qs = DATA.exam_questions.filter(q => q.exam_slug === ex.slug);
      const isRE = ex.title.includes(" - RE");
      const termShort = (ex.term || "").replace(/^([A-Z]{2})20(\d{2})$/, "$1$2") || ex.term || `Đề ${i + 1}`;
      const yearMatch = (ex.term || "").match(/20\d{2}/);
      const year = yearMatch ? yearMatch[0] : "2024";
      const typeLabel = isRE ? "FE - RE" : "FE";
      const hotCnt = qs.filter(q => {
        const u = uniqueMap.get(q.cid);
        return u && u.appearances >= 3;
      }).length;
      const searchHay = stripAccents([ex.title, ex.term, termShort, year, typeLabel, ex.date, ex.code].filter(Boolean).join(" "));
      return { ex, qs, isRE, termShort, year, typeLabel, hotCnt, searchHay };
    });
    return examItemsCache;
  }

  function initExamsGridEvents() {
    if (examGridReady) return;
    examGridReady = true;

    const pills = $("examsFilterPills");
    if (pills) {
      pills.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-efilter]");
        if (!btn) return;
        examFilterMode = btn.dataset.efilter || "all";
        pills.querySelectorAll("button[data-efilter]").forEach(b => {
          b.classList.toggle("active", b.dataset.efilter === examFilterMode);
        });
        renderExamsGrid();
      });
    }

    const searchInput = $("examSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        examSearchText = searchInput.value;
        renderExamsGrid();
      });
    }

    const grid = $("examsGrid");
    if (grid) {
      grid.addEventListener("click", (e) => {
        const examBtn = e.target.closest("button[data-exam]");
        if (examBtn) {
          const slug = examBtn.dataset.exam;
          const mode = examBtn.dataset.mode;
          const ex = DATA.exams.find(it => it.slug === slug);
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
          return;
        }
        const fcBtn = e.target.closest("button[data-exam-fc]");
        if (fcBtn) {
          openFlashcardDeck("exam:" + fcBtn.dataset.examFc, { switchView: true });
        }
      });
    }
  }

  function renderExamsGrid() {
    initExamsGridEvents();
    const grid = $("examsGrid");
    if (!grid) return;

    const items = getExamItems();
    const qNorm = stripAccents(examSearchText.trim());
    let doneExams = 0;
    const filtered = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (progress.examBest[it.ex.slug]) doneExams += 1;

      if (examFilterMode === "FE" && it.isRE) continue;
      if (examFilterMode === "RE" && !it.isRE) continue;
      if ((examFilterMode === "2026" || examFilterMode === "2025" || examFilterMode === "2024") && it.year !== examFilterMode) continue;
      if (qNorm && !it.searchHay.includes(qNorm)) continue;
      filtered.push(it);
    }

    const badge = $("examsCountBadge");
    if (badge) {
      if (filtered.length !== items.length) {
        badge.textContent = `${filtered.length}/${items.length} đề`;
      } else {
        badge.textContent = doneExams > 0 ? `Đã thi ${doneExams}/${items.length}` : `${items.length} đề · ${DATA.meta.total_exam_questions} câu`;
      }
    }

    if (!filtered.length) {
      grid.innerHTML = `<div class="exams-empty">Không tìm thấy đề thi nào phù hợp.</div>`;
      return;
    }

    grid.innerHTML = filtered.map(it => {
      const { ex, qs, isRE, termShort, typeLabel, hotCnt } = it;
      const best = progress.examBest[ex.slug];
      const done = qs.filter(q => progress.mastered[q.cid]).length;
      const pct = qs.length ? Math.round((done / qs.length) * 100) : 0;
      const rightTag = best
        ? `<span class="exam-score-tag ${best.pct < 50 ? "fail" : ""}">${(best.pct / 10).toFixed(1)}đ (${best.score}/${best.total})</span>`
        : (ex.date ? `<span class="exam-date">${escHtml(ex.date)}</span>` : "");

      return `
        <div class="exam-card">
          <div>
            <div class="exam-top">
              <span class="exam-term ${isRE ? "re" : ""}">${escHtml(termShort)} · ${escHtml(typeLabel)}</span>
              ${rightTag}
            </div>
            <div class="exam-title">${escHtml(ex.title)}</div>
            <div class="exam-meta">${qs.length} câu · ${hotCnt} hay ra thi</div>
            <div class="exam-progress-wrap">
              <div class="topic-bar-row">
                <span>Đã thuộc: ${done}/${qs.length}</span>
                <span>${pct}%</span>
              </div>
              <div class="mini-progress"><span style="width:${pct}%"></span></div>
            </div>
          </div>
          <div class="exam-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-exam="${escHtml(ex.slug)}" data-mode="practice">${uiIcon("book")}<span>Ôn tập</span></button>
            <button type="button" class="btn btn-primary btn-sm" data-exam="${escHtml(ex.slug)}" data-mode="exam">${uiIcon("exam")}<span>Thi 60'</span></button>
            <button type="button" class="btn btn-outline btn-sm" data-exam-fc="${escHtml(ex.slug)}" title="Flashcard">${uiIcon("flashcard")}</button>
          </div>
        </div>
      `;
    }).join("");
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
    if ($("confusingCountText")) {
      $("confusingCountText").textContent = `${CONFUSING_GROUPS.length} nhóm · ${confusingCidSet.size} câu`;
    }
    const t1GrpCnt = CONFUSING_GROUPS.filter(g => g.tier === 1).length;
    const t2GrpCnt = CONFUSING_GROUPS.filter(g => g.tier === 2).length;
    const drawerConfSpan = document.querySelector('.drawer-nav-item[data-view="confusing"] span');
    if (drawerConfSpan) drawerConfSpan.textContent = `Dễ nhầm (${CONFUSING_GROUPS.length} nhóm)`;
    const pillsEl = $("confTierPills");
    if (pillsEl) {
      const pAll = pillsEl.querySelector('button[data-ctier="all"]');
      const p1 = pillsEl.querySelector('button[data-ctier="1"]');
      const p2 = pillsEl.querySelector('button[data-ctier="2"]');
      if (pAll) pAll.textContent = `Tất cả (${CONFUSING_GROUPS.length})`;
      if (p1) p1.textContent = `Mức 1: Khác vài chữ & bẫy chéo (${t1GrpCnt})`;
      if (p2) p2.textContent = `Mức 2: Cùng khung & chung bộ (${t2GrpCnt})`;
    }
    const bankChooseEl = $("bankChoose");
    if (bankChooseEl) {
      const optConf = bankChooseEl.querySelector('option[value="confusing"]');
      const optConf1 = bankChooseEl.querySelector('option[value="confusing1"]');
      if (optConf) optConf.textContent = `Câu dễ nhầm (${confusingCidSet.size} câu)`;
      if (optConf1) optConf1.textContent = `Dễ nhầm · Mức 1 (${confusingTier1CidSet.size} câu)`;
    }

    renderExamsGrid();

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
    syncBookmarkBtn(bmBtn, isBm);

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
        qViBox.textContent = "Không tải được bản dịch (translations_vi.json). Bấm lại Dịch VI để thử lại.";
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
    $("eosWindow").classList.toggle("is-checked", !!(isPractice && isChecked));
    if (isPractice && isChecked) {
      const ok = isQuestionCorrect(idx);
      expBox.style.display = "block";
      expBox.className = `explanation-box ${ok ? "is-correct" : "is-wrong"}`;
      $("expHeader").textContent = ok
        ? `✓ Chính xác — Đáp án: ${q.answer.split("").join(", ")}`
        : `✗ Chưa đúng — Đáp án: ${q.answer.split("").join(", ")}`;
      $("expBody").innerHTML = formatExp(q.explanation);
      renderConfusingCallout($("quizConfusingCallout"), q.cid);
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
    resultState.filter = filter;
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
            ? `<div class="vi-q-box is-error" style="margin:0.45rem 0 0.25rem;">Không tải được bản dịch (translations_vi.json). Bấm lại Dịch VI để thử lại.</div>`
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
          <div class="bank-q-text">${escHtml(q.question)}</div>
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
      if ($("fcJumpForm")) $("fcJumpForm").style.display = "none";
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
      if ($("fcJumpForm")) $("fcJumpForm").style.display = "none";
      recordFcHistoryProgress(fc, { forceRecord: true });
      if (!skipSync) syncHash(false);
      return;
    }

    $("fcCardContainer").style.display = "block";
    $("fcCompleteBox").style.display = "none";

    if (fc.idx >= fc.queue.length) fc.idx = 0;
    if (fc.idx < 0) fc.idx = fc.queue.length - 1;

    const q = fc.queue[fc.idx];
    const pct = Math.round(((fc.idx + 1) / fc.queue.length) * 100);
    $("fcCounterText").textContent = `Thẻ ${fc.idx + 1} / ${fc.queue.length}`;
    $("fcStatsText").textContent = `${pct}%`;
    $("fcProgressFill").style.width = `${pct}%`;
    if ($("fcJumpForm")) {
      $("fcJumpForm").style.display = fc.queue.length > 1 ? "inline-flex" : "none";
      if ($("fcJumpInput")) $("fcJumpInput").placeholder = `1–${fc.queue.length}`;
    }

    $("fcCard").classList.toggle("flipped", fc.flipped);

    // Front face header
    $("fcFrontBadge").textContent = q.q_num ? `Câu #${q.q_num}` : q.cid;
    const fcCh = $("fcChooseBadge");
    fcCh.textContent = q.choose > 1 ? `Chọn ${q.choose} đáp án` : "Chọn 1 đáp án";
    fcCh.classList.toggle("multi", q.choose > 1);
    $("fcTopicBadge").textContent = TOPIC_VI[q.topic] || q.topic;

    const bmBtn = $("btnFcBookmark");
    const isBm = !!progress.bookmarks[q.cid];
    syncBookmarkBtn(bmBtn, isBm);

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
          imgViBox.innerHTML = `<div style="color:var(--err);">Không tải được bản dịch (translations_vi.json). Bấm lại Dịch VI để thử lại.</div>`;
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
          fcQVi.textContent = "Không tải được bản dịch (translations_vi.json). Bấm lại Dịch VI để thử lại.";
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
    renderConfusingCallout($("fcConfusingCallout"), q.cid);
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
    recordFcHistoryProgress(fc, { forceRecord: true });
    saveSessions();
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
    syncBookmarkBtn(bmBtn, isBm);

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
        lQViBox.textContent = "Không tải được bản dịch (translations_vi.json). Bấm lại Dịch VI để thử lại.";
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
    $("learnCard").classList.toggle("is-checked", !!learn.checked);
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
      renderConfusingCallout($("learnConfusingCallout"), q.cid);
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
          ${confusingBadgeHtml(q.cid)}
        </div>
        <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
          <button class="btn-tool ${cOpen ? "active" : ""}" id="btnCmdTranslate">${TRANSLATE_SVG}<span>${cLoading ? "Đang dịch..." : cOpen ? "Đã dịch VI" : "Dịch VI"}</span></button>
          <button class="btn-tool" id="btnCmdCopy">${uiIcon("copy")}<span>Copy</span></button>
          <button class="btn-tool btn-bm ${isBm ? "active is-saved" : ""}" id="btnCmdBm" aria-pressed="${isBm ? "true" : "false"}" title="${isBm ? "Đã lưu — Bấm để bỏ lưu" : "Lưu câu này"}">${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span></button>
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
      toggleBookmark(q.cid);
      renderCmdPreview(q, tokens);
    });
    $("btnCmdImg").addEventListener("click", () => openImageModal(q.image_rel, `${q.cid} · ${q.exams[0] || ""}`));
    $("cmdPreviewPane").querySelectorAll("[data-open-conf]").forEach(btn => {
      btn.addEventListener("click", () => {
        closeCmdPalette();
        openConfusingModal(btn.dataset.openConf, btn.dataset.focusCid || null);
      });
    });
  }

  // ==================== CONFUSING PAIRS VIEW & COMPARE MODAL ====================
  function confusingBadgeHtml(cid) {
    const hit = confusingByCid.get(cid);
    if (!hit) return "";
    return `<button type="button" class="badge badge-warn badge-btn" data-open-conf="${escHtml(hit.group.id)}" data-focus-cid="${escHtml(cid)}" title="So sánh với câu dễ nhầm trong nhóm ${escHtml(hit.group.id)}">${CONFUSING_SVG}<span>Dễ nhầm · ${escHtml(hit.group.id)}</span></button>`;
  }

  function renderConfusingCallout(containerEl, cid) {
    if (!containerEl) return;
    const hit = confusingByCid.get(cid);
    if (!hit) {
      containerEl.style.display = "none";
      containerEl.innerHTML = "";
      return;
    }
    const { group } = hit;
    const peers = group.items.filter(it => it.cid !== cid).map(it => it.cid);
    const peerLabel = peers.length <= 3
      ? peers.join(", ")
      : `${peers.slice(0, 2).join(", ")} +${peers.length - 2} câu khác`;

    containerEl.style.display = "flex";
    containerEl.innerHTML = `
      <div class="conf-callout-main">
        <div class="conf-callout-head">
          <span class="conf-callout-tag">${CONFUSING_SVG}<span>Dễ nhầm với ${escHtml(peerLabel)}</span></span>
          <span class="conf-trap-pill">${escHtml(group.badge)}</span>
        </div>
        <div class="conf-callout-tip">${escHtml(group.tip)}</div>
      </div>
      <button type="button" class="btn btn-secondary btn-xs conf-callout-btn" data-open-conf="${escHtml(group.id)}" data-focus-cid="${escHtml(cid)}">So sánh cặp →</button>
    `;
    const openBtn = containerEl.querySelector("[data-open-conf]");
    if (openBtn) {
      openBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openConfusingModal(openBtn.dataset.openConf, openBtn.dataset.focusCid || null);
      });
    }
  }

  function renderConfItemCardHtml(group, it, { focusCid = null, hideAns = false, revealed = false, expanded = false, scopePrefix = "view" } = {}) {
    const q = uniqueMap.get(it.cid);
    if (!q) return "";
    const isFocus = focusCid === q.cid;
    const isMastered = !!progress.mastered[q.cid];
    const isMistake = !!progress.mistakes[q.cid];
    const isBm = !!progress.bookmarks[q.cid];
    const showAns = !hideAns || revealed;
    const ansSet = new Set(q.answer.split(""));
    const optKeys = Object.keys(q.options).sort();

    const cKey = viKeyOf(q);
    const cOpen = viCardOpen.has(cKey);
    const cVi = cOpen ? getCachedVi(q) : null;
    const cLoading = cOpen && !cVi && viPending.has(cKey);

    const statusBadge = isMastered
      ? `<span class="conf-status-dot is-ok" title="Đã thuộc">✓</span>`
      : isMistake
        ? `<span class="conf-status-dot is-err" title="Từng làm sai">!</span>`
        : "";

    const viHtml = cOpen
      ? cVi
        ? `<div class="vi-q-box" style="margin:0.45rem 0 0;"><span class="vi-tag">VI</span>${escHtml(cVi.q)}</div>`
        : viErrors.has(cKey)
          ? `<div class="vi-q-box is-error" style="margin:0.45rem 0 0;">Không tải được bản dịch (translations_vi.json). Bấm lại để thử.</div>`
          : `<div class="vi-q-box is-loading" style="margin:0.45rem 0 0;">Đang dịch sang tiếng Việt...</div>`
      : "";

    const ansOnlyHtml = q.answer.split("").map(k => {
      const oVi = cVi ? getOptVi(cVi, q.options[k]) : "";
      return `
        <div class="conf-ans-line">
          <span class="conf-ans-key">${k}</span>
          <span class="conf-ans-text">${highlightPhrases(q.options[k], it.ansWords, "ans-hl")}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}</span>
        </div>
      `;
    }).join("");

    const allOptsHtml = optKeys.map(k => {
      const isRight = ansSet.has(k);
      const oVi = cVi ? getOptVi(cVi, q.options[k]) : "";
      const txt = isRight && showAns
        ? highlightPhrases(q.options[k], it.ansWords, "ans-hl")
        : escHtml(q.options[k]);
      return `
        <li class="conf-opt-row ${showAns && isRight ? "is-ans" : ""}">
          <strong>${k}.</strong>
          <span>${txt}${oVi ? `<span class="opt-vi">${escHtml(oVi)}</span>` : ""}</span>
        </li>
      `;
    }).join("");

    const cardKey = `${scopePrefix}:${group.id}:${q.cid}`;

    return `
      <article class="conf-item-card ${isFocus ? "is-focus" : ""}">
        <div class="conf-item-head">
          <div class="conf-item-badges">
            <span class="conf-role-pill">${escHtml(it.role)}</span>
            <span class="badge badge-primary">${escHtml(q.cid)}</span>
            ${isFocus ? `<span class="conf-focus-pill">Đang xem</span>` : ""}
            ${q.choose > 1 ? `<span class="badge badge-choose multi">Chọn ${q.choose}</span>` : ""}
            ${q.appearances >= 2 ? `<span class="badge">${q.appearances} đề</span>` : ""}
            ${statusBadge}
          </div>
          <div class="conf-item-tools">
            <button type="button" class="btn-tool btn-tool-xs ${cOpen ? "active" : ""}" data-conf-tr="${escHtml(cKey)}" title="Dịch sang tiếng Việt">${TRANSLATE_SVG}<span>${cLoading ? "..." : "VI"}</span></button>
            <button type="button" class="btn-tool btn-tool-xs btn-bm ${isBm ? "active is-saved" : ""}" data-conf-bm="${escHtml(q.cid)}" aria-pressed="${isBm ? "true" : "false"}" title="${isBm ? "Đã lưu — Bấm để bỏ lưu" : "Lưu câu này"}">${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span></button>
            <button type="button" class="btn-tool btn-tool-xs" data-conf-img="${escHtml(q.image_rel)}" data-conf-imgtitle="${escHtml(q.cid)} · ${escHtml(q.exams[0] || "")}" title="Xem ảnh gốc">${uiIcon("image")}</button>
          </div>
        </div>

        <div class="conf-q-text">${highlightPhrases(q.question, it.diffWords, "diff-hl")}</div>
        ${viHtml}

        ${showAns ? `
          <div class="conf-ans-box">
            <div class="conf-ans-head">
              <span>✓ Đáp án đúng (${q.answer.split("").join(", ")})</span>
              <button type="button" class="conf-opts-toggle" data-conf-opts="${escHtml(cardKey)}">${expanded ? "Thu gọn 4 phương án ▲" : "Xem đủ 4 phương án ▼"}</button>
            </div>
            ${expanded ? `<ul class="conf-all-opts">${allOptsHtml}</ul>` : `<div class="conf-ans-lines">${ansOnlyHtml}</div>`}
            ${it.note ? `<div class="conf-item-note">→ ${escHtml(it.note)}</div>` : ""}
          </div>
        ` : `
          <div class="conf-hidden-ans">
            <ul class="conf-all-opts">${allOptsHtml}</ul>
            <button type="button" class="btn btn-secondary btn-xs conf-reveal-btn" data-conf-reveal="${escHtml(group.id)}">Hiện đáp án &amp; mẹo</button>
          </div>
        `}
      </article>
    `;
  }

  function bindConfCardInteractions(container, onRerender) {
    if (!container) return;
    container.querySelectorAll("[data-conf-tr]").forEach(btn => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.confTr;
        const target = uniqueMap.get(k);
        if (!target) return;
        if (viCardOpen.has(k) && !viErrors.has(k)) {
          viCardOpen.delete(k);
          onRerender();
          return;
        }
        viCardOpen.add(k);
        viErrors.delete(k);
        if (!getCachedVi(target)) {
          translateQuestionVi(target).finally(() => onRerender());
        }
        onRerender();
      });
    });
    container.querySelectorAll("[data-conf-bm]").forEach(btn => {
      btn.addEventListener("click", () => {
        toggleBookmark(btn.dataset.confBm);
        onRerender();
      });
    });
    container.querySelectorAll("[data-conf-img]").forEach(btn => {
      btn.addEventListener("click", () => openImageModal(btn.dataset.confImg, btn.dataset.confImgtitle));
    });
    container.querySelectorAll("[data-conf-opts]").forEach(btn => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.confOpts;
        confState.expandedOpts[key] = !confState.expandedOpts[key];
        onRerender();
      });
    });
    container.querySelectorAll("[data-conf-reveal]").forEach(btn => {
      btn.addEventListener("click", () => {
        const gid = btn.dataset.confReveal;
        confState.revealed[gid] = !confState.revealed[gid];
        onRerender();
      });
    });
  }

  function getFilteredConfusingGroups() {
    const kw = stripAccents((confState.search || "").trim());
    return CONFUSING_GROUPS.filter(g => {
      if (confState.tier === "1" && g.tier !== 1) return false;
      if (confState.tier === "2" && g.tier !== 2) return false;
      if (confState.tier === "unmastered") {
        if (!g.items.some(it => !progress.mastered[it.cid])) return false;
      }
      if (kw) {
        const parts = [g.id, g.title, g.badge, g.tip];
        g.items.forEach(it => {
          const q = uniqueMap.get(it.cid);
          parts.push(it.cid, it.role, it.note || "");
          if (q) parts.push(q.question, ...Object.values(q.options));
        });
        if (!stripAccents(parts.join(" ")).includes(kw)) return false;
      }
      return true;
    });
  }

  function renderConfusing({ skipSync = false, scrollGroupId = null } = {}) {
    const listEl = $("confGroupsList");
    if (!listEl) return;

    const searchEl = $("confSearchInput");
    if (searchEl && searchEl.value !== confState.search) searchEl.value = confState.search;
    const hideEl = $("confHideAnswers");
    if (hideEl) hideEl.checked = !!confState.hideAnswers;

    const pills = $("confTierPills");
    if (pills) {
      pills.querySelectorAll("button[data-ctier]").forEach(b => {
        b.classList.toggle("active", b.dataset.ctier === confState.tier);
      });
    }

    const totalQ = confusingCidSet.size;
    const masteredQ = Array.from(confusingCidSet).filter(cid => progress.mastered[cid]).length;
    const filtered = getFilteredConfusingGroups();
    const filteredQIds = new Set();
    filtered.forEach(g => g.items.forEach(it => filteredQIds.add(it.cid)));

    if ($("confCountBadge")) {
      $("confCountBadge").textContent = `${CONFUSING_GROUPS.length} nhóm · ${totalQ} câu · Đã thuộc ${masteredQ}/${totalQ}`;
    }

    if ($("confSummaryBar")) {
      const tierDesc = confState.tier === "1"
        ? (CONFUSING_RAW.tiers?.[1]?.desc || "")
        : confState.tier === "2"
          ? (CONFUSING_RAW.tiers?.[2]?.desc || "")
          : confState.tier === "unmastered"
            ? "Các nhóm vẫn còn ít nhất 1 câu chưa thuộc để bạn ưu tiên quét trước giờ thi."
            : "Đặt các câu dễ nhầm cạnh nhau, tô nổi từ khóa khác nhau và chốt mẹo phân biệt nhanh.";
      $("confSummaryBar").innerHTML = `
        <span>Hiển thị <strong>${filtered.length}/${CONFUSING_GROUPS.length}</strong> nhóm (<strong>${filteredQIds.size}</strong> câu)</span>
        <span class="conf-summary-desc">${escHtml(tierDesc)}</span>
      `;
    }

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state">Không tìm thấy nhóm câu dễ nhầm nào khớp với bộ lọc hiện tại.</div>`;
      if (!skipSync) syncHash(false);
      return;
    }

    listEl.innerHTML = filtered.map(g => {
      const gMastered = g.items.filter(it => progress.mastered[it.cid]).length;
      const gTotal = g.items.length;
      const isRevealed = !confState.hideAnswers || !!confState.revealed[g.id];
      const gridCls = gTotal === 3 ? "conf-grid conf-grid-3" : "conf-grid";

      const cardsHtml = g.items.map(it => {
        const cardKey = `view:${g.id}:${it.cid}`;
        return renderConfItemCardHtml(g, it, {
          hideAns: confState.hideAnswers,
          revealed: !!confState.revealed[g.id],
          expanded: !!confState.expandedOpts[cardKey],
          scopePrefix: "view",
        });
      }).join("");

      return `
        <section class="conf-group-card" id="conf-group-${escHtml(g.id)}" data-conf-group="${escHtml(g.id)}">
          <div class="conf-group-head">
            <div class="conf-group-title-wrap">
              <div class="conf-group-tags">
                <span class="conf-gid-pill">${escHtml(g.id)}</span>
                <span class="conf-tier-tag tier-${g.tier}">Mức ${g.tier}</span>
                <span class="conf-trap-pill">${escHtml(g.badge)}</span>
                <span class="conf-mastery-pill ${gMastered === gTotal ? "done" : ""}">Đã thuộc ${gMastered}/${gTotal}</span>
              </div>
              <h3 class="conf-group-title">${escHtml(g.title)}</h3>
            </div>
            <div class="conf-group-actions">
              ${confState.hideAnswers ? `<button type="button" class="btn btn-outline btn-xs" data-conf-reveal="${escHtml(g.id)}">${isRevealed ? "Ẩn đáp án" : "Hiện đáp án"}</button>` : ""}
              <button type="button" class="btn btn-secondary btn-xs" data-conf-drill="${escHtml(g.id)}">${uiIcon("exam")}<span>Luyện nhóm (${gTotal})</span></button>
            </div>
          </div>

          ${isRevealed ? `
            <div class="conf-tip-box">
              <span class="conf-tip-label">Mẹo phân biệt:</span>
              <span>${escHtml(g.tip)}</span>
            </div>
          ` : ""}

          <div class="${gridCls}">${cardsHtml}</div>
        </section>
      `;
    }).join("");

    bindConfCardInteractions(listEl, () => renderConfusing({ skipSync: true }));

    listEl.querySelectorAll("[data-conf-drill]").forEach(btn => {
      btn.addEventListener("click", () => {
        const g = confusingGroupMap.get(btn.dataset.confDrill);
        if (!g) return;
        const qs = g.items.map(it => uniqueMap.get(it.cid)).filter(Boolean);
        startSession({
          title: `Dễ nhầm ${g.id}: ${g.title}`,
          mode: "practice",
          examSlug: null,
          questions: qs,
          forceShuffleQ: true,
        });
      });
    });

    if (scrollGroupId) {
      const targetEl = document.getElementById(`conf-group-${scrollGroupId}`);
      if (targetEl) {
        requestAnimationFrame(() => {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          targetEl.classList.add("is-pulse");
          setTimeout(() => targetEl.classList.remove("is-pulse"), 1400);
        });
      }
    }

    if (!skipSync) syncHash(false);
  }

  function renderConfusingModalBody() {
    const g = confusingGroupMap.get(confState.modalGroupId);
    if (!g) return;
    $("confModalTitle").innerHTML = `
      <span class="conf-gid-pill">${escHtml(g.id)}</span>
      <span>${escHtml(g.title)}</span>
      <span class="conf-trap-pill">${escHtml(g.badge)}</span>
    `;
    const gridCls = g.items.length === 3 ? "conf-grid conf-grid-3" : "conf-grid";
    const cardsHtml = g.items.map(it => {
      const cardKey = `modal:${g.id}:${it.cid}`;
      return renderConfItemCardHtml(g, it, {
        focusCid: confState.modalFocusCid,
        hideAns: false,
        revealed: true,
        expanded: !!confState.expandedOpts[cardKey],
        scopePrefix: "modal",
      });
    }).join("");

    $("confModalBody").innerHTML = `
      <div class="conf-tip-box" style="margin-bottom:0.85rem;">
        <span class="conf-tip-label">Mẹo phân biệt:</span>
        <span>${escHtml(g.tip)}</span>
      </div>
      <div class="${gridCls}">${cardsHtml}</div>
    `;
    bindConfCardInteractions($("confModalBody"), renderConfusingModalBody);
  }

  function openConfusingModal(groupId, focusCid = null) {
    const g = confusingGroupMap.get(groupId);
    if (!g) return;
    confState.modalGroupId = groupId;
    confState.modalFocusCid = focusCid;
    renderConfusingModalBody();
    const drillBtn = $("btnConfModalDrill");
    if (drillBtn) drillBtn.textContent = `Luyện nhóm này (${g.items.length} câu)`;
    $("confusingModal").style.display = "flex";
  }

  function closeConfusingModal() {
    $("confusingModal").style.display = "none";
    confState.modalGroupId = null;
    confState.modalFocusCid = null;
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
      if (ch === "confusing" && !confusingCidSet.has(q.cid)) return false;
      if (ch === "confusing1" && !confusingTier1CidSet.has(q.cid)) return false;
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
            ? `<div class="vi-q-box is-error" style="margin:0.45rem 0 0.25rem;">Không tải được bản dịch (translations_vi.json). Bấm lại Dịch VI để thử lại.</div>`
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
              ${confusingBadgeHtml(q.cid)}
            </div>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              ${hideAll ? `<button class="btn-tool" data-reveal="${q.cid}">${showAns ? "Ẩn đáp án" : "Hiện đáp án"}</button>` : ""}
              <button class="btn-tool ${bOpen ? "active" : ""}" data-tr-bank="${escHtml(bKey)}">${TRANSLATE_SVG}<span>${bLoading ? "Đang dịch..." : bOpen ? "Đã dịch VI" : "Dịch VI"}</span></button>
              <button class="btn-tool" data-copy-cid="${q.cid}">${uiIcon("copy")}<span>Copy</span></button>
              <button class="btn-tool btn-bm ${isBm ? "active is-saved" : ""}" data-bm="${q.cid}" aria-pressed="${isBm ? "true" : "false"}" title="${isBm ? "Đã lưu — Bấm để bỏ lưu" : "Lưu câu này"}">${uiIcon("bookmark")}<span>${isBm ? "Đã lưu" : "Lưu"}</span></button>
              <button class="btn-tool" data-img="${escHtml(q.image_rel)}" data-imgtitle="${escHtml(q.cid)} · ${escHtml(q.exams[0] || "")}">${uiIcon("image")}<span>Ảnh gốc</span></button>
            </div>
          </div>
          <div class="bank-q-text">${escHtml(q.question)}</div>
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
        toggleBookmark(b.dataset.bm);
        renderBank({ skipSync: true });
      });
    });
    $("bankList").querySelectorAll("button[data-img]").forEach(b => {
      b.addEventListener("click", () => openImageModal(b.dataset.img, b.dataset.imgtitle));
    });
    $("bankList").querySelectorAll("[data-open-conf]").forEach(b => {
      b.addEventListener("click", () => openConfusingModal(b.dataset.openConf, b.dataset.focusCid || null));
    });

    updateMobileSlimBars();
    if (!skipSync) syncHash(false);
  }

  // ==================== HISTORY VIEW ====================
  function renderHistory() {
    syncCurrentFcToDeckSaves();
    const fcEntries = Object.values((progress.fcHistory && typeof progress.fcHistory === "object") ? progress.fcHistory : {})
      .filter(e => e && e.sourceKey && e.total > 0)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const quizEntries = Array.isArray(progress.history) ? progress.history : [];

    if (!fcEntries.length && !quizEntries.length) {
      $("historyList").innerHTML = `<div class="empty-state">Bạn chưa hoàn thành bài thi, phiên ôn tập hoặc bộ Flashcard nào. Hãy chọn một đề thi ở Trang chủ để bắt đầu nhé!</div>`;
      return;
    }

    const parts = [];

    if (fcEntries.length) {
      const fcHtml = fcEntries.map(e => {
        const label = getFcSourceLabel(e.sourceKey) || e.label || "Flashcard";
        const total = e.total || 1;
        const isDone = !!e.completed;
        const displayPos = isDone ? total : Math.max(1, Math.min(e.currentPos || e.maxPos || 1, total));
        const pct = isDone ? 100 : Math.round((displayPos / total) * 100);
        const dateStr = e.updatedAt ? new Date(e.updatedAt).toLocaleString("vi-VN") : "";
        const statusText = isDone
          ? `Đã xong · ${total}/${total} (100%)`
          : `Thẻ ${displayPos}/${total} · ${pct}%`;
        const metaExtra = isDone && e.currentPos && e.currentPos < total
          ? ` · Đang ôn lại thẻ ${e.currentPos}/${total}`
          : "";
        return `
          <div class="history-card history-fc-card">
            <div class="history-fc-main">
              <div style="font-weight:700;font-size:0.98rem;">${escHtml(label)}</div>
              <div class="exam-meta">Flashcard${dateStr ? ` · ${dateStr}` : ""}${metaExtra}</div>
              <div class="history-fc-bar">
                <div class="history-fc-bar-fill ${isDone ? "is-done" : ""}" style="width:${pct}%"></div>
              </div>
            </div>
            <div class="history-fc-right">
              <span class="exam-score-tag ${isDone ? "" : "in-progress"}" style="font-size:0.84rem;padding:0.26rem 0.65rem;">
                ${isDone ? "✓ " : ""}${statusText}
              </span>
              <button class="btn btn-sm ${isDone ? "btn-outline" : "btn-primary"}" data-history-fc="${escHtml(e.sourceKey)}">
                ${isDone ? "Ôn lại" : "Học tiếp"}
              </button>
            </div>
          </div>
        `;
      }).join("");

      parts.push(`
        <div class="history-section">
          <div class="history-section-title">${uiIcon("flashcard")}<span>Tiến độ Flashcard (${fcEntries.length})</span></div>
          <div class="history-list">${fcHtml}</div>
        </div>
      `);
    }

    if (quizEntries.length) {
      const quizHtml = quizEntries.map(h => {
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

      parts.push(`
        <div class="history-section">
          <div class="history-section-title">${uiIcon("exam")}<span>Lịch sử Thi & Ôn tập (${quizEntries.length})</span></div>
          <div class="history-list">${quizHtml}</div>
        </div>
      `);
    }

    $("historyList").innerHTML = parts.join("");
    $("historyList").querySelectorAll("[data-history-fc]").forEach(btn => {
      btn.addEventListener("click", () => {
        openFlashcardDeck(btn.dataset.historyFc, { switchView: true });
      });
    });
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

      if (route === "confusing") {
        const tier = params.get("tier");
        confState.tier = ["1", "2", "unmastered"].includes(tier) ? tier : "all";
        confState.search = params.get("q") || "";
        const jumpG = params.get("g") || null;
        showView("confusing", { pushHash: false });
        if (jumpG) renderConfusing({ skipSync: true, scrollGroupId: jumpG });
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
    if (!mobileDrawerOpen && dx > 55 && $("imageModal").style.display !== "flex" && $("confusingModal").style.display !== "flex" && !cmdState.open && $("finishModal").style.display !== "flex" && $("fcResumeModal").style.display !== "flex") {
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
  if ($("btnConfusing")) {
    $("btnConfusing").addEventListener("click", () => showView("confusing"));
  }

  // Confusing Pairs View & Modal Controls
  if ($("confTierPills")) {
    $("confTierPills").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-ctier]");
      if (!btn) return;
      confState.tier = btn.dataset.ctier || "all";
      renderConfusing();
    });
  }
  let confSearchTimer = null;
  if ($("confSearchInput")) {
    $("confSearchInput").addEventListener("input", () => {
      clearTimeout(confSearchTimer);
      confSearchTimer = setTimeout(() => {
        confState.search = $("confSearchInput").value;
        renderConfusing();
      }, 100);
    });
  }
  if ($("confHideAnswers")) {
    $("confHideAnswers").addEventListener("change", () => {
      confState.hideAnswers = $("confHideAnswers").checked;
      confState.revealed = {};
      renderConfusing({ skipSync: true });
    });
  }
  function getActiveConfusingPool() {
    const groups = getFilteredConfusingGroups();
    const out = [];
    const seen = new Set();
    groups.forEach(g => g.items.forEach(it => {
      if (seen.has(it.cid)) return;
      const q = uniqueMap.get(it.cid);
      if (!q) return;
      if (confState.tier === "unmastered" && progress.mastered[q.cid]) return;
      seen.add(it.cid);
      out.push(q);
    }));
    return out;
  }
  if ($("btnConfQuiz")) {
    $("btnConfQuiz").addEventListener("click", () => {
      const qs = getActiveConfusingPool();
      if (!qs.length) { alert("Không có câu hỏi nào trong bộ lọc Dễ nhầm hiện tại!"); return; }
      const tierLbl = confState.tier === "1" ? "Mức 1" : confState.tier === "2" ? "Mức 2" : confState.tier === "unmastered" ? "Chưa thuộc" : "Tất cả";
      startSession({
        title: `Luyện phản xạ Dễ nhầm (${tierLbl} · ${qs.length} câu)`,
        mode: "practice",
        examSlug: null,
        questions: qs,
        forceShuffleQ: true,
      });
    });
  }
  if ($("btnConfLearn")) {
    $("btnConfLearn").addEventListener("click", () => {
      const srcKey = confState.tier === "1" ? "confusing:1" : confState.tier === "2" ? "confusing:2" : "confusing";
      if (!confState.search.trim() && confState.tier !== "unmastered") {
        $("learnSourceSelect").value = srcKey;
        initLearnPool(srcKey);
      } else {
        const qs = getActiveConfusingPool();
        if (!qs.length) { alert("Không có câu hỏi nào trong bộ lọc!"); return; }
        initLearnCustom(shuffleArray(qs), `Câu dễ nhầm (${qs.length} câu)`, "custom");
      }
      showView("learn");
    });
  }
  if ($("btnConfFc")) {
    $("btnConfFc").addEventListener("click", () => {
      const srcKey = confState.tier === "1" ? "confusing:1" : confState.tier === "2" ? "confusing:2" : "confusing";
      openFlashcardDeck(srcKey, { switchView: true });
    });
  }
  if ($("btnCloseConfModal")) $("btnCloseConfModal").addEventListener("click", closeConfusingModal);
  if ($("confusingModal")) {
    $("confusingModal").addEventListener("click", (e) => {
      if (e.target === $("confusingModal")) closeConfusingModal();
    });
  }
  if ($("btnConfModalDrill")) {
    $("btnConfModalDrill").addEventListener("click", () => {
      const g = confusingGroupMap.get(confState.modalGroupId);
      closeConfusingModal();
      if (!g) return;
      const qs = g.items.map(it => uniqueMap.get(it.cid)).filter(Boolean);
      startSession({
        title: `Dễ nhầm ${g.id}: ${g.title}`,
        mode: "practice",
        examSlug: null,
        questions: qs,
        forceShuffleQ: true,
      });
    });
  }
  if ($("btnConfModalOpenView")) {
    $("btnConfModalOpenView").addEventListener("click", () => {
      const gid = confState.modalGroupId;
      closeConfusingModal();
      confState.tier = "all";
      confState.search = "";
      showView("confusing");
      if (gid) renderConfusing({ skipSync: true, scrollGroupId: gid });
    });
  }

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
    toggleBookmark(q.cid);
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
  $("fcScene").addEventListener("click", (e) => {
    if (e.target.closest(".conf-callout")) return;
    const sel = window.getSelection ? window.getSelection().toString() : "";
    if (sel && sel.length > 0) return;
    fcFlip();
  });
  if ($("fcJumpForm")) {
    $("fcJumpForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!fc || !fc.queue.length) return;
      const input = $("fcJumpInput");
      const raw = (input ? input.value : "").trim().replace(/^[qQ#]+/, "");
      const num = parseInt(raw, 10);
      if (isNaN(num)) {
        showToast(`Nhập số câu từ 1 đến ${fc.queue.length}`);
        if (input) input.focus();
        return;
      }
      const total = fc.queue.length;
      const target = Math.max(1, Math.min(num, total));
      fc._wrappedBack = false;
      fc.idx = target - 1;
      fc.flipped = false;
      if (input) {
        input.value = "";
        input.blur();
      }
      renderFlashcard();
      if (num < 1 || num > total) {
        showToast(`Bộ thẻ có ${total} câu — đã chuyển tới thẻ ${target}`);
      }
    });
  }
  $("btnFcFlip").addEventListener("click", fcFlip);
  $("btnFcPrev").addEventListener("click", () => {
    if (fc && fc.queue.length) {
      const oldIdx = fc.idx;
      fc.idx = (fc.idx - 1 + fc.queue.length) % fc.queue.length;
      fc._wrappedBack = oldIdx === 0 && fc.queue.length > 1;
      fc.flipped = false;
      renderFlashcard();
    }
  });
  $("btnFcNext").addEventListener("click", () => {
    if (fc && fc.queue.length) {
      fc._wrappedBack = false;
      fc.idx = (fc.idx + 1) % fc.queue.length;
      fc.flipped = false;
      if (fc.queue.length === 1) recordFcHistoryProgress(fc, { forceRecord: true });
      renderFlashcard();
    }
  });
  $("btnFcBookmark").addEventListener("click", (e) => {
    e.stopPropagation();
    if (!fc || !fc.queue.length) return;
    const q = fc.queue[fc.idx];
    toggleBookmark(q.cid);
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
  const onExpandToggleClick = (e) => {
    e.stopPropagation();
    if (e.currentTarget && e.currentTarget.id === "btnDrawerExpand") closeMobileDrawer();
    setAppFocusMode(!appFocusMode);
  };
  document.querySelectorAll("[data-expand-toggle]").forEach(btn => {
    btn.addEventListener("click", onExpandToggleClick);
  });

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
    toggleBookmark(q.cid);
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
    progress = { mastered: {}, mistakes: {}, bookmarks: {}, examBest: {}, history: [], fcHistory: {} };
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
    if ($("confusingModal") && $("confusingModal").style.display === "flex") {
      if (e.key === "Escape") { e.preventDefault(); closeConfusingModal(); }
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

    if (e.key === "Escape" && appFocusMode) {
      e.preventDefault();
      setAppFocusMode(false);
      return;
    }
    if (key === "f" && !e.ctrlKey && !e.metaKey && !e.altKey && isExpandableView(view)) {
      e.preventDefault();
      setAppFocusMode(!appFocusMode);
      return;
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
      } else if (key === "s") {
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
      if (!fc || !fc.queue.length) return;
      if (e.key === " " || e.code === "Space" || e.key === "ArrowDown") { e.preventDefault(); if (!e.repeat) fcFlip(); }
      else if (key === "t") { e.preventDefault(); setFcFrontMode(fcFrontMode === "image" ? "text" : "image"); }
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
      return;
    }
  });

  // ==================== AUTO-DETECT XBOX / GAMEPAD CONTROLLER ENGINE ====================
  const GP_TAB_ORDER = ["home", "learn", "flashcard", "confusing", "bank", "history"];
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
    if ($("confusingModal") && $("confusingModal").style.display === "flex") return $("confusingModal");
    if ($("finishModal") && $("finishModal").style.display === "flex") return $("finishModal");
    if ($("fcResumeModal") && $("fcResumeModal").style.display === "flex") return $("fcResumeModal");
    if ($("cmdPaletteModal") && $("cmdPaletteModal").style.display === "flex") return $("cmdPaletteModal");
    if (mobileDrawerOpen) return $("mobileDrawer");
    const v = activeViewName();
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
    } else if (modeKey === "flashcard" || modeKey === "fc_focus") {
      html =
        hint(xbIcon("a"), "Lật") +
        hint(xbIcon("b"), "Lưu") +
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
      ($("confusingModal") && $("confusingModal").style.display === "flex") ||
      $("finishModal").style.display === "flex" ||
      $("fcResumeModal").style.display === "flex" ||
      cmdState.open ||
      mobileDrawerOpen;

    if (modalOpen) {
      moveSpatialFocus(dir);
      return;
    }

    const v = activeViewName();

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

    // 2b. Confusing Pair Compare Modal open
    if ($("confusingModal") && $("confusingModal").style.display === "flex") {
      if (btnIdx === 1 || btnIdx === 10) { closeConfusingModal(); gpRumble("tick"); updateGpHud(true); }
      else if (btnIdx === 0) { if (!activateGpFocusEl()) closeConfusingModal(); }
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
    if (btnIdx === 10) {
      if (v !== "home") { showView("home"); clearGpFocus(); gpRumble("tick"); }
      return;
    }
    if (btnIdx === 1) {
      // B: Bookmark focused card in Study Bank, else back to Home
      const card = gpFocusEl && gpFocusEl.isConnected ? gpFocusEl.closest(".bank-card") : null;
      const bmBtn = card ? card.querySelector("button[data-bm]") : null;
      if (bmBtn) { bmBtn.click(); gpRumble("tick"); return; }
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
      // X: Open image of focused card in Bank/Result
      const card = gpFocusEl && gpFocusEl.isConnected ? gpFocusEl.closest(".bank-card, .review-item") : null;
      const imgBtn = card ? card.querySelector("button[data-img]") : null;
      if (imgBtn) { imgBtn.click(); gpRumble("tick"); updateGpHud(true); return; }
      return;
    }
    if (btnIdx === 4 || btnIdx === 5) {
      if (v === "confusing") {
        const pills = Array.from(document.querySelectorAll("#confTierPills .pill"));
        const ai = pills.findIndex(p => p.classList.contains("active"));
        if (pills.length) {
          const nextIdx = (ai + (btnIdx === 5 ? 1 : -1) + pills.length) % pills.length;
          pills[nextIdx].click();
          gpRumble("tick");
        }
        return;
      }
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
    }
    if (btnIdx === 0) {
      if (!activateGpFocusEl()) moveSpatialFocus("down");
    }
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
