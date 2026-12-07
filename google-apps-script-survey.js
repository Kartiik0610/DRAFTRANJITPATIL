/**
 * ===================================================================
 * DR. RANJIT A. PATIL — FACULTY FEEDBACK & STUDENT SURVEY SYSTEM
 * SVKM's Dwarkadas J. Sanghvi College of Engineering (DJSCE)
 *
 * Connected Google Spreadsheet:
 * https://docs.google.com/spreadsheets/d/1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg/edit?gid=0#gid=0
 *
 * Tabs:
 * 1. "Questions" (gid=0 / First Tab) -> Editable survey questions
 * 2. "Responses"                    -> Collected student survey ratings & comments
 *
 * Setup:
 * 1. Open the Google Sheet above -> Extensions -> Apps Script
 * 2. Paste this entire file into Code.gs and Save
 * 3. Reload the Google Sheet -> click "Faculty Survey" -> "Setup Survey Tabs"
 * 4. Click Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL into JS/survey.js (SURVEY_APPS_SCRIPT_URL)
 * ===================================================================
 */

var SPREADSHEET_ID = "1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg";
var TAB_QUESTIONS = "Questions";
var TAB_RESPONSES = "Responses";

var DEFAULT_SURVEY_QUESTIONS = [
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

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("📋 Faculty Survey")
    .addItem("⚡ 1. Setup Questions & Responses Tabs", "setupSurveySheets")
    .addItem("🔄 2. Sync Response Headers to Questions", "syncResponseHeadersMenu")
    .addToUi();
}

function getSpreadsheet_() {
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {}
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function getQuestionsSheet_(ss) {
  var sheets = ss.getSheets();
  // Prefer gid=0 (first sheet) so the user's linked tab always works
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === 0) {
      return sheets[i];
    }
  }
  for (var j = 0; j < sheets.length; j++) {
    var n = sheets[j].getName().trim().toLowerCase();
    if (n === "questions" || n === "survey questions" || n === "survey") {
      return sheets[j];
    }
  }
  return sheets[0];
}

function getResponsesSheet_(ss) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var n = sheets[i].getName().trim().toLowerCase();
    if (n === "responses" || n === "survey responses" || n === "reviews") {
      return sheets[i];
    }
  }
  var created = ss.insertSheet(TAB_RESPONSES);
  created.setTabColor("#E67E22");
  return created;
}

function setupSurveySheets() {
  var ss = getSpreadsheet_();
  var qSheet = getQuestionsSheet_(ss);
  var existingRows = qSheet.getLastRow();

  if (existingRows <= 1) {
    qSheet.clear();
    if (qSheet.getName() !== TAB_QUESTIONS) {
      try {
        qSheet.setName(TAB_QUESTIONS);
      } catch (e) {}
    }
    qSheet.setTabColor("#1D4ED8");

    var qHeaders = ["ID", "Section", "Question", "Type", "Options", "Required", "Active"];
    var rows = [qHeaders];
    for (var i = 0; i < DEFAULT_SURVEY_QUESTIONS.length; i++) {
      var q = DEFAULT_SURVEY_QUESTIONS[i];
      rows.push([
        q.id,
        q.section,
        q.question,
        q.type,
        q.options,
        q.required ? "TRUE" : "FALSE",
        q.active ? "TRUE" : "FALSE"
      ]);
    }

    qSheet.getRange(1, 1, rows.length, qHeaders.length).setValues(rows);
    qSheet.getRange(1, 1, 1, qHeaders.length)
      .setBackground("#1E293B")
      .setFontColor("#FFFFFF")
      .setFontWeight("bold")
      .setHorizontalAlignment("center");
    qSheet.setFrozenRows(1);
    qSheet.setColumnWidth(1, 70);
    qSheet.setColumnWidth(2, 190);
    qSheet.setColumnWidth(3, 460);
    qSheet.setColumnWidth(4, 100);
    qSheet.setColumnWidth(5, 280);
    qSheet.setColumnWidth(6, 90);
    qSheet.setColumnWidth(7, 90);
  }

  var rSheet = getResponsesSheet_(ss);
  syncResponseHeaders_(ss, qSheet, rSheet);

  return {
    status: "success",
    message: "Survey Questions (gid=0) and Responses tabs are ready."
  };
}

function syncResponseHeadersMenu() {
  var ss = getSpreadsheet_();
  var qSheet = getQuestionsSheet_(ss);
  var rSheet = getResponsesSheet_(ss);
  syncResponseHeaders_(ss, qSheet, rSheet);
}

