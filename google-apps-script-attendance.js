/**
 * ===================================================================
 * DJSCE SMART TIMETABLE-GATED ATTENDANCE SYSTEM — GOOGLE APPS SCRIPT
 * Dr. Ranjit A. Patil | SVKM's Dwarkadas J. Sanghvi College of Engineering
 *
 * ZERO-DAILY-QR ARCHITECTURE:
 *   Faculty configures Timetable & G.R. once per semester.
 *   Attendance unlocks automatically per scheduled Day + Time + Room,
 *   resolves students enrolled in 2+ courses with the same faculty,
 *   and enforces server-side security checks.
 *
 * Tabs Created Automatically by "Setup Attendance Workbook" (or Faculty Console):
 *   1. "Config"            -> Campus coords, geofence radius, GPS accuracy cap, Faculty PIN
 *   2. "G.R."              -> Master Student Register (supports multi-course enrollments)
 *   3. "Timetable"         -> Weekly faculty schedule (Day, Time, Window, Course, Batch, Room)
 *   4. "Attendance record" -> Verified attendance log + Risk Flag + per-course %
 *   5. "Course Summary"    -> Live per-(SAP ID + Course Code) conducted/attended summary
 * ===================================================================
 */

var TAB_CONFIG = "Config";
var TAB_GR = "G.R.";
var TAB_TIMETABLE = "Timetable";
var TAB_ATTENDANCE = "Attendance record";
var TAB_SUMMARY = "Course Summary";
var TIMEZONE = "Asia/Kolkata";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("📍 Campus Attendance System")
    .addItem("⚡ 1. Setup All Attendance Sheets & Columns", "setupAttendanceSheets")
    .addItem("🔄 2. Rebuild Course Summary Tab", "rebuildCourseSummaryMenu")
    .addToUi();
}

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function findSheet_(ss, possibleNames) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var sName = sheets[i].getName().trim();
    for (var j = 0; j < possibleNames.length; j++) {
      if (sName.toLowerCase() === possibleNames[j].toLowerCase()) {
        return sheets[i];
      }
    }
  }
  for (var k = 0; k < sheets.length; k++) {
    var norm = sheets[k].getName().toLowerCase().replace(/[^a-z0-9]/g, "");
    for (var l = 0; l < possibleNames.length; l++) {
      var target = possibleNames[l].toLowerCase().replace(/[^a-z0-9]/g, "");
      if (norm === target || norm.indexOf(target) !== -1 || target.indexOf(norm) !== -1) {
        return sheets[k];
      }
    }
  }
  return null;
}

function getOrCreateSheet_(ss, name) {
  var existing = findSheet_(ss, [name]);
  if (existing) return existing;
  return ss.insertSheet(name);
}

function styleHeaderRow_(sheet, headers, bgColor) {
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  var range = sheet.getRange(1, 1, 1, headers.length);
  range
    .setBackground(bgColor)
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 32);
}

/**
 * Creates all 5 tabs with every column, formatting, and starter template rows.
 * Safe to run on an emptied spreadsheet.
 */
