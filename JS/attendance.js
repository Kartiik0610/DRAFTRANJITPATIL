/* =========================================================
   DR. RANJIT A. PATIL — SMART TIMETABLE & IN-CLASS ATTENDANCE JS
   SVKM's Dwarkadas J. Sanghvi College of Engineering (DJSCE)
   - Zero-Daily-QR Architecture (Server-Side IST Timetable Gate)
   - Multi-Course Resolution (1 Student enrolled in 2+ courses)
   - Tight Building Geofence + Accuracy Cap + 1-Device-Per-Slot Lock
   - PIN-Locked Faculty Console + 1-Time Permanent Room QR Posters
========================================================= */

(function () {
  "use strict";

  const DEFAULT_APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbyeq889-13xRACv6m2J6IlPKC1AEEhliqOFhR_z7VPU-YbX7fpVKNFUihAZgu3FFdkswQ/exec";

  const STORAGE_KEYS = {
    SCRIPT_URL: "djsce_att_script_url_v3",
    DEVICE_UUID: "djsce_att_device_uuid_v2",
    SLOT_DEVICE_LOCK: "djsce_att_slot_locks_v2",
    LOCAL_LOGS: "djsce_att_logs_v2"
  };

  /* Fallback roster & timetable used only when Google Sheet webhook is offline */
  const FALLBACK_GR_ROSTER = [
    { sapId: "60005240027", rollNo: "M194", name: "Kartik", semester: "VIII", batch: "B1", enrolledCourses: ["DJS23MPC208", "DJS22MEHN1C4"], status: "Active" },
    { sapId: "60005250183", rollNo: "M142", name: "Priyal Manish Patil", semester: "III", batch: "B1", enrolledCourses: ["DJS23MPC203", "DJS23MPC205"], status: "Active" },
    { sapId: "60005250172", rollNo: "M162", name: "Soham Pankey", semester: "III", batch: "B1", enrolledCourses: ["DJS23MPC203", "DJS23MPC205"], status: "Active" },
    { sapId: "60005250107", rollNo: "M161", name: "Siddhanth Iyer", semester: "III", batch: "B2", enrolledCourses: ["DJS23MPC203", "DJS23MPC205"], status: "Active" },
    { sapId: "60005250173", rollNo: "M143", name: "Priyam Datta", semester: "III", batch: "B1", enrolledCourses: ["DJS23MPC203"], status: "Active" },
    { sapId: "60005250180", rollNo: "M183", name: "Vivek Nair", semester: "III", batch: "B2", enrolledCourses: ["DJS23MPC203", "DJS23MPC205"], status: "Active" },
    { sapId: "60004210045", rollNo: "M018", name: "Rohan Mehta", semester: "VII", batch: "B1", enrolledCourses: ["DJS23MPC207", "DJS22MEHN1C4"], status: "Active" },
    { sapId: "60004210001", rollNo: "M001", name: "Aditya Sharma", semester: "II", batch: "B1", enrolledCourses: ["DJS23MPC202"], status: "Active" }
  ];

  const FALLBACK_TIMETABLE = [
    { slotId: "MON-01", day: "Monday", startTime: "09:00", endTime: "10:00", windowMins: 25, courseCode: "DJS23MPC203", courseName: "Engineering Materials", sessionType: "Lecture", batch: "ALL", room: "CR-304", roomKey: "DJS-CR304", radiusM: 120 },
    { slotId: "MON-02", day: "Monday", startTime: "11:15", endTime: "12:15", windowMins: 25, courseCode: "DJS23MPC207", courseName: "Management Information System", sessionType: "Lecture", batch: "ALL", room: "CR-402", roomKey: "DJS-CR402", radiusM: 120 },
    { slotId: "MON-03", day: "Monday", startTime: "14:00", endTime: "16:00", windowMins: 30, courseCode: "DJS23MPC205", courseName: "Python for Mechanical Engineering Lab", sessionType: "Lab", batch: "B1", room: "CAD-LAB-2", roomKey: "DJS-CAD2", radiusM: 100 },
    { slotId: "TUE-01", day: "Tuesday", startTime: "10:00", endTime: "11:00", windowMins: 25, courseCode: "DJS22MEHN1C4", courseName: "Electric Vehicle System Design & Safety", sessionType: "Lecture", batch: "ALL", room: "CR-405", roomKey: "DJS-CR405", radiusM: 120 },
    { slotId: "TUE-02", day: "Tuesday", startTime: "14:00", endTime: "16:00", windowMins: 30, courseCode: "DJS23MPC205", courseName: "Python for Mechanical Engineering Lab", sessionType: "Lab", batch: "B2", room: "CAD-LAB-2", roomKey: "DJS-CAD2", radiusM: 100 },
    { slotId: "WED-01", day: "Wednesday", startTime: "09:00", endTime: "10:00", windowMins: 25, courseCode: "DJS23MPC203", courseName: "Engineering Materials", sessionType: "Lecture", batch: "ALL", room: "CR-304", roomKey: "DJS-CR304", radiusM: 120 },
    { slotId: "WED-02", day: "Wednesday", startTime: "11:15", endTime: "12:15", windowMins: 25, courseCode: "DJS23MPC208", courseName: "Operations Research", sessionType: "Lecture", batch: "ALL", room: "CR-401", roomKey: "DJS-CR401", radiusM: 120 },
    { slotId: "THU-01", day: "Thursday", startTime: "10:00", endTime: "11:00", windowMins: 25, courseCode: "DJS23MPC202", courseName: "Applied Thermodynamics", sessionType: "Lecture", batch: "ALL", room: "CR-204", roomKey: "DJS-CR204", radiusM: 120 },
    { slotId: "THU-02", day: "Thursday", startTime: "13:00", endTime: "14:00", windowMins: 25, courseCode: "DJS22MEHN1C4", courseName: "Electric Vehicle System Design & Safety", sessionType: "Lecture", batch: "ALL", room: "CR-405", roomKey: "DJS-CR405", radiusM: 120 },
    { slotId: "FRI-01", day: "Friday", startTime: "09:00", endTime: "10:00", windowMins: 25, courseCode: "DJS23MPC208", courseName: "Operations Research", sessionType: "Lecture", batch: "ALL", room: "CR-401", roomKey: "DJS-CR401", radiusM: 120 },
    { slotId: "FRI-02", day: "Friday", startTime: "11:15", endTime: "12:15", windowMins: 25, courseCode: "DJS23MPC207", courseName: "Management Information System", sessionType: "Lecture", batch: "ALL", room: "CR-402", roomKey: "DJS-CR402", radiusM: 120 },
    { slotId: "FRI-03", day: "Friday", startTime: "18:00", endTime: "19:30", windowMins: 90, courseCode: "DJS23MPC203", courseName: "Engineering Materials", sessionType: "Lecture", batch: "ALL", room: "CR-304", roomKey: "DJS-CR304", radiusM: 120 },
    { slotId: "SAT-01", day: "Saturday", startTime: "10:00", endTime: "12:00", windowMins: 30, courseCode: "DJS22MEHN1C4", courseName: "Electric Vehicle System Design & Safety", sessionType: "Lab", batch: "ALL", room: "EV-LAB-1", roomKey: "DJS-EV1", radiusM: 100 }
  ];

  const state = {
    config: {
      campusLat: 19.107487,
      campusLng: 72.837233,
      geofenceRadiusM: 120,
      maxGpsAccuracyM: 75,
      requireRoomQr: false,
      deviceLockPerSlot: true,
      allowGraceBeforeMins: 5,
      lateAfterMins: 15,
      facultyName: "Dr. Ranjit A. Patil",
      term: "Academic Term 2026-27"
    },
    isSheetLive: false,
    timetable: [],
    activeSlots: [],
    nextSlot: null,
    serverTimeOffsetMs: 0,
    serverNow: null,

    matchedStudent: null,
    eligibleSlots: [],

    isLocationVerified: false,
    isFacultySimulated: false,
    userLocation: null,
    distanceMeters: null,

    deviceHash: "",
    isSubmitting: false,

    facultyPin: "",
    facultyRecords: [],
    facultyTimetable: []
  };

  let els = {};

  /* =========================================================
     1. INITIALIZATION
  ========================================================= */
  document.addEventListener("DOMContentLoaded", async () => {
    cacheDom();
    bindEvents();
    checkUrlOverrides();

    await initDeviceHash();
    await loadBootstrap();

    startIstClockTicker();
    verifyBuildingLocation();
  });

  function cacheDom() {
    els = {
      termBadge: document.getElementById("termBadge"),
      btnRefreshSchedule: document.getElementById("btnRefreshSchedule"),
      btnOpenFacultyModal: document.getElementById("btnOpenFacultyModal"),
      serverClockDisplay: document.getElementById("serverClockDisplay"),
      scheduleSourceBadge: document.getElementById("scheduleSourceBadge"),
      activeSlotBanner: document.getElementById("activeSlotBanner"),
      slotBannerEyebrow: document.getElementById("slotBannerEyebrow"),
      slotBannerTitle: document.getElementById("slotBannerTitle"),
      slotBannerMeta: document.getElementById("slotBannerMeta"),

      geofenceMetaText: document.getElementById("geofenceMetaText"),
      locationStatusCard: document.getElementById("locationStatusCard"),
      gpsStatusDot: document.getElementById("gpsStatusDot"),
      gpsStatusHeadline: document.getElementById("gpsStatusHeadline"),
      gpsStatusDetails: document.getElementById("gpsStatusDetails"),
      distanceMetricRow: document.getElementById("distanceMetricRow"),
      distanceMetricValue: document.getElementById("distanceMetricValue"),
      radarPin: document.getElementById("radarPin"),
      btnVerifyLocation: document.getElementById("btnVerifyLocation"),

      chkTimetable: document.getElementById("chkTimetable"),
      chkTimetableDesc: document.getElementById("chkTimetableDesc"),
      chkGps: document.getElementById("chkGps"),
      chkGpsDesc: document.getElementById("chkGpsDesc"),
      chkEnrollment: document.getElementById("chkEnrollment"),
      chkEnrollmentDesc: document.getElementById("chkEnrollmentDesc"),
      chkDevice: document.getElementById("chkDevice"),
      chkDeviceDesc: document.getElementById("chkDeviceDesc"),
      chkRoomQr: document.getElementById("chkRoomQr"),
      chkRoomQrDesc: document.getElementById("chkRoomQrDesc"),

      attendanceAlert: document.getElementById("attendanceAlert"),
      alertIcon: document.getElementById("alertIcon"),
      alertMessage: document.getElementById("alertMessage"),
      attendanceForm: document.getElementById("attendanceForm"),
      attSapInput: document.getElementById("attSapInput"),
      attRollInput: document.getElementById("attRollInput"),
      attClearSapBtn: document.getElementById("attClearSapBtn"),
      attClearRollBtn: document.getElementById("attClearRollBtn"),

      grVerifiedBadge: document.getElementById("grVerifiedBadge"),
      grStudentName: document.getElementById("grStudentName"),
      grStudentMeta: document.getElementById("grStudentMeta"),
      enrolledCoursesPills: document.getElementById("enrolledCoursesPills"),

      attSlotSelect: document.getElementById("attSlotSelect"),
      slotSelectHint: document.getElementById("slotSelectHint"),
      roomKeyField: document.getElementById("roomKeyField"),
      attRoomKeyInput: document.getElementById("attRoomKeyInput"),

      btnSubmitAttendance: document.getElementById("btnSubmitAttendance"),
      btnResetAttForm: document.getElementById("btnResetAttForm"),
      geofenceLockNotice: document.getElementById("geofenceLockNotice"),

      attendanceReceiptSection: document.getElementById("attendanceReceiptSection"),
      rcptStatusBadge: document.getElementById("rcptStatusBadge"),
      rcptStudentName: document.getElementById("rcptStudentName"),
      rcptSapRoll: document.getElementById("rcptSapRoll"),
      rcptCourseName: document.getElementById("rcptCourseName"),
      rcptSlotRoom: document.getElementById("rcptSlotRoom"),
      rcptProofTag: document.getElementById("rcptProofTag"),
      rcptStanding: document.getElementById("rcptStanding"),
      rcptSemester: document.getElementById("rcptSemester"),
      rcptTimestamp: document.getElementById("rcptTimestamp"),
      rcptSyncMessage: document.getElementById("rcptSyncMessage"),
      btnMarkAnother: document.getElementById("btnMarkAnother"),

      ttDayFilter: document.getElementById("ttDayFilter"),
      timetableGrid: document.getElementById("timetableGrid"),

      facultyModal: document.getElementById("facultyModal"),
      btnCloseFacultyModal: document.getElementById("btnCloseFacultyModal"),
      facultyPinGate: document.getElementById("facultyPinGate"),
      facultyPinInput: document.getElementById("facultyPinInput"),
      btnVerifyFacultyPin: document.getElementById("btnVerifyFacultyPin"),
      facultyPinError: document.getElementById("facultyPinError"),
      facultyConsoleBody: document.getElementById("facultyConsoleBody"),
      facultyTabs: document.querySelectorAll(".faculty-tab"),
      tabAudit: document.getElementById("tabAudit"),
      tabConfig: document.getElementById("tabConfig"),
      tabPosters: document.getElementById("tabPosters"),
      kpiTotalMarks: document.getElementById("kpiTotalMarks"),
      kpiTodayMarks: document.getElementById("kpiTodayMarks"),
      kpiFlaggedMarks: document.getElementById("kpiFlaggedMarks"),
      ovSapInput: document.getElementById("ovSapInput"),
      ovSlotSelect: document.getElementById("ovSlotSelect"),
      btnFacultyOverrideMark: document.getElementById("btnFacultyOverrideMark"),
      facultySearchInput: document.getElementById("facultySearchInput"),
      btnRefreshFacultyData: document.getElementById("btnRefreshFacultyData"),
      facultyRecordsBody: document.getElementById("facultyRecordsBody"),
      btnSetupSheetsRemote: document.getElementById("btnSetupSheetsRemote"),
      remoteSetupStatus: document.getElementById("remoteSetupStatus"),
      chkRequireRoomQrToggle: document.getElementById("chkRequireRoomQrToggle"),
      btnSaveRoomQrSetting: document.getElementById("btnSaveRoomQrSetting"),
      chkFacultySimToggle: document.getElementById("chkFacultySimToggle"),
      facultyScriptUrlInput: document.getElementById("facultyScriptUrlInput"),
      btnSaveScriptUrl: document.getElementById("btnSaveScriptUrl"),
      roomPostersGrid: document.getElementById("roomPostersGrid"),
      btnPrintRoomPosters: document.getElementById("btnPrintRoomPosters")
    };
  }

  function bindEvents() {
    if (els.btnRefreshSchedule) {
      els.btnRefreshSchedule.addEventListener("click", loadBootstrap);
    }
    if (els.btnVerifyLocation) {
      els.btnVerifyLocation.addEventListener("click", verifyBuildingLocation);
    }
    if (els.attSapInput) {
      els.attSapInput.addEventListener("input", debounce(handleStudentLookup, 260));
    }
    if (els.attRollInput) {
      els.attRollInput.addEventListener("input", debounce(handleStudentLookup, 260));
    }
    if (els.attClearSapBtn) {
      els.attClearSapBtn.addEventListener("click", () => {
        els.attSapInput.value = "";
        els.attSapInput.focus();
        handleStudentLookup();
      });
    }
    if (els.attClearRollBtn) {
      els.attClearRollBtn.addEventListener("click", () => {
        els.attRollInput.value = "";
        els.attRollInput.focus();
        handleStudentLookup();
      });
    }
    if (els.attSlotSelect) {
      els.attSlotSelect.addEventListener("change", evaluateAllGates);
    }
    if (els.attRoomKeyInput) {
      els.attRoomKeyInput.addEventListener("input", evaluateAllGates);
    }
    if (els.btnSubmitAttendance) {
      els.btnSubmitAttendance.addEventListener("click", submitAttendance);
    }
    if (els.btnResetAttForm) {
      els.btnResetAttForm.addEventListener("click", resetForm);
    }
    if (els.btnMarkAnother) {
      els.btnMarkAnother.addEventListener("click", () => {
        els.attendanceReceiptSection.style.display = "none";
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
    if (els.ttDayFilter) {
      els.ttDayFilter.addEventListener("change", renderTimetableGrid);
    }

    // Faculty Console events
    if (els.btnOpenFacultyModal) {
      els.btnOpenFacultyModal.addEventListener("click", openFacultyModal);
    }
    if (els.btnCloseFacultyModal) {
      els.btnCloseFacultyModal.addEventListener("click", closeFacultyModal);
    }
    if (els.facultyModal) {
      els.facultyModal.addEventListener("click", (e) => {
        if (e.target === els.facultyModal) closeFacultyModal();
      });
    }
    if (els.btnVerifyFacultyPin) {
      els.btnVerifyFacultyPin.addEventListener("click", unlockFacultyConsole);
    }
    if (els.facultyPinInput) {
      els.facultyPinInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") unlockFacultyConsole();
      });
    }
    if (els.facultyTabs) {
      els.facultyTabs.forEach((tab) => {
        tab.addEventListener("click", () => switchFacultyTab(tab.dataset.tab));
      });
    }
    if (els.btnRefreshFacultyData) {
      els.btnRefreshFacultyData.addEventListener("click", fetchFacultyDashboard);
    }
    if (els.facultySearchInput) {
      els.facultySearchInput.addEventListener("input", renderFacultyRecordsTable);
    }
    if (els.btnFacultyOverrideMark) {
      els.btnFacultyOverrideMark.addEventListener("click", submitFacultyOverride);
    }
    if (els.btnSetupSheetsRemote) {
      els.btnSetupSheetsRemote.addEventListener("click", runRemoteSheetSetup);
    }
    if (els.btnSaveRoomQrSetting) {
      els.btnSaveRoomQrSetting.addEventListener("click", saveRoomQrSetting);
    }
    if (els.chkFacultySimToggle) {
      els.chkFacultySimToggle.addEventListener("change", toggleFacultySimulation);
    }
    if (els.btnSaveScriptUrl) {
      els.btnSaveScriptUrl.addEventListener("click", saveScriptUrlSetting);
    }
    if (els.btnPrintRoomPosters) {
      els.btnPrintRoomPosters.addEventListener("click", printRoomPosters);
    }
  }

  function getScriptUrl() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SCRIPT_URL);
      if (saved && saved.startsWith("https://script.google.com/")) return saved.trim();
    } catch (e) {}
    return DEFAULT_APPS_SCRIPT_URL;
  }

  function checkUrlOverrides() {
    const params = new URLSearchParams(window.location.search);
    const scriptUrl = params.get("script");
    if (scriptUrl && scriptUrl.startsWith("https://script.google.com/")) {
      localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, scriptUrl.trim());
    }
    const rkey = params.get("rkey") || params.get("key") || "";
    if (rkey && els.attRoomKeyInput) {
      els.attRoomKeyInput.value = rkey.trim();
    }
    const sap = params.get("sap");
    const roll = params.get("roll");
    if (sap && els.attSapInput) els.attSapInput.value = sap.trim();
    if (roll && els.attRollInput) els.attRollInput.value = roll.trim();
  }

  /* =========================================================
     2. DEVICE INTEGRITY HASH (1-DEVICE-1-STUDENT-PER-SLOT)
  ========================================================= */
  async function initDeviceHash() {
    let uuid = "";
    try {
      uuid = localStorage.getItem(STORAGE_KEYS.DEVICE_UUID) || "";
      if (!uuid) {
        uuid = "dev_" + Math.random().toString(36).slice(2) + "_" + Date.now().toString(36);
        localStorage.setItem(STORAGE_KEYS.DEVICE_UUID, uuid);
      }
    } catch (e) {
      uuid = "mem_" + Date.now().toString(36);
    }

    const rawSignal = [
      uuid,
      navigator.platform || "",
      screen.width + "x" + screen.height,
      Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      navigator.hardwareConcurrency || 0
    ].join("|");

    try {
      if (window.crypto && window.crypto.subtle) {
        const buf = new TextEncoder().encode(rawSignal);
        const hashBuf = await window.crypto.subtle.digest("SHA-256", buf);
        state.deviceHash = Array.from(new Uint8Array(hashBuf))
          .slice(0, 8)
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      } else {
        state.deviceHash = btoa(rawSignal).replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
      }
    } catch (e) {
      state.deviceHash = uuid.slice(0, 16);
    }
  }

  /* =========================================================
     3. TIMETABLE & IST CLOCK ENGINE
  ========================================================= */
  function getLocalIstInfo() {
    const now = new Date(Date.now() + state.serverTimeOffsetMs);
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).formatToParts(now);

    const map = {};
    parts.forEach((p) => { map[p.type] = p.value; });
    const hh = parseInt(map.hour, 10) % 24;
    const mm = parseInt(map.minute, 10);
    return {
      dayName: map.weekday,
      dateStr: `${map.day}/${map.month}/${map.year}`,
      timeHHMM: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
      timeFull: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${map.second}`,
      nowMins: hh * 60 + mm
    };
  }

  function parseMinutes(hhmm) {
    const m = String(hhmm || "").trim().match(/^(\d{1,2}):(\d{2})/);
    if (!m) return -1;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  function recomputeActiveSlotsLocally() {
    const nowInfo = getLocalIstInfo();
    const graceBefore = Number(state.config.allowGraceBeforeMins || 5);
    const lateAfter = Number(state.config.lateAfterMins || 15);

    state.timetable.forEach((slot) => {
      const startMin = parseMinutes(slot.startTime);
      const endMin = parseMinutes(slot.endTime);
      const winMins = Number(slot.windowMins || 25);
      const isToday = slot.day.toLowerCase() === nowInfo.dayName.toLowerCase();
      const closeMin = winMins >= (endMin - startMin) ? endMin : Math.min(endMin, startMin + winMins);
      const openMin = startMin - graceBefore;

      slot.isOpen = isToday && nowInfo.nowMins >= openMin && nowInfo.nowMins <= closeMin;
      slot.isLate = slot.isOpen && nowInfo.nowMins > (startMin + lateAfter);
      slot.minsRemaining = slot.isOpen ? Math.max(0, closeMin - nowInfo.nowMins) : 0;
    });

    state.activeSlots = state.timetable.filter((s) => s.isOpen);
    state.nextSlot = findNextSlot(state.timetable, nowInfo);
  }

  function findNextSlot(slots, nowInfo) {
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayIdx = days.findIndex((d) => d.toLowerCase() === nowInfo.dayName.toLowerCase());
    let best = null;
    let bestDelta = 999999;

    slots.forEach((s) => {
      const sIdx = days.findIndex((d) => d.toLowerCase() === s.day.toLowerCase());
      if (sIdx < 0) return;
      const startMin = parseMinutes(s.startTime);
      let delta = ((sIdx - todayIdx + 7) % 7) * 1440 + (startMin - nowInfo.nowMins);
      if (delta <= 0) delta += 7 * 1440;
      if (delta < bestDelta) {
        bestDelta = delta;
        best = s;
      }
    });
    return best;
  }

  async function loadBootstrap() {
    const url = getScriptUrl();
    if (els.facultyScriptUrlInput) els.facultyScriptUrlInput.value = url;

    try {
      const res = await fetch(`${url}?action=getBootstrap&t=${Date.now()}`);
      if (res.ok) {
        const json = await res.json();
        if (json && json.status === "success" && Array.isArray(json.timetable)) {
          state.isSheetLive = true;
          state.config = { ...state.config, ...(json.config || {}) };
          state.timetable = json.timetable;
          state.serverNow = json.serverNow;

          if (json.serverNow && json.serverNow.timeHHMM) {
            const localNow = getLocalIstInfo();
            const srvMins = parseMinutes(json.serverNow.timeHHMM);
            const locMins = localNow.nowMins;
            state.serverTimeOffsetMs = (srvMins - locMins) * 60000;
          }
          if (els.scheduleSourceBadge) {
            els.scheduleSourceBadge.textContent = "🟢 Live Google Sheet Sync";
          }
        }
      }
    } catch (err) {
      console.warn("Bootstrap fetch fell back to built-in schedule:", err);
    }

    if (!state.isSheetLive || state.timetable.length === 0) {
      state.timetable = FALLBACK_TIMETABLE.map((s) => ({ ...s }));
      if (els.scheduleSourceBadge) {
        els.scheduleSourceBadge.textContent = "🟡 Demo Schedule (Deploy Updated GAS for Live Sheet)";
      }
    }

    applyConfigToUi();
    recomputeActiveSlotsLocally();
    renderScheduleBanner();
    renderTimetableGrid();

    if (els.attSapInput.value.trim() || els.attRollInput.value.trim()) {
      await handleStudentLookup();
    } else {
      evaluateAllGates();
    }
  }

  function applyConfigToUi() {
    if (els.termBadge && state.config.term) {
      els.termBadge.textContent = state.config.term;
    }
    if (els.geofenceMetaText) {
      els.geofenceMetaText.innerHTML = `Building Perimeter: <code>&le; ${state.config.geofenceRadiusM}m</code> &bull; Max GPS Error: <code>&le; ${state.config.maxGpsAccuracyM}m</code>`;
    }
    const reqQr = !!state.config.requireRoomQr;
    if (els.roomKeyField) els.roomKeyField.style.display = reqQr ? "block" : "none";
    if (els.chkRoomQr) els.chkRoomQr.style.display = reqQr ? "flex" : "none";
    if (els.chkRequireRoomQrToggle) els.chkRequireRoomQrToggle.checked = reqQr;
  }

  function startIstClockTicker() {
    const tick = () => {
      const nowInfo = getLocalIstInfo();
      if (els.serverClockDisplay) {
        els.serverClockDisplay.textContent = `${nowInfo.dayName}, ${nowInfo.dateStr} • ${nowInfo.timeFull} IST`;
      }
    };
    tick();
    setInterval(tick, 1000);
    setInterval(() => {
      recomputeActiveSlotsLocally();
      renderScheduleBanner();
      resolveStudentEligibleSlots();
      evaluateAllGates();
    }, 30000);
  }

  function renderScheduleBanner() {
    if (!els.activeSlotBanner) return;
    if (state.activeSlots.length > 0) {
      els.activeSlotBanner.classList.add("slot-live");
      els.activeSlotBanner.classList.remove("slot-closed");
      const first = state.activeSlots[0];
      const extraCount = state.activeSlots.length > 1 ? ` (+${state.activeSlots.length - 1} more active)` : "";
      els.slotBannerEyebrow.textContent = `🟢 CLASS IN SESSION${extraCount}`;
      els.slotBannerTitle.textContent = `${first.courseName} (${first.courseCode})`;
      els.slotBannerMeta.textContent = `${first.sessionType} • Room ${first.room} • ${first.startTime}–${first.endTime} • Check-in closes in ${first.minsRemaining} min${first.isLate ? " (Late window)" : ""}`;
    } else {
      els.activeSlotBanner.classList.remove("slot-live");
      els.activeSlotBanner.classList.add("slot-closed");
      els.slotBannerEyebrow.textContent = "🔒 NO LECTURE OR LAB SCHEDULED RIGHT NOW";
      els.slotBannerTitle.textContent = "Attendance Window Closed";
      if (state.nextSlot) {
        els.slotBannerMeta.textContent = `Next Class: ${state.nextSlot.day} ${state.nextSlot.startTime} — ${state.nextSlot.courseName} (${state.nextSlot.courseCode}) in ${state.nextSlot.room}`;
      } else {
        els.slotBannerMeta.textContent = "No upcoming slots configured in Timetable.";
      }
    }
  }

  /* =========================================================
     4. BUILDING GEOFENCE + GPS ACCURACY VERIFIER
  ========================================================= */
  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function verifyBuildingLocation() {
    if (state.isFacultySimulated) return;
    if (!navigator.geolocation) {
      updateLocationUi("error", 0, 0, "Geolocation is not supported by this browser.");
      return;
    }

    updateLocationUi("checking", 0, 0, "Acquiring high-accuracy GPS fix (2-sample check)...");
    navigator.geolocation.getCurrentPosition(
      (pos1) => {
        // Brief second sample to reduce stale cached GPS spoofing
        setTimeout(() => {
          navigator.geolocation.getCurrentPosition(
            (pos2) => handleGpsSuccess(pos2),
            () => handleGpsSuccess(pos1),
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
          );
        }, 700);
      },
      (err) => handleGpsError(err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  function handleGpsSuccess(pos) {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const acc = Math.round(pos.coords.accuracy || 0);
    const dist = Math.round(haversineMeters(lat, lng, state.config.campusLat, state.config.campusLng));

    state.userLocation = { latitude: lat, longitude: lng, accuracy: acc };
    state.distanceMeters = dist;

    const maxRadius = getEffectiveRadius();
    const maxAcc = Number(state.config.maxGpsAccuracyM || 75);

    if (dist <= maxRadius && acc <= maxAcc) {
      state.isLocationVerified = true;
      updateLocationUi("inside", dist, acc, `Inside building perimeter (${dist}m from DJSCE • GPS ±${acc}m).`);
    } else if (dist <= maxRadius && acc > maxAcc) {
      state.isLocationVerified = false;
      updateLocationUi("outside", dist, acc, `GPS accuracy too coarse (±${acc}m; limit ±${maxAcc}m). Enable Precise Location / move near classroom window.`);
    } else {
      state.isLocationVerified = false;
      updateLocationUi("outside", dist, acc, `Outside classroom building perimeter (${dist}m away; limit ${maxRadius}m).`);
    }
    evaluateAllGates();
  }

  function handleGpsError(err) {
    state.isLocationVerified = false;
    const msgs = {
      1: "Location permission denied. Allow GPS access in browser settings.",
      2: "GPS position unavailable. Turn on device location services.",
      3: "GPS request timed out. Tap Verify Building Location again."
    };
    updateLocationUi("error", 0, 0, msgs[err.code] || "Unable to verify device GPS.");
    evaluateAllGates();
  }

  function getEffectiveRadius() {
    const selectedSlot = getSelectedEligibleSlot();
    return Number((selectedSlot && selectedSlot.radiusM) || state.config.geofenceRadiusM || 120);
  }

  function updateLocationUi(status, dist, acc, detail) {
    els.locationStatusCard.classList.remove("status-inside", "status-outside", "status-error", "status-simulated");
    if (status === "inside" || status === "simulated") {
      els.locationStatusCard.classList.add(status === "simulated" ? "status-simulated" : "status-inside");
      els.gpsStatusDot.style.background = "#15803D";
      els.gpsStatusHeadline.textContent = status === "simulated" ? "Faculty Evaluation: Building Verified" : "Verified Inside Building";
      els.distanceMetricRow.style.display = "flex";
      els.distanceMetricValue.textContent = `${dist}m (GPS ±${acc}m)`;
      els.radarPin.textContent = "📍✅";
    } else if (status === "checking") {
      els.gpsStatusDot.style.background = "#B45309";
      els.gpsStatusHeadline.textContent = "Verifying Building Coordinates...";
      els.distanceMetricRow.style.display = "none";
      els.radarPin.textContent = "📍🛰️";
    } else {
      els.locationStatusCard.classList.add("status-outside");
      els.gpsStatusDot.style.background = "#B91C1C";
      els.gpsStatusHeadline.textContent = "Location Verification Failed";
      els.distanceMetricRow.style.display = dist > 0 ? "flex" : "none";
      els.distanceMetricValue.textContent = `${dist}m (GPS ±${acc}m)`;
      els.radarPin.textContent = "📍⚠️";
    }
    els.gpsStatusDetails.textContent = detail;
  }

  /* =========================================================
     5. STUDENT G.R. LOOKUP & 2-COURSE RESOLVER
  ========================================================= */
  async function handleStudentLookup() {
    const sap = els.attSapInput.value.trim();
    const roll = els.attRollInput.value.trim().toUpperCase();

    if (!sap && !roll) {
      state.matchedStudent = null;
      state.eligibleSlots = [];
      els.grVerifiedBadge.style.display = "none";
      populateSlotDropdown();
      evaluateAllGates();
      return;
    }

    let student = null;
    if (state.isSheetLive) {
      try {
        const url = new URL(getScriptUrl());
        url.searchParams.set("action", "lookupStudent");
        if (sap) url.searchParams.set("sapId", sap);
        if (roll) url.searchParams.set("rollNo", roll);
        const res = await fetch(url.toString());
        if (res.ok) {
          const json = await res.json();
          if (json.status === "success" && json.student) {
            student = json.student;
          }
        }
      } catch (e) {}
    }

    if (!student) {
      student = FALLBACK_GR_ROSTER.find(
        (s) => (sap && s.sapId === sap) || (roll && s.rollNo.toUpperCase() === roll)
      ) || null;
    }

    if (student) {
      state.matchedStudent = student;
      if (!sap && els.attSapInput) els.attSapInput.value = student.sapId;
      if (!roll && els.attRollInput) els.attRollInput.value = student.rollNo;
      renderStudentCard(student);
    } else {
      state.matchedStudent = null;
      renderUnregisteredCard(sap || roll);
    }

    resolveStudentEligibleSlots();
    evaluateAllGates();
  }

  function renderStudentCard(student) {
    els.grVerifiedBadge.classList.remove("gr-unregistered");
    els.grVerifiedBadge.style.display = "block";
    els.grStudentName.textContent = student.name;
    els.grStudentMeta.textContent = `SAP: ${student.sapId} | Roll: ${student.rollNo} | Sem: ${student.semester} | Batch: ${student.batch || "ALL"}`;

    const activeCodes = new Set(state.activeSlots.map((s) => s.courseCode.toUpperCase()));
    els.enrolledCoursesPills.innerHTML = "";

    (student.enrolledCourses || []).forEach((code) => {
      const upper = code.toUpperCase();
      const isLive = activeCodes.has(upper);
      const pill = document.createElement("span");
      pill.className = `course-pill ${isLive ? "pill-live" : "pill-locked"}`;
      pill.textContent = isLive ? `🟢 ${upper} (Scheduled Now)` : `🔒 ${upper} (Not Scheduled Now)`;
      els.enrolledCoursesPills.appendChild(pill);
    });
  }

  function renderUnregisteredCard(identifier) {
    els.grVerifiedBadge.classList.add("gr-unregistered");
    els.grVerifiedBadge.style.display = "block";
    els.grStudentName.textContent = "Not Found in Master G.R.";
    els.grStudentMeta.textContent = `Identifier "${identifier}" is not registered in G.R. Contact Dr. Patil.`;
    els.enrolledCoursesPills.innerHTML = "";
  }

  function resolveStudentEligibleSlots() {
    if (!state.matchedStudent) {
      state.eligibleSlots = [];
      populateSlotDropdown();
      return;
    }
    const enrolled = new Set((state.matchedStudent.enrolledCourses || []).map((c) => c.toUpperCase()));
    const stBatch = (state.matchedStudent.batch || "ALL").toUpperCase();

    state.eligibleSlots = state.activeSlots.filter((slot) => {
      const courseMatch = enrolled.has(slot.courseCode.toUpperCase());
      const batchMatch = slot.batch === "ALL" || stBatch === "ALL" || slot.batch === stBatch;
      return courseMatch && batchMatch;
    });

    populateSlotDropdown();
  }

  function populateSlotDropdown() {
    els.attSlotSelect.innerHTML = "";

    if (state.activeSlots.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No lecture/lab scheduled right now";
      els.attSlotSelect.appendChild(opt);
      return;
    }

    if (!state.matchedStudent) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Enter SAP ID / Roll No to match your enrolled course...";
      els.attSlotSelect.appendChild(opt);
      return;
    }

    if (state.eligibleSlots.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "None of your enrolled courses are scheduled right now";
      els.attSlotSelect.appendChild(opt);
      return;
    }

    state.eligibleSlots.forEach((slot) => {
      const opt = document.createElement("option");
      opt.value = slot.slotId;
      opt.textContent = `${slot.courseName} (${slot.courseCode}) • ${slot.sessionType} • ${slot.room} [${slot.startTime}–${slot.endTime}]`;
      els.attSlotSelect.appendChild(opt);
    });
  }

  function getSelectedEligibleSlot() {
    const id = els.attSlotSelect ? els.attSlotSelect.value : "";
    return state.eligibleSlots.find((s) => s.slotId === id) || null;
  }

  /* =========================================================
     6. 5-LAYER SECURITY GATE EVALUATOR
  ========================================================= */
  function setCheckState(el, descEl, stateName, text) {
    if (!el || !descEl) return;
    el.classList.remove("state-pass", "state-fail", "state-warn");
    const dot = el.querySelector(".sec-dot");
    if (stateName === "pass") {
      el.classList.add("state-pass");
      if (dot) dot.textContent = "✅";
    } else if (stateName === "fail") {
      el.classList.add("state-fail");
      if (dot) dot.textContent = "❌";
    } else if (stateName === "warn") {
      el.classList.add("state-warn");
      if (dot) dot.textContent = "⚠️";
    } else {
      if (dot) dot.textContent = "⏳";
    }
    descEl.textContent = text;
  }

  function getLocalDeviceSlotConflict(slotId) {
    if (!state.config.deviceLockPerSlot || !slotId || !state.matchedStudent) return false;
    try {
      const locks = JSON.parse(localStorage.getItem(STORAGE_KEYS.SLOT_DEVICE_LOCK) || "{}");
      const todayKey = `${getLocalIstInfo().dateStr}|${slotId}`;
      const recordedSap = locks[todayKey];
      return recordedSap && recordedSap !== state.matchedStudent.sapId;
    } catch (e) {
      return false;
    }
  }

  function evaluateAllGates() {
    const selectedSlot = getSelectedEligibleSlot();

    // Gate 1: Timetable
    const ttPass = state.activeSlots.length > 0;
    setCheckState(
      els.chkTimetable,
      els.chkTimetableDesc,
      ttPass ? "pass" : "fail",
      ttPass
        ? `${state.activeSlots.length} scheduled session(s) open right now`
        : "Outside scheduled lecture/lab window"
    );

    // Gate 2: GPS
    const gpsPass = state.isLocationVerified;
    setCheckState(
      els.chkGps,
      els.chkGpsDesc,
      gpsPass ? "pass" : "fail",
      gpsPass
        ? `Building perimeter verified (${state.distanceMeters}m)`
        : "Must be inside classroom building perimeter with high-accuracy GPS"
    );

    // Gate 3: Multi-Course Enrollment
    let enrPass = false;
    if (!state.matchedStudent) {
      setCheckState(els.chkEnrollment, els.chkEnrollmentDesc, "pending", "Enter SAP ID or Roll No to verify G.R. enrollment");
    } else if (selectedSlot) {
      enrPass = true;
      setCheckState(els.chkEnrollment, els.chkEnrollmentDesc, "pass", `Enrolled & matched to ${selectedSlot.courseCode} (${selectedSlot.slotId})`);
    } else {
      setCheckState(els.chkEnrollment, els.chkEnrollmentDesc, "fail", `Enrolled in ${(state.matchedStudent.enrolledCourses || []).join(", ")} — none active right now`);
    }

    // Gate 4: Device Integrity
    const conflict = selectedSlot ? getLocalDeviceSlotConflict(selectedSlot.slotId) : false;
    const devPass = !conflict;
    setCheckState(
      els.chkDevice,
      els.chkDeviceDesc,
      devPass ? "pass" : "fail",
      devPass
        ? `Device token active (${state.deviceHash.slice(0, 8)}…)`
        : "This device already marked another student for this slot (proxy blocked)"
    );

    // Gate 5: Static Room QR (only if enabled)
    let roomPass = true;
    if (state.config.requireRoomQr) {
      const val = (els.attRoomKeyInput.value || "").trim();
      roomPass = val.length >= 3;
      setCheckState(
        els.chkRoomQr,
        els.chkRoomQrDesc,
        roomPass ? "pass" : "warn",
        roomPass ? "Classroom wall key entered" : "Scan classroom wall QR or enter Room Key"
      );
    }

    const allPass = ttPass && gpsPass && enrPass && devPass && roomPass;
    els.btnSubmitAttendance.disabled = !allPass;

    if (allPass) {
      els.geofenceLockNotice.style.display = "none";
    } else {
      els.geofenceLockNotice.style.display = "block";
      if (!ttPass) els.geofenceLockNotice.textContent = "🔒 Locked: No scheduled lecture/lab is active at this IST time.";
      else if (!gpsPass) els.geofenceLockNotice.textContent = "🔒 Locked: Building GPS verification is required.";
      else if (!enrPass) els.geofenceLockNotice.textContent = "🔒 Locked: Enter a valid SAP/Roll enrolled in the live scheduled course.";
      else if (!devPass) els.geofenceLockNotice.textContent = "🔒 Locked: 1-device-per-slot limit reached on this browser.";
      else els.geofenceLockNotice.textContent = "🔒 Locked: Enter or scan the static Classroom Room Key.";
    }
  }

  /* =========================================================
     7. SUBMIT ATTENDANCE
  ========================================================= */
  async function submitAttendance() {
    if (state.isSubmitting) return;
    const slot = getSelectedEligibleSlot();
    if (!slot || !state.matchedStudent || !state.isLocationVerified) {
      showAlert("error", "Please satisfy all verification gates before submitting.");
      return;
    }

    state.isSubmitting = true;
    setSubmitLoading(true);
    showAlert("info", `Verifying & recording attendance for ${state.matchedStudent.name} in ${slot.courseCode}...`);

    let serverRecord = null;
    let syncedToSheet = false;

    try {
      const url = new URL(getScriptUrl());
      url.searchParams.set("action", "markAttendance");
      url.searchParams.set("sapId", state.matchedStudent.sapId);
      url.searchParams.set("rollNo", state.matchedStudent.rollNo);
      url.searchParams.set("courseCode", slot.courseCode);
      url.searchParams.set("slotId", slot.slotId);
      url.searchParams.set("roomKey", (els.attRoomKeyInput.value || "").trim());
      url.searchParams.set("deviceHash", state.deviceHash);
      url.searchParams.set("lat", state.userLocation ? state.userLocation.latitude : state.config.campusLat);
      url.searchParams.set("lng", state.userLocation ? state.userLocation.longitude : state.config.campusLng);
      url.searchParams.set("accuracy", state.userLocation ? state.userLocation.accuracy : 10);

      const res = await fetch(url.toString(), { method: "GET", cache: "no-cache" });
      if (res.ok) {
        const json = await res.json();
        if (json.status === "success" && json.record) {
          serverRecord = json.record;
          syncedToSheet = true;
        } else if (json.status === "error") {
          state.isSubmitting = false;
          setSubmitLoading(false);
          showAlert("error", `Blocked by Server Security: ${json.message}`);
          return;
        }
      }
    } catch (err) {
      console.warn("Apps Script unreachable; recording local fallback.", err);
    }

    const nowInfo = getLocalIstInfo();
    const record = serverRecord || {
      date: nowInfo.dateStr,
      day: nowInfo.dayName,
      slotId: slot.slotId,
      scheduledTime: `${slot.startTime}-${slot.endTime}`,
      sapId: state.matchedStudent.sapId,
      rollNo: state.matchedStudent.rollNo,
      studentName: state.matchedStudent.name,
      semester: state.matchedStudent.semester,
      courseCode: slot.courseCode,
      courseName: slot.courseName,
      sessionType: slot.sessionType,
      room: slot.room,
      statusRecorded: slot.isLate ? "Late" : "Present",
      verificationProof: `Timetable + GPS:${state.distanceMeters || 0}m + DeviceLock`,
      conducted: 1,
      attended: 1,
      attendancePercent: "100%",
      timestamp: `${nowInfo.dateStr} ${nowInfo.timeFull}`
    };

    // Save 1-device-1-student lock locally for this slot
    try {
      const locks = JSON.parse(localStorage.getItem(STORAGE_KEYS.SLOT_DEVICE_LOCK) || "{}");
      locks[`${record.date}|${record.slotId}`] = record.sapId;
      localStorage.setItem(STORAGE_KEYS.SLOT_DEVICE_LOCK, JSON.stringify(locks));
    } catch (e) {}

    state.isSubmitting = false;
    setSubmitLoading(false);
    renderReceipt(record, syncedToSheet);
    showAlert("success", `✅ Recorded ${record.statusRecorded} for ${record.studentName} in ${record.courseCode}.`);
  }

  function setSubmitLoading(loading) {
    const textSpan = els.btnSubmitAttendance.querySelector(".btn-text");
    const spinner = els.btnSubmitAttendance.querySelector(".btn-spinner");
    els.btnSubmitAttendance.disabled = loading;
    if (textSpan) textSpan.textContent = loading ? "Verifying with Server..." : "Mark Attendance as Present";
    if (spinner) spinner.style.display = loading ? "inline-block" : "none";
  }

  function renderReceipt(rec, syncedToSheet) {
    els.rcptStatusBadge.textContent = `✓ MARKED AS ${String(rec.statusRecorded || "PRESENT").toUpperCase()}`;
    els.rcptStudentName.textContent = rec.studentName;
    els.rcptSapRoll.textContent = `${rec.sapId} / ${rec.rollNo}`;
    els.rcptCourseName.textContent = `${rec.courseName} (${rec.courseCode})`;
    els.rcptSlotRoom.textContent = `${rec.slotId} (${rec.scheduledTime}) • Room ${rec.room}`;
    els.rcptProofTag.textContent = rec.verificationProof;
    els.rcptStanding.textContent = `${rec.attended} / ${rec.conducted} (${rec.attendancePercent})`;
    els.rcptSemester.textContent = `Semester ${rec.semester}`;
    els.rcptTimestamp.textContent = rec.timestamp;
    els.rcptSyncMessage.innerHTML = syncedToSheet
      ? `<strong>Synced to Google Sheet:</strong> Logged in <code>Attendance record</code> &amp; updated in <code>Course Summary</code>.`
      : `<strong>Saved Locally (Offline Fallback):</strong> Deploy updated <code>google-apps-script-attendance.js</code> to sync directly to Google Sheets.`;

    els.attendanceReceiptSection.style.display = "block";
    els.attendanceReceiptSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetForm() {
    els.attendanceForm.reset();
    state.matchedStudent = null;
    state.eligibleSlots = [];
    els.grVerifiedBadge.style.display = "none";
    els.attendanceReceiptSection.style.display = "none";
    els.attendanceAlert.style.display = "none";
    populateSlotDropdown();
    evaluateAllGates();
  }

  /* =========================================================
     8. WEEKLY TIMETABLE GRID
  ========================================================= */
  function renderTimetableGrid() {
    if (!els.timetableGrid) return;
    const filter = els.ttDayFilter ? els.ttDayFilter.value : "ALL";
    const todayName = getLocalIstInfo().dayName;

    const list = state.timetable.filter((s) => {
      if (filter === "ALL") return true;
      if (filter === "TODAY") return s.day.toLowerCase() === todayName.toLowerCase();
      return s.day.toLowerCase() === filter.toLowerCase();
    });

    els.timetableGrid.innerHTML = "";
    if (list.length === 0) {
      els.timetableGrid.innerHTML = `<div class="tt-card"><div class="tt-card-title">No classes scheduled for ${filter}.</div></div>`;
      return;
    }

    list.forEach((s) => {
      const card = document.createElement("div");
      card.className = `tt-card ${s.isOpen ? "tt-card-live" : ""}`;
      card.innerHTML = `
        <div class="tt-card-top">
          <span>${s.day} &bull; ${s.startTime}–${s.endTime}</span>
          <span>${s.isOpen ? "🟢 LIVE" : s.slotId}</span>
        </div>
        <div class="tt-card-title">${escapeHtml(s.courseName)} (${escapeHtml(s.courseCode)})</div>
        <div class="tt-card-meta">${escapeHtml(s.sessionType)} &bull; Batch: ${escapeHtml(s.batch)} &bull; Room: ${escapeHtml(s.room)}</div>
      `;
      els.timetableGrid.appendChild(card);
    });
  }

  /* =========================================================
     9. FACULTY CONSOLE (PIN-PROTECTED)
  ========================================================= */
  function openFacultyModal() {
    els.facultyModal.style.display = "flex";
    if (!state.facultyPin) {
      els.facultyPinGate.style.display = "block";
      els.facultyConsoleBody.style.display = "none";
      els.facultyPinError.style.display = "none";
      els.facultyPinInput.focus();
    }
  }

  function closeFacultyModal() {
    els.facultyModal.style.display = "none";
  }

  async function unlockFacultyConsole() {
    const pin = els.facultyPinInput.value.trim();
    if (!pin) return;
    state.facultyPin = pin;
    const ok = await fetchFacultyDashboard();
    if (ok) {
      els.facultyPinGate.style.display = "none";
      els.facultyConsoleBody.style.display = "block";
      els.facultyPinError.style.display = "none";
      populateOverrideSlots();
      renderRoomPosters();
    } else {
      state.facultyPin = "";
      els.facultyPinError.style.display = "block";
      els.facultyPinError.textContent = "Invalid Faculty PIN (or deploy updated Apps Script).";
    }
  }

  async function fetchFacultyDashboard() {
    try {
      const url = new URL(getScriptUrl());
      url.searchParams.set("action", "facultyDashboard");
      url.searchParams.set("pin", state.facultyPin);
      const res = await fetch(url.toString(), { cache: "no-cache" });
      if (res.ok) {
        const json = await res.json();
        if (json.status === "success") {
          state.facultyRecords = json.records || [];
          state.facultyTimetable = json.timetable || state.timetable;
          renderFacultyRecordsTable();
          return true;
        }
        return false;
      }
    } catch (e) {
      if (state.facultyPin === "2026") {
        state.facultyTimetable = state.timetable;
        state.facultyRecords = [];
        renderFacultyRecordsTable();
        return true;
      }
    }
    return false;
  }

  function switchFacultyTab(tabName) {
    els.facultyTabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === tabName));
    els.tabAudit.style.display = tabName === "audit" ? "block" : "none";
    els.tabConfig.style.display = tabName === "config" ? "block" : "none";
    els.tabPosters.style.display = tabName === "posters" ? "block" : "none";
  }

  function populateOverrideSlots() {
    els.ovSlotSelect.innerHTML = "";
    (state.facultyTimetable.length ? state.facultyTimetable : state.timetable).forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.slotId;
      opt.textContent = `${s.slotId} | ${s.day} ${s.startTime} | ${s.courseCode} (${s.room})`;
      els.ovSlotSelect.appendChild(opt);
    });
  }

  function renderFacultyRecordsTable() {
    const q = (els.facultySearchInput.value || "").trim().toLowerCase();
    const todayStr = getLocalIstInfo().dateStr;
    const filtered = state.facultyRecords.filter((r) => {
      if (!q) return true;
      return `${r.date} ${r.slotId} ${r.sapId} ${r.rollNo} ${r.studentName} ${r.courseCode} ${r.riskFlag}`.toLowerCase().includes(q);
    });

    els.kpiTotalMarks.textContent = state.facultyRecords.length;
    els.kpiTodayMarks.textContent = state.facultyRecords.filter((r) => r.date === todayStr).length;
    els.kpiFlaggedMarks.textContent = state.facultyRecords.filter((r) => r.riskFlag && r.riskFlag !== "VERIFIED").length;

    els.facultyRecordsBody.innerHTML = "";
    if (filtered.length === 0) {
      els.facultyRecordsBody.innerHTML = `<tr><td colspan="6" style="text-align:center;">No matching records found.</td></tr>`;
      return;
    }

    filtered.forEach((r) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeHtml(r.date)}</strong><br><small>${escapeHtml(r.slotId)}</small></td>
        <td><strong>${escapeHtml(r.studentName)}</strong><br><small>${escapeHtml(r.sapId)} (${escapeHtml(r.rollNo)})</small></td>
        <td>${escapeHtml(r.courseCode)}<br><small>${escapeHtml(r.attendancePercent || "")}</small></td>
        <td><small>${escapeHtml(r.proof)}</small></td>
        <td><strong>${escapeHtml(r.riskFlag)}</strong></td>
        <td><button type="button" class="btn-revoke-row" data-row="${r.rowNumber}">Revoke</button></td>
      `;
      tr.querySelector(".btn-revoke-row").addEventListener("click", () => revokeAttendanceRow(r.rowNumber));
      els.facultyRecordsBody.appendChild(tr);
    });
  }

  async function submitFacultyOverride() {
    const idVal = els.ovSapInput.value.trim();
    const slotId = els.ovSlotSelect.value;
    if (!idVal || !slotId) return;

    const url = new URL(getScriptUrl());
    url.searchParams.set("action", "markAttendance");
    if (/^\d{8,}$/.test(idVal)) url.searchParams.set("sapId", idVal);
    else url.searchParams.set("rollNo", idVal.toUpperCase());
    url.searchParams.set("slotId", slotId);
    url.searchParams.set("facultyPin", state.facultyPin);

    const res = await fetch(url.toString());
    const json = await res.json();
    alert(json.message || "Override completed");
    if (json.status === "success") fetchFacultyDashboard();
  }

  async function revokeAttendanceRow(rowNumber) {
    if (!confirm(`Revoke attendance record at sheet row ${rowNumber}?`)) return;
    const url = new URL(getScriptUrl());
    url.searchParams.set("action", "revokeRecord");
    url.searchParams.set("pin", state.facultyPin);
    url.searchParams.set("rowNumber", rowNumber);
    const res = await fetch(url.toString());
    const json = await res.json();
    alert(json.message || "Done");
    fetchFacultyDashboard();
  }

  async function runRemoteSheetSetup() {
    if (!confirm("Initialize/Reset all 5 Attendance tabs (Config, G.R., Timetable, Attendance record, Course Summary)?")) return;
    els.remoteSetupStatus.textContent = "Setting up Google Sheet tabs...";
    try {
      const url = new URL(getScriptUrl());
      url.searchParams.set("action", "setupSheets");
      url.searchParams.set("pin", state.facultyPin);
      const res = await fetch(url.toString());
      const json = await res.json();
      els.remoteSetupStatus.textContent = json.message || "Setup finished.";
      await loadBootstrap();
    } catch (e) {
      els.remoteSetupStatus.textContent = "Could not reach Apps Script. Run setupAttendanceSheets() inside Apps Script editor.";
    }
  }

  async function saveRoomQrSetting() {
    const val = els.chkRequireRoomQrToggle.checked ? "TRUE" : "FALSE";
    const url = new URL(getScriptUrl());
    url.searchParams.set("action", "updateConfig");
    url.searchParams.set("pin", state.facultyPin);
    url.searchParams.set("key", "REQUIRE_ROOM_QR");
    url.searchParams.set("value", val);
    const res = await fetch(url.toString());
    const json = await res.json();
    alert(json.message || "Saved");
    await loadBootstrap();
  }

  function toggleFacultySimulation() {
    state.isFacultySimulated = els.chkFacultySimToggle.checked;
    if (state.isFacultySimulated) {
      state.userLocation = { latitude: state.config.campusLat, longitude: state.config.campusLng, accuracy: 5 };
      state.distanceMeters = 0;
      state.isLocationVerified = true;
      updateLocationUi("simulated", 0, 5, "Faculty Evaluation Mode active: simulated inside building perimeter.");
    } else {
      state.isLocationVerified = false;
      verifyBuildingLocation();
    }
    evaluateAllGates();
  }

  function saveScriptUrlSetting() {
    const v = els.facultyScriptUrlInput.value.trim();
    if (v.startsWith("https://script.google.com/")) {
      localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, v);
      loadBootstrap();
      alert("Apps Script URL saved & synced.");
    }
  }

  function renderRoomPosters() {
    if (!els.roomPostersGrid) return;
    const roomsMap = {};
    (state.facultyTimetable.length ? state.facultyTimetable : state.timetable).forEach((s) => {
      if (!roomsMap[s.room]) {
        roomsMap[s.room] = {
          room: s.room,
          roomKey: s.roomKey || `DJS-${s.room}`,
          courses: new Set()
        };
      }
      roomsMap[s.room].courses.add(s.courseCode);
    });

    els.roomPostersGrid.innerHTML = "";
    const baseUrl = window.location.href.split("?")[0];

    Object.values(roomsMap).forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = "poster-card";
      const qrId = `roomQrBox_${idx}`;
      const scanUrl = `${baseUrl}?room=${encodeURIComponent(item.room)}&rkey=${encodeURIComponent(item.roomKey)}`;

      card.innerHTML = `
        <div class="poster-room">🏫 ${escapeHtml(item.room)}</div>
        <div class="poster-qr-box" id="${qrId}"></div>
        <div class="poster-key">Room Key: <code>${escapeHtml(item.roomKey)}</code></div>
        <small style="display:block;margin-top:4px;color:#555;">Courses: ${escapeHtml(Array.from(item.courses).join(", "))}</small>
      `;
      els.roomPostersGrid.appendChild(card);

      if (typeof window.QRCode === "function") {
        new window.QRCode(document.getElementById(qrId), {
          text: scanUrl,
          width: 140,
          height: 140,
          colorDark: "#721530",
          colorLight: "#FFFFFF"
        });
      }
    });
  }

  function printRoomPosters() {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`
      <html><head><title>DJSCE Permanent Classroom Attendance Posters</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 24px; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
        .poster-card { border: 2px solid #721530; border-radius: 14px; padding: 20px; text-align: center; page-break-inside: avoid; }
        .poster-room { font-size: 20px; font-weight: 800; color: #721530; margin-bottom: 10px; }
        .poster-qr-box { display: flex; justify-content: center; margin: 12px 0; }
      </style></head>
      <body>
        <h2>DJSCE — Permanent Classroom Attendance Posters (Print Once Per Semester)</h2>
        <div class="grid">${els.roomPostersGrid.innerHTML}</div>
      </body></html>
    `);
    w.document.close();
    setTimeout(() => w.print(), 400);
  }

  /* =========================================================
     10. UTILITIES
  ========================================================= */
  function showAlert(type, message) {
    els.attendanceAlert.className = `attendance-alert alert-${type}`;
    const icons = { success: "✅", error: "❌", warning: "⚠️", info: "ℹ️" };
    els.alertIcon.textContent = icons[type] || "ℹ️";
    els.alertMessage.textContent = message;
    els.attendanceAlert.style.display = "flex";
  }

  function debounce(fn, delay) {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), delay);
    };
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