function parseBool_(val, defaultVal) {
  if (val === true || val === false) return val;
  var s = String(val === null || val === undefined ? "" : val).trim().toLowerCase();
  if (!s) return defaultVal;
  if (s === "false" || s === "no" || s === "0" || s === "off" || s === "inactive") return false;
  if (s === "true" || s === "yes" || s === "1" || s === "on" || s === "active") return true;
  return defaultVal;
}

function normalizeQuestionType_(rawType, optionsText) {
  var t = String(rawType || "").trim().toLowerCase();
  if (t === "text" || t === "textarea" || t === "comment" || t === "comments" || t === "open" || t === "paragraph") {
    return "text";
  }
  if (t === "yesno" || t === "yes/no" || t === "boolean") {
    return "yesno";
  }
  if (t === "mcq" || t === "choice" || t === "select" || t === "radio" || t === "options") {
    return "mcq";
  }
  if (t === "rating" || t === "star" || t === "stars" || t === "scale" || t === "1-5") {
    return "rating";
  }
  if (optionsText && optionsText.indexOf(",") !== -1 && optionsText.indexOf("=") === -1) {
    return "mcq";
  }
  return "rating";
}

function readQuestions_(ss, includeInactive) {
  var qSheet = getQuestionsSheet_(ss);
  var values = qSheet.getDataRange().getDisplayValues();
  if (!values || values.length === 0) {
    return DEFAULT_SURVEY_QUESTIONS.slice();
  }

  var firstRow = values[0].map(function (c) {
    return String(c || "").trim().toLowerCase();
  });

  var idxId = -1;
  var idxSection = -1;
  var idxQuestion = -1;
  var idxType = -1;
  var idxOptions = -1;
  var idxRequired = -1;
  var idxActive = -1;

  for (var c = 0; c < firstRow.length; c++) {
    var h = firstRow[c];
    if (h === "id" || h === "q.id" || h === "qid" || h === "sr" || h === "sr no") idxId = c;
    else if (h === "section" || h === "category" || h === "topic") idxSection = c;
    else if (h === "question" || h === "questions" || h === "prompt" || h === "title" || h === "criteria") idxQuestion = c;
    else if (h === "type" || h === "question type" || h === "input type") idxType = c;
    else if (h === "options" || h === "choices" || h === "scale" || h === "placeholder") idxOptions = c;
    else if (h === "required" || h === "mandatory") idxRequired = c;
    else if (h === "active" || h === "enabled" || h === "show" || h === "status") idxActive = c;
  }

  var hasHeaderRow = idxQuestion !== -1 || idxId !== -1 || idxType !== -1;
  if (idxQuestion === -1) {
    // Fallback if user simply wrote questions in column A or column B
    idxQuestion = (firstRow.length >= 3 && idxId === 0) ? 2 : 0;
  }

  var startRow = hasHeaderRow ? 1 : 0;
  var list = [];

  for (var r = startRow; r < values.length; r++) {
    var row = values[r];
    var qText = String(row[idxQuestion] || "").trim();
    if (!qText) continue;

    var qId = idxId !== -1 ? String(row[idxId] || "").trim() : "";
    if (!qId) qId = "Q" + (list.length + 1);

    var section = idxSection !== -1 ? String(row[idxSection] || "").trim() : "General Feedback";
    if (!section) section = "General Feedback";

    var optionsText = idxOptions !== -1 ? String(row[idxOptions] || "").trim() : "";
    var rawType = idxType !== -1 ? String(row[idxType] || "").trim() : "";
    var qType = normalizeQuestionType_(rawType, optionsText);

    var required = idxRequired !== -1 ? parseBool_(row[idxRequired], true) : (qType !== "text");
    var active = idxActive !== -1 ? parseBool_(row[idxActive], true) : true;

    if (!includeInactive && !active) continue;

    list.push({
      id: qId,
      section: section,
      question: qText,
      type: qType,
      options: optionsText,
      required: required,
      active: active
    });
  }

  return list.length > 0 ? list : DEFAULT_SURVEY_QUESTIONS.slice();
}

function buildQuestionHeader_(q) {
  return q.id + ": " + q.question;
}