function setupAttendanceSheets() {
  var ss = getSpreadsheet_();

  // 1. CONFIG TAB
  var cfgSheet = getOrCreateSheet_(ss, TAB_CONFIG);
  cfgSheet.clear();
  cfgSheet.setTabColor("#721530");
  var cfgHeaders = ["Key", "Value", "Description"];
  styleHeaderRow_(cfgSheet, cfgHeaders, "#721530");
  var cfgRows = [
    ["CAMPUS_LAT", "19.107487", "DJSCE Main Building Latitude"],
    ["CAMPUS_LNG", "72.837233", "DJSCE Main Building Longitude"],
    ["GEOFENCE_RADIUS_M", "120", "Tight building geofence radius in meters (prevents outside-campus/gate marks)"],
    ["MAX_GPS_ACCURACY_M", "75", "Maximum allowed browser GPS accuracy error in meters"],
    ["REQUIRE_ROOM_QR", "FALSE", "TRUE = Student must also scan permanent classroom wall QR (no daily QR needed)"],
    ["DEVICE_LOCK_PER_SLOT", "TRUE", "TRUE = 1 physical device/browser can mark only 1 student per lecture slot"],
    ["ALLOW_GRACE_BEFORE_MINS", "5", "Minutes before scheduled Start Time that attendance opens"],
    ["LATE_AFTER_MINS", "15", "Minutes after Start Time after which status is marked Late (still Present)"],
    ["FACULTY_PIN", "2026", "PIN required to open Faculty Console, override, or revoke records"],
    ["FACULTY_NAME", "Dr. Ranjit A. Patil", "Faculty display name"],
    ["TERM", "Academic Term 2026-27", "Current academic term label"]
  ];
  cfgSheet.getRange(2, 1, cfgRows.length, 3).setValues(cfgRows);
  cfgSheet.autoResizeColumns(1, 3);

  // 2. G.R. TAB (Master Student Roster + Multi-Course Enrollments)
  var grSheet = getOrCreateSheet_(ss, TAB_GR);
  grSheet.clear();
  grSheet.setTabColor("#1D4ED8");
  var grHeaders = [
    "SAP ID", "Roll No", "Student Name", "Semester",
    "Batch", "Enrolled Courses (Codes)", "Email / Contact", "Status"
  ];
  styleHeaderRow_(grSheet, grHeaders, "#1E3A8A");
  var grSampleRows = [
    ["'60005240027", "M194", "Kartik", "VIII", "B1", "DJS23MPC208, DJS22MEHN1C4", "", "Active"],
    ["'60005250183", "M142", "Priyal Manish Patil", "III", "B1", "DJS23MPC203, DJS23MPC205", "", "Active"],
    ["'60005250172", "M162", "Soham Pankey", "III", "B1", "DJS23MPC203, DJS23MPC205", "", "Active"],
    ["'60005250107", "M161", "Siddhanth Iyer", "III", "B2", "DJS23MPC203, DJS23MPC205", "", "Active"],
    ["'60005250173", "M143", "Priyam Datta", "III", "B1", "DJS23MPC203", "", "Active"],
    ["'60005250180", "M183", "Vivek Nair", "III", "B2", "DJS23MPC203, DJS23MPC205", "", "Active"],
    ["'60005250253", "M159", "Shresth Biyani", "III", "B2", "DJS23MPC203", "", "Active"],
    ["'60005250080", "M174", "Teesha Padia", "III", "B1", "DJS23MPC203, DJS23MPC205", "", "Active"],
    ["'60005250108", "M178", "Veer Sanghavi", "III", "B2", "DJS23MPC203", "", "Active"],
    ["'60004210045", "M018", "Rohan Mehta", "VII", "B1", "DJS23MPC207, DJS22MEHN1C4", "", "Active"],
    ["'60004210001", "M001", "Aditya Sharma", "II", "B1", "DJS23MPC202", "", "Active"]
  ];
  grSheet.getRange(2, 1, grSampleRows.length, grHeaders.length).setValues(grSampleRows);
  grSheet.autoResizeColumns(1, grHeaders.length);

  // 3. TIMETABLE TAB (Faculty Weekly Lecture & Lab Schedule)
  var ttSheet = getOrCreateSheet_(ss, TAB_TIMETABLE);
  ttSheet.clear();
  ttSheet.setTabColor("#0F766E");
  var ttHeaders = [
    "Slot ID", "Day", "Start Time", "End Time", "Window Mins",
    "Course Code", "Course Name", "Session Type", "Batch",
    "Room / Lab", "Static Room Key", "Radius (m)", "Active"
  ];
  styleHeaderRow_(ttSheet, ttHeaders, "#115E59");
  var ttRows = [
    ["MON-01", "Monday", "09:00", "10:00", 25, "DJS23MPC203", "Engineering Materials", "Lecture", "ALL", "CR-304", "DJS-CR304", 120, "YES"],
    ["MON-02", "Monday", "11:15", "12:15", 25, "DJS23MPC207", "Management Information System", "Lecture", "ALL", "CR-402", "DJS-CR402", 120, "YES"],
    ["MON-03", "Monday", "14:00", "16:00", 30, "DJS23MPC205", "Python for Mechanical Engineering Lab", "Lab", "B1", "CAD-LAB-2", "DJS-CAD2", 100, "YES"],
    ["TUE-01", "Tuesday", "10:00", "11:00", 25, "DJS22MEHN1C4", "Electric Vehicle System Design & Safety", "Lecture", "ALL", "CR-405", "DJS-CR405", 120, "YES"],
    ["TUE-02", "Tuesday", "14:00", "16:00", 30, "DJS23MPC205", "Python for Mechanical Engineering Lab", "Lab", "B2", "CAD-LAB-2", "DJS-CAD2", 100, "YES"],
    ["WED-01", "Wednesday", "09:00", "10:00", 25, "DJS23MPC203", "Engineering Materials", "Lecture", "ALL", "CR-304", "DJS-CR304", 120, "YES"],
    ["WED-02", "Wednesday", "11:15", "12:15", 25, "DJS23MPC208", "Operations Research", "Lecture", "ALL", "CR-401", "DJS-CR401", 120, "YES"],
    ["THU-01", "Thursday", "10:00", "11:00", 25, "DJS23MPC202", "Applied Thermodynamics", "Lecture", "ALL", "CR-204", "DJS-CR204", 120, "YES"],
    ["THU-02", "Thursday", "13:00", "14:00", 25, "DJS22MEHN1C4", "Electric Vehicle System Design & Safety", "Lecture", "ALL", "CR-405", "DJS-CR405", 120, "YES"],
    ["FRI-01", "Friday", "09:00", "10:00", 25, "DJS23MPC208", "Operations Research", "Lecture", "ALL", "CR-401", "DJS-CR401", 120, "YES"],
    ["FRI-02", "Friday", "11:15", "12:15", 25, "DJS23MPC207", "Management Information System", "Lecture", "ALL", "CR-402", "DJS-CR402", 120, "YES"],
    ["FRI-03", "Friday", "18:00", "19:30", 90, "DJS23MPC203", "Engineering Materials", "Lecture", "ALL", "CR-304", "DJS-CR304", 120, "YES"],
    ["SAT-01", "Saturday", "10:00", "12:00", 30, "DJS22MEHN1C4", "Electric Vehicle System Design & Safety", "Lab", "ALL", "EV-LAB-1", "DJS-EV1", 100, "YES"]
  ];
  ttSheet.getRange(2, 1, ttRows.length, ttHeaders.length).setValues(ttRows);
  ttSheet.autoResizeColumns(1, ttHeaders.length);

  // 4. ATTENDANCE RECORD TAB (Seeded with dummy past-date records — replaceable anytime)
  var attSheet = getOrCreateSheet_(ss, TAB_ATTENDANCE);
  attSheet.clear();
  attSheet.setTabColor("#059669");
  var attHeaders = [
    "Date", "Day", "Slot ID", "Scheduled Time", "SAP ID", "Roll No",
    "Student Name", "Semester", "Course Code", "Course Name", "Session Type",
    "Room / Lab", "Status", "Verification Proof", "Distance (m)",
    "GPS Accuracy (m)", "Device Hash", "Risk Flag",
    "Conducted", "Attended", "Attendance %", "Timestamp"
  ];
  styleHeaderRow_(attSheet, attHeaders, "#064E3B");
  var attDummyRows = [
    ["07/12/2026", "Monday", "MON-01", "09:00-10:00", "'60005250183", "M142", "Priyal Manish Patil", "III", "DJS23MPC203", "Engineering Materials", "Lecture", "CR-304", "Present", "Timetable + GPS:24m + DeviceLock", 24, 14, "demo_dev_m142", "VERIFIED", 1, 1, "100%", "07/12/2026 09:08:14"],
    ["07/12/2026", "Monday", "MON-03", "14:00-16:00", "'60005250183", "M142", "Priyal Manish Patil", "III", "DJS23MPC205", "Python for Mechanical Engineering Lab", "Lab", "CAD-LAB-2", "Present", "Timetable + GPS:18m + DeviceLock", 18, 12, "demo_dev_m142", "VERIFIED", 1, 1, "100%", "07/12/2026 14:11:02"],
    ["07/12/2026", "Monday", "MON-01", "09:00-10:00", "'60005250172", "M162", "Soham Pankey", "III", "DJS23MPC203", "Engineering Materials", "Lecture", "CR-304", "Late", "Timetable + GPS:31m + DeviceLock", 31, 18, "demo_dev_m162", "LATE_WINDOW", 1, 1, "100%", "07/12/2026 09:19:45"],
    ["08/12/2026", "Tuesday", "TUE-01", "10:00-11:00", "'60005240027", "M194", "Kartik", "VIII", "DJS22MEHN1C4", "Electric Vehicle System Design & Safety", "Lecture", "CR-405", "Present", "Timetable + GPS:19m + DeviceLock", 19, 10, "demo_dev_m194", "VERIFIED", 1, 1, "100%", "08/12/2026 10:06:30"],
    ["09/12/2026", "Wednesday", "WED-01", "09:00-10:00", "'60005250183", "M142", "Priyal Manish Patil", "III", "DJS23MPC203", "Engineering Materials", "Lecture", "CR-304", "Present", "Timetable + GPS:21m + DeviceLock", 21, 15, "demo_dev_m142", "VERIFIED", 2, 2, "100%", "09/12/2026 09:05:11"],
    ["09/12/2026", "Wednesday", "WED-02", "11:15-12:15", "'60005240027", "M194", "Kartik", "VIII", "DJS23MPC208", "Operations Research", "Lecture", "CR-401", "Present", "Timetable + GPS:28m + DeviceLock", 28, 12, "demo_dev_m194", "VERIFIED", 1, 1, "100%", "09/12/2026 11:21:09"],
    ["10/12/2026", "Thursday", "THU-02", "13:00-14:00", "'60004210045", "M018", "Rohan Mehta", "VII", "DJS22MEHN1C4", "Electric Vehicle System Design & Safety", "Lecture", "CR-405", "Present", "Timetable + GPS:35m + DeviceLock", 35, 16, "demo_dev_m018", "VERIFIED", 1, 1, "100%", "10/12/2026 13:07:54"]
  ];
  attSheet.getRange(2, 1, attDummyRows.length, attHeaders.length).setValues(attDummyRows);
  attSheet.autoResizeColumns(1, attHeaders.length);

  // 5. COURSE SUMMARY TAB (Auto-computed from dummy rows)
  rebuildCourseSummary_(ss);

  // Remove blank default Sheet1 if it is completely empty
  var defaultSheet = ss.getSheetByName("Sheet1");
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  return {
    status: "success",
    message: "All 5 Attendance tabs (Config, G.R., Timetable, Attendance record, Course Summary) populated with dummy data."
  };
}

