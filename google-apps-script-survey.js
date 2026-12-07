/**
 * ===================================================================
 * DR. RANJIT A. PATIL — FACULTY FEEDBACK & STUDENT SURVEY SYSTEM
 * SVKM's Dwarkadas J. Sanghvi College of Engineering (DJSCE)
 *
 * Connected Google Spreadsheet:
 * https://docs.google.com/spreadsheets/d/1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg/edit?gid=0#gid=0
 *
 * Tab 1 (gid=0):
 *   Row 1: Subject | <Subject Name (Subject Code)>
 *   Row 2: Question | Option
 *   Row 3:          | A | B | C | D | E
 *   Row 4+: <Question text> | <Opt A> | <Opt B> | <Opt C> | <Opt D> | <Opt E>
 *
 * Tab 2 ("Responses"):
 *   Auto-created and populated with student submissions (Anonymous + Roll No).
 * ===================================================================
 */

var SPREADSHEET_ID = "1U1KprLs8r4nQ-2Yd0yRM4KSf_-ba54ZLVFpU-FdEoqg";
var TAB_RESPONSES = "Responses";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("📋 Faculty Survey")
    .addItem("⚡ 1. Setup Responses Tab", "setupSurveySheets")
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
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === 0) {
      return sheets[i];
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
  var rSheet = getResponsesSheet_(ss);
  syncResponseHeaders_(ss, qSheet, rSheet);

  return {
    status: "success",
    message: "Responses tab is synced to your Survey Questions sheet."
  };
}

function syncResponseHeadersMenu() {
  var ss = getSpreadsheet_();
  var qSheet = getQuestionsSheet_(ss);
  var rSheet = getResponsesSheet_(ss);
  syncResponseHeaders_(ss, qSheet, rSheet);
}

