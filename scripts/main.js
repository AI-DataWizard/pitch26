/* ============================================
   PITCH26 — MAIN SITE JAVASCRIPT
   Version 5.0 | July 2026 — Restructured Edition
   Stripped: simulator, bracket, carousel, local storage
   Kept: appState, search, nation cards, mobile nav
   ============================================ */

/* ============================================
   GLOBAL APP STATE
   ============================================ */
const appState = {
  nations: [],
  players: [],
  initialized: false,
};

/* ============================================
   SINGLE-FETCH INIT — loads both JSON files once
   ============================================ */
let _initPromise = null;
async function initAppState() {
  if (appState.initialized) return;
  if (_initPromise) return _initPromise;
  _initPromise = (async () => {
    try {
      const [archiveRes, playersRes] = await Promise.all([
        fetch(
          (window.location.pathname.includes("/encyclopedia/") ||
          window.location.pathname.includes("/fanzone/")
            ? "../data/"
            : "data/") + "nation_archive_merged.json",
        ),
        fetch(
          (window.location.pathname.includes("/encyclopedia/") ||
          window.location.pathname.includes("/fanzone/")
            ? "../data/"
            : "data/") + "players.json",
        ),
      ]);
      if (!archiveRes.ok) throw new Error(`Archive: ${archiveRes.status}`);
      if (!playersRes.ok) throw new Error(`Players: ${playersRes.status}`);

      const archiveData = await archiveRes.json();
      const playersData = await playersRes.json();

      appState.nations = archiveData.teams || [];
      // players.json nests each nation's squad as its own sub-array
      // (players: [[...nation A players], [...nation B players], ...]).
      // .flat() normalizes that into one flat list of player objects so
      // p.team_slug lookups (squad.js, global search, etc.) actually work.
      // Safe to keep even if a future export is already flat.
      appState.players = (playersData.players || []).flat();
      appState.initialized = true;

      // Update freshness badge
      const lastUpdatedEl = document.getElementById("last-updated");
      if (lastUpdatedEl) {
        lastUpdatedEl.textContent = archiveData.last_updated
          ? new Date(archiveData.last_updated).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "20 Jun 2026";
      }

      // Fire all dependent UI
      onAppStateReady();
    } catch (err) {
      console.error("[Pitch26] appState init failed:", err);
      showGlobalFallback();
    }
  })();
  return _initPromise;
}

function showGlobalFallback() {
  const banner = document.createElement("div");
  banner.style.cssText =
    "background:#F5A623;color:#000;text-align:center;padding:10px;font-weight:700;font-family:Montserrat,sans-serif;font-size:13px;";
  banner.textContent =
    "Stats temporarily unavailable. Some features may be limited.";
  document.body.prepend(banner);
}

/* ============================================
   ON STATE READY — populate page sections
   ============================================ */
function onAppStateReady() {
  initGlobalSearch();
  initMobileSearchToggle();
  // Featured nations on homepage (if present)
  if (document.getElementById("featured-nations")) {
    renderFeaturedNations();
  }
  // NOTE: The nations directory grid (#nations-grid) is rendered by
  // encyclopedia.js (renderNationsGrid), NOT by main.js. This prevents
  // double-rendering when both scripts load on the encyclopedia page.
  // main.js only handles global concerns: search, nation cards, mobile nav.
}

/* ============================================
   FLAG URL HELPER
   ============================================ */