/**
 * Automatically creates all 5 tabs & columns if the spreadsheet is completely empty.
 */
function ensureWorkbookInitialized_(ss) {
  var cfg = findSheet_(ss, [TAB_CONFIG, "Settings"]);
  var tt = findSheet_(ss, [TAB_TIMETABLE, "Schedule"]);
  var gr = findSheet_(ss, [TAB_GR, "GR", "G.R"]);
  var att = findSheet_(ss, [TAB_ATTENDANCE]);
  if (!cfg || !tt || !gr || !att || cfg.getLastRow() < 1 || tt.getLastRow() < 1 || att.getLastRow() < 1) {
    setupAttendanceSheets();
  }
}

function rebuildCourseSummaryMenu() {
  var ss = getSpreadsheet_();
  rebuildCourseSummary_(ss);
}

/* ===================================================================
   CONFIG, TIMETABLE & ROSTER READERS
   =================================================================== */

function readConfig_(ss) {
  var sheet = findSheet_(ss, [TAB_CONFIG, "Settings"]);
  var cfg = {
    CAMPUS_LAT: 19.107487,
    CAMPUS_LNG: 72.837233,
    GEOFENCE_RADIUS_M: 120,
    MAX_GPS_ACCURACY_M: 75,
    REQUIRE_ROOM_QR: false,
    DEVICE_LOCK_PER_SLOT: true,
    ALLOW_GRACE_BEFORE_MINS: 5,
    LATE_AFTER_MINS: 15,
    FACULTY_PIN: "2026",
    FACULTY_NAME: "Dr. Ranjit A. Patil",
    TERM: "Academic Term 2026-27"
  };
  if (!sheet || sheet.getLastRow() < 2) return cfg;

  var rows = sheet.getDataRange().getDisplayValues();
  for (var i = 1; i < rows.length; i++) {
    var k = String(rows[i][0] || "").trim().toUpperCase();
    var v = String(rows[i][1] || "").trim();
    if (!k) continue;
    if (k === "CAMPUS_LAT" || k === "CAMPUS_LNG" || k === "GEOFENCE_RADIUS_M" ||
        k === "MAX_GPS_ACCURACY_M" || k === "ALLOW_GRACE_BEFORE_MINS" || k === "LATE_AFTER_MINS") {
      var num = Number(v);
      if (!isNaN(num)) cfg[k] = num;
    } else if (k === "REQUIRE_ROOM_QR" || k === "DEVICE_LOCK_PER_SLOT") {
      cfg[k] = (v.toUpperCase() === "TRUE" || v.toUpperCase() === "YES" || v === "1");
    } else {
      cfg[k] = v;
    }
  }
  return cfg;
}

