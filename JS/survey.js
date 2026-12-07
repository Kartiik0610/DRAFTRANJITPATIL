/* =========================================================
   DR. RANJIT A. PATIL — STUDENT SURVEY & HIDDEN REVIEW ENGINE
   Google Sheet: 1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg
========================================================= */

(function () {
  "use strict";

  const SURVEY_SPREADSHEET_ID = "1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg";
  const SURVEY_SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SURVEY_SPREADSHEET_ID}/export?format=csv&gid=0`;

  // Paste your deployed Google Apps Script Web App URL here once deployed:
  const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzuWnGvs4MObIiFsUDqTTer3CCLUKh4PLFon9iWycjtuMGsmsEjHGL3KcnoshI0KIHjAw/exec";

  const STORAGE_KEYS = {
    SCRIPT_URL: "dr_patil_survey_script_url_v1",
    LOCAL_REVIEWS: "dr_patil_survey_local_responses_v1",
    QUESTIONS_CACHE: "dr_patil_survey_questions_cache_v1"
  };

  const RATING_LABELS = {
    1: "Needs Improvement",
    2: "Fair",
    3: "Good",
    4: "Very Good",
    5: "Excellent"
  };

  const DEFAULT_QUESTIONS = [
    {
      id: "Q1",
      section: "Teaching Effectiveness",
      question: "How clearly does the professor explain concepts and theoretical principles?",
      type: "rating",
      options: "1=Needs Improvement, 5=Excellent",
      required: true,
      active: true
    },
    {
      id: "Q2",
      section: "Teaching Effectiveness",
      question: "How well does the professor connect theory with real-world engineering & lab applications?",
      type: "rating",
      options: "1=Needs Improvement, 5=Excellent",
      required: true,
      active: true
    },
    {
      id: "Q3",
      section: "Classroom & Organization",
      question: "How well-structured, punctual, and organized are the lectures and course materials?",
      type: "rating",
      options: "1=Needs Improvement, 5=Excellent",
      required: true,
      active: true
    },
    {
      id: "Q4",
      section: "Student Support & Mentorship",
      question: "How approachable is the professor for resolving doubts inside and outside the classroom?",
      type: "rating",
      options: "1=Needs Improvement, 5=Excellent",
      required: true,
      active: true
    },
    {
      id: "Q5",
      section: "Classroom & Organization",
      question: "How effectively does the professor encourage student participation and critical thinking?",
      type: "rating",
      options: "1=Needs Improvement, 5=Excellent",
      required: true,
      active: true
    },
    {
      id: "Q6",
      section: "Assessment & Fairness",
      question: "How fair, transparent, and timely are quizzes, rubrics, and assignment evaluations?",
      type: "rating",
      options: "1=Needs Improvement, 5=Excellent",
      required: true,
      active: true
    },
    {
      id: "Q7",
      section: "Course Pace",
      question: "How was the pace of syllabus coverage throughout the semester?",
      type: "mcq",
      options: "Too Slow, Slightly Slow, Just Right, Slightly Fast, Too Fast",
      required: true,
      active: true
    },
    {
      id: "Q8",
      section: "Overall Experience",
      question: "Overall, how would you rate your learning experience with Dr. Ranjit A. Patil?",
      type: "rating",
      options: "1=Poor, 5=Outstanding",
      required: true,
      active: true
    },
    {
      id: "Q9",
      section: "Overall Experience",
      question: "Would you recommend taking another course or project under Dr. Ranjit A. Patil?",
      type: "yesno",
      options: "Yes, Definitely, Maybe, No",
      required: true,
      active: true
    },
    {
      id: "Q10",
      section: "Open Feedback",
      question: "Share any suggestions, highlights, or feedback to help improve the course experience.",
      type: "text",
      options: "Write your honest feedback...",
      required: false,
      active: true
    }
  ];

  const SECRET_CLICK_TARGET = 5;
  const SECRET_CLICK_WINDOW_MS = 4000;

  const state = {
    allQuestions: [],
    activeQuestions: [],
    answers: {},
    isSubmitting: false,
    reviews: [],
    editorQuestions: [],
    secretClick: {
      questionId: null,
      count: 0,
      timerId: null
    }
  };

  let els = {};

  document.addEventListener("DOMContentLoaded", () => {
    cacheDom();
    bindEvents();
    checkUrlScriptOverride();
    loadSurveyQuestions();
  });

  function cacheDom() {
    els = {
      questionSourceBadge: document.getElementById("questionSourceBadge"),
      progressLabel: document.getElementById("progressLabel"),
      progressPercent: document.getElementById("progressPercent"),
      progressBarFill: document.getElementById("progressBarFill"),
      surveyAlert: document.getElementById("surveyAlert"),
      surveyAlertIcon: document.getElementById("surveyAlertIcon"),
      surveyAlertText: document.getElementById("surveyAlertText"),
      form: document.getElementById("studentSurveyForm"),
      anonymousToggle: document.getElementById("anonymousToggle"),
      identityFieldsRow: document.getElementById("identityFieldsRow"),
      surveyCourse: document.getElementById("surveyCourse"),
      surveySemester: document.getElementById("surveySemester"),
      studentName: document.getElementById("studentName"),
      studentRoll: document.getElementById("studentRoll"),
      studentSap: document.getElementById("studentSap"),
      questionsContainer: document.getElementById("questionsContainer"),
      additionalComments: document.getElementById("additionalComments"),
      btnResetSurvey: document.getElementById("btnResetSurvey"),
      btnSubmitSurvey: document.getElementById("btnSubmitSurvey"),
      receiptCard: document.getElementById("surveyReceiptCard"),
      rcptCourse: document.getElementById("rcptCourse"),
      rcptSemester: document.getElementById("rcptSemester"),
      rcptParticipant: document.getElementById("rcptParticipant"),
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
      profSemFilter: document.getElementById("profSemFilter"),
      profSyncStatus: document.getElementById("profSyncStatus"),
      kpiOverallAvg: document.getElementById("kpiOverallAvg"),
      kpiOverallStars: document.getElementById("kpiOverallStars"),
      kpiTotalResponses: document.getElementById("kpiTotalResponses"),
      kpiAnonBreakdown: document.getElementById("kpiAnonBreakdown"),
      kpiPositivePct: document.getElementById("kpiPositivePct"),
      kpiTopQuestion: document.getElementById("kpiTopQuestion"),
      kpiTopScore: document.getElementById("kpiTopScore"),
      profQuestionBreakdown: document.getElementById("profQuestionBreakdown"),
      profReviewsFeed: document.getElementById("profReviewsFeed"),
      profQuestionEditorList: document.getElementById("profQuestionEditorList"),
      btnAddQuestionRow: document.getElementById("btnAddQuestionRow"),
      btnSaveQuestionsToSheet: document.getElementById("btnSaveQuestionsToSheet"),
      profScriptUrlInput: document.getElementById("profScriptUrlInput"),
      btnSaveScriptUrl: document.getElementById("btnSaveScriptUrl"),
      profConnectionMsg: document.getElementById("profConnectionMsg")
    };
  }

  function bindEvents() {
    if (els.anonymousToggle) {
      els.anonymousToggle.addEventListener("change", () => {
        const isAnon = els.anonymousToggle.checked;
        if (els.identityFieldsRow) {
          els.identityFieldsRow.style.display = isAnon ? "none" : "grid";
        }
      });
    }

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

    // Secret Professor Modal events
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
        await loadSurveyQuestions();
        await loadProfessorReviews();
      });
    }

    if (els.profCourseFilter) {
      els.profCourseFilter.addEventListener("change", renderProfessorAnalytics);
    }
    if (els.profSemFilter) {
      els.profSemFilter.addEventListener("change", renderProfessorAnalytics);
    }
    if (els.btnProfExportCsv) {
      els.btnProfExportCsv.addEventListener("click", exportReviewsCsv);
    }

    if (els.btnAddQuestionRow) {
      els.btnAddQuestionRow.addEventListener("click", addEditorQuestionRow);
    }
    if (els.btnSaveQuestionsToSheet) {
      els.btnSaveQuestionsToSheet.addEventListener("click", saveEditedQuestionsToSheet);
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
     1. LOAD EDITABLE QUESTIONS FROM GOOGLE SHEET (gid=0)
  ========================================================= */
  async function loadSurveyQuestions() {
    let loaded = null;
    let sourceText = "Default Template";

    const scriptUrl = getScriptUrl();
    if (scriptUrl) {
      try {
        const res = await fetch(`${scriptUrl}?action=getQuestions&includeInactive=true&t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === "success" && Array.isArray(json.questions) && json.questions.length > 0) {
            loaded = json.questions;
            sourceText = "Live Google Sheet";
          }
        }
      } catch (err) {
        console.warn("Apps Script question fetch failed, trying CSV fallback:", err);
      }
    }

    if (!loaded) {
      try {
        const csvRes = await fetch(`${SURVEY_SHEET_CSV_URL}&t=${Date.now()}`);
        if (csvRes.ok) {
          const csvText = await csvRes.text();
          // Guard against HTML login page when sheet is private
          if (csvText && !csvText.trim().startsWith("<")) {
            const parsed = parseQuestionsFromCsv(csvText);
            if (parsed.length > 0) {
              loaded = parsed;
              sourceText = "Live Google Sheet";
            }
          }
        }
      } catch (err) {
        console.warn("CSV fallback failed, using cached/default questions:", err);
      }
    }

    if (!loaded) {
      try {
        const cached = JSON.parse(localStorage.getItem(STORAGE_KEYS.QUESTIONS_CACHE) || "null");
        if (Array.isArray(cached) && cached.length > 0) {
          loaded = cached;
          sourceText = "Synced Questions";
        }
      } catch (e) {}
    }

    if (!loaded) {
      loaded = DEFAULT_QUESTIONS.map((q) => ({ ...q }));
      sourceText = `${loaded.length} Survey Questions`;
    } else {
      try {
        localStorage.setItem(STORAGE_KEYS.QUESTIONS_CACHE, JSON.stringify(loaded));
      } catch (e) {}
    }

    state.allQuestions = loaded;
    state.activeQuestions = loaded.filter((q) => q.active !== false);

    if (els.questionSourceBadge) {
      els.questionSourceBadge.textContent = `${sourceText} • ${state.activeQuestions.length} Questions`;
    }

    renderSurveyQuestions();
    updateProgress();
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
        if (currentRow.some((cell) => cell !== "")) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = "";
      } else {
        currentCell += ch;
      }
    }

    if (currentCell !== "" || currentRow.length > 0) {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
      }
    }

    return rows;
  }

  function parseBool(val, defaultVal) {
    if (typeof val === "boolean") return val;
    const s = String(val ?? "").trim().toLowerCase();
    if (!s) return defaultVal;
    if (["false", "no", "0", "off", "inactive"].includes(s)) return false;
    if (["true", "yes", "1", "on", "active"].includes(s)) return true;
    return defaultVal;
  }

  function normalizeQuestionType(rawType, optionsText) {
    const t = String(rawType || "").trim().toLowerCase();
    if (["text", "textarea", "comment", "comments", "open", "paragraph"].includes(t)) return "text";
    if (["yesno", "yes/no", "boolean"].includes(t)) return "yesno";
    if (["mcq", "choice", "select", "radio", "options"].includes(t)) return "mcq";
    if (["rating", "star", "stars", "scale", "1-5"].includes(t)) return "rating";
    if (optionsText && optionsText.includes(",") && !optionsText.includes("=")) return "mcq";
    return "rating";
  }

  function parseQuestionsFromCsv(csvText) {
    const rows = parseCsvRows(csvText);
    if (rows.length === 0) return [];

    const firstRow = rows[0].map((c) => c.toLowerCase());
    let idxId = -1;
    let idxSection = -1;
    let idxQuestion = -1;
    let idxType = -1;
    let idxOptions = -1;
    let idxRequired = -1;
    let idxActive = -1;

    firstRow.forEach((h, idx) => {
      if (["id", "q.id", "qid", "sr", "sr no"].includes(h)) idxId = idx;
      else if (["section", "category", "topic"].includes(h)) idxSection = idx;
      else if (["question", "questions", "prompt", "title", "criteria"].includes(h)) idxQuestion = idx;
      else if (["type", "question type", "input type"].includes(h)) idxType = idx;
      else if (["options", "choices", "scale", "placeholder"].includes(h)) idxOptions = idx;
      else if (["required", "mandatory"].includes(h)) idxRequired = idx;
      else if (["active", "enabled", "show", "status"].includes(h)) idxActive = idx;
    });

    const hasHeader = idxQuestion !== -1 || idxId !== -1 || idxType !== -1;
    if (idxQuestion === -1) {
      idxQuestion = (firstRow.length >= 3 && idxId === 0) ? 2 : 0;
    }

    const start = hasHeader ? 1 : 0;
    const questions = [];

    for (let r = start; r < rows.length; r++) {
      const row = rows[r];
      const qText = String(row[idxQuestion] || "").trim();
      if (!qText) continue;

      const id = idxId !== -1 && row[idxId] ? String(row[idxId]).trim() : `Q${questions.length + 1}`;
      const section = idxSection !== -1 && row[idxSection] ? String(row[idxSection]).trim() : "General Feedback";
      const options = idxOptions !== -1 ? String(row[idxOptions] || "").trim() : "";
      const rawType = idxType !== -1 ? String(row[idxType] || "").trim() : "";
      const type = normalizeQuestionType(rawType, options);
      const required = idxRequired !== -1 ? parseBool(row[idxRequired], true) : type !== "text";
      const active = idxActive !== -1 ? parseBool(row[idxActive], true) : true;

      questions.push({ id, section, question: qText, type, options, required, active });
    }

    return questions;
  }

  /* =========================================================
     2. RENDER SURVEY QUESTIONS & SECRET 5-CLICK TRIGGER
  ========================================================= */
  function renderSurveyQuestions() {
    if (!els.questionsContainer) return;
    els.questionsContainer.innerHTML = "";

    if (state.activeQuestions.length === 0) {
      els.questionsContainer.innerHTML = `
        <div class="survey-card glass">
          <div class="survey-card-inner">
            <p class="section-caption">No active questions found in the survey sheet.</p>
          </div>
        </div>
      `;
      return;
    }

    state.activeQuestions.forEach((q, idx) => {
      const card = document.createElement("section");
      card.className = "survey-card glass question-card";
      card.dataset.questionId = q.id;

      const inner = document.createElement("div");
      inner.className = "survey-card-inner";

      // Trigger area: clicking 5 times on any single question header/prompt opens Professor Review
      const triggerArea = document.createElement("div");
      triggerArea.className = "survey-question-trigger";
      triggerArea.innerHTML = `
        <div class="q-header-row">
          <div class="q-meta-pills">
            <span class="q-number-pill">Question ${idx + 1}</span>
            <span class="q-section-pill">${escapeHtml(q.section || "Feedback")}</span>
          </div>
          ${q.required ? '<span class="q-required-tag">* Required</span>' : '<span class="q-section-pill">Optional</span>'}
        </div>
        <h3 class="q-prompt">${escapeHtml(q.question)}</h3>
      `;

      triggerArea.addEventListener("click", () => handleSecretQuestionClick(q.id));
      inner.appendChild(triggerArea);

      // Interactive Control
      const controlWrap = document.createElement("div");
      controlWrap.className = "q-control-wrap";

      if (q.type === "rating") {
        controlWrap.appendChild(createStarRatingControl(q));
      } else if (q.type === "mcq" || q.type === "yesno") {
        controlWrap.appendChild(createChoiceControl(q));
      } else {
        controlWrap.appendChild(createTextControl(q));
      }

      inner.appendChild(controlWrap);
      card.appendChild(inner);
      els.questionsContainer.appendChild(card);
    });
  }

  function createStarRatingControl(q) {
    const wrap = document.createElement("div");
    wrap.className = "star-rating-wrap";

    const row = document.createElement("div");
    row.className = "star-row";

    const currentVal = Number(state.answers[q.id] || 0);
    const caption = document.createElement("div");
    caption.className = "star-scale-caption";
    caption.innerHTML = `
      <span>1 = Needs Improvement • 5 = Excellent</span>
      <span class="star-selected-label">${currentVal ? `${currentVal}/5 (${RATING_LABELS[currentVal]})` : ""}</span>
    `;

    const selectedLabelEl = caption.querySelector(".star-selected-label");
    const starBtns = [];

    for (let s = 1; s <= 5; s++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `star-btn${currentVal >= s ? " is-selected" : ""}`;
      btn.setAttribute("aria-label", `${s} out of 5 stars`);
      btn.innerHTML = `<span class="star-glyph">★</span><span class="star-num">${s}</span>`;

      btn.addEventListener("mouseenter", () => {
        starBtns.forEach((b, i) => b.classList.toggle("is-hovered", i < s));
      });

      btn.addEventListener("mouseleave", () => {
        starBtns.forEach((b) => b.classList.remove("is-hovered"));
      });

      btn.addEventListener("click", () => {
        state.answers[q.id] = s;
        starBtns.forEach((b, i) => b.classList.toggle("is-selected", i < s));
        selectedLabelEl.textContent = `${s}/5 (${RATING_LABELS[s]})`;
        clearCardError(q.id);
        updateProgress();
      });

      starBtns.push(btn);
      row.appendChild(btn);
    }

    wrap.appendChild(row);
    wrap.appendChild(caption);
    return wrap;
  }

  function createChoiceControl(q) {
    const grid = document.createElement("div");
    grid.className = "choice-grid";

    let opts = (q.options || "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);

    if (opts.length === 0) {
      opts = q.type === "yesno" ? ["Yes", "Maybe", "No"] : ["Strongly Agree", "Agree", "Neutral", "Disagree"];
    }

    const pills = [];
    opts.forEach((optText) => {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `choice-pill${state.answers[q.id] === optText ? " selected" : ""}`;
      pill.innerHTML = `<span class="choice-dot"></span><span>${escapeHtml(optText)}</span>`;

      pill.addEventListener("click", () => {
        state.answers[q.id] = optText;
        pills.forEach((p) => p.classList.remove("selected"));
        pill.classList.add("selected");
        clearCardError(q.id);
        updateProgress();
      });

      pills.push(pill);
      grid.appendChild(pill);
    });

    return grid;
  }

  function createTextControl(q) {
    const textarea = document.createElement("textarea");
    textarea.className = "survey-input survey-textarea";
    textarea.rows = 3;
    textarea.placeholder = q.options || "Write your feedback here...";
    textarea.value = state.answers[q.id] || "";

    textarea.addEventListener("input", () => {
      state.answers[q.id] = textarea.value;
      clearCardError(q.id);
      updateProgress();
    });

    return textarea;
  }

  function handleSecretQuestionClick(questionId) {
    const sc = state.secretClick;
    if (sc.timerId) {
      clearTimeout(sc.timerId);
    }

    if (sc.questionId === questionId) {
      sc.count += 1;
    } else {
      sc.questionId = questionId;
      sc.count = 1;
    }

    if (sc.count >= 2 && window.getSelection) {
      try {
        window.getSelection().removeAllRanges();
      } catch (e) {}
    }

    if (sc.count >= SECRET_CLICK_TARGET) {
      sc.questionId = null;
      sc.count = 0;
      sc.timerId = null;
      openProfessorDashboard();
      return;
    }

    sc.timerId = setTimeout(() => {
      sc.questionId = null;
      sc.count = 0;
      sc.timerId = null;
    }, SECRET_CLICK_WINDOW_MS);
  }

  /* =========================================================
     3. PROGRESS & FORM SUBMISSION
  ========================================================= */
  function updateProgress() {
    const requiredQuestions = state.activeQuestions.filter((q) => q.required);
    const total = requiredQuestions.length;
    const answered = requiredQuestions.filter((q) => {
      const val = state.answers[q.id];
      return val !== undefined && val !== null && String(val).trim() !== "";
    }).length;

    const pct = total > 0 ? Math.round((answered / total) * 100) : 100;

    if (els.progressLabel) {
      els.progressLabel.textContent = `${answered} of ${total} required answered`;
    }
    if (els.progressPercent) {
      els.progressPercent.textContent = `${pct}%`;
    }
    if (els.progressBarFill) {
      els.progressBarFill.style.width = `${pct}%`;
    }
  }

  function clearCardError(questionId) {
    const card = els.questionsContainer?.querySelector(`[data-question-id="${CSS.escape(questionId)}"]`);
    if (card) card.classList.remove("has-error");
  }

  async function handleSurveySubmit(e) {
    e.preventDefault();
    if (state.isSubmitting) return;

    hideAlert();

    const course = els.surveyCourse ? els.surveyCourse.value.trim() : "";
    const semester = els.surveySemester ? els.surveySemester.value.trim() : "";

    if (!course) {
      showAlert("error", "Please select your Course / Subject before submitting.");
      els.surveyCourse?.focus();
      return;
    }
    if (!semester) {
      showAlert("error", "Please select your Semester before submitting.");
      els.surveySemester?.focus();
      return;
    }

    let firstMissingEl = null;
    state.activeQuestions.forEach((q) => {
      const val = state.answers[q.id];
      const missing = q.required && (val === undefined || val === null || String(val).trim() === "");
      const card = els.questionsContainer?.querySelector(`[data-question-id="${CSS.escape(q.id)}"]`);
      if (card) {
        card.classList.toggle("has-error", missing);
        if (missing && !firstMissingEl) firstMissingEl = card;
      }
    });

    if (firstMissingEl) {
      showAlert("error", "Please answer all required questions highlighted in red.");
      firstMissingEl.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const isAnonymous = els.anonymousToggle ? els.anonymousToggle.checked : true;
    const studentName = isAnonymous ? "Anonymous" : (els.studentName?.value.trim() || "Anonymous");
    const rollNo = isAnonymous ? "-" : (els.studentRoll?.value.trim() || "-");
    const sapId = isAnonymous ? "-" : (els.studentSap?.value.trim() || "-");
    const additionalComments = els.additionalComments ? els.additionalComments.value.trim() : "";

    const ratingVals = state.activeQuestions
      .filter((q) => q.type === "rating")
      .map((q) => Number(state.answers[q.id]))
      .filter((n) => !isNaN(n) && n >= 1 && n <= 5);

    const overallAverage = ratingVals.length > 0
      ? Number((ratingVals.reduce((a, b) => a + b, 0) / ratingVals.length).toFixed(2))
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
      course,
      semester,
      isAnonymous,
      studentName,
      rollNo,
      sapId,
      overallAverage,
      additionalComments,
      answers: { ...state.answers }
    };

    state.isSubmitting = true;
    setSubmitLoading(true);

    let syncStatus = "Saved Locally (Connect Apps Script for Cloud Sync)";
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

    if (els.rcptCourse) els.rcptCourse.textContent = course;
    if (els.rcptSemester) els.rcptSemester.textContent = `Semester ${semester}`;
    if (els.rcptParticipant) {
      els.rcptParticipant.textContent = isAnonymous ? "Anonymous" : `${studentName}${rollNo !== "-" ? ` (${rollNo})` : ""}`;
    }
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
    if (label) label.textContent = loading ? "Submitting Feedback..." : "Submit Survey Feedback";
    if (spinner) spinner.style.display = loading ? "inline-block" : "none";
  }

  function resetForm() {
    state.answers = {};
    if (els.form) els.form.reset();
    if (els.anonymousToggle) els.anonymousToggle.checked = true;
    if (els.identityFieldsRow) els.identityFieldsRow.style.display = "none";
    hideAlert();
    renderSurveyQuestions();
    updateProgress();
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
     4. HIDDEN PROFESSOR REVIEW & ANALYTICS MODAL
  ========================================================= */
  async function openProfessorDashboard() {
    if (!els.profModal) return;
    els.profModal.style.display = "flex";
    els.profModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (els.profScriptUrlInput) {
      els.profScriptUrlInput.value = getScriptUrl();
    }

    renderQuestionEditor();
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
              state.allQuestions = json.questions;
              state.activeQuestions = json.questions.filter((q) => q.active !== false);
              renderQuestionEditor();
            }
            syncText = `Live Sheet Synced (${sheetReviews.length} rows)`;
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
    const courses = [...new Set(state.reviews.map((r) => r.course).filter(Boolean))];
    const sems = [...new Set(state.reviews.map((r) => r.semester).filter(Boolean))];

    if (els.profCourseFilter) {
      const prev = els.profCourseFilter.value;
      els.profCourseFilter.innerHTML = `<option value="ALL">All Courses (${state.reviews.length})</option>` +
        courses.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
      if (courses.includes(prev)) els.profCourseFilter.value = prev;
    }

    if (els.profSemFilter) {
      const prev = els.profSemFilter.value;
      els.profSemFilter.innerHTML = `<option value="ALL">All Semesters</option>` +
        sems.map((s) => `<option value="${escapeHtml(s)}">Semester ${escapeHtml(s)}</option>`).join("");
      if (sems.includes(prev)) els.profSemFilter.value = prev;
    }
  }

  function getFilteredReviews() {
    const cFilter = els.profCourseFilter ? els.profCourseFilter.value : "ALL";
    const sFilter = els.profSemFilter ? els.profSemFilter.value : "ALL";
    return state.reviews.filter((r) => {
      if (cFilter !== "ALL" && r.course !== cFilter) return false;
      if (sFilter !== "ALL" && r.semester !== sFilter) return false;
      return true;
    });
  }

  function renderProfessorAnalytics() {
    const reviews = getFilteredReviews();
    const total = reviews.length;
    const anonCount = reviews.filter((r) => r.isAnonymous).length;

    const ratingQuestions = state.allQuestions.filter((q) => q.type === "rating");
    let allStarValues = [];
    let positiveCount = 0;

    const questionStats = state.allQuestions.map((q) => {
      if (q.type === "rating") {
        const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        const vals = [];
        reviews.forEach((r) => {
          const v = Number(r.answers?.[q.id]);
          if (!isNaN(v) && v >= 1 && v <= 5) {
            counts[v]++;
            vals.push(v);
            allStarValues.push(v);
            if (v >= 4) positiveCount++;
          }
        });
        const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        return { q, avg, count: vals.length, counts };
      }

      if (q.type === "mcq" || q.type === "yesno") {
        const optCounts = {};
        let answered = 0;
        reviews.forEach((r) => {
          const v = String(r.answers?.[q.id] || "").trim();
          if (v) {
            optCounts[v] = (optCounts[v] || 0) + 1;
            answered++;
          }
        });
        return { q, count: answered, optCounts };
      }

      const texts = reviews
        .map((r) => ({ text: String(r.answers?.[q.id] || "").trim(), by: r.studentName || "Anonymous", course: r.course }))
        .filter((item) => item.text);
      return { q, count: texts.length, texts };
    });

    const overallAvg = allStarValues.length > 0
      ? (allStarValues.reduce((a, b) => a + b, 0) / allStarValues.length).toFixed(2)
      : "—";
    const positivePct = allStarValues.length > 0
      ? `${Math.round((positiveCount / allStarValues.length) * 100)}%`
      : "—";

    const ratedStats = questionStats.filter((st) => st.q.type === "rating" && st.count > 0);
    ratedStats.sort((a, b) => b.avg - a.avg);
    const topStat = ratedStats[0] || null;

    if (els.kpiOverallAvg) els.kpiOverallAvg.textContent = overallAvg === "—" ? "—" : `${overallAvg} / 5`;
    if (els.kpiOverallStars) {
      els.kpiOverallStars.textContent = overallAvg === "—"
        ? "No ratings yet"
        : renderStarString(Math.round(Number(overallAvg)));
    }
    if (els.kpiTotalResponses) els.kpiTotalResponses.textContent = String(total);
    if (els.kpiAnonBreakdown) els.kpiAnonBreakdown.textContent = `${anonCount} anonymous • ${total - anonCount} named`;
    if (els.kpiPositivePct) els.kpiPositivePct.textContent = positivePct;
    if (els.kpiTopQuestion) {
      els.kpiTopQuestion.textContent = topStat ? topStat.q.section || topStat.q.id : "—";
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
          No student reviews recorded yet for this filter. Once students submit the survey, your rating breakdown will appear here.
        </div>
      `;
      return;
    }

    els.profQuestionBreakdown.innerHTML = questionStats.map((st) => {
      const { q } = st;
      if (q.type === "rating") {
        const bars = [5, 4, 3, 2, 1].map((star) => {
          const c = st.counts[star] || 0;
          const pct = st.count > 0 ? Math.round((c / st.count) * 100) : 0;
          return `
            <div class="dist-row">
              <span>${star} ★</span>
              <div class="dist-track"><div class="dist-fill" style="width:${pct}%"></div></div>
              <span>${c} (${pct}%)</span>
            </div>
          `;
        }).join("");

        return `
          <div class="breakdown-card">
            <div class="breakdown-top">
              <div class="breakdown-q">${escapeHtml(q.id)}: ${escapeHtml(q.question)}</div>
              <div class="breakdown-score">${st.count > 0 ? st.avg.toFixed(2) : "—"} ★</div>
            </div>
            <div class="dist-rows">${bars}</div>
          </div>
        `;
      }

      if (q.type === "mcq" || q.type === "yesno") {
        const entries = Object.entries(st.optCounts);
        const bars = entries.length > 0
          ? entries.map(([opt, c]) => {
              const pct = st.count > 0 ? Math.round((c / st.count) * 100) : 0;
              return `
                <div class="dist-row">
                  <span>${escapeHtml(opt)}</span>
                  <div class="dist-track"><div class="dist-fill" style="width:${pct}%"></div></div>
                  <span>${c} (${pct}%)</span>
                </div>
              `;
            }).join("")
          : `<div class="prof-hint">No responses yet.</div>`;

        return `
          <div class="breakdown-card">
            <div class="breakdown-top">
              <div class="breakdown-q">${escapeHtml(q.id)}: ${escapeHtml(q.question)}</div>
              <div class="breakdown-score">${st.count} replies</div>
            </div>
            <div class="dist-rows">${bars}</div>
          </div>
        `;
      }

      const commentsHtml = st.texts.length > 0
        ? st.texts.map((t) => `<div class="review-comment-box">“${escapeHtml(t.text)}” <span class="review-meta-sub">— ${escapeHtml(t.by)}</span></div>`).join("")
        : `<div class="prof-hint">No written comments yet.</div>`;

      return `
        <div class="breakdown-card">
          <div class="breakdown-top">
            <div class="breakdown-q">${escapeHtml(q.id)}: ${escapeHtml(q.question)}</div>
            <div class="breakdown-score">${st.count} comments</div>
          </div>
          ${commentsHtml}
        </div>
      `;
    }).join("");
  }

  function renderReviewsFeed(reviews) {
    if (!els.profReviewsFeed) return;
    if (reviews.length === 0) {
      els.profReviewsFeed.innerHTML = `<div class="prof-empty-state">No individual student reviews available yet.</div>`;
      return;
    }

    els.profReviewsFeed.innerHTML = reviews.map((r) => {
      const chips = state.allQuestions.map((q) => {
        const ans = r.answers?.[q.id];
        if (ans === undefined || ans === null || String(ans).trim() === "") return "";
        const display = q.type === "rating" ? `${ans} / 5 ★` : String(ans);
        return `
          <div class="review-ans-chip">
            <span>${escapeHtml(q.id)} • ${escapeHtml(q.section)}</span>
            <strong>${escapeHtml(display)}</strong>
          </div>
        `;
      }).join("");

      const commentBlock = r.additionalComments
        ? `<div class="review-comment-box"><strong>Additional Remarks:</strong> ${escapeHtml(r.additionalComments)}</div>`
        : "";

      return `
        <article class="review-item-card">
          <div class="review-item-head">
            <div>
              <div class="review-meta-main">
                ${escapeHtml(r.studentName || "Anonymous")}
                ${r.rollNo && r.rollNo !== "-" ? `• Roll ${escapeHtml(r.rollNo)}` : ""}
              </div>
              <div class="review-meta-sub">
                ${escapeHtml(r.course)} • Sem ${escapeHtml(r.semester)} • ${escapeHtml(r.timestamp)}
              </div>
            </div>
            <div class="breakdown-score">
              Avg: ${r.overallAverage ? Number(r.overallAverage).toFixed(2) : "—"} ★
            </div>
          </div>
          <div class="review-answers-grid">${chips}</div>
          ${commentBlock}
        </article>
      `;
    }).join("");
  }

  /* =========================================================
     5. SHEET QUESTION EDITOR (SYNCED TO gid=0)
  ========================================================= */
  function renderQuestionEditor() {
    if (!els.profQuestionEditorList) return;
    state.editorQuestions = state.allQuestions.map((q) => ({ ...q }));
    drawEditorRows();
  }

  function drawEditorRows() {
    if (!els.profQuestionEditorList) return;
    els.profQuestionEditorList.innerHTML = state.editorQuestions.map((q, idx) => `
      <div class="q-editor-row" data-editor-idx="${idx}">
        <div class="q-editor-grid">
          <input type="text" class="survey-input ed-id" value="${escapeHtml(q.id)}" placeholder="Q1" aria-label="ID" />
          <input type="text" class="survey-input ed-section" value="${escapeHtml(q.section)}" placeholder="Section" aria-label="Section" />
          <input type="text" class="survey-input ed-question" value="${escapeHtml(q.question)}" placeholder="Question text" aria-label="Question" />
          <select class="survey-input ed-type" aria-label="Type">
            <option value="rating" ${q.type === "rating" ? "selected" : ""}>Rating (1-5)</option>
            <option value="mcq" ${q.type === "mcq" ? "selected" : ""}>MCQ</option>
            <option value="yesno" ${q.type === "yesno" ? "selected" : ""}>Yes / No</option>
            <option value="text" ${q.type === "text" ? "selected" : ""}>Text</option>
          </select>
          <input type="text" class="survey-input ed-options" value="${escapeHtml(q.options || "")}" placeholder="Options / hint" aria-label="Options" />
          <label class="prof-hint"><input type="checkbox" class="ed-req" ${q.required !== false ? "checked" : ""} /> Req</label>
          <label class="prof-hint"><input type="checkbox" class="ed-act" ${q.active !== false ? "checked" : ""} /> Active</label>
          <button type="button" class="prof-btn prof-btn-close ed-del" data-del-idx="${idx}" title="Remove question">✕</button>
        </div>
      </div>
    `).join("");

    els.profQuestionEditorList.querySelectorAll(".ed-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        collectEditorRows();
        const delIdx = Number(btn.getAttribute("data-del-idx"));
        state.editorQuestions.splice(delIdx, 1);
        drawEditorRows();
      });
    });
  }

  function collectEditorRows() {
    if (!els.profQuestionEditorList) return;
    const rows = els.profQuestionEditorList.querySelectorAll(".q-editor-row");
    const updated = [];
    rows.forEach((row, idx) => {
      const qText = row.querySelector(".ed-question")?.value.trim() || "";
      if (!qText) return;
      updated.push({
        id: row.querySelector(".ed-id")?.value.trim() || `Q${idx + 1}`,
        section: row.querySelector(".ed-section")?.value.trim() || "General Feedback",
        question: qText,
        type: row.querySelector(".ed-type")?.value || "rating",
        options: row.querySelector(".ed-options")?.value.trim() || "",
        required: Boolean(row.querySelector(".ed-req")?.checked),
        active: Boolean(row.querySelector(".ed-act")?.checked)
      });
    });
    state.editorQuestions = updated;
  }

  function addEditorQuestionRow() {
    collectEditorRows();
    const nextNum = state.editorQuestions.length + 1;
    state.editorQuestions.push({
      id: `Q${nextNum}`,
      section: "General Feedback",
      question: "",
      type: "rating",
      options: "1=Needs Improvement, 5=Excellent",
      required: true,
      active: true
    });
    drawEditorRows();
  }

  async function saveEditedQuestionsToSheet() {
    collectEditorRows();
    if (state.editorQuestions.length === 0) {
      alert("Add at least one question before saving.");
      return;
    }

    const scriptUrl = getScriptUrl();
    state.allQuestions = state.editorQuestions.map((q) => ({ ...q }));
    state.activeQuestions = state.allQuestions.filter((q) => q.active !== false);
    try {
      localStorage.setItem(STORAGE_KEYS.QUESTIONS_CACHE, JSON.stringify(state.allQuestions));
    } catch (e) {}

    renderSurveyQuestions();
    updateProgress();

    if (!scriptUrl) {
      alert("Questions updated locally! Connect your Google Apps Script Web App URL in the 'Sheet Connection' tab to push question edits straight to gid=0.");
      return;
    }

    els.btnSaveQuestionsToSheet.disabled = true;
    els.btnSaveQuestionsToSheet.textContent = "Saving...";

    try {
      await fetch(scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "saveQuestions",
          questions: state.allQuestions
        })
      });
      await loadSurveyQuestions();
      alert("Questions saved to Google Sheet (gid=0)!");
    } catch (err) {
      console.warn("Save questions error:", err);
      alert("Could not reach Apps Script Web App. Check the Sheet Connection tab.");
    } finally {
      els.btnSaveQuestionsToSheet.disabled = false;
      els.btnSaveQuestionsToSheet.textContent = "Save Questions to Sheet";
    }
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
      if (json && json.status === "success") {
        if (els.profConnectionMsg) {
          els.profConnectionMsg.textContent = `✅ Connected to "${json.spreadsheetTitle || "Google Sheet"}" (${(json.questions || []).length} active questions loaded).`;
        }
        await loadSurveyQuestions();
        await loadProfessorReviews();
      } else {
        if (els.profConnectionMsg) {
          els.profConnectionMsg.textContent = `⚠️ Script responded with: ${json?.message || "Unexpected response"}`;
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

    const qHeaders = state.allQuestions.map((q) => `${q.id}: ${q.question}`);
    const headers = ["Timestamp", "Course", "Semester", "Student Name", "Roll No", "SAP ID", "Anonymous", "Overall Average", ...qHeaders, "Additional Comments"];
    const csvRows = [headers.map(csvEscape).join(",")];

    reviews.forEach((r) => {
      const qCells = state.allQuestions.map((q) => r.answers?.[q.id] ?? "");
      const row = [
        r.timestamp,
        r.course,
        r.semester,
        r.studentName,
        r.rollNo,
        r.sapId,
        r.isAnonymous ? "Yes" : "No",
        r.overallAverage || "",
        ...qCells,
        r.additionalComments || ""
      ];
      csvRows.push(row.map(csvEscape).join(","));
    });

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dr_ranjit_patil_survey_reviews_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* =========================================================
     6. UTILITIES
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
