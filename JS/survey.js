/* =========================================================
   DR. RANJIT A. PATIL — ANONYMOUS STUDENT SURVEY ENGINE
   Google Sheet: 1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg
========================================================= */

(function () {
  "use strict";

  const SURVEY_SPREADSHEET_ID = "1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg";
  const SURVEY_SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SURVEY_SPREADSHEET_ID}/export?format=csv&gid=0`;

  const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzuWnGvs4MObIiFsUDqTTer3CCLUKh4PLFon9iWycjtuMGsmsEjHGL3KcnoshI0KIHjAw/exec";

  const STORAGE_KEYS = {
    SCRIPT_URL: "dr_patil_survey_script_url_v1",
    LOCAL_REVIEWS: "dr_patil_survey_local_responses_v2",
    CONFIG_CACHE: "dr_patil_survey_config_cache_v2"
  };

  const SECRET_CLICK_TARGET = 5;
  const SECRET_CLICK_WINDOW_MS = 4000;

  const state = {
    subject: "",
    subjectCode: "",
    subjectRaw: "",
    questions: [],
    answers: {},
    scores: {},
    isSubmitting: false,
    reviews: [],
    secretClick: {
      targetId: null,
      count: 0,
      timerId: null
    }
  };

  let els = {};

  document.addEventListener("DOMContentLoaded", () => {
    cacheDom();
    bindEvents();
    checkUrlScriptOverride();
    loadSurveyFromSheet();
  });

  function cacheDom() {
    els = {
      questionSourceBadge: document.getElementById("questionSourceBadge"),
      heroSubjectHeading: document.getElementById("heroSubjectHeading"),
      surveySubjectDisplay: document.getElementById("surveySubjectDisplay"),
      surveySubjectCodeDisplay: document.getElementById("surveySubjectCodeDisplay"),
      surveyAlert: document.getElementById("surveyAlert"),
      surveyAlertIcon: document.getElementById("surveyAlertIcon"),
      surveyAlertText: document.getElementById("surveyAlertText"),
      form: document.getElementById("studentSurveyForm"),
      studentRoll: document.getElementById("studentRoll"),
      questionsContainer: document.getElementById("questionsContainer"),
      submitSectionCard: document.getElementById("submitSectionCard"),
      btnResetSurvey: document.getElementById("btnResetSurvey"),
      btnSubmitSurvey: document.getElementById("btnSubmitSurvey"),
      receiptCard: document.getElementById("surveyReceiptCard"),
      rcptRollNo: document.getElementById("rcptRollNo"),
      rcptSubject: document.getElementById("rcptSubject"),
      rcptSubjectCode: document.getElementById("rcptSubjectCode"),
      rcptTimestamp: document.getElementById("rcptTimestamp"),
      rcptSyncStatus: document.getElementById("rcptSyncStatus"),
      btnNewResponse: document.getElementById("btnNewResponse"),
      // Hidden Professor Modal
      profModal: document.getElementById("professorReviewModal"),
      btnProfClose: document.getElementById("btnProfClose"),
      btnProfRefresh: document.getElementById("btnProfRefresh"),
      btnProfExportCsv: document.getElementById("btnProfExportCsv"),
      profTabs: document.querySelectorAll(".prof-tab"),
      profCourseFilter: document.getElementById("profCourseFilter"),
      profSyncStatus: document.getElementById("profSyncStatus"),
      kpiOverallAvg: document.getElementById("kpiOverallAvg"),
      kpiOverallStars: document.getElementById("kpiOverallStars"),
      kpiTotalResponses: document.getElementById("kpiTotalResponses"),
      kpiRollCount: document.getElementById("kpiRollCount"),
      kpiPositivePct: document.getElementById("kpiPositivePct"),
      kpiTopQuestion: document.getElementById("kpiTopQuestion"),
      kpiTopScore: document.getElementById("kpiTopScore"),
      profQuestionBreakdown: document.getElementById("profQuestionBreakdown"),
      profReviewsFeed: document.getElementById("profReviewsFeed"),
      profQuestionPreviewList: document.getElementById("profQuestionPreviewList"),
      profScriptUrlInput: document.getElementById("profScriptUrlInput"),
      btnSaveScriptUrl: document.getElementById("btnSaveScriptUrl"),
      profConnectionMsg: document.getElementById("profConnectionMsg")
    };
  }

  function bindEvents() {
    if (els.form) {
      els.form.addEventListener("submit", handleSurveySubmit);
    }

    if (els.btnResetSurvey) {
      els.btnResetSurvey.addEventListener("click", resetForm);
    }

    if (els.btnNewResponse) {
      els.btnNewResponse.addEventListener("click", () => {
        resetForm();
        if (els.receiptCard) els.receiptCard.style.display = "none";
        if (els.form) els.form.style.display = "flex";
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    if (els.btnProfClose) {
      els.btnProfClose.addEventListener("click", closeProfessorModal);
    }
    if (els.profModal) {
      els.profModal.addEventListener("click", (e) => {
        if (e.target === els.profModal) closeProfessorModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && els.profModal && els.profModal.style.display === "flex") {
        closeProfessorModal();
      }
    });

    if (els.profTabs) {
      els.profTabs.forEach((tab) => {
        tab.addEventListener("click", () => switchProfTab(tab.getAttribute("data-tab")));
      });
    }

    if (els.btnProfRefresh) {
      els.btnProfRefresh.addEventListener("click", async () => {
        await loadSurveyFromSheet();
        await loadProfessorReviews();
      });
    }

    if (els.profCourseFilter) {
      els.profCourseFilter.addEventListener("change", renderProfessorAnalytics);
    }
    if (els.btnProfExportCsv) {
      els.btnProfExportCsv.addEventListener("click", exportReviewsCsv);
    }
    if (els.btnSaveScriptUrl) {
      els.btnSaveScriptUrl.addEventListener("click", saveAndTestScriptUrl);
    }
  }

  function checkUrlScriptOverride() {
    try {
      const params = new URLSearchParams(window.location.search);
      const scriptOverride = params.get("script");
      if (scriptOverride && scriptOverride.startsWith("https://script.google.com/")) {
        localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, scriptOverride.trim());
      }
    } catch (e) {}
  }

  function getScriptUrl() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SCRIPT_URL);
      if (saved && saved.trim()) return saved.trim();
    } catch (e) {}
    return DEFAULT_APPS_SCRIPT_URL;
  }

  /* =========================================================
     1. LOAD SUBJECT, SUBJECT CODE & QUESTIONS FROM GOOGLE SHEET
  ========================================================= */
  async function loadSurveyFromSheet() {
    let config = null;
    let loadError = "";

    const scriptUrl = getScriptUrl();
    if (scriptUrl) {
      try {
        const res = await fetch(`${scriptUrl}?action=getQuestions&t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === "success" && Array.isArray(json.questions)) {
            config = {
              subject: json.subject || "",
              subjectCode: json.subjectCode || "",
              subjectRaw: json.subjectRaw || json.subject || "",
              questions: json.questions
            };
          } else if (json && json.message) {
            loadError = `Apps Script returned "${json.message}". Deploy google-apps-script-survey.js on your sheet.`;
          }
        }
      } catch (err) {
        console.warn("Apps Script fetch failed, trying CSV export:", err);
      }
    }

    if (!config) {
      try {
        const csvRes = await fetch(`${SURVEY_SHEET_CSV_URL}&t=${Date.now()}`);
        if (csvRes.ok) {
          const csvText = await csvRes.text();
          if (csvText && !csvText.trim().startsWith("<")) {
            const parsed = parseSheetMatrixFromCsv(csvText);
            if (parsed.questions.length > 0) {
              config = parsed;
            }
          }
        }
      } catch (err) {
        console.warn("CSV export fetch failed:", err);
      }
    }

    if (!config) {
      try {
        const cached = JSON.parse(localStorage.getItem(STORAGE_KEYS.CONFIG_CACHE) || "null");
        if (cached && Array.isArray(cached.questions) && cached.questions.length > 0) {
          config = cached;
        }
      } catch (e) {}
    }

    if (config && config.questions.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEYS.CONFIG_CACHE, JSON.stringify(config));
      } catch (e) {}

      state.subject = config.subject || "Course Survey";
      state.subjectCode = config.subjectCode || "—";
      state.subjectRaw = config.subjectRaw || state.subject;
      state.questions = config.questions;

      updateSubjectDisplay();
      if (els.questionSourceBadge) {
        els.questionSourceBadge.textContent = `${state.questions.length} Question${state.questions.length === 1 ? "" : "s"} • Live Sheet`;
      }
      renderSurveyQuestions();
      if (els.submitSectionCard) els.submitSectionCard.style.display = "block";
    } else {
      state.subject = "Sheet Not Connected";
      state.subjectCode = "—";
      state.questions = [];
      updateSubjectDisplay();
      if (els.questionSourceBadge) {
        els.questionSourceBadge.textContent = "Awaiting Sheet Sync";
      }
      if (els.submitSectionCard) els.submitSectionCard.style.display = "none";
      renderSheetUnavailableState(loadError);
    }
  }

  function updateSubjectDisplay() {
    if (els.heroSubjectHeading) {
      els.heroSubjectHeading.textContent = state.subject && state.subject !== "Sheet Not Connected"
        ? `${state.subject} — Student Survey`
        : "Course & Faculty Survey";
    }
    if (els.surveySubjectDisplay) {
      els.surveySubjectDisplay.textContent = state.subject || "—";
    }
    if (els.surveySubjectCodeDisplay) {
      els.surveySubjectCodeDisplay.textContent = state.subjectCode || "—";
    }
  }

  function renderSheetUnavailableState(message) {
    if (!els.questionsContainer) return;
    els.questionsContainer.innerHTML = "";

    const card = document.createElement("section");
    card.className = "survey-card glass";
    const inner = document.createElement("div");
    inner.className = "survey-card-inner survey-question-trigger";
    inner.innerHTML = `
      <h3 class="q-prompt" style="margin-bottom: 8px;">Unable to load questions from Google Sheet yet</h3>
      <p class="section-caption">
        ${escapeHtml(message || "Ensure google-apps-script-survey.js is deployed on your spreadsheet and accessible to Anyone.")}
      </p>
    `;
    inner.addEventListener("click", () => handleSecretQuestionClick("EMPTY_STATE"));
    card.appendChild(inner);
    els.questionsContainer.appendChild(card);
  }

  function parseSubjectAndCode(rawSubject, extraCell) {
    const raw = String(rawSubject || "").trim();
    const extra = String(extraCell || "").trim();
    let subject = raw;
    let subjectCode = "";

    if (raw) {
      const parenMatch = raw.match(/^(.+?)\s*\(\s*([^)]+?)\s*\)?\s*$/);
      if (parenMatch) {
        subject = parenMatch[1].trim();
        subjectCode = parenMatch[2].trim();
      } else if (extra && extra !== raw) {
        subject = raw;
        subjectCode = extra;
      } else {
        const dashMatch = raw.match(/^(.+?)\s+[-–:]\s+([A-Za-z0-9*&^%$#@!_-]+)\s*$/);
        if (dashMatch) {
          subject = dashMatch[1].trim();
          subjectCode = dashMatch[2].trim();
        }
      }
    }

    return {
      subject: subject || "Course Survey",
      subjectCode,
      subjectRaw: raw || "Course Survey"
    };
  }

  function extractOptionScore(label, fallbackIndex) {
    const text = String(label || "").trim();
    const leadMatch = text.match(/^([1-5])(?:\s|$|[-–.:])/);
    if (leadMatch) return Number(leadMatch[1]);
    if (fallbackIndex >= 1 && fallbackIndex <= 5) return fallbackIndex;
    return null;
  }

  function parseCsvRows(csvText) {
    const rows = [];
    let currentRow = [];
    let currentCell = "";
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
      const ch = csvText[i];
      const next = csvText[i + 1];

      if (ch === '"') {
        if (inQuotes && next === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        currentRow.push(currentCell.trim());
        currentCell = "";
      } else if ((ch === "\r" || ch === "\n") && !inQuotes) {
        if (ch === "\r" && next === "\n") i++;
        currentRow.push(currentCell.trim());
        if (currentRow.some((cell) => cell !== "")) rows.push(currentRow);
        currentRow = [];
        currentCell = "";
      } else {
        currentCell += ch;
      }
    }

    if (currentCell !== "" || currentRow.length > 0) {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== "")) rows.push(currentRow);
    }

    return rows;
  }

  function parseSheetMatrixFromCsv(csvText) {
    const values = parseCsvRows(csvText);
    if (values.length === 0) return { subject: "", subjectCode: "", subjectRaw: "", questions: [] };

    const r0c0 = String(values[0][0] || "").trim().toLowerCase();
    const r1c0 = values.length > 1 ? String(values[1][0] || "").trim().toLowerCase() : "";
    const r1c1 = values.length > 1 ? String(values[1][1] || "").trim().toLowerCase() : "";

    if (r0c0 === "subject" || r1c0 === "question" || r1c1 === "option" || r1c1 === "options") {
      let subjRaw = "";
      let extraCode = "";
      for (let sc = 1; sc < values[0].length; sc++) {
        const cellVal = String(values[0][sc] || "").trim();
        if (cellVal) {
          if (!subjRaw) subjRaw = cellVal;
          else if (!extraCode) extraCode = cellVal;
        }
      }
      const subjMeta = parseSubjectAndCode(subjRaw, extraCode);

      let qHeaderIdx = values.findIndex((row, idx) => idx < 6 && String(row[0] || "").trim().toLowerCase().startsWith("question"));
      if (qHeaderIdx === -1) qHeaderIdx = 1;

      let optionLetters = [];
      let dataStartRow = qHeaderIdx + 1;
      if (dataStartRow < values.length) {
        const maybeLetters = values[dataStartRow];
        const col0Empty = String(maybeLetters[0] || "").trim() === "";
        const hasLetters = maybeLetters.slice(1).some((v) => String(v || "").trim() !== "");
        if (col0Empty && hasLetters) {
          optionLetters = maybeLetters.slice(1).map((v, i) => String(v || "").trim() || String.fromCharCode(65 + i));
          dataStartRow++;
        }
      }

      const questions = [];
      for (let qr = dataStartRow; qr < values.length; qr++) {
        const row = values[qr];
        const qText = String(row[0] || "").trim();
        if (!qText) continue;

        const opts = [];
        for (let oc = 1; oc < row.length; oc++) {
          const optText = String(row[oc] || "").trim();
          if (!optText) continue;
          const letter = optionLetters[oc - 1] || String.fromCharCode(64 + oc);
          opts.push({
            letter,
            label: optText,
            score: extractOptionScore(optText, oc)
          });
        }

        questions.push({
          id: `Q${questions.length + 1}`,
          question: qText,
          type: opts.length > 0 ? "option_scale" : "text",
          optionsList: opts,
          required: true,
          active: true
        });
      }

      return { ...subjMeta, questions };
    }

    const startIdx = ["id", "question", "questions"].includes(r0c0) ? 1 : 0;
    const flatQuestions = [];
    for (let fr = startIdx; fr < values.length; fr++) {
      const fq = String(values[fr][0] || "").trim();
      if (!fq) continue;
      flatQuestions.push({
        id: `Q${flatQuestions.length + 1}`,
        question: fq,
        type: "option_scale",
        optionsList: [1, 2, 3, 4, 5].map((n, i) => ({
          letter: String.fromCharCode(65 + i),
          label: String(n),
          score: n
        })),
        required: true,
        active: true
      });
    }

    return {
      subject: "Course Survey",
      subjectCode: "",
      subjectRaw: "Course Survey",
      questions: flatQuestions
    };
  }

  /* =========================================================
     2. RENDER EXACT EXCEL QUESTIONS & SECRET 5-CLICK TRIGGER
  ========================================================= */
  function renderSurveyQuestions() {
    if (!els.questionsContainer) return;
    els.questionsContainer.innerHTML = "";

    state.questions.forEach((q, idx) => {
      const card = document.createElement("section");
      card.className = "survey-card glass question-card";
      card.dataset.questionId = q.id;

      const inner = document.createElement("div");
      inner.className = "survey-card-inner";

      // Clicking 5 times on any single question's header/prompt opens Professor Review
      const triggerArea = document.createElement("div");
      triggerArea.className = "survey-question-trigger";
      triggerArea.innerHTML = `
        <div class="q-header-row">
          <div class="q-meta-pills">
            <span class="q-number-pill">Question ${idx + 1}</span>
          </div>
          <span class="q-required-tag">* Required</span>
        </div>
        <h3 class="q-prompt">${escapeHtml(q.question)}</h3>
      `;
      triggerArea.addEventListener("click", () => handleSecretQuestionClick(q.id));
      inner.appendChild(triggerArea);

      const controlWrap = document.createElement("div");
      controlWrap.className = "q-control-wrap";

      if (Array.isArray(q.optionsList) && q.optionsList.length > 0) {
        controlWrap.appendChild(createOptionScaleControl(q));
      } else {
        controlWrap.appendChild(createTextControl(q));
      }

      inner.appendChild(controlWrap);
      card.appendChild(inner);
      els.questionsContainer.appendChild(card);
    });
  }

  function createOptionScaleControl(q) {
    const grid = document.createElement("div");
    grid.className = "option-scale-grid";
    const cards = [];

    q.optionsList.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSelected = state.answers[q.id] === opt.label;
      btn.className = `option-scale-card${isSelected ? " selected" : ""}`;
      btn.innerHTML = `
        <span class="option-letter-badge">${escapeHtml(opt.letter)}</span>
        <span class="option-label-text">${escapeHtml(opt.label)}</span>
      `;

      btn.addEventListener("click", () => {
        state.answers[q.id] = opt.label;
        if (opt.score !== null && opt.score !== undefined) {
          state.scores[q.id] = opt.score;
        }
        cards.forEach((c) => c.classList.remove("selected"));
        btn.classList.add("selected");
        clearCardError(q.id);
      });

      cards.push(btn);
      grid.appendChild(btn);
    });

    return grid;
  }

  function createTextControl(q) {
    const textarea = document.createElement("textarea");
    textarea.className = "survey-input survey-textarea";
    textarea.rows = 3;
    textarea.placeholder = "Write your response here...";
    textarea.value = state.answers[q.id] || "";

    textarea.addEventListener("input", () => {
      state.answers[q.id] = textarea.value;
      clearCardError(q.id);
    });

    return textarea;
  }

  function handleSecretQuestionClick(targetId) {
    const sc = state.secretClick;
    if (sc.timerId) clearTimeout(sc.timerId);

    if (sc.targetId === targetId) {
      sc.count += 1;
    } else {
      sc.targetId = targetId;
      sc.count = 1;
    }

    if (sc.count >= 2 && window.getSelection) {
      try {
        window.getSelection().removeAllRanges();
      } catch (e) {}
    }

    if (sc.count >= SECRET_CLICK_TARGET) {
      sc.targetId = null;
      sc.count = 0;
      sc.timerId = null;
      openProfessorDashboard();
      return;
    }

    sc.timerId = setTimeout(() => {
      sc.targetId = null;
      sc.count = 0;
      sc.timerId = null;
    }, SECRET_CLICK_WINDOW_MS);
  }

  function clearCardError(questionId) {
    const card = els.questionsContainer?.querySelector(`[data-question-id="${CSS.escape(questionId)}"]`);
    if (card) card.classList.remove("has-error");
  }

  /* =========================================================
     3. SUBMIT SURVEY (ANONYMOUS + ROLL NO)
  ========================================================= */
  async function handleSurveySubmit(e) {
    e.preventDefault();
    if (state.isSubmitting) return;

    hideAlert();

    const rollNo = els.studentRoll ? els.studentRoll.value.trim() : "";
    if (!rollNo) {
      showAlert("error", "Please enter your Roll Number before submitting.");
      els.studentRoll?.focus();
      return;
    }

    let firstMissingEl = null;
    state.questions.forEach((q) => {
      const val = state.answers[q.id];
      const missing = val === undefined || val === null || String(val).trim() === "";
      const card = els.questionsContainer?.querySelector(`[data-question-id="${CSS.escape(q.id)}"]`);
      if (card) {
        card.classList.toggle("has-error", missing);
        if (missing && !firstMissingEl) firstMissingEl = card;
      }
    });

    if (firstMissingEl) {
      showAlert("error", "Please answer all highlighted questions before submitting.");
      firstMissingEl.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const scoreVals = Object.values(state.scores)
      .map(Number)
      .filter((n) => !isNaN(n) && n >= 1 && n <= 5);
    const overallAverage = scoreVals.length > 0
      ? Number((scoreVals.reduce((a, b) => a + b, 0) / scoreVals.length).toFixed(2))
      : 0;

    const timestamp = new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    });

    const payload = {
      action: "submitSurvey",
      timestamp,
      rollNo,
      subject: state.subject,
      subjectCode: state.subjectCode === "—" ? "" : state.subjectCode,
      isAnonymous: true,
      overallAverage,
      answers: { ...state.answers },
      scores: { ...state.scores }
    };

    state.isSubmitting = true;
    setSubmitLoading(true);

    let syncStatus = "Saved Locally (Connect Apps Script for Sheet Sync)";
    const scriptUrl = getScriptUrl();

    if (scriptUrl) {
      let pushed = false;
      try {
        const res = await fetch(scriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === "success") {
            pushed = true;
            syncStatus = "Synced to Google Sheet";
          }
        }
      } catch (err) {
        console.warn("CORS POST failed, trying no-cors fallback:", err);
      }

      if (!pushed) {
        try {
          await fetch(scriptUrl, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
          });
          syncStatus = "Sent to Google Sheet";
        } catch (fallbackErr) {
          console.warn("No-cors push failed:", fallbackErr);
          syncStatus = "Saved Locally (Offline Fallback)";
        }
      }
    }

    saveLocalReview(payload);

    state.isSubmitting = false;
    setSubmitLoading(false);

    if (els.rcptRollNo) els.rcptRollNo.textContent = rollNo;
    if (els.rcptSubject) els.rcptSubject.textContent = state.subject || "—";
    if (els.rcptSubjectCode) els.rcptSubjectCode.textContent = state.subjectCode || "—";
    if (els.rcptTimestamp) els.rcptTimestamp.textContent = timestamp;
    if (els.rcptSyncStatus) els.rcptSyncStatus.textContent = syncStatus;

    if (els.form) els.form.style.display = "none";
    if (els.receiptCard) els.receiptCard.style.display = "block";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setSubmitLoading(loading) {
    if (!els.btnSubmitSurvey) return;
    const label = els.btnSubmitSurvey.querySelector(".btn-label");
    const spinner = els.btnSubmitSurvey.querySelector(".btn-spinner");
    els.btnSubmitSurvey.disabled = loading;
    if (label) label.textContent = loading ? "Submitting..." : "Submit Anonymous Review";
    if (spinner) spinner.style.display = loading ? "inline-block" : "none";
  }

  function resetForm() {
    state.answers = {};
    state.scores = {};
    if (els.studentRoll) els.studentRoll.value = "";
    hideAlert();
    renderSurveyQuestions();
  }

  function saveLocalReview(payload) {
    try {
      const existing = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOCAL_REVIEWS) || "[]");
      existing.unshift(payload);
      localStorage.setItem(STORAGE_KEYS.LOCAL_REVIEWS, JSON.stringify(existing.slice(0, 200)));
    } catch (e) {}
  }

  function getLocalReviews() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOCAL_REVIEWS) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  /* =========================================================
     4. HIDDEN PROFESSOR REVIEW DASHBOARD
  ========================================================= */
  async function openProfessorDashboard() {
    if (!els.profModal) return;
    els.profModal.style.display = "flex";
    els.profModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (els.profScriptUrlInput) {
      els.profScriptUrlInput.value = getScriptUrl();
    }

    renderQuestionPreviewList();
    await loadProfessorReviews();
  }

  function closeProfessorModal() {
    if (!els.profModal) return;
    els.profModal.style.display = "none";
    els.profModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function switchProfTab(tabKey) {
    els.profTabs.forEach((t) => t.classList.toggle("active", t.getAttribute("data-tab") === tabKey));
    const paneMap = {
      overview: "profPaneOverview",
      responses: "profPaneResponses",
      questions: "profPaneQuestions",
      settings: "profPaneSettings"
    };
    Object.keys(paneMap).forEach((key) => {
      const pane = document.getElementById(paneMap[key]);
      if (pane) pane.classList.toggle("active", key === tabKey);
    });
  }

  async function loadProfessorReviews() {
    const scriptUrl = getScriptUrl();
    let sheetReviews = [];
    let sheetSynced = false;
    let syncText = "Local Cache Only (Connect Apps Script)";

    if (els.profSyncStatus) els.profSyncStatus.textContent = "Syncing with Google Sheet...";

    if (scriptUrl) {
      try {
        const res = await fetch(`${scriptUrl}?action=getReviews&t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === "success" && Array.isArray(json.reviews)) {
            sheetSynced = true;
            sheetReviews = json.reviews;
            if (Array.isArray(json.questions) && json.questions.length > 0) {
              state.subject = json.subject || state.subject;
              state.subjectCode = json.subjectCode || state.subjectCode;
              state.questions = json.questions;
              updateSubjectDisplay();
              renderQuestionPreviewList();
            }
            syncText = `Live Sheet Synced (${sheetReviews.length} reviews)`;
          } else if (json && json.message) {
            syncText = `Wrong Script (${json.message}) — Redeploy google-apps-script-survey.js`;
          }
        }
      } catch (err) {
        console.warn("Could not fetch sheet reviews:", err);
        syncText = "Sheet Unreachable • Showing Local Cache";
      }
    }

    state.reviews = sheetSynced ? sheetReviews : getLocalReviews();
    if (els.profSyncStatus) els.profSyncStatus.textContent = syncText;

    populateProfFilters();
    renderProfessorAnalytics();
  }

  function populateProfFilters() {
    const subjects = [...new Set(state.reviews.map((r) => {
      const code = r.subjectCode ? ` (${r.subjectCode})` : "";
      return r.subject ? `${r.subject}${code}` : "";
    }).filter(Boolean))];

    if (els.profCourseFilter) {
      const prev = els.profCourseFilter.value;
      els.profCourseFilter.innerHTML = `<option value="ALL">All Subjects (${state.reviews.length})</option>` +
        subjects.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
      if (subjects.includes(prev)) els.profCourseFilter.value = prev;
    }
  }

  function getFilteredReviews() {
    const filterVal = els.profCourseFilter ? els.profCourseFilter.value : "ALL";
    if (filterVal === "ALL") return state.reviews;
    return state.reviews.filter((r) => {
      const code = r.subjectCode ? ` (${r.subjectCode})` : "";
      return `${r.subject || ""}${code}` === filterVal;
    });
  }

  function renderProfessorAnalytics() {
    const reviews = getFilteredReviews();
    const total = reviews.length;
    const rollCount = reviews.filter((r) => r.rollNo && r.rollNo !== "-").length;

    let allScores = [];
    let positiveCount = 0;

    const questionStats = state.questions.map((q) => {
      const optCounts = {};
      if (Array.isArray(q.optionsList)) {
        q.optionsList.forEach((o) => { optCounts[o.label] = 0; });
      }
      const scoresForQ = [];

      reviews.forEach((r) => {
        const ans = String(r.answers?.[q.id] || "").trim();
        if (ans) {
          optCounts[ans] = (optCounts[ans] || 0) + 1;
        }
        const s = Number(r.scores?.[q.id]) || extractOptionScore(ans, -1);
        if (s !== null && !isNaN(s) && s >= 1 && s <= 5) {
          scoresForQ.push(s);
          allScores.push(s);
          if (s >= 4) positiveCount++;
        }
      });

      const avg = scoresForQ.length > 0
        ? scoresForQ.reduce((a, b) => a + b, 0) / scoresForQ.length
        : 0;

      return { q, avg, count: scoresForQ.length, optCounts };
    });

    const overallAvg = allScores.length > 0
      ? (allScores.reduce((a, b) => a + b, 0) / allScores.length).toFixed(2)
      : "—";
    const positivePct = allScores.length > 0
      ? `${Math.round((positiveCount / allScores.length) * 100)}%`
      : "—";

    const ratedStats = questionStats.filter((st) => st.count > 0).sort((a, b) => b.avg - a.avg);
    const topStat = ratedStats[0] || null;

    if (els.kpiOverallAvg) els.kpiOverallAvg.textContent = overallAvg === "—" ? "—" : `${overallAvg} / 5`;
    if (els.kpiOverallStars) {
      els.kpiOverallStars.textContent = overallAvg === "—"
        ? "No ratings yet"
        : renderStarString(Math.round(Number(overallAvg)));
    }
    if (els.kpiTotalResponses) els.kpiTotalResponses.textContent = String(total);
    if (els.kpiRollCount) els.kpiRollCount.textContent = `${rollCount} roll number(s) recorded`;
    if (els.kpiPositivePct) els.kpiPositivePct.textContent = positivePct;
    if (els.kpiTopQuestion) {
      els.kpiTopQuestion.textContent = topStat ? topStat.q.question : "—";
    }
    if (els.kpiTopScore) {
      els.kpiTopScore.textContent = topStat ? `${topStat.avg.toFixed(2)} / 5.00 (${topStat.q.id})` : "Awaiting responses";
    }

    renderBreakdownCards(questionStats, total);
    renderReviewsFeed(reviews);
  }

  function renderBreakdownCards(questionStats, totalReviews) {
    if (!els.profQuestionBreakdown) return;
    if (totalReviews === 0) {
      els.profQuestionBreakdown.innerHTML = `
        <div class="prof-empty-state">
          No student reviews recorded yet. Once students submit the survey, your rating breakdown will appear here.
        </div>
      `;
      return;
    }

    els.profQuestionBreakdown.innerHTML = questionStats.map((st) => {
      const entries = Object.entries(st.optCounts);
      const totalAns = entries.reduce((sum, [, c]) => sum + c, 0);
      const bars = entries.map(([label, c]) => {
        const pct = totalAns > 0 ? Math.round((c / totalAns) * 100) : 0;
        return `
          <div class="dist-row">
            <span title="${escapeHtml(label)}">${escapeHtml(label.length > 18 ? label.slice(0, 18) + "…" : label)}</span>
            <div class="dist-track"><div class="dist-fill" style="width:${pct}%"></div></div>
            <span>${c} (${pct}%)</span>
          </div>
        `;
      }).join("");

      return `
        <div class="breakdown-card">
          <div class="breakdown-top">
            <div class="breakdown-q">${escapeHtml(st.q.id)}: ${escapeHtml(st.q.question)}</div>
            <div class="breakdown-score">${st.count > 0 ? st.avg.toFixed(2) : "—"} ★</div>
          </div>
          <div class="dist-rows">${bars}</div>
        </div>
      `;
    }).join("");
  }

  function renderReviewsFeed(reviews) {
    if (!els.profReviewsFeed) return;
    if (reviews.length === 0) {
      els.profReviewsFeed.innerHTML = `<div class="prof-empty-state">No individual anonymous reviews available yet.</div>`;
      return;
    }

    els.profReviewsFeed.innerHTML = reviews.map((r) => {
      const chips = state.questions.map((q) => {
        const ans = r.answers?.[q.id];
        if (ans === undefined || ans === null || String(ans).trim() === "") return "";
        return `
          <div class="review-ans-chip">
            <span>${escapeHtml(q.id)}</span>
            <strong>${escapeHtml(String(ans))}</strong>
          </div>
        `;
      }).join("");

      return `
        <article class="review-item-card">
          <div class="review-item-head">
            <div>
              <div class="review-meta-main">
                Anonymous Review • Roll No: ${escapeHtml(r.rollNo || "-")}
              </div>
              <div class="review-meta-sub">
                ${escapeHtml(r.subject || state.subject)}${r.subjectCode ? ` (${escapeHtml(r.subjectCode)})` : ""} • ${escapeHtml(r.timestamp)}
              </div>
            </div>
            <div class="breakdown-score">
              Avg: ${r.overallAverage ? Number(r.overallAverage).toFixed(2) : "—"} ★
            </div>
          </div>
          <div class="review-answers-grid">${chips}</div>
        </article>
      `;
    }).join("");
  }

  function renderQuestionPreviewList() {
    if (!els.profQuestionPreviewList) return;
    if (state.questions.length === 0) {
      els.profQuestionPreviewList.innerHTML = `<div class="prof-empty-state">No questions loaded from sheet yet.</div>`;
      return;
    }

    const subjHeader = `
      <div class="q-editor-row">
        <strong>Subject:</strong> ${escapeHtml(state.subject || "—")}
        ${state.subjectCode && state.subjectCode !== "—" ? ` • <strong>Code:</strong> ${escapeHtml(state.subjectCode)}` : ""}
      </div>
    `;

    const rows = state.questions.map((q) => {
      const opts = (q.optionsList || []).map((o) => `${o.letter}: ${o.label}`).join(" | ");
      return `
        <div class="q-editor-row">
          <div class="breakdown-q">${escapeHtml(q.id)}: ${escapeHtml(q.question)}</div>
          <div class="prof-hint" style="margin-top: 6px;">Options: ${escapeHtml(opts || "Open Text")}</div>
        </div>
      `;
    }).join("");

    els.profQuestionPreviewList.innerHTML = subjHeader + rows;
  }

  async function saveAndTestScriptUrl() {
    const val = els.profScriptUrlInput ? els.profScriptUrlInput.value.trim() : "";
    if (!val || !val.startsWith("https://script.google.com/")) {
      if (els.profConnectionMsg) {
        els.profConnectionMsg.textContent = "❌ Please enter a valid Google Apps Script /exec URL.";
      }
      return;
    }

    localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, val);
    if (els.profConnectionMsg) {
      els.profConnectionMsg.textContent = "Testing connection to Google Sheet...";
    }

    try {
      const res = await fetch(`${val}?action=getQuestions&t=${Date.now()}`);
      const json = await res.json();
      if (json && json.status === "success" && Array.isArray(json.questions)) {
        if (els.profConnectionMsg) {
          els.profConnectionMsg.textContent = `✅ Connected! Subject: "${json.subject || "—"}" (${json.subjectCode || "No Code"}) • ${json.questions.length} question(s) loaded.`;
        }
        await loadSurveyFromSheet();
        await loadProfessorReviews();
      } else {
        if (els.profConnectionMsg) {
          els.profConnectionMsg.textContent = `⚠️ Script responded with "${json?.message || "Unexpected response"}". Make sure google-apps-script-survey.js is deployed on the sheet.`;
        }
      }
    } catch (err) {
      if (els.profConnectionMsg) {
        els.profConnectionMsg.textContent = "⚠️ Could not reach that Web App URL. Verify deployment is set to 'Anyone'.";
      }
    }
  }

  function exportReviewsCsv() {
    const reviews = getFilteredReviews();
    if (reviews.length === 0) {
      alert("No reviews to export.");
      return;
    }

    const qHeaders = state.questions.map((q) => `${q.id}: ${q.question}`);
    const headers = ["Timestamp", "Roll No", "Subject", "Subject Code", "Anonymous", "Overall Average", ...qHeaders];
    const csvRows = [headers.map(csvEscape).join(",")];

    reviews.forEach((r) => {
      const qCells = state.questions.map((q) => r.answers?.[q.id] ?? "");
      const row = [
        r.timestamp,
        r.rollNo,
        r.subject || state.subject,
        r.subjectCode || state.subjectCode,
        "Yes",
        r.overallAverage || "",
        ...qCells
      ];
      csvRows.push(row.map(csvEscape).join(","));
    });

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `survey_reviews_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* =========================================================
     5. UTILITIES
  ========================================================= */
  function csvEscape(val) {
    const s = String(val ?? "");
    return `"${s.replace(/"/g, '""')}"`;
  }

  function renderStarString(count) {
    const n = Math.max(0, Math.min(5, count));
    return "★".repeat(n) + "☆".repeat(5 - n);
  }

  function showAlert(type, message) {
    if (!els.surveyAlert) return;
    els.surveyAlert.className = `survey-alert alert-${type}`;
    if (els.surveyAlertIcon) {
      els.surveyAlertIcon.textContent = type === "error" ? "❌" : type === "success" ? "✅" : "ℹ️";
    }
    if (els.surveyAlertText) els.surveyAlertText.textContent = message;
    els.surveyAlert.style.display = "flex";
  }

  function hideAlert() {
    if (els.surveyAlert) els.surveyAlert.style.display = "none";
  }

  function escapeHtml(text) {
    const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
    return String(text ?? "").replace(/[&<>"']/g, (m) => map[m]);
  }
})();