function parseTimeToMinutes_(val) {
  var s = String(val || "").trim().toUpperCase();
  if (!s) return -1;
  var ampm = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/);
  if (ampm) {
    var h = parseInt(ampm[1], 10);
    var m = parseInt(ampm[2], 10);
    if (ampm[3] === "PM" && h < 12) h += 12;
    if (ampm[3] === "AM" && h === 12) h = 0;
    return h * 60 + m;
  }
  var hm = s.match(/^(\d{1,2}):(\d{2})/);
  if (hm) {
    return parseInt(hm[1], 10) * 60 + parseInt(hm[2], 10);
  }
  return -1;
}

function readTimetable_(ss, cfg) {
  var sheet = findSheet_(ss, [TAB_TIMETABLE, "Schedule"]);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var rows = sheet.getDataRange().getDisplayValues();
  var slots = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var slotId = String(r[0] || "").trim();
    var day = String(r[1] || "").trim();
    var startStr = String(r[2] || "").trim();
    var endStr = String(r[3] || "").trim();
    var windowMins = parseInt(String(r[4] || "25").trim(), 10);
    if (isNaN(windowMins) || windowMins <= 0) windowMins = 25;
    var courseCode = String(r[5] || "").trim().toUpperCase();
    var courseName = String(r[6] || "").trim();
    var sessionType = String(r[7] || "Lecture").trim();
    var batch = String(r[8] || "ALL").trim().toUpperCase();
    var room = String(r[9] || "").trim();
    var roomKey = String(r[10] || "").trim();
    var radiusM = Number(String(r[11] || "").trim());
    if (isNaN(radiusM) || radiusM <= 0) radiusM = cfg.GEOFENCE_RADIUS_M;
    var active = String(r[12] || "YES").trim().toUpperCase();

    if (!slotId || !day || !courseCode || active === "NO" || active === "FALSE") continue;
    var startMin = parseTimeToMinutes_(startStr);
    var endMin = parseTimeToMinutes_(endStr);
    if (startMin < 0 || endMin < 0) continue;

    slots.push({
      slotId: slotId,
      day: day,
      startTime: startStr,
      endTime: endStr,
      startMin: startMin,
      endMin: endMin,
      windowMins: windowMins,
      courseCode: courseCode,
      courseName: courseName,
      sessionType: sessionType,
      batch: batch || "ALL",
      room: room || "DJSCE",
      roomKey: roomKey,
      radiusM: radiusM
    });
  }
  return slots;
}

function getServerNowInfo_() {
  var now = new Date();
  var dayName = Utilities.formatDate(now, TIMEZONE, "EEEE");
  var dateStr = Utilities.formatDate(now, TIMEZONE, "dd/MM/yyyy");
  var timeHHMM = Utilities.formatDate(now, TIMEZONE, "HH:mm");
  var timestamp = Utilities.formatDate(now, TIMEZONE, "dd/MM/yyyy HH:mm:ss");
  var nowMins = parseTimeToMinutes_(timeHHMM);
  return {
    dateObj: now,
    dayName: dayName,
    dateStr: dateStr,
    timeHHMM: timeHHMM,
    nowMins: nowMins,
    timestamp: timestamp
  };
}

function evaluateSlotWindow_(slot, nowInfo, cfg) {
  if (slot.day.toLowerCase() !== nowInfo.dayName.toLowerCase()) {
    return { isOpen: false, isLate: false, minsRemaining: 0 };
  }
  var openFrom = slot.startMin - (cfg.ALLOW_GRACE_BEFORE_MINS || 5);
  var maxClose = Math.min(slot.endMin, slot.startMin + slot.windowMins);
  if (slot.windowMins >= (slot.endMin - slot.startMin)) {
    maxClose = slot.endMin;
  }
  var isOpen = nowInfo.nowMins >= openFrom && nowInfo.nowMins <= maxClose;
  var lateCutoff = slot.startMin + (cfg.LATE_AFTER_MINS || 15);
  var isLate = isOpen && nowInfo.nowMins > lateCutoff;
  return {
    isOpen: isOpen,
    isLate: isLate,
    openFromMin: openFrom,
    closeAtMin: maxClose,
    minsRemaining: isOpen ? Math.max(0, maxClose - nowInfo.nowMins) : 0
  };
}

function findNextScheduledSlot_(slots, nowInfo) {
  var dayOrder = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var todayIdx = dayOrder.indexOf(nowInfo.dayName);
  var best = null;
  var bestDelta = 999999;

  for (var i = 0; i < slots.length; i++) {
    var s = slots[i];
    var sIdx = -1;
    for (var d = 0; d < dayOrder.length; d++) {
      if (dayOrder[d].toLowerCase() === s.day.toLowerCase()) {
        sIdx = d;
        break;
      }
    }
    if (sIdx < 0) continue;
    var dayDiff = (sIdx - todayIdx + 7) % 7;
    var deltaMins = dayDiff * 1440 + (s.startMin - nowInfo.nowMins);
    if (deltaMins <= 0) deltaMins += 7 * 1440;
    if (deltaMins < bestDelta) {
      bestDelta = deltaMins;
      best = s;
    }
  }
  return best;
}

function parseCoursesList_(raw) {
  return String(raw || "")
    .split(/[,;|]+/)
    .map(function (c) { return c.trim().toUpperCase(); })
    .filter(function (c) { return c.length > 0; });
}

