/* =========================================================
   LAYOUT LOADER — SAFE FOR THEME TOGGLE
========================================================= */

async function loadLayout() {

  /* ---------------- HEADER ---------------- */
  const headerHTML = await fetch("PARTIALS/navbar.html?v=" + new Date().getTime()).then(r => r.text());
  document.getElementById("header").innerHTML = headerHTML;

  // ✅ Load navbar.js AFTER header is in DOM
  await loadScript("JS/navbar.js");

  /* ---------------- FOOTER ---------------- */
  const footerHTML = await fetch("PARTIALS/footer.html?v=2").then(r => r.text());
  document.getElementById("footer").innerHTML = footerHTML;

  // Footer script (if any)
  loadScript("JS/footer.js");

  /* ---------------- STORY INTEGRATION ---------------- */
  // Load Story CSS dynamically
  const storyCSS = document.createElement("link");
  storyCSS.rel = "stylesheet";
  storyCSS.href = "CSS/story.css?v=" + new Date().getTime(); // Cache buster
  document.head.appendChild(storyCSS);

  // Load Story JS dynamically
  loadScript("JS/story.js?v=" + new Date().getTime()); // Cache buster

  /* ---------------- ACTIVE NAV ---------------- */
  setActiveNav();
}

/* ---------- SCRIPT LOADER (PROMISE-BASED) ---------- */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.defer = true;
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
  });
}

/* ---------- ACTIVE NAV ---------- */
function setActiveNav() {
  const current =
    location.pathname.split("/").pop() || "index.html";

  document.querySelectorAll(".nav-item").forEach(item => {
    if (item.dataset.page === current) {
      item.classList.add("active");
    }
  });
}

/* ---------- SET FAVICON ---------- */
function setFavicon() {
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  link.href = 'favicon.png';
  document.head.appendChild(link);
}
setFavicon();

/* ---------- VERCEL ANALYTICS ---------- */
function initVercelAnalytics() {
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  document.head.appendChild(script);
}
initVercelAnalytics();

/* ---------- VERCEL SPEED INSIGHTS ---------- */
function initVercelSpeedInsights() {
  window.si = window.si || function () { (window.siq = window.siq || []).push(arguments); };
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/speed-insights/script.js';
  document.head.appendChild(script);
}
initVercelSpeedInsights();

/* ---------- INIT ---------- */
loadLayout();

/* =========================================================
   INSPECTION PROTECTION
========================================================= */
document.addEventListener('contextmenu', event => event.preventDefault());

document.onkeydown = function(e) {
  // Disable F12
  if (e.keyCode === 123) {
    return false;
  }
  // Disable Ctrl+Shift+I / Ctrl+Shift+J / Ctrl+Shift+C
  if (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 67)) {
    return false;
  }
  // Disable Ctrl+U
  if (e.ctrlKey && e.keyCode === 85) {
    return false;
  }
};