function getFlagUrl(teamName, size = 320) {
  const tlaMap = {
    Argentina: "ar",
    Brazil: "br",
    France: "fr",
    England: "gb-eng",
    "United States": "us",
    Mexico: "mx",
    Germany: "de",
    Spain: "es",
    Portugal: "pt",
    Uruguay: "uy",
    Netherlands: "nl",
    Belgium: "be",
    Colombia: "co",
    Croatia: "hr",
    Morocco: "ma",
    Japan: "jp",
    "South Korea": "kr",
    Switzerland: "ch",
    Australia: "au",
    Ghana: "gh",
    Egypt: "eg",
    Tunisia: "tn",
    "South Africa": "za",
    "Saudi Arabia": "sa",
    Iran: "ir",
    Canada: "ca",
    Algeria: "dz",
    "Ivory Coast": "ci",
    Austria: "at",
    Sweden: "se",
    Scotland: "gb-sct",
    Iraq: "iq",
    Uzbekistan: "uz",
    Panama: "pa",
    "New Zealand": "nz",
    Poland: "pl",
    Chile: "cl",
    Serbia: "rs",
    Jordan: "jo",
    "Cape Verde": "cv",
    Jamaica: "jm",
    Ukraine: "ua",
    Italy: "it",
    Cameroon: "cm",
    "Costa Rica": "cr",
    Denmark: "dk",
    Bolivia: "bo",
    Wales: "gb-wls",
    Nigeria: "ng",
    Peru: "pe",
  };
  const code =
    tlaMap[teamName] ||
    teamName.toLowerCase().replace(/[\s']/g, "-").substring(0, 2);
  return `https://flagcdn.com/w${size}/${code}.png`;
}

/* ============================================
   FORMAT CURRENCY
   ============================================ */
function formatCurrency(value) {
  if (!value || value === 0) return "N/A";
  if (value >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `€${(value / 1e6).toFixed(0)}M`;
  return `€${(value / 1e3).toFixed(0)}K`;
}

/* ============================================
   NATION CARD FACTORY
   ============================================ */
function createNationCard(nation) {
  const card = document.createElement("article");
  card.className = "nation-card card";
  card.setAttribute("tabindex", "0");
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `View ${nation.team_name} nation page`);

  const flagUrl = getFlagUrl(nation.team_name, 160);
  const squadVal = nation.squad_value_total_eur
    ? formatCurrency(nation.squad_value_total_eur)
    : "N/A";

  card.innerHTML = `
    <div class="nation-flag">
      <img src="${flagUrl}" alt="${nation.team_name} flag" width="120" height="80"
        loading="lazy"
        onerror="this.src='https://flagcdn.com/w160/un.png'"/>
    </div>
    <div class="nation-info">
      <h3 class="nation-name">${nation.team_name}</h3>
      <p class="nation-group">Group ${nation.group || "TBD"}</p>
      <p class="nation-rank">FIFA Rank: #${nation.fifa_rank || "N/A"}</p>
    </div>
    <div class="nation-card-footer">
      <span class="nation-squad-val">${squadVal}</span>
      <a href="encyclopedia.html?slug=${nation.team_slug}" class="btn btn-primary btn-sm" tabindex="-1">View Nation</a>
    </div>`;

  card.addEventListener("click", (e) => {
    if (!e.target.closest(".btn")) {
      window.location.href = `encyclopedia.html?slug=${nation.team_slug}`;
    }
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter")
      window.location.href = `encyclopedia.html?slug=${nation.team_slug}`;
  });

  return card;
}

/* ============================================
   NATIONS DIRECTORY — used in encyclopedia.html
   ============================================ */
function renderNationsDirectory() {
  const grid = document.getElementById("nations-grid");
  if (!grid || !appState.nations.length) return;

  grid.innerHTML = "";
  const sorted = [...appState.nations].sort(
    (a, b) => (a.fifa_rank || 99) - (b.fifa_rank || 99),
  );
  sorted.forEach((nation) => {
    grid.appendChild(createNationCard(nation));
  });
}

/* ============================================
   FEATURED NATIONS — homepage section
   Renders top 8 nations by FIFA rank into
   #featured-nations if present (homepage only).
   ============================================ */
function renderFeaturedNations() {
  const grid = document.getElementById("featured-nations");
  if (!grid || !appState.nations.length) return;

  grid.innerHTML = "";
  const top8 = [...appState.nations]
    .sort((a, b) => (a.fifa_rank || 99) - (b.fifa_rank || 99))
    .slice(0, 8);
  top8.forEach((nation) => {
    grid.appendChild(createNationCard(nation));
  });
}

/* ============================================
   STAT BAND — count-up on scroll into view
   ============================================ */
function animateCount(el, target, duration = 1400) {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    el.textContent = target;
    return;
  }
  const start = performance.now();
  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    // Ease-out so the count settles rather than stopping abruptly
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(eased * target);
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function initStatBand() {
  const numbers = document.querySelectorAll(".stat-number[data-count-to]");
  if (!numbers.length) return;

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseInt(el.dataset.countTo, 10);
        animateCount(el, target);
        obs.unobserve(el);
      });
    },
    { threshold: 0.5 },
  );

  numbers.forEach((el) => observer.observe(el));
}