function syncResponseHeaders_(ss, qSheet, rSheet) {
  var questions = readQuestions_(ss, true);
  var baseHeaders = [
    "Timestamp",
    "Course",
    "Semester",
    "Student Name",
    "Roll No",
    "SAP ID",
    "Anonymous",
    "Overall Average"
  ];

  var lastCol = rSheet.getLastColumn();
  var lastRow = rSheet.getLastRow();

  if (lastRow === 0 || lastCol === 0) {
    var initialHeaders = baseHeaders.slice();
    for (var i = 0; i < questions.length; i++) {
      initialHeaders.push(buildQuestionHeader_(questions[i]));
    }
    initialHeaders.push("Additional Comments");
    rSheet.getRange(1, 1, 1, initialHeaders.length).setValues([initialHeaders]);
    rSheet.getRange(1, 1, 1, initialHeaders.length)
      .setBackground("#7C2D12")
      .setFontColor("#FFFFFF")
      .setFontWeight("bold")
      .setHorizontalAlignment("center");
    rSheet.setFrozenRows(1);
    return initialHeaders;
  }

  var existingHeaders = rSheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var updatedHeaders = existingHeaders.slice();
  var added = false;

  for (var b = 0; b < baseHeaders.length; b++) {
    if (updatedHeaders.indexOf(baseHeaders[b]) === -1) {
      updatedHeaders.push(baseHeaders[b]);
      added = true;
    }
  }

  for (var qIdx = 0; qIdx < questions.length; qIdx++) {
    var q = questions[qIdx];
    var matched = findQuestionColIndex_(updatedHeaders, q);
    if (matched === -1) {
      updatedHeaders.push(buildQuestionHeader_(q));
      added = true;
    }
  }

  if (updatedHeaders.indexOf("Additional Comments") === -1) {
    updatedHeaders.push("Additional Comments");
    added = true;
  }

  if (added) {
    rSheet.getRange(1, 1, 1, updatedHeaders.length).setValues([updatedHeaders]);
    rSheet.getRange(1, 1, 1, updatedHeaders.length)
      .setBackground("#7C2D12")
      .setFontColor("#FFFFFF")
      .setFontWeight("bold")
      .setHorizontalAlignment("center");
  }

  return updatedHeaders;
}

function findQuestionColIndex_(headers, q) {
  var targetExact = buildQuestionHeader_(q).toLowerCase();
  var idPrefix = (q.id + ":").toLowerCase();
  var qTextLower = q.question.toLowerCase();

  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i] || "").trim().toLowerCase();
    if (!h) continue;
    if (h === targetExact || h === qTextLower || h.indexOf(idPrefix) === 0) {
      return i;
    }
  }
  return -1;
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || "getQuestions").trim();
    var ss = getSpreadsheet_();

    if (action === "getQuestions") {
      var includeInactive = parseBool_(params.includeInactive, false);
      var questions = readQuestions_(ss, includeInactive);
      return createJsonResponse_({
        status: "success",
        spreadsheetTitle: ss.getName(),
        questionsTab: getQuestionsSheet_(ss).getName(),
        questions: questions
      });
    }

    if (action === "getReviews") {
      return createJsonResponse_(buildReviewsPayload_(ss));
    }

    if (action === "submitSurvey") {
      var payload = params.payload ? JSON.parse(params.payload) : params;
      return createJsonResponse_(saveSurveySubmission_(ss, payload));
    }

    return createJsonResponse_({
      status: "ok",
      message: "Faculty Survey Apps Script is active."
    });
  } catch (err) {
    return createJsonResponse_({
      status: "error",
      message: err.toString()
    });
  }
}

function doPost(e) {
  try {
    var ss = getSpreadsheet_();
    var bodyText = (e && e.postData && e.postData.contents) ? e.postData.contents : "";
    var payload = bodyText ? JSON.parse(bodyText) : ((e && e.parameter) ? e.parameter : {});
    var action = String(payload.action || "submitSurvey").trim();

    if (action === "saveQuestions") {
      return createJsonResponse_(saveQuestionsToSheet_(ss, payload.questions || []));
    }

    if (action === "getReviews") {
      return createJsonResponse_(buildReviewsPayload_(ss));
    }

    return createJsonResponse_(saveSurveySubmission_(ss, payload));
  } catch (err) {
    return createJsonResponse_({
      status: "error",
      message: err.toString()
    });
  }
}