function parseSubjectAndCode_(rawSubject, extraCell) {
  var raw = String(rawSubject || "").trim();
  var extra = String(extraCell || "").trim();
  var subject = raw;
  var subjectCode = "";

  if (raw) {
    // Matches "DBMS (CS101)" as well as unclosed "DBMS (&*^%556765"
    var parenMatch = raw.match(/^(.+?)\s*\(\s*([^)]+?)\s*\)?\s*$/);
    if (parenMatch) {
      subject = parenMatch[1].trim();
      subjectCode = parenMatch[2].trim();
    } else if (extra && extra !== raw) {
      subject = raw;
      subjectCode = extra;
    } else {
      var dashMatch = raw.match(/^(.+?)\s+[-–:]\s+([A-Za-z0-9*&^%$#@!_-]+)\s*$/);
      if (dashMatch) {
        subject = dashMatch[1].trim();
        subjectCode = dashMatch[2].trim();
      }
    }
  }

  return {
    subject: subject || "Course Survey",
    subjectCode: subjectCode,
    subjectRaw: raw || "Course Survey"
  };
}

function extractOptionScore_(label, fallbackIndex) {
  var text = String(label || "").trim();
  var leadMatch = text.match(/^([1-5])(?:\s|$|[-–.:])/);
  if (leadMatch) {
    return Number(leadMatch[1]);
  }
  if (fallbackIndex >= 1 && fallbackIndex <= 5) {
    return fallbackIndex;
  }
  return null;
}

function readSurveyConfig_(ss) {
  var qSheet = getQuestionsSheet_(ss);
  var values = qSheet.getDataRange().getDisplayValues();
  if (!values || values.length === 0) {
    return {
      subject: "",
      subjectCode: "",
      subjectRaw: "",
      questions: []
    };
  }

  var r0c0 = String(values[0][0] || "").trim().toLowerCase();
  var r1c0 = values.length > 1 ? String(values[1][0] || "").trim().toLowerCase() : "";
  var r1c1 = values.length > 1 ? String(values[1][1] || "").trim().toLowerCase() : "";

  // Format 1: Professor's Excel Matrix Layout
  // Row 1: Subject | DBMS (&*^%556765
  // Row 2: Question | Option
  // Row 3:          | A | B | C | D | E
  // Row 4+: Question text | Option A | Option B | ...
  if (r0c0 === "subject" || r1c0 === "question" || r1c1 === "option" || r1c1 === "options") {
    var subjRaw = "";
    var extraCode = "";
    for (var sc = 1; sc < values[0].length; sc++) {
      var cellVal = String(values[0][sc] || "").trim();
      if (cellVal) {
        if (!subjRaw) subjRaw = cellVal;
        else if (!extraCode) extraCode = cellVal;
      }
    }
    var subjMeta = parseSubjectAndCode_(subjRaw, extraCode);

    // Find "Question" header row
    var qHeaderIdx = -1;
    for (var r = 0; r < Math.min(values.length, 6); r++) {
      if (String(values[r][0] || "").trim().toLowerCase().indexOf("question") === 0) {
        qHeaderIdx = r;
        break;
      }
    }
    if (qHeaderIdx === -1) qHeaderIdx = 1;

    // Check if next row has option letters (A, B, C, D, E)
    var optionLetters = [];
    var dataStartRow = qHeaderIdx + 1;
    if (dataStartRow < values.length) {
      var maybeLetterRow = values[dataStartRow];
      var col0Empty = String(maybeLetterRow[0] || "").trim() === "";
      var hasLetters = false;
      for (var lc = 1; lc < maybeLetterRow.length; lc++) {
        var lVal = String(maybeLetterRow[lc] || "").trim();
        if (lVal) {
          hasLetters = true;
          optionLetters.push(lVal);
        } else {
          optionLetters.push(String.fromCharCode(64 + lc));
        }
      }
      if (col0Empty && hasLetters) {
        dataStartRow++;
      } else {
        optionLetters = [];
      }
    }

    var questions = [];
    for (var qr = dataStartRow; qr < values.length; qr++) {
      var row = values[qr];
      var qText = String(row[0] || "").trim();
      if (!qText) continue;

      var opts = [];
      for (var oc = 1; oc < row.length; oc++) {
        var optText = String(row[oc] || "").trim();
        if (!optText) continue;
        var letter = optionLetters[oc - 1] || String.fromCharCode(64 + oc);
        opts.push({
          letter: letter,
          label: optText,
          score: extractOptionScore_(optText, oc)
        });
      }

      questions.push({
        id: "Q" + (questions.length + 1),
        question: qText,
        type: opts.length > 0 ? "option_scale" : "text",
        optionsList: opts,
        required: true,
        active: true
      });
    }

    return {
      subject: subjMeta.subject,
      subjectCode: subjMeta.subjectCode,
      subjectRaw: subjMeta.subjectRaw,
      questions: questions
    };
  }

  // Format 2: Flat list fallback (Column A = Questions)
  var flatQuestions = [];
  var startIdx = (r0c0 === "id" || r0c0 === "question" || r0c0 === "questions") ? 1 : 0;
  for (var fr = startIdx; fr < values.length; fr++) {
    var fq = String(values[fr][0] || "").trim();
    if (!fq) continue;
    flatQuestions.push({
      id: "Q" + (flatQuestions.length + 1),
      question: fq,
      type: "rating",
      optionsList: [
        { letter: "A", label: "1", score: 1 },
        { letter: "B", label: "2", score: 2 },
        { letter: "C", label: "3", score: 3 },
        { letter: "D", label: "4", score: 4 },
        { letter: "E", label: "5", score: 5 }
      ],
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

function buildQuestionHeader_(q) {
  return q.id + ": " + q.question;
}

function syncResponseHeaders_(ss, qSheet, rSheet) {
  var config = readSurveyConfig_(ss);
  var questions = config.questions;
  var baseHeaders = [
    "Timestamp",
    "Roll No",
    "Subject",
    "Subject Code",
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
    rSheet.getRange(1, 1, 1, initialHeaders.length).setValues([initialHeaders]);
    rSheet.getRange(1, 1, 1, initialHeaders.length)
      .setBackground("#1E293B")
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
    if (findQuestionColIndex_(updatedHeaders, q) === -1) {
      updatedHeaders.push(buildQuestionHeader_(q));
      added = true;
    }
  }

  if (added) {
    rSheet.getRange(1, 1, 1, updatedHeaders.length).setValues([updatedHeaders]);
    rSheet.getRange(1, 1, 1, updatedHeaders.length)
      .setBackground("#1E293B")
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
      var config = readSurveyConfig_(ss);
      return createJsonResponse_({
        status: "success",
        spreadsheetTitle: ss.getName(),
        subject: config.subject,
        subjectCode: config.subjectCode,
        subjectRaw: config.subjectRaw,
        questions: config.questions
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
  var config = readSurveyConfig_(ss);
  var questions = config.questions;
  var headers = syncResponseHeaders_(ss, qSheet, rSheet);

  var answers = payload.answers || {};
  var scores = payload.scores || {};
  var timestamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "dd/MM/yyyy HH:mm:ss");
  var rollNo = String(payload.rollNo || "").trim();

  var ratingSum = 0;
  var ratingCount = 0;
  for (var i = 0; i < questions.length; i++) {
    var q = questions[i];
    var scoreVal = Number(scores[q.id]);
    if (isNaN(scoreVal) || scoreVal < 1 || scoreVal > 5) {
      scoreVal = extractOptionScore_(answers[q.id], -1);
    }
    if (scoreVal !== null && !isNaN(scoreVal) && scoreVal >= 1 && scoreVal <= 5) {
      ratingSum += scoreVal;
      ratingCount++;
    }
  }
  var overallAvg = ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : "";

  var row = new Array(headers.length);
  for (var c = 0; c < headers.length; c++) {
    row[c] = "";
  }

  setCellByHeader_(headers, row, "Timestamp", timestamp);
  setCellByHeader_(headers, row, "Roll No", rollNo || "-");
  setCellByHeader_(headers, row, "Subject", String(payload.subject || config.subject || ""));
  setCellByHeader_(headers, row, "Subject Code", String(payload.subjectCode || config.subjectCode || ""));
  setCellByHeader_(headers, row, "Anonymous", "Yes");
  setCellByHeader_(headers, row, "Overall Average", overallAvg);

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

function buildReviewsPayload_(ss) {
  var config = readSurveyConfig_(ss);
  var questions = config.questions;
  var rSheet = getResponsesSheet_(ss);
  var data = rSheet.getDataRange().getDisplayValues();

  if (!data || data.length <= 1) {
    return {
      status: "success",
      subject: config.subject,
      subjectCode: config.subjectCode,
      subjectRaw: config.subjectRaw,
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
    var scoresMap = {};
    for (var qIdx = 0; qIdx < questions.length; qIdx++) {
      var q = questions[qIdx];
      var colIdx = findQuestionColIndex_(headers, q);
      if (colIdx !== -1) {
        var ansStr = row[colIdx] || "";
        answersMap[q.id] = ansStr;
        var parsedScore = extractOptionScore_(ansStr, -1);
        if (parsedScore !== null) {
          scoresMap[q.id] = parsedScore;
        }
      }
    }

    reviews.push({
      timestamp: getCellByHeader_(headers, row, "Timestamp"),
      rollNo: getCellByHeader_(headers, row, "Roll No") || "-",
      subject: getCellByHeader_(headers, row, "Subject") || config.subject,
      subjectCode: getCellByHeader_(headers, row, "Subject Code") || config.subjectCode,
      isAnonymous: true,
      overallAverage: Number(getCellByHeader_(headers, row, "Overall Average")) || 0,
      answers: answersMap,
      scores: scoresMap
    });
  }

  return {
    status: "success",
    subject: config.subject,
    subjectCode: config.subjectCode,
    subjectRaw: config.subjectRaw,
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