/* ============================================
   FEATURE CARDS — staggered reveal on scroll
   ============================================ */
function initFeatureCardReveal() {
  const cards = document.querySelectorAll(".feature-card[data-reveal]");
  if (!cards.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    cards.forEach((card) => card.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const card = entry.target;
        const index = parseInt(card.dataset.reveal, 10) || 0;
        setTimeout(() => card.classList.add("is-visible"), index * 120);
        obs.unobserve(card);
      });
    },
    { threshold: 0.2 },
  );

  cards.forEach((card) => observer.observe(card));
}

/* ============================================
   KEY MOMENTS CAROUSEL — hero highlights
   Native JS: autoplay, arrows, dots, swipe,
   keyboard nav, pause-on-interact, a11y live region
   ============================================ */
/* Removed from index.html: no page renders #moments-carousel now, so this
   init returns immediately. Kept so the carousel works again if the section is
   pasted back from index-removed-sections.html. */
function initMomentsCarousel() {
  const root = document.getElementById("moments-carousel");
  if (!root) return;

  const track = document.getElementById("moments-track");
  const slides = Array.from(track.querySelectorAll(".moments-slide"));
  const dotsWrap = document.getElementById("moments-dots");
  const liveRegion = document.getElementById("moments-live");
  const prevBtn = root.querySelector(".moments-arrow-prev");
  const nextBtn = root.querySelector(".moments-arrow-next");
  if (!slides.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const AUTOPLAY_MS = 6000;

  let current = 0;
  let autoplayTimer = null;

  // Build one dot per slide
  slides.forEach((slide, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "moments-dot";
    dot.setAttribute("role", "tab");
    dot.setAttribute("aria-label", `Go to moment ${i + 1} of ${slides.length}`);
    dot.addEventListener("click", () => goTo(i, true));
    dotsWrap.appendChild(dot);
  });
  const dots = Array.from(dotsWrap.children);

  function render() {
    slides.forEach((slide, i) => {
      const isActive = i === current;
      slide.classList.toggle("is-active", isActive);
      slide.setAttribute("aria-hidden", String(!isActive));
    });
    dots.forEach((dot, i) => dot.classList.toggle("is-active", i === current));
    if (liveRegion) {
      const heading = slides[current].querySelector(".moments-heading");
      liveRegion.textContent = heading
        ? `Showing moment ${current + 1} of ${slides.length}: ${heading.textContent}`
        : "";
    }
  }

  function goTo(index, userInitiated = false) {
    current = (index + slides.length) % slides.length;
    render();
    if (userInitiated) restartAutoplay();
  }

  function next(userInitiated = false) {
    goTo(current + 1, userInitiated);
  }

  function prev(userInitiated = false) {
    goTo(current - 1, userInitiated);
  }

  function startAutoplay() {
    if (prefersReducedMotion) return; // Respect reduced-motion preference
    stopAutoplay();
    autoplayTimer = setInterval(() => next(false), AUTOPLAY_MS);
  }

  function stopAutoplay() {
    if (autoplayTimer) clearInterval(autoplayTimer);
    autoplayTimer = null;
  }

  function restartAutoplay() {
    stopAutoplay();
    startAutoplay();
  }

  // Arrow controls
  nextBtn.addEventListener("click", () => next(true));
  prevBtn.addEventListener("click", () => prev(true));

  // Keyboard support when the carousel has focus
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") next(true);
    if (e.key === "ArrowLeft") prev(true);
  });

  // Pause on hover / keyboard focus, resume on exit
  root.addEventListener("mouseenter", stopAutoplay);
  root.addEventListener("mouseleave", startAutoplay);
  root.addEventListener("focusin", stopAutoplay);
  root.addEventListener("focusout", startAutoplay);

  // Pause when the tab isn't visible
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAutoplay();
    else startAutoplay();
  });

  // Touch swipe support
  let touchStartX = 0;
  let touchDeltaX = 0;
  const SWIPE_THRESHOLD = 40;

  track.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.touches[0].clientX;
      touchDeltaX = 0;
      stopAutoplay();
    },
    { passive: true },
  );

  track.addEventListener(
    "touchmove",
    (e) => {
      touchDeltaX = e.touches[0].clientX - touchStartX;
    },
    { passive: true },
  );

  track.addEventListener("touchend", () => {
    if (touchDeltaX <= -SWIPE_THRESHOLD) next(true);
    else if (touchDeltaX >= SWIPE_THRESHOLD) prev(true);
    else startAutoplay();
  });

  render();
  startAutoplay();
}