function lookupStudentInGR_(ss, sapInput, rollInput) {
  var grSheet = findSheet_(ss, [TAB_GR, "GR", "G.R", "Roster", "Master", "Students"]);
  if (!grSheet || grSheet.getLastRow() < 2) return null;

  var reqSap = String(sapInput || "").trim().replace(/^'/, "");
  var reqRoll = String(rollInput || "").trim().toUpperCase();
  if (!reqSap && !reqRoll) return null;

  var data = grSheet.getDataRange().getDisplayValues();
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var gSap = String(row[0] || "").trim().replace(/^'/, "");
    var gRoll = String(row[1] || "").trim().toUpperCase();
    var matchSap = reqSap && gSap === reqSap;
    var matchRoll = reqRoll && gRoll === reqRoll;
    if (matchSap || matchRoll) {
      return {
        sapId: gSap,
        rollNo: String(row[1] || "").trim().toUpperCase(),
        name: String(row[2] || "").trim(),
        semester: String(row[3] || "III").trim(),
        batch: String(row[4] || "ALL").trim().toUpperCase(),
        enrolledCourses: parseCoursesList_(row[5]),
        status: String(row[7] || "Active").trim()
      };
    }
  }
  return null;
}

function haversineMeters_(lat1, lon1, lat2, lon2) {
  var R = 6371000;
  var toRad = function (deg) { return (deg * Math.PI) / 180; };
  var dLat = toRad(lat2 - lat1);
  var dLon = toRad(lon2 - lon1);
  var a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function sanitizeConfigForClient_(cfg) {
  return {
    campusLat: cfg.CAMPUS_LAT,
    campusLng: cfg.CAMPUS_LNG,
    geofenceRadiusM: cfg.GEOFENCE_RADIUS_M,
    maxGpsAccuracyM: cfg.MAX_GPS_ACCURACY_M,
    requireRoomQr: cfg.REQUIRE_ROOM_QR,
    deviceLockPerSlot: cfg.DEVICE_LOCK_PER_SLOT,
    allowGraceBeforeMins: cfg.ALLOW_GRACE_BEFORE_MINS,
    lateAfterMins: cfg.LATE_AFTER_MINS,
    facultyName: cfg.FACULTY_NAME,
    term: cfg.TERM
  };
}

function sanitizeSlotsForClient_(slots, nowInfo, cfg) {
  return slots.map(function (s) {
    var win = evaluateSlotWindow_(s, nowInfo, cfg);
    return {
      slotId: s.slotId,
      day: s.day,
      startTime: s.startTime,
      endTime: s.endTime,
      windowMins: s.windowMins,
      courseCode: s.courseCode,
      courseName: s.courseName,
      sessionType: s.sessionType,
      batch: s.batch,
      room: s.room,
      radiusM: s.radiusM,
      isOpen: win.isOpen,
      isLate: win.isLate,
      minsRemaining: win.minsRemaining
    };
  });
}

/* ===================================================================
   HTTP ENTRYPOINT (doGet / doPost)
   =================================================================== */

function doGet(e) {
  try {
    var ss = getSpreadsheet_();
    var params = (e && e.parameter) || {};
    var action = String(params.action || "getBootstrap").trim();

    if (action !== "setupSheets") {
      ensureWorkbookInitialized_(ss);
    }

    var cfg = readConfig_(ss);
    var slots = readTimetable_(ss, cfg);
    var nowInfo = getServerNowInfo_();

    // 1. BOOTSTRAP: Server time, public config, full timetable, active slots
    if (action === "getBootstrap") {
      var clientSlots = sanitizeSlotsForClient_(slots, nowInfo, cfg);
      var activeSlots = clientSlots.filter(function (s) { return s.isOpen; });
      var nextSlot = findNextScheduledSlot_(slots, nowInfo);
      return createJsonResponse_({
        status: "success",
        serverNow: {
          dayName: nowInfo.dayName,
          dateStr: nowInfo.dateStr,
          timeHHMM: nowInfo.timeHHMM,
          nowMins: nowInfo.nowMins,
          timestamp: nowInfo.timestamp
        },
        config: sanitizeConfigForClient_(cfg),
        timetable: clientSlots,
        activeSlots: activeSlots,
        nextSlot: nextSlot ? {
          slotId: nextSlot.slotId,
          day: nextSlot.day,
          startTime: nextSlot.startTime,
          endTime: nextSlot.endTime,
          courseCode: nextSlot.courseCode,
          courseName: nextSlot.courseName,
          sessionType: nextSlot.sessionType,
          room: nextSlot.room
        } : null
      });
    }

    // 2. LOOKUP STUDENT IN G.R. + ENROLLED COURSES
    if (action === "lookupStudent") {
      var found = lookupStudentInGR_(ss, params.sapId, params.rollNo);
      if (!found) {
        return createJsonResponse_({ status: "not_found", message: "Student not found in G.R." });
      }
      return createJsonResponse_({ status: "success", student: found });
    }

    // 3. MARK ATTENDANCE (FULL SERVER-SIDE SECURITY VERIFICATION)
    if (action === "markAttendance") {
      return handleMarkAttendance_(ss, params, cfg, slots, nowInfo);
    }

    // 4. FACULTY CONSOLE AUTH & DASHBOARD
    if (action === "facultyDashboard") {
      if (String(params.pin || "").trim() !== String(cfg.FACULTY_PIN)) {
        return createJsonResponse_({ status: "error", code: "INVALID_PIN", message: "Invalid Faculty PIN." });
      }
      return handleFacultyDashboard_(ss, cfg, slots, nowInfo);
    }

    // 5. FACULTY: SETUP SHEETS VIA WEBHOOK (IF EMPTIED)
    if (action === "setupSheets") {
      if (String(params.pin || "").trim() !== String(cfg.FACULTY_PIN)) {
        return createJsonResponse_({ status: "error", code: "INVALID_PIN", message: "Invalid Faculty PIN." });
      }
      return createJsonResponse_(setupAttendanceSheets());
    }

    // 6. FACULTY: REVOKE / DELETE AN ATTENDANCE ROW (PROXY CLEANUP)
    if (action === "revokeRecord") {
      if (String(params.pin || "").trim() !== String(cfg.FACULTY_PIN)) {
        return createJsonResponse_({ status: "error", code: "INVALID_PIN", message: "Invalid Faculty PIN." });
      }
      return handleRevokeRecord_(ss, params);
    }

    // 7. FACULTY: UPDATE CONFIG KEY (e.g. toggle REQUIRE_ROOM_QR)
    if (action === "updateConfig") {
      if (String(params.pin || "").trim() !== String(cfg.FACULTY_PIN)) {
        return createJsonResponse_({ status: "error", code: "INVALID_PIN", message: "Invalid Faculty PIN." });
      }
      return handleUpdateConfig_(ss, params);
    }

    return createJsonResponse_({ status: "ok", message: "DJSCE Smart Attendance Webhook Active" });
  } catch (err) {
    return createJsonResponse_({ status: "error", message: err.toString() });
  }
}

function doPost(e) {
  return doGet(e);
}

/* ===================================================================
   SERVER-SIDE VERIFICATION & MARKING ENGINE
   =================================================================== */

function handleMarkAttendance_(ss, params, cfg, slots, nowInfo) {
  var reqSap = String(params.sapId || "").trim().replace(/^'/, "");
  var reqRoll = String(params.rollNo || "").trim().toUpperCase();
  var reqCourseCode = String(params.courseCode || "").trim().toUpperCase();
  var reqSlotId = String(params.slotId || "").trim();
  var reqRoomKey = String(params.roomKey || "").trim();
  var reqDeviceHash = String(params.deviceHash || "").trim();
  var reqLat = Number(params.lat);
  var reqLng = Number(params.lng);
  var reqAcc = Number(params.accuracy);
  var facultyPin = String(params.facultyPin || "").trim();
  var isFacultyOverride = facultyPin && facultyPin === String(cfg.FACULTY_PIN);

  // A. Lookup Student in G.R.
  var student = lookupStudentInGR_(ss, reqSap, reqRoll);
  if (!student) {
    return createJsonResponse_({
      status: "error",
      code: "STUDENT_NOT_IN_GR",
      message: "SAP ID / Roll No not found in Master G.R. Contact faculty to add your enrollment."
    });
  }
  if (student.status.toLowerCase() === "inactive") {
    return createJsonResponse_({
      status: "error",
      code: "STUDENT_INACTIVE",
      message: "Student enrollment is marked Inactive in G.R."
    });
  }

  // B. Resolve Target Timetable Slot
  var targetSlot = null;
  for (var i = 0; i < slots.length; i++) {
    if (reqSlotId && slots[i].slotId === reqSlotId) {
      targetSlot = slots[i];
      break;
    }
  }
  if (!targetSlot && reqCourseCode) {
    for (var j = 0; j < slots.length; j++) {
      var winCheck = evaluateSlotWindow_(slots[j], nowInfo, cfg);
      if (slots[j].courseCode === reqCourseCode && winCheck.isOpen) {
        targetSlot = slots[j];
        break;
      }
    }
  }

  if (!targetSlot) {
    return createJsonResponse_({
      status: "error",
      code: "NO_ACTIVE_SLOT",
      message: "No matching scheduled lecture/lab slot found for " + nowInfo.dayName + " " + nowInfo.timeHHMM + " IST."
    });
  }

  // C. Verify Timetable Window (unless Faculty Override)
  var slotWin = evaluateSlotWindow_(targetSlot, nowInfo, cfg);
  if (!slotWin.isOpen && !isFacultyOverride) {
    return createJsonResponse_({
      status: "error",
      code: "OUTSIDE_TIMETABLE_WINDOW",
      message: "Attendance window for " + targetSlot.courseName + " (" + targetSlot.startTime + "-" + targetSlot.endTime + ") is currently CLOSED."
    });
  }

  // D. Verify Multi-Course Enrollment + Batch Eligibility
  if (student.enrolledCourses.indexOf(targetSlot.courseCode) === -1) {
    return createJsonResponse_({
      status: "error",
      code: "NOT_ENROLLED_IN_COURSE",
      message: student.name + " is not enrolled in " + targetSlot.courseCode + " (" + targetSlot.courseName + "). Enrolled: " + student.enrolledCourses.join(", ")
    });
  }
  if (targetSlot.batch !== "ALL" && student.batch && student.batch !== "ALL" && student.batch !== targetSlot.batch && !isFacultyOverride) {
    return createJsonResponse_({
      status: "error",
      code: "BATCH_MISMATCH",
      message: "This slot is scheduled for Batch " + targetSlot.batch + " only (your batch: " + student.batch + ")."
    });
  }

  // E. Verify Tight Building Geofence & GPS Accuracy (unless Faculty Override)
  var distanceM = 0;
  if (!isFacultyOverride) {
    if (isNaN(reqLat) || isNaN(reqLng)) {
      return createJsonResponse_({
        status: "error",
        code: "GPS_MISSING",
        message: "Valid GPS coordinates are required."
      });
    }
    distanceM = Math.round(haversineMeters_(reqLat, reqLng, cfg.CAMPUS_LAT, cfg.CAMPUS_LNG));
    var maxRadius = targetSlot.radiusM || cfg.GEOFENCE_RADIUS_M;
    if (distanceM > maxRadius) {
      return createJsonResponse_({
        status: "error",
        code: "OUTSIDE_GEOFENCE",
        message: "Outside classroom building perimeter (" + distanceM + "m away; limit is " + maxRadius + "m)."
      });
    }
    if (!isNaN(reqAcc) && reqAcc > cfg.MAX_GPS_ACCURACY_M) {
      return createJsonResponse_({
        status: "error",
        code: "POOR_GPS_ACCURACY",
        message: "GPS accuracy too coarse (±" + Math.round(reqAcc) + "m; max allowed ±" + cfg.MAX_GPS_ACCURACY_M + "m). Move near a window or enable High Accuracy GPS."
      });
    }
  }

  // F. Verify Permanent Static Room QR (if enabled in Config)
  if (cfg.REQUIRE_ROOM_QR && targetSlot.roomKey && !isFacultyOverride) {
    if (!reqRoomKey || reqRoomKey.toUpperCase() !== targetSlot.roomKey.toUpperCase()) {
      return createJsonResponse_({
        status: "error",
        code: "ROOM_QR_REQUIRED",
        message: "Scan the permanent classroom QR / enter Room Key for " + targetSlot.room + "."
      });
    }
  }

  // G. Check Duplicate + 1-Device-1-Student-Per-Slot Proxy Lock
  var attSheet = getOrCreateSheet_(ss, TAB_ATTENDANCE);
  var totalRows = attSheet.getLastRow();
  var conductedCount = 1;
  var attendedCount = 1;

  if (totalRows > 1) {
    var logs = attSheet.getRange(2, 1, totalRows - 1, 22).getDisplayValues();
    for (var li = 0; li < logs.length; li++) {
      var lDate = String(logs[li][0] || "").trim();
      var lSlot = String(logs[li][2] || "").trim();
      var lSap = String(logs[li][4] || "").trim().replace(/^'/, "");
      var lCourse = String(logs[li][8] || "").trim().toUpperCase();
      var lStatus = String(logs[li][12] || "").trim().toLowerCase();
      var lDev = String(logs[li][16] || "").trim();

      // Same date + slot duplicate check for this student
      if (lDate === nowInfo.dateStr && lSlot === targetSlot.slotId && lSap === student.sapId) {
        return createJsonResponse_({
          status: "error",
          code: "ALREADY_MARKED",
          message: "Attendance already recorded today for " + student.name + " in " + targetSlot.courseCode + " (" + targetSlot.slotId + ")."
        });
      }

      // 1-device-1-student lock within same Date + Slot
      if (cfg.DEVICE_LOCK_PER_SLOT && !isFacultyOverride && reqDeviceHash &&
          lDate === nowInfo.dateStr && lSlot === targetSlot.slotId &&
          lDev && lDev === reqDeviceHash && lSap !== student.sapId) {
        return createJsonResponse_({
          status: "error",
          code: "PROXY_DEVICE_CONFLICT",
          message: "This device already marked attendance for another student in this slot (" + targetSlot.slotId + "). Proxy marking is blocked."
        });
      }

      // Per-course historical totals (strictly scoped to THIS courseCode!)
      if (lSap === student.sapId && lCourse === targetSlot.courseCode) {
        conductedCount++;
        if (lStatus === "present" || lStatus === "p" || lStatus === "late") {
          attendedCount++;
        }
      }
    }
  }

  var statusLabel = isFacultyOverride ? "Present" : (slotWin.isLate ? "Late" : "Present");
  var proofParts = ["Timetable", "GPS:" + distanceM + "m"];
  if (cfg.REQUIRE_ROOM_QR && targetSlot.roomKey) proofParts.push("RoomQR:" + targetSlot.room);
  if (reqDeviceHash) proofParts.push("DeviceLock");
  if (isFacultyOverride) proofParts = ["FacultyOverride"];

  var riskFlag = isFacultyOverride ? "FACULTY_OVERRIDE" : (slotWin.isLate ? "LATE_WINDOW" : "VERIFIED");
  var attPercent = Math.round((attendedCount / conductedCount) * 100) + "%";

  var newRow = [
    nowInfo.dateStr,
    nowInfo.dayName,
    targetSlot.slotId,
    targetSlot.startTime + "-" + targetSlot.endTime,
    "'" + student.sapId,
    student.rollNo,
    student.name,
    student.semester,
    targetSlot.courseCode,
    targetSlot.courseName,
    targetSlot.sessionType,
    targetSlot.room,
    statusLabel,
    proofParts.join(" + "),
    distanceM,
    isNaN(reqAcc) ? 0 : Math.round(reqAcc),
    reqDeviceHash || "N/A",
    riskFlag,
    conductedCount,
    attendedCount,
    attPercent,
    nowInfo.timestamp
  ];

  attSheet.appendRow(newRow);
  rebuildCourseSummary_(ss);

  return createJsonResponse_({
    status: "success",
    message: "Marked " + statusLabel + " for " + student.name + " (" + targetSlot.courseCode + ")",
    record: {
      date: nowInfo.dateStr,
      day: nowInfo.dayName,
      slotId: targetSlot.slotId,
      scheduledTime: targetSlot.startTime + "-" + targetSlot.endTime,
      sapId: student.sapId,
      rollNo: student.rollNo,
      studentName: student.name,
      semester: student.semester,
      courseCode: targetSlot.courseCode,
      courseName: targetSlot.courseName,
      sessionType: targetSlot.sessionType,
      room: targetSlot.room,
      statusRecorded: statusLabel,
      verificationProof: proofParts.join(" + "),
      distanceMeters: distanceM,
      accuracyMeters: isNaN(reqAcc) ? 0 : Math.round(reqAcc),
      riskFlag: riskFlag,
      conducted: conductedCount,
      attended: attendedCount,
      attendancePercent: attPercent,
      timestamp: nowInfo.timestamp
    }
  });
}

function rebuildCourseSummary_(ss) {
  var attSheet = findSheet_(ss, [TAB_ATTENDANCE]);
  var sumSheet = getOrCreateSheet_(ss, TAB_SUMMARY);
  var sumHeaders = [
    "SAP ID", "Roll No", "Student Name", "Semester",
    "Course Code", "Course Name", "Sessions Conducted",
    "Sessions Attended", "Attendance %", "Last Marked"
  ];
  sumSheet.clear();
  styleHeaderRow_(sumSheet, sumHeaders, "#92400E");

  if (!attSheet || attSheet.getLastRow() < 2) return;
  var logs = attSheet.getRange(2, 1, attSheet.getLastRow() - 1, 22).getDisplayValues();
  var map = {};
  var order = [];

  for (var i = 0; i < logs.length; i++) {
    var r = logs[i];
    var sap = String(r[4] || "").trim().replace(/^'/, "");
    var code = String(r[8] || "").trim().toUpperCase();
    if (!sap || !code) continue;
    var key = sap + "|" + code;
    if (!map[key]) {
      map[key] = {
        sapId: "'" + sap,
        rollNo: r[5],
        name: r[6],
        sem: r[7],
        courseCode: code,
        courseName: r[9],
        conducted: 0,
        attended: 0,
        lastMarked: r[21]
      };
      order.push(key);
    }
    map[key].conducted++;
    var st = String(r[12] || "").toLowerCase();
    if (st === "present" || st === "p" || st === "late") {
      map[key].attended++;
    }
    map[key].lastMarked = r[21];
  }

  if (order.length === 0) return;
  var out = order.map(function (k) {
    var item = map[k];
    var pct = Math.round((item.attended / item.conducted) * 100) + "%";
    return [
      item.sapId, item.rollNo, item.name, item.sem,
      item.courseCode, item.courseName, item.conducted,
      item.attended, pct, item.lastMarked
    ];
  });
  sumSheet.getRange(2, 1, out.length, sumHeaders.length).setValues(out);
}

/* ===================================================================
   FACULTY CONSOLE ENDPOINTS (PIN-PROTECTED)
   =================================================================== */

function handleFacultyDashboard_(ss, cfg, slots, nowInfo) {
  var attSheet = findSheet_(ss, [TAB_ATTENDANCE]);
  var records = [];
  if (attSheet && attSheet.getLastRow() > 1) {
    var rows = attSheet.getRange(2, 1, attSheet.getLastRow() - 1, 22).getDisplayValues();
    for (var i = rows.length - 1; i >= 0; i--) {
      var r = rows[i];
      records.push({
        rowNumber: i + 2,
        date: r[0],
        day: r[1],
        slotId: r[2],
        scheduledTime: r[3],
        sapId: String(r[4] || "").replace(/^'/, ""),
        rollNo: r[5],
        studentName: r[6],
        semester: r[7],
        courseCode: r[8],
        courseName: r[9],
        sessionType: r[10],
        room: r[11],
        status: r[12],
        proof: r[13],
        distanceMeters: Number(r[14] || 0),
        accuracyMeters: Number(r[15] || 0),
        deviceHash: r[16],
        riskFlag: r[17],
        attendancePercent: r[20],
        timestamp: r[21]
      });
    }
  }

  return createJsonResponse_({
    status: "success",
    serverNow: {
      dayName: nowInfo.dayName,
      dateStr: nowInfo.dateStr,
      timeHHMM: nowInfo.timeHHMM,
      timestamp: nowInfo.timestamp
    },
    config: sanitizeConfigForClient_(cfg),
    timetable: slots.map(function (s) {
      var win = evaluateSlotWindow_(s, nowInfo, cfg);
      return {
        slotId: s.slotId,
        day: s.day,
        startTime: s.startTime,
        endTime: s.endTime,
        windowMins: s.windowMins,
        courseCode: s.courseCode,
        courseName: s.courseName,
        sessionType: s.sessionType,
        batch: s.batch,
        room: s.room,
        roomKey: s.roomKey,
        radiusM: s.radiusM,
        isOpen: win.isOpen
      };
    }),
    records: records.slice(0, 200)
  });
}

function handleRevokeRecord_(ss, params) {
  var rowNum = parseInt(params.rowNumber, 10);
  var attSheet = findSheet_(ss, [TAB_ATTENDANCE]);
  if (!attSheet || isNaN(rowNum) || rowNum < 2 || rowNum > attSheet.getLastRow()) {
    return createJsonResponse_({ status: "error", message: "Invalid row number to revoke." });
  }
  attSheet.deleteRow(rowNum);
  rebuildCourseSummary_(ss);
  return createJsonResponse_({ status: "success", message: "Attendance record row " + rowNum + " revoked and summary updated." });
}

function handleUpdateConfig_(ss, params) {
  var key = String(params.key || "").trim().toUpperCase();
  var val = String(params.value || "").trim();
  var cfgSheet = findSheet_(ss, [TAB_CONFIG, "Settings"]);
  if (!cfgSheet || !key) {
    return createJsonResponse_({ status: "error", message: "Config sheet or key missing." });
  }
  var rows = cfgSheet.getDataRange().getDisplayValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || "").trim().toUpperCase() === key) {
      cfgSheet.getRange(i + 1, 2).setValue(val);
      return createJsonResponse_({ status: "success", message: key + " updated to " + val });
    }
  }
  cfgSheet.appendRow([key, val, "Added from Faculty Console"]);
  return createJsonResponse_({ status: "success", message: key + " added with value " + val });
}

function createJsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
