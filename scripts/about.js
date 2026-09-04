/* ============================================
   PITCH26 — ABOUT PAGE JAVASCRIPT
   Task 4.1B
   Vanilla JS, var-only, no backticks
   Animated stat counters + mobile nav toggle
   ============================================ */

/* ============================================
   STAT COUNTER ANIMATION
   Counts up when scrolled into view
   ============================================ */

var aboutStatObserver = null;
var aboutAnimated = false;

function initAboutCounters() {
  var statValues = document.querySelectorAll(".about-stat-value[data-target]");
  if (!statValues.length) return;

  // Fallback: no IntersectionObserver
  if (!("IntersectionObserver" in window)) {
    for (var i = 0; i < statValues.length; i++) {
      animateCounter(statValues[i]);
    }
    return;
  }

  aboutStatObserver = new IntersectionObserver(
    function (entries) {
      for (var j = 0; j < entries.length; j++) {
        if (entries[j].isIntersecting && !aboutAnimated) {
          aboutAnimated = true;
          for (var k = 0; k < statValues.length; k++) {
            animateCounter(statValues[k]);
          }
          aboutStatObserver.disconnect();
          break;
        }
      }
    },
    { threshold: 0.3 },
  );

  var statsSection = document.getElementById("about-stats");
  if (statsSection) {
    aboutStatObserver.observe(statsSection);
  }
}

/* ============================================
   ANIMATE COUNTER
   Eases from 0 to target over 1.5s
   ============================================ */

function animateCounter(el) {
  var target = parseInt(el.getAttribute("data-target"), 10);
  if (isNaN(target)) return;

  var duration = 1500;
  var startTime = null;
  var startVal = 0;

  // Format with commas for large numbers
  function formatNum(n) {
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    var elapsed = timestamp - startTime;
    var progress = Math.min(elapsed / duration, 1);
    var eased = easeOut(progress);
    var current = Math.round(startVal + (target - startVal) * eased);

    el.textContent = formatNum(current);

    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      el.textContent = formatNum(target);
    }
  }

  window.requestAnimationFrame(step);
}

/* ============================================
   MOBILE NAV TOGGLE
   Only activates if main.js doesn't handle it
   ============================================ */

function initAboutNavToggle() {
  var navToggle = document.querySelector(".nav-toggle");
  var navLinks = document.querySelector(".nav-links");

  if (!navToggle || !navLinks) return;

  // Guard against double-binding (main.js also handles this)
  if (navToggle.dataset.navBound === "true") return;
  navToggle.dataset.navBound = "true";

  navToggle.addEventListener("click", function () {
    var expanded = navToggle.getAttribute("aria-expanded") === "true";
    navToggle.setAttribute("aria-expanded", String(!expanded));
    navLinks.classList.toggle("open", !expanded);
  });

  document.addEventListener("click", function (e) {
    if (!navToggle.contains(e.target) && !navLinks.contains(e.target)) {
      navToggle.setAttribute("aria-expanded", "false");
      navLinks.classList.remove("open");
    }
  });
}

/* ============================================
   INIT ON DOM READY
   ============================================ */

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", function () {
    initAboutCounters();
    initAboutNavToggle();
  });
} else {
  initAboutCounters();
  initAboutNavToggle();
}

/* ============================================
   SUBNAV — Scrollspy + smooth scroll
   ============================================ */

function initAboutSubnav() {
  var subnav = document.getElementById("about-subnav");
  if (!subnav) return;

  var mainNav = document.querySelector(".nav");
  var links = subnav.querySelectorAll(".about-subnav-link");
  var progressBar = document.getElementById("about-subnav-progress-bar");
  var sections = [];
  var sectionIds = [];

  for (var i = 0; i < links.length; i++) {
    var sectionId = links[i].getAttribute("data-section");
    var section = document.getElementById(sectionId);
    if (section) {
      sections.push(section);
      sectionIds.push(sectionId);
    }
  }

  if (!sections.length) return;

  // ── Dynamically measure the main nav height and set CSS variable ──
  // This ensures the subnav's sticky `top` always matches the actual
  // rendered nav height at every breakpoint (desktop, tablet, mobile).
  function syncNavHeight() {
    if (mainNav) {
      var navHeight = mainNav.offsetHeight;
      if (navHeight > 0) {
        document.documentElement.style.setProperty(
          "--nav-height",
          navHeight + "px",
        );
      }
    }
  }
  syncNavHeight();
  // Re-measure on resize (debounced)
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(syncNavHeight, 100);
  });
  // Re-measure after fonts load
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncNavHeight);
  }

  // ── Compute combined offset (nav + subnav) for smooth scroll ──
  function getScrollOffset() {
    var navH = mainNav ? mainNav.offsetHeight : 62;
    var subnavH = subnav.offsetHeight || 44;
    return navH + subnavH + 16; // 16px breathing room
  }

  // ── Smooth scroll on click ──
  for (var j = 0; j < links.length; j++) {
    links[j].addEventListener("click", function (e) {
      e.preventDefault();
      var targetId = this.getAttribute("data-section");
      var target = document.getElementById(targetId);
      if (target) {
        var offset = getScrollOffset();
        var top =
          target.getBoundingClientRect().top + window.pageYOffset - offset;
        window.scrollTo({ top: top, behavior: "smooth" });
      }
    });
  }

  // ── Scrollspy via IntersectionObserver ──
  // rootMargin is set dynamically based on nav + subnav height so the
  // active section detection matches what the user actually sees.
  function getRootMargin() {
    var navH = mainNav ? mainNav.offsetHeight : 62;
    var subnavH = subnav.offsetHeight || 44;
    var topMargin = -(navH + subnavH) + "px";
    return topMargin + " 0px -60% 0px";
  }

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        for (var k = 0; k < entries.length; k++) {
          if (entries[k].isIntersecting) {
            var id = entries[k].target.id;
            for (var m = 0; m < links.length; m++) {
              if (links[m].getAttribute("data-section") === id) {
                links[m].classList.add("active");
                links[m].scrollIntoView({
                  behavior: "smooth",
                  block: "nearest",
                  inline: "center",
                });
              } else {
                links[m].classList.remove("active");
              }
            }
          }
        }
      },
      {
        rootMargin: getRootMargin(),
        threshold: 0,
      },
    );

    for (var n = 0; n < sections.length; n++) {
      observer.observe(sections[n]);
    }
  }

  // ── Progress bar ──
  function updateProgress() {
    var scrollHeight =
      document.documentElement.scrollHeight - window.innerHeight;
    var scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    var progress = Math.min(scrollTop / scrollHeight, 1) * 100;
    if (progressBar) {
      progressBar.style.width = progress + "%";
    }
  }

  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();
}

// Initialize subnav
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", function () {
    initAboutSubnav();
  });
} else {
  initAboutSubnav();
}