/* ============================================
   TOURNAMENT JOURNEY — timeline scroll reveal
   ============================================ */
function initTimelineReveal() {
  const steps = document.querySelectorAll(".timeline-step[data-reveal]");
  if (!steps.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    steps.forEach((step) => step.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const step = entry.target;
        const index = parseInt(step.dataset.reveal, 10) || 0;
        setTimeout(() => step.classList.add("is-visible"), index * 100);
        obs.unobserve(step);
      });
    },
    { threshold: 0.3 },
  );

  steps.forEach((step) => observer.observe(step));
}

/* ============================================
   HALL OF FAME — award card scroll reveal
   ============================================ */
function initAwardCardReveal() {
  const cards = document.querySelectorAll(".award-card[data-reveal]");
  if (!cards.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    cards.forEach((card) => card.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const card = entry.target;
        const index = parseInt(card.dataset.reveal, 10) || 0;
        setTimeout(() => card.classList.add("is-visible"), index * 120);
        obs.unobserve(card);
      });
    },
    { threshold: 0.2 },
  );

  cards.forEach((card) => observer.observe(card));
}

/* ============================================
   FLAG URL HELPER
   ============================================ */
function getFlagUrl(teamName, size = 320) {
  const tlaMap = {
    Argentina: "ar",
    Brazil: "br",
    France: "fr",
    England: "gb-eng",
    "United States": "us",
    Mexico: "mx",
    Germany: "de",
    Spain: "es",
    Portugal: "pt",
    Uruguay: "uy",
    Netherlands: "nl",
    Belgium: "be",
    Colombia: "co",
    Croatia: "hr",
    Morocco: "ma",
    Japan: "jp",
    "South Korea": "kr",
    Switzerland: "ch",
    Australia: "au",
    Ghana: "gh",
    Egypt: "eg",
    Tunisia: "tn",
    "South Africa": "za",
    "Saudi Arabia": "sa",
    Iran: "ir",
    Canada: "ca",
    Algeria: "dz",
    "Ivory Coast": "ci",
    Austria: "at",
    Sweden: "se",
    Scotland: "gb-sct",
    Iraq: "iq",
    Uzbekistan: "uz",
    Panama: "pa",
    "New Zealand": "nz",
    Poland: "pl",
    Chile: "cl",
    Serbia: "rs",
    Jordan: "jo",
    "Cape Verde": "cv",
    Jamaica: "jm",
    Ukraine: "ua",
    Italy: "it",
    Cameroon: "cm",
    "Costa Rica": "cr",
    Denmark: "dk",
    Bolivia: "bo",
    Wales: "gb-wls",
    Nigeria: "ng",
    Peru: "pe",
  };
  const code =
    tlaMap[teamName] ||
    teamName.toLowerCase().replace(/[\s']/g, "-").substring(0, 2);
  return `https://flagcdn.com/w${size}/${code}.png`;
}

/* ============================================
   FORMAT CURRENCY
   ============================================ */
function formatCurrency(value) {
  if (!value || value === 0) return "N/A";
  if (value >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `€${(value / 1e6).toFixed(0)}M`;
  return `€${(value / 1e3).toFixed(0)}K`;
}

/* ============================================
   NATION CARD FACTORY
   ============================================ */
function createNationCard(nation) {
  const card = document.createElement("article");
  card.className = "nation-card card";
  card.setAttribute("tabindex", "0");
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `View ${nation.team_name} nation page`);

  const flagUrl = getFlagUrl(nation.team_name, 160);
  const squadVal = nation.squad_value_total_eur
    ? formatCurrency(nation.squad_value_total_eur)
    : "N/A";

  card.innerHTML = `
    <div class="nation-flag">
      <img src="${flagUrl}" alt="${nation.team_name} flag" width="120" height="80"
        loading="lazy"
        onerror="this.src='https://flagcdn.com/w160/un.png'"/>
    </div>
    <div class="nation-info">
      <h3 class="nation-name">${nation.team_name}</h3>
      <p class="nation-group">Group ${nation.group || "TBD"}</p>
      <p class="nation-rank">FIFA Rank: #${nation.fifa_rank || "N/A"}</p>
    </div>
    <div class="nation-card-footer">
      <span class="nation-squad-val">${squadVal}</span>
      <a href="encyclopedia.html?slug=${nation.team_slug}" class="btn btn-primary btn-sm" tabindex="-1">View Nation</a>
    </div>`;

  card.addEventListener("click", (e) => {
    if (!e.target.closest(".btn")) {
      window.location.href = `encyclopedia.html?slug=${nation.team_slug}`;
    }
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter")
      window.location.href = `encyclopedia.html?slug=${nation.team_slug}`;
  });

  return card;
}

/* ============================================
   NATIONS DIRECTORY — used in encyclopedia.html
   ============================================ */
function renderNationsDirectory() {
  const grid = document.getElementById("nations-grid");
  if (!grid || !appState.nations.length) return;

  grid.innerHTML = "";
  const sorted = [...appState.nations].sort(
    (a, b) => (a.fifa_rank || 99) - (b.fifa_rank || 99),
  );
  sorted.forEach((nation) => {
    grid.appendChild(createNationCard(nation));
  });
}

/* ============================================
   FEATURED NATIONS — homepage section
   Renders top 8 nations by FIFA rank into
   #featured-nations if present (homepage only).
   ============================================ */
function renderFeaturedNations() {
  const grid = document.getElementById("featured-nations");
  if (!grid || !appState.nations.length) return;

  grid.innerHTML = "";
  const top8 = [...appState.nations]
    .sort((a, b) => (a.fifa_rank || 99) - (b.fifa_rank || 99))
    .slice(0, 8);
  top8.forEach((nation) => {
    grid.appendChild(createNationCard(nation));
  });
}

/* ============================================
   GLOBAL SEARCH — searches nations + players
   ============================================ */
/* ============================================
   MOBILE SEARCH TOGGLE — expands the nav search
   as a drop panel on phones (search button sits
   grouped with the hamburger in .nav-actions).
   ============================================ */
function initMobileSearchToggle() {
  const btn = document.querySelector(".nav-search-btn");
  const wrap = document.querySelector(".nav-search");
  if (!btn || !wrap) return; // pages without the button stay untouched

  const input = wrap.querySelector(".nav-search-input");

  function closeSearch() {
    wrap.classList.remove("mobile-open");
    btn.setAttribute("aria-expanded", "false");
    const dd = document.getElementById("search-dropdown");
    if (dd) dd.style.display = "none";
  }

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = !wrap.classList.contains("mobile-open");
    if (opening) {
      wrap.classList.add("mobile-open");
      btn.setAttribute("aria-expanded", "true");
      if (input) {
        input.value = "";
        input.focus();
      }
    } else {
      closeSearch();
    }
  });

  // tap anywhere else / Esc closes the panel
  document.addEventListener("click", (e) => {
    if (
      wrap.classList.contains("mobile-open") &&
      !wrap.contains(e.target) &&
      !btn.contains(e.target)
    ) {
      closeSearch();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSearch();
  });
}

function initGlobalSearch() {
  const input = document.getElementById("global-search");
  if (!input) return;

  let dropdown = document.getElementById("search-dropdown");
  if (!dropdown) {
    dropdown = document.createElement("div");
    dropdown.id = "search-dropdown";
    dropdown.className = "search-dropdown";
    dropdown.setAttribute("role", "listbox");
    dropdown.setAttribute("aria-label", "Search results");
    input.parentNode.style.position = "relative";
    input.parentNode.appendChild(dropdown);
  }

  // Accent-insensitive normalization: strips diacritical marks so
  // "Nunez" matches "Núñez", "Mbappe" matches "Mbappé", etc.
  /* P26 fold: search folding.
     NFD strips accents that are combining marks (é, ñ, ü). It does NOT touch
     letters that are distinct code points (ø, æ, ł, đ, ß), so those need an
     explicit map or "odegaard" can never match "Ødegaard". */
  const FOLD_MAP = {
    "ø": "o", "Ø": "o", "æ": "ae", "Æ": "ae", "œ": "oe", "Œ": "oe",
    "ł": "l", "Ł": "l", "đ": "d", "Đ": "d", "ð": "d", "Ð": "d",
    "þ": "th", "Þ": "th", "ß": "ss", "ı": "i", "İ": "i", "ħ": "h",
    "’": "", "‘": "", "'": "",
  };

  function foldText(str) {
    if (str == null) return "";
    let s = String(str);
    // explicit map first: these letters have no NFD decomposition
    s = s.replace(/[øØæÆœŒłŁđĐðÐþÞßıİħ’‘']/g, (c) => FOLD_MAP[c] ?? c);
    // then strip combining marks
    s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    // drop remaining punctuation, collapse whitespace
    s = s.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
    return s;
  }

  // kept for any other call site that still uses the old name
  function normalizeAccent(str) {
    return foldText(str);
  }

  input.addEventListener("input", () => {
    const q = normalizeAccent(input.value.trim().toLowerCase());
    dropdown.innerHTML = "";
    if (q.length < 2) {
      dropdown.style.display = "none";
      return;
    }

    const results = [];

    // Nations — accent-insensitive search
    appState.nations
      .filter((n) => normalizeAccent(n.team_name.toLowerCase()).includes(q))
      .slice(0, 5)
      .forEach((n) =>
        results.push({
          label: n.team_name,
          sub: `Group ${n.group || "TBD"} · Rank #${n.fifa_rank}`,
          href: `encyclopedia.html?slug=${n.team_slug}`,
          type: "nation",
        }),
      );

    // Players — accent-insensitive search
    appState.players
      .filter((p) => normalizeAccent(p.name.toLowerCase()).includes(q))
      .slice(0, 3)
      .forEach((p) =>
        results.push({
          label: p.name,
          sub: `${p.position} · ${p.team_name}`,
          href: `encyclopedia/player.html?id=${p.id}`,
          type: "player",
        }),
      );

    if (results.length === 0) {
      dropdown.innerHTML = `<div class="search-no-results">No results found</div>`;
    } else {
      results.forEach((r) => {
        const item = document.createElement("a");
        item.className = "search-result-item";
        item.href = r.href;
        item.setAttribute("role", "option");
        item.innerHTML = `
          <span class="search-result-type">${r.type === "nation" ? "🏳️" : "⚽"}</span>
          <span class="search-result-info">
            <span class="search-result-name">${r.label}</span>
            <span class="search-result-sub">${r.sub}</span>
          </span>`;
        dropdown.appendChild(item);
      });
    }

    dropdown.style.display = "block";
  });

  document.addEventListener("click", (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.style.display = "none";
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      dropdown.style.display = "none";
      input.blur();
    }
  });
}

/* ============================================
   STAT BAND — count-up on scroll into view
   ============================================ */
function animateCount(el, target, duration = 1400) {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    el.textContent = target;
    return;
  }
  const start = performance.now();
  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    // Ease-out so the count settles rather than stopping abruptly
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(eased * target);
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function initStatBand() {
  const numbers = document.querySelectorAll(".stat-number[data-count-to]");
  if (!numbers.length) return;

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseInt(el.dataset.countTo, 10);
        animateCount(el, target);
        obs.unobserve(el);
      });
    },
    { threshold: 0.5 },
  );

  numbers.forEach((el) => observer.observe(el));
}