function saveSurveySubmission_(ss, payload) {
  var qSheet = getQuestionsSheet_(ss);
  var rSheet = getResponsesSheet_(ss);
  var questions = readQuestions_(ss, true);
  var headers = syncResponseHeaders_(ss, qSheet, rSheet);

  var answers = payload.answers || {};
  var timestamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "dd/MM/yyyy HH:mm:ss");
  var isAnon = parseBool_(payload.isAnonymous, false);

  // Compute average across numeric rating answers
  var ratingSum = 0;
  var ratingCount = 0;
  for (var i = 0; i < questions.length; i++) {
    var q = questions[i];
    if (q.type === "rating") {
      var val = Number(answers[q.id]);
      if (!isNaN(val) && val >= 1 && val <= 5) {
        ratingSum += val;
        ratingCount++;
      }
    }
  }
  var overallAvg = ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : "";

  var row = new Array(headers.length);
  for (var c = 0; c < headers.length; c++) {
    row[c] = "";
  }

  setCellByHeader_(headers, row, "Timestamp", timestamp);
  setCellByHeader_(headers, row, "Course", String(payload.course || "General"));
  setCellByHeader_(headers, row, "Semester", String(payload.semester || "-"));
  setCellByHeader_(headers, row, "Student Name", isAnon ? "Anonymous" : (String(payload.studentName || "").trim() || "Anonymous"));
  setCellByHeader_(headers, row, "Roll No", isAnon ? "-" : (String(payload.rollNo || "").trim() || "-"));
  setCellByHeader_(headers, row, "SAP ID", isAnon ? "-" : (String(payload.sapId || "").trim() || "-"));
  setCellByHeader_(headers, row, "Anonymous", isAnon ? "Yes" : "No");
  setCellByHeader_(headers, row, "Overall Average", overallAvg);
  setCellByHeader_(headers, row, "Additional Comments", String(payload.additionalComments || "").trim());

  for (var qIdx = 0; qIdx < questions.length; qIdx++) {
    var questionObj = questions[qIdx];
    var colIdx = findQuestionColIndex_(headers, questionObj);
    if (colIdx !== -1) {
      var ans = answers[questionObj.id];
      row[colIdx] = (ans === undefined || ans === null) ? "" : String(ans);
    }
  }

  rSheet.appendRow(row);

  return {
    status: "success",
    message: "Survey response recorded in Google Sheet.",
    timestamp: timestamp,
    overallAverage: overallAvg
  };
}

function saveQuestionsToSheet_(ss, questions) {
  if (!questions || !questions.length) {
    return { status: "error", message: "No questions provided." };
  }
  var qSheet = getQuestionsSheet_(ss);
  var headers = ["ID", "Section", "Question", "Type", "Options", "Required", "Active"];
  var rows = [headers];

  for (var i = 0; i < questions.length; i++) {
    var q = questions[i];
    rows.push([
      String(q.id || ("Q" + (i + 1))).trim(),
      String(q.section || "General Feedback").trim(),
      String(q.question || "").trim(),
      normalizeQuestionType_(q.type, q.options),
      String(q.options || "").trim(),
      q.required === false ? "FALSE" : "TRUE",
      q.active === false ? "FALSE" : "TRUE"
    ]);
  }

  qSheet.clearContents();
  qSheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
  qSheet.getRange(1, 1, 1, headers.length)
    .setBackground("#1E293B")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  qSheet.setFrozenRows(1);

  var rSheet = getResponsesSheet_(ss);
  syncResponseHeaders_(ss, qSheet, rSheet);

  return {
    status: "success",
    message: "Updated " + questions.length + " question(s) in sheet.",
    questions: readQuestions_(ss, true)
  };
}

function buildReviewsPayload_(ss) {
  var questions = readQuestions_(ss, true);
  var rSheet = getResponsesSheet_(ss);
  var data = rSheet.getDataRange().getDisplayValues();

  if (!data || data.length <= 1) {
    return {
      status: "success",
      questions: questions,
      reviews: []
    };
  }

  var headers = data[0];
  var reviews = [];

  for (var r = 1; r < data.length; r++) {
    var row = data[r];
    if (row.join("").trim() === "") continue;

    var answersMap = {};
    for (var qIdx = 0; qIdx < questions.length; qIdx++) {
      var q = questions[qIdx];
      var colIdx = findQuestionColIndex_(headers, q);
      if (colIdx !== -1) {
        answersMap[q.id] = row[colIdx] || "";
      }
    }

    reviews.push({
      timestamp: getCellByHeader_(headers, row, "Timestamp"),
      course: getCellByHeader_(headers, row, "Course") || "General",
      semester: getCellByHeader_(headers, row, "Semester") || "-",
      studentName: getCellByHeader_(headers, row, "Student Name") || "Anonymous",
      rollNo: getCellByHeader_(headers, row, "Roll No") || "-",
      sapId: getCellByHeader_(headers, row, "SAP ID") || "-",
      isAnonymous: parseBool_(getCellByHeader_(headers, row, "Anonymous"), true),
      overallAverage: Number(getCellByHeader_(headers, row, "Overall Average")) || 0,
      additionalComments: getCellByHeader_(headers, row, "Additional Comments") || "",
      answers: answersMap
    });
  }

  return {
    status: "success",
    questions: questions,
    reviews: reviews.reverse()
  };
}

function setCellByHeader_(headers, row, headerName, value) {
  var target = headerName.toLowerCase();
  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i] || "").trim().toLowerCase() === target) {
      row[i] = value;
      return;
    }
  }
}

function getCellByHeader_(headers, row, headerName) {
  var target = headerName.toLowerCase();
  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i] || "").trim().toLowerCase() === target) {
      return String(row[i] || "").trim();
    }
  }
  return "";
}

function createJsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