/* ============================================
   FEATURE CARDS — staggered reveal on scroll
   ============================================ */
function initFeatureCardReveal() {
  const cards = document.querySelectorAll(".feature-card[data-reveal]");
  if (!cards.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    cards.forEach((card) => card.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const card = entry.target;
        const index = parseInt(card.dataset.reveal, 10) || 0;
        setTimeout(() => card.classList.add("is-visible"), index * 120);
        obs.unobserve(card);
      });
    },
    { threshold: 0.2 },
  );

  cards.forEach((card) => observer.observe(card));
}

/* ============================================
   KEY MOMENTS CAROUSEL — hero highlights
   Native JS: autoplay, arrows, dots, swipe,
   keyboard nav, pause-on-interact, a11y live region
   ============================================ */
function initMomentsCarousel() {
  const root = document.getElementById("moments-carousel");
  if (!root) return;

  const track = document.getElementById("moments-track");
  const slides = Array.from(track.querySelectorAll(".moments-slide"));
  const dotsWrap = document.getElementById("moments-dots");
  const liveRegion = document.getElementById("moments-live");
  const prevBtn = root.querySelector(".moments-arrow-prev");
  const nextBtn = root.querySelector(".moments-arrow-next");
  if (!slides.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const AUTOPLAY_MS = 6000;

  let current = 0;
  let autoplayTimer = null;

  // Build one dot per slide
  slides.forEach((slide, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "moments-dot";
    dot.setAttribute("role", "tab");
    dot.setAttribute("aria-label", `Go to moment ${i + 1} of ${slides.length}`);
    dot.addEventListener("click", () => goTo(i, true));
    dotsWrap.appendChild(dot);
  });
  const dots = Array.from(dotsWrap.children);

  function render() {
    slides.forEach((slide, i) => {
      const isActive = i === current;
      slide.classList.toggle("is-active", isActive);
      slide.setAttribute("aria-hidden", String(!isActive));
    });
    dots.forEach((dot, i) => dot.classList.toggle("is-active", i === current));
    if (liveRegion) {
      const heading = slides[current].querySelector(".moments-heading");
      liveRegion.textContent = heading
        ? `Showing moment ${current + 1} of ${slides.length}: ${heading.textContent}`
        : "";
    }
  }

  function goTo(index, userInitiated = false) {
    current = (index + slides.length) % slides.length;
    render();
    if (userInitiated) restartAutoplay();
  }

  function next(userInitiated = false) {
    goTo(current + 1, userInitiated);
  }

  function prev(userInitiated = false) {
    goTo(current - 1, userInitiated);
  }

  function startAutoplay() {
    if (prefersReducedMotion) return; // Respect reduced-motion preference
    stopAutoplay();
    autoplayTimer = setInterval(() => next(false), AUTOPLAY_MS);
  }

  function stopAutoplay() {
    if (autoplayTimer) clearInterval(autoplayTimer);
    autoplayTimer = null;
  }

  function restartAutoplay() {
    stopAutoplay();
    startAutoplay();
  }

  // Arrow controls
  nextBtn.addEventListener("click", () => next(true));
  prevBtn.addEventListener("click", () => prev(true));

  // Keyboard support when the carousel has focus
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") next(true);
    if (e.key === "ArrowLeft") prev(true);
  });

  // Pause on hover / keyboard focus, resume on exit
  root.addEventListener("mouseenter", stopAutoplay);
  root.addEventListener("mouseleave", startAutoplay);
  root.addEventListener("focusin", stopAutoplay);
  root.addEventListener("focusout", startAutoplay);

  // Pause when the tab isn't visible
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAutoplay();
    else startAutoplay();
  });

  // Touch swipe support
  let touchStartX = 0;
  let touchDeltaX = 0;
  const SWIPE_THRESHOLD = 40;

  track.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.touches[0].clientX;
      touchDeltaX = 0;
      stopAutoplay();
    },
    { passive: true },
  );

  track.addEventListener(
    "touchmove",
    (e) => {
      touchDeltaX = e.touches[0].clientX - touchStartX;
    },
    { passive: true },
  );

  track.addEventListener("touchend", () => {
    if (touchDeltaX <= -SWIPE_THRESHOLD) next(true);
    else if (touchDeltaX >= SWIPE_THRESHOLD) prev(true);
    else startAutoplay();
  });

  render();
  startAutoplay();
}

/* ============================================
   TOURNAMENT JOURNEY — timeline scroll reveal
   ============================================ */
function initTimelineReveal() {
  const steps = document.querySelectorAll(".timeline-step[data-reveal]");
  if (!steps.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    steps.forEach((step) => step.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const step = entry.target;
        const index = parseInt(step.dataset.reveal, 10) || 0;
        setTimeout(() => step.classList.add("is-visible"), index * 100);
        obs.unobserve(step);
      });
    },
    { threshold: 0.3 },
  );

  steps.forEach((step) => observer.observe(step));
}

/* ============================================
   HALL OF FAME — award card scroll reveal
   ============================================ */
function initAwardCardReveal() {
  const cards = document.querySelectorAll(".award-card[data-reveal]");
  if (!cards.length) return;

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReducedMotion) {
    cards.forEach((card) => card.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const card = entry.target;
        const index = parseInt(card.dataset.reveal, 10) || 0;
        setTimeout(() => card.classList.add("is-visible"), index * 120);
        obs.unobserve(card);
      });
    },
    { threshold: 0.2 },
  );

  cards.forEach((card) => observer.observe(card));
}

/* ============================================
   MOBILE NAV TOGGLE
   ============================================ */
function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const navLinks = document.querySelector(".nav-links");
  if (!toggle || !navLinks) return;

  // Guard against double-binding (main.js + page JS both call this)
  if (toggle.dataset.navBound === "true") return;
  toggle.dataset.navBound = "true";

  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    navLinks.classList.toggle("open", !expanded);
  });

  // Close on outside click
  document.addEventListener("click", (e) => {
    if (!toggle.contains(e.target) && !navLinks.contains(e.target)) {
      toggle.setAttribute("aria-expanded", "false");
      navLinks.classList.remove("open");
    }
  });
}

/* ============================================
   DOMContentLoaded — boot sequence
   ============================================ */
document.addEventListener("DOMContentLoaded", async () => {
  initMobileNav();
  initStatBand();
  initFeatureCardReveal();
  initMomentsCarousel();
  initTimelineReveal();
  initAwardCardReveal();
  await initAppState();

  // Featured nations on homepage (if present)
  if (document.getElementById("featured-nations")) {
    renderFeaturedNations();
  }
  // NOTE: Nations directory rendering is handled by encyclopedia.js
  // to avoid double-rendering. main.js handles global UI only.
});

// Expose for inline script usage
window.appState = appState;
window.initAppState = initAppState;
window.createNationCard = createNationCard;
window.renderNationsDirectory = renderNationsDirectory;
window.renderFeaturedNations = renderFeaturedNations;
window.initMomentsCarousel = initMomentsCarousel;
window.initTimelineReveal = initTimelineReveal;
window.initAwardCardReveal = initAwardCardReveal;

/* ── Theme toggle (Task 5) ── */
(function () {
  function mount() {
    if (document.getElementById('p26-theme-toggle')) return;
    /* .nav-actions is display:none on desktop, so mount inside the nav container
       and sit immediately before it (keeps the search box flush right). */
    var host = document.querySelector('.nav-container');
    if (!host) return;
    if (!host) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'p26-theme-toggle';
    btn.className = 'theme-toggle';
    function paint() {
      var light = document.documentElement.getAttribute('data-theme') === 'light';
      btn.setAttribute('aria-pressed', light ? 'true' : 'false');
      btn.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
      btn.textContent = light ? '\u2600' : '\u263E';
    }
    btn.addEventListener('click', function () {
      var light = document.documentElement.getAttribute('data-theme') === 'light';
      var next = light ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('p26-theme', next); } catch (e) {}
      paint();
    });
    var anchor = host.querySelector('.nav-actions');
    if (anchor && anchor.parentElement === host) host.insertBefore(btn, anchor);
    else host.appendChild(btn);
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

/* p26-nav-h:start — the sticky Fan Zone subnav must sit flush under the header on every
   viewport. The header is 72.5px on desktop but shorter on phones, which left a gap. Measure
   it and publish the height as --fz-nav-h; fanzone-games.css consumes it. */
(function () {
  function setNavH() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var h = Math.round(nav.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty('--fz-nav-h', h + 'px');
  }
  setNavH();
  window.addEventListener('resize', setNavH);
  window.addEventListener('orientationchange', setNavH);
  window.addEventListener('load', setNavH);
  if (window.ResizeObserver) {
    var nav = document.querySelector('.nav');
    if (nav) new ResizeObserver(setNavH).observe(nav);
  }
})();
/* p26-nav-h:end */
