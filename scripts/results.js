/* ============================================
   PITCH26 — RESULTS PAGE JAVASCRIPT v2.1
   Version 1.3 | Player ID integration + hyperlink functionality
   ============================================ */

/* ── FLAG URL HELPER ── */
/* Valid flagcdn sizes: 10, 20, 40, 80, 160, 320, 640, 1280 */
const PITCH26_FLAG_CODE_MAP = {
  ar: ["Argentina"],
  br: ["Brazil"],
  fr: ["France"],
  "gb-eng": ["England"],
  us: ["United States"],
  mx: ["Mexico"],
  de: ["Germany"],
  es: ["Spain"],
  pt: ["Portugal"],
  uy: ["Uruguay"],
  nl: ["Netherlands"],
  be: ["Belgium"],
  co: ["Colombia"],
  hr: ["Croatia"],
  ma: ["Morocco"],
  jp: ["Japan"],
  kr: ["South Korea"],
  sn: ["Senegal"],
  ch: ["Switzerland"],
  au: ["Australia"],
  gh: ["Ghana"],
  eg: ["Egypt"],
  tn: ["Tunisia"],
  za: ["South Africa"],
  tr: ["Turkey"],
  sa: ["Saudi Arabia"],
  ir: ["Iran"],
  ca: ["Canada"],
  ec: ["Ecuador"],
  py: ["Paraguay"],
  dz: ["Algeria"],
  ci: ["Ivory Coast", "Côte d'Ivoire"],
  at: ["Austria"],
  se: ["Sweden"],
  no: ["Norway"],
  "gb-sct": ["Scotland"],
  cz: ["Czechia", "Czech Republic"],
  cd: ["Congo DR", "DR Congo"],
  cv: ["Cape Verde", "Cabo Verde", "Cape Verde Islands"],
  qa: ["Qatar"],
  jo: ["Jordan"],
  iq: ["Iraq"],
  uz: ["Uzbekistan"],
  ba: ["Bosnia-Herzegovina", "Bosnia and Herzegovina"],
  pa: ["Panama"],
  ht: ["Haiti"],
  nz: ["New Zealand"],
};
const PITCH26_FLAG_NAME_TO_CODE = Object.entries(PITCH26_FLAG_CODE_MAP).reduce(
  (a, [c, n]) => {
    n.forEach((x) => (a[x.toLowerCase()] = c));
    return a;
  },
  {},
);
const PITCH26_FLAG_NAME_ALIASES = {
  "ivory coast": "ci",
  türkiye: "tr",
  turkiye: "tr",
  "bosnia-herzegovina": "ba",
  bosnia: "ba",
  usa: "us",
  "u.s.a.": "us",
  "korea republic": "kr",
  "czech republic": "cz",
  holland: "nl",
  "cape verde islands": "cv",
  "congo dr": "cd",
  england: "gb-eng",
  scotland: "gb-sct",
  wales: "gb-wls",
  curacao: "cw",
  curaçao: "cw",
};

function getFlagCode(n) {
  if (!n) return null;
  const l = n.trim().toLowerCase();
  if (PITCH26_FLAG_NAME_ALIASES[l]) return PITCH26_FLAG_NAME_ALIASES[l];
  if (PITCH26_FLAG_NAME_TO_CODE[l]) return PITCH26_FLAG_NAME_TO_CODE[l];
  return l.replace(/[\s']/g, "-").substring(0, 2);
}

/** Returns flag URL — size MUST be one of: 10, 20, 40, 80, 160, 320, 640, 1280 */
function getFlagUrl(n, w) {
  // Snap to nearest valid size
  const validSizes = [10, 20, 40, 80, 160, 320, 640, 1280];
  const size = w
    ? validSizes.reduce((prev, curr) =>
        Math.abs(curr - w) < Math.abs(prev - w) ? curr : prev,
      )
    : 160;
  return `https://flagcdn.com/w${size}/${getFlagCode(n)}.png`;
}

/** Returns an <img> tag with a valid flag size */
function flagImg(name, size) {
  // Snap to nearest valid size
  const validSizes = [10, 20, 40, 80, 160, 320, 640, 1280];
  const w = size
    ? validSizes.reduce((prev, curr) =>
        Math.abs(curr - size) < Math.abs(prev - size) ? curr : prev,
      )
    : 40;
  return `<img src="${getFlagUrl(name, w)}" alt="${name}" loading="lazy" onerror="this.src='https://flagcdn.com/w${w}/un.png'"/>`;
}

/* ── UTILITIES ── */
function slugify(n) {
  return n
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
function buildMatchSlug(h, a) {
  return `${slugify(h)}_vs_${slugify(a)}`;
}

/* ── BIDIRECTIONAL SLUG MATCHING ── */
function reverseSlug(slug) {
  const parts = slug.split("_vs_");
  if (parts.length === 2) return `${parts[1]}_vs_${parts[0]}`;
  return slug;
}

function findMatchBySlugBidirectional(slug, matches) {
  if (!matches) return null;
  let match = matches.find((m) => m.slug === slug);
  if (match) return match;
  const reversed = reverseSlug(slug);
  match = matches.find((m) => m.slug === reversed);
  if (match) return match;
  match = matches.find(
    (m) =>
      buildMatchSlug(
        m.home_team?.name || m.home_team || "",
        m.away_team?.name || m.away_team || "",
      ) === slug ||
      buildMatchSlug(
        m.away_team?.name || m.away_team || "",
        m.home_team?.name || m.home_team || "",
      ) === slug,
  );
  return match || null;
}

/* ── PLAYER LINK HELPER ── */
/* Makes player names clickable, linking to their profile page */
function playerLink(name, playerId) {
  if (playerId) {
    return `<a href="encyclopedia/player.html?id=${playerId}" class="md-player-link">${name}</a>`;
  }
  return `<span class="md-player-name-text">${name}</span>`;
}

/* ── STATE ── */
const resultsState = {
  indexData: null,
  matchData: null,
  activeGroup: "A",
  activeBracketRound: "round_of_32",
};

/* ── DATA LOADING ── */
async function loadResultsData() {
  try {
    const [indexResp, matchResp] = await Promise.all([
      fetch("data/results_index.json"),
      fetch("data/results.json").catch(() => null),
    ]);
    resultsState.indexData = await indexResp.json();
    if (matchResp && matchResp.ok) {
      try {
        resultsState.matchData = await matchResp.json();
      } catch (e) {
        resultsState.matchData = null;
      }
    }
    // Check for ?slug= param to decide view
    const urlParams = new URLSearchParams(window.location.search);
    const slug = urlParams.get("slug");
    if (slug) {
      showMatchDetail(slug);
    } else {
      showIndexView();
    }
  } catch (err) {
    console.error("Pitch26: Failed to load results data:", err);
    showIndexView();
  }
}

/* ── VIEW SWITCHING ── */
function showIndexView() {
  document.getElementById("results-index-view").style.display = "";
  document.getElementById("match-detail-view").style.display = "none";
  renderAll();
  requestAnimationFrame(function () {
    initSectionScrollSpy(
      "#results-section-nav",
      ".results-section-nav-link",
      "results-",
    );
  });
}

function showMatchDetail(slug) {
  document.getElementById("results-index-view").style.display = "none";
  const detailView = document.getElementById("match-detail-view");
  detailView.style.display = "";

  // Find the match in results.json
  let match = null;
  if (resultsState.matchData && resultsState.matchData.matches) {
    match = findMatchBySlugBidirectional(slug, resultsState.matchData.matches);
  }

  if (match) {
    // Full match detail from results.json
    detailView.innerHTML = renderFullMatchDetail(match);
    requestAnimationFrame(function () {
      initSectionScrollSpy("#md-section-nav", ".md-section-nav-link", "md-");
    });
  } else {
    // Try to find basic info from the index data
    const indexMatch = findMatchInIndex(slug);
    if (indexMatch) {
      detailView.innerHTML = renderBasicMatchDetail(indexMatch);
      requestAnimationFrame(function () {
        initSectionScrollSpy("#md-section-nav", ".md-section-nav-link", "md-");
      });
    } else {
      detailView.innerHTML = `
        <div class="match-detail-placeholder">
          <h2>Match Not Found</h2>
          <p>No match data available for slug: <strong>${slug}</strong></p>
          <p>This match's detailed data hasn't been generated yet. Use the prompts in RESULTS_PROMPTS.md to generate all 104 match entries.</p>
          <a href="results.html" class="match-detail-back">← Back to Results</a>
        </div>
      `;
    }
  }
}

function findMatchInIndex(slug) {
  const idx = resultsState.indexData;
  const reversed = reverseSlug(slug);
  // Check group stage
  for (const gk of Object.keys(idx.group_stage || {})) {
    const group = idx.group_stage[gk];
    if (group.matches) {
      for (const m of group.matches) {
        if (m.slug === slug || m.slug === reversed)
          return { ...m, round: "Group Stage" };
        const builtSlug = m.slug || buildMatchSlug(m.home_team, m.away_team);
        const builtReversed = buildMatchSlug(m.away_team, m.home_team);
        if (builtSlug === slug || builtReversed === slug)
          return { ...m, round: "Group Stage" };
      }
    }
  }
  // Check knockout
  for (const rk of Object.keys(idx.knockout_stage || {})) {
    const round = idx.knockout_stage[rk];
    const matches = Array.isArray(round) ? round : [round];
    for (const m of matches) {
      if (m.slug === slug || m.slug === reversed)
        return { ...m, round: m.round || rk.replace(/_/g, " ") };
      const builtSlug = m.slug || buildMatchSlug(m.home_team, m.away_team);
      const builtReversed = buildMatchSlug(m.away_team, m.home_team);
      if (builtSlug === slug || builtReversed === slug)
        return { ...m, round: m.round || rk.replace(/_/g, " ") };
    }
  }
  return null;
}

function renderFullMatchDetail(match) {
  const home = match.home_team || {};
  const away = match.away_team || {};

  return `
    <div class="md-back-bar">
      <div class="container">
        <a href="results.html" class="md-back-link">← Back to Results</a>
      </div>
    </div>
    <nav class="md-section-nav" id="md-section-nav" aria-label="Match detail sections">
      <div class="md-section-nav-container">
        <a href="#md-header" class="md-section-nav-link active">Overview</a>
        <a href="#md-summary" class="md-section-nav-link">Summary</a>
        <a href="#md-stats" class="md-section-nav-link">Stats</a>
        <a href="#md-momentum" class="md-section-nav-link">xG</a>
        <a href="#md-timeline" class="md-section-nav-link">Timeline</a>
        <a href="#md-lineups" class="md-section-nav-link">Lineups</a>
        <a href="#md-ratings" class="md-section-nav-link">Ratings</a>
        <a href="#md-h2h" class="md-section-nav-link">H2H</a>
        <a href="#md-context" class="md-section-nav-link">Context</a>
      </div>
    </nav>
    <div class="md-container">
      ${renderMD_Header(match)}
      ${renderMD_Summary(match)}
      ${renderMD_Stats(match)}
      ${renderMD_Momentum(match)}
      ${renderMD_Timeline(match)}
      ${renderMD_Lineups(match)}
      ${renderMD_Ratings(match)}
      ${renderMD_H2H(match)}
      ${renderMD_Context(match)}
    </div>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 1 — MATCH HEADER
   Inspiration: FotMob's clean score header — big score,
   team flags, round badge, venue and match metadata.
   Significant because it's the first thing users see
   and sets the tone for the entire match page.
   ════════════════════════════════════════════════════════════ */
function renderMD_Header(match) {
  const home = match.home_team || {};
  const away = match.away_team || {};
  const venue = match.venue || {};
  const ref = match.referee || {};
  const dur = match.duration || {};

  const resultBadge = match.result_type
    ? match.result_type === "AET"
      ? "After Extra Time"
      : match.result_type === "Pens"
        ? "Penalties"
        : "Full Time"
    : "Full Time";

  return `
    <section class="md-header" id="md-header">
      <div class="md-header-content">
        <div class="md-round-badge">${match.round || "Match"} · ${match.date || ""}</div>
        <div class="md-score-display">
          <div class="md-team-block"${natKey(home.name)?` data-nation="${natKey(home.name)}"`:""}>
            <img class="md-team-flag" src="${getFlagUrl(home.name || "", 160)}" alt="${home.name || ""}" loading="lazy" onerror="this.src='https://flagcdn.com/w160/un.png'"/>
            <div class="md-team-name">${home.name || "TBD"}</div>
            <div class="md-team-tla">${home.tla || ""}</div>
          </div>
          <div>
            <div class="md-score">${home.score ?? 0} - ${away.score ?? 0}</div>
            ${home.score_90 !== undefined ? `<div class="md-score-ht">HT: ${home.score_90 ?? home.score ?? 0}-${away.score_90 ?? away.score ?? 0}</div>` : ""}
          </div>
          <div class="md-team-block"${natKey(away.name)?` data-nation="${natKey(away.name)}"`:""}>
            <img class="md-team-flag" src="${getFlagUrl(away.name || "", 160)}" alt="${away.name || ""}" loading="lazy" onerror="this.src='https://flagcdn.com/w160/un.png'"/>
            <div class="md-team-name">${away.name || "TBD"}</div>
            <div class="md-team-tla">${away.tla || ""}</div>
          </div>
        </div>
        ${p26ScoreBar(home, away)}<div class="md-result-badge">${resultBadge}</div>
        <div class="md-meta-grid">
          <div class="md-meta-item">
            <span class="md-meta-label">Venue</span>
            <span class="md-meta-value">${venue.name || "TBA"}</span>
          </div>
          <div class="md-meta-item">
            <span class="md-meta-label">City</span>
            <span class="md-meta-value">${venue.city || ""}, ${venue.country || ""}</span>
          </div>
          <div class="md-meta-item">
            <span class="md-meta-label">Attendance</span>
            <span class="md-meta-value">${(venue.attendance || 0).toLocaleString()} / ${(venue.capacity || 0).toLocaleString()}</span>
          </div>
          <div class="md-meta-item">
            <span class="md-meta-label">Referee</span>
            <span class="md-meta-value">${ref.name || "TBA"} (${ref.nationality || ""})</span>
          </div>
          <div class="md-meta-item">
            <span class="md-meta-label">Kick-off</span>
            <span class="md-meta-value">${match.kickoff_time || "TBA"}</span>
          </div>
          <div class="md-meta-item">
            <span class="md-meta-label">Formation</span>
            <span class="md-meta-value">${home.formation || "?"} vs ${away.formation || "?"}</span>
          </div>
        </div>
      </div>
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 2 — MATCH SUMMARY
   Inspiration: FotMob's match summary with narrative text,
   three stars of the match, and a highlighted key moment.
   Significant because it gives users the story of the match
   before diving into stats and data.
   ════════════════════════════════════════════════════════════ */
function renderMD_Summary(match) {
  const summary = match.summary || {};
  const stars = summary.stars || [];
  const narrative = summary.narrative || "";

  const narrativeHtml = narrative
    .split("\n")
    .map((p) => (p.trim() ? `<p>${p}</p>` : ""))
    .join("");

  const starsHtml = stars
    .map(
      (s, i) => `
    <div class="md-star-card ${i === 0 ? "first" : ""}">
      <div class="md-star-rank">${i + 1}</div>
      <div class="md-star-name">${playerLink(s.name, s.player_id)}</div>
      <div class="md-star-team">${s.team}</div>
      <div class="md-star-rating">${s.rating.toFixed(1)}</div>
      <div class="md-star-reason">${s.reason || ""}</div>
    </div>
  `,
    )
    .join("");

  return `
    <section class="md-section dark-bg" id="md-summary">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h7"/></svg>
        </div>
        <h3 class="md-section-title">Match Summary</h3>
      </div>
      ${narrativeHtml ? `<div class="md-summary-narrative">${narrativeHtml}</div>` : ""}
      ${
        summary.key_moment
          ? `
        <div class="md-key-moment">
          <div class="md-key-moment-label">Key Moment</div>
          <div class="md-key-moment-text">${summary.key_moment}</div>
        </div>
      `
          : ""
      }
      ${
        stars.length
          ? `
        <div class="md-stars">${starsHtml}</div>
      `
          : ""
      }
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 3 — MATCH STATS COMPARISON
   Inspiration: FotMob's visual stat comparison bars showing
   possession, shots, fouls etc. with colored bars.
   Significant because visual bars make stats instantly
   readable without needing to compare raw numbers.
   ════════════════════════════════════════════════════════════ */
function renderMD_Stats(match) {
  const ms = match.match_stats || {};
  const stats = ms.stats || [];

  const rowsHtml = stats
    .map((s) => {
      const hv =
        s.home_value !== undefined ? s.home_value : parseFloat(s.home) || 0;
      const av =
        s.away_value !== undefined ? s.away_value : parseFloat(s.away) || 0;
      const total = hv + av || 1;
      const homePct = (hv / total) * 100;
      const awayPct = (av / total) * 100;
      return `
      <div class="md-stat-row">
        <span class="md-stat-home">${s.home}</span>
        <div class="md-stat-bars">
          <div class="md-stat-bar-home" style="width:${homePct}%"></div>
          <div class="md-stat-bar-away" style="width:${awayPct}%"></div>
        </div>
        <span class="md-stat-label">${s.stat}</span>
        <div class="md-stat-bars">
          <div class="md-stat-bar-home" style="width:${homePct}%; opacity:0.3"></div>
          <div class="md-stat-bar-away" style="width:${awayPct}%; opacity:0.3"></div>
        </div>
        <span class="md-stat-away">${s.away}</span>
      </div>
    `;
    })
    .join("");

  return `
    <section class="md-section" style="background: var(--ink-2);" id="md-stats">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18M7 14l4-4 4 4 5-5"/></svg>
        </div>
        <h3 class="md-section-title">Match Statistics</h3>
      </div>
      <div class="md-stats-list">${rowsHtml}</div>
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 4 — MOMENTUM & xG TIMELINE
   Inspiration: FotMob's momentum graph (which team was
   on top at each minute) and cumulative xG chart.
   Significant because it shows the FLOW of the match —
   not just who scored, but when each team was dominant.
   ════════════════════════════════════════════════════════════ */
function renderMD_Momentum(match) {
  const momentum = match.momentum || [];
  const xgTimeline = match.xg_timeline || [];

  // Build momentum SVG
  let momentumSvg = "";
  if (momentum.length > 1) {
    const maxVal = 100;
    const w = 800,
      h = 120;
    const stepX = w / (momentum.length - 1);
    const points = momentum
      .map((m, i) => {
        const x = i * stepX;
        const y = h / 2 - (m.value / maxVal) * (h / 2 - 10);
        return `${x},${y}`;
      })
      .join(" ");

    // Area fill above center line (home)
    const homeArea = `M0,${h / 2} L${points.split(" ").join(" L")} L${w},${h / 2} Z`;
    // Area fill below center line (away) — mirror
    const awayPoints = momentum
      .map((m, i) => {
        const x = i * stepX;
        const y = h / 2 + (Math.abs(m.value) / maxVal) * (h / 2 - 10);
        return `${x},${y}`;
      })
      .join(" ");
    const awayArea = `M0,${h / 2} L${awayPoints.split(" ").join(" L")} L${w},${h / 2} Z`;

    momentumSvg = `
      <svg class="md-momentum-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="momHome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4cc9f0" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="#4cc9f0" stop-opacity="0.02"/>
          </linearGradient>
          <linearGradient id="momAway" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#ef4360" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="#ef4360" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
        <path d="${homeArea}" fill="url(#momHome)"/>
        <path d="${awayArea}" fill="url(#momAway)"/>
        <polyline points="${points}" fill="none" stroke="#4cc9f0" stroke-width="2"/>
      </svg>
    `;
  }

  // Build xG SVG
  let xgSvg = "";
  if (xgTimeline.length > 1) {
    const w = 800,
      h = 160;
    const allVals = xgTimeline.flatMap((d) => [d.home_xg, d.away_xg]);
    const maxVal = Math.max(...allVals, 1) * 1.1;
    const stepX = w / (xgTimeline.length - 1);

    const homePath = xgTimeline
      .map((d, i) => {
        const x = i * stepX;
        const y = h - (d.home_xg / maxVal) * (h - 20) - 10;
        return `${i === 0 ? "M" : "L"}${x},${y}`;
      })
      .join(" ");

    const awayPath = xgTimeline
      .map((d, i) => {
        const x = i * stepX;
        const y = h - (d.away_xg / maxVal) * (h - 20) - 10;
        return `${i === 0 ? "M" : "L"}${x},${y}`;
      })
      .join(" ");

    xgSvg = `
      <svg class="md-xg-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <line x1="0" y1="${h - 10}" x2="${w}" y2="${h - 10}" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>
        <path d="${homePath}" fill="none" stroke="#4cc9f0" stroke-width="2.5"/>
        <path d="${awayPath}" fill="none" stroke="#ef4360" stroke-width="2.5"/>
      </svg>
    `;
  }

  return `
    <section class="md-section dark-bg" id="md-momentum">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h4l3-9 4 18 3-9h4"/></svg>
        </div>
        <h3 class="md-section-title">Momentum & Expected Goals</h3>
      </div>
      ${
        momentumSvg
          ? `
        <div class="md-momentum-container">
          <div class="md-eyebrow">Momentum</div>
          ${momentumSvg}
          <div class="md-momentum-axis">
            <span>0'</span>
            <span>45'</span>
            <span>90'</span>
            <span>${match.duration?.extra_time_played ? "120'" : "90'"}</span>
          </div>
          <div class="md-xg-legend">
            <div class="md-xg-legend-item"><span class="md-xg-legend-dot" style="background:var(--fwc-sky)"></span> ${match.home_team?.name || "Home"}</div>
            <div class="md-xg-legend-item"><span class="md-xg-legend-dot" style="background:var(--fwc-red)"></span> ${match.away_team?.name || "Away"}</div>
          </div>
        </div>
      `
          : ""
      }
      ${
        xgSvg
          ? `
        <div class="md-xg-container">
          <div class="md-eyebrow">Cumulative xG</div>
          ${xgSvg}
          <div class="md-momentum-axis">
            <span>0'</span>
            <span>30'</span>
            <span>60'</span>
            <span>90'</span>
            <span>${match.duration?.extra_time_played ? "120'" : ""}</span>
          </div>
        </div>
      `
          : ""
      }
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 5 — EVENT TIMELINE
   Inspiration: FotMob's vertical event timeline with icons
   for goals (⚽), yellow cards, red cards, and subs.
   Significant because it's the chronological heartbeat of
   the match — users can scan it to understand the flow.
   ════════════════════════════════════════════════════════════ */
function renderMD_Timeline(match) {
  const events = match.timeline || [];

  const eventIcons = {
    goal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2v20M2 12h20"/></svg>',
    yellow_card:
      '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/></svg>',
    red_card:
      '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/></svg>',
    substitution:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7l-4 4 4 4M17 7l4 4-4 4M3 11h18"/></svg>',
    halftime:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 4v16"/></svg>',
    kickoff:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="10"/></svg>',
    fulltime:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>',
    full_time:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>',
    penalty_shootout:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
  };

  const eventDotClass = {
    goal: "md-event-dot--goal",
    yellow_card: "md-event-dot--yellow",
    red_card: "md-event-dot--red",
    substitution: "md-event-dot--sub",
    halftime: "md-event-dot--halftime",
    kickoff: "md-event-dot--halftime",
    fulltime: "md-event-dot--halftime",
    full_time: "md-event-dot--halftime",
    penalty_shootout: "md-event-dot--goal",
  };

  const typeLabels = {
    goal: "Goal",
    yellow_card: "Yellow Card",
    red_card: "Red Card",
    substitution: "Substitution",
    halftime: "Half Time",
    kickoff: "Kick Off",
    fulltime: "Full Time",
    full_time: "Full Time",
    penalty_shootout: "Shootout",
  };

  const typeLabelClass = {
    goal: "md-event-type-label--goal",
    yellow_card: "md-event-type-label--card",
    red_card: "md-event-type-label--card",
    penalty_shootout: "md-event-type-label--goal",
    full_time: "md-event-type-label--sub",
    substitution: "md-event-type-label--sub",
  };

  const eventsHtml = events
    .map((e) => {
      const icon = eventIcons[e.event_type] || eventIcons.kickoff;
      const dotClass = eventDotClass[e.event_type] || "md-event-dot--halftime";
      const typeLabel = typeLabels[e.event_type] || e.event_type;
      const labelClass = typeLabelClass[e.event_type] || "";

      return `
      <div class="md-event">
        <div class="md-event-dot ${dotClass}">${icon}</div>
        <div class="md-event-content">
          <div class="md-event-minute">${e.minute_txt || e.minute}'</div>
          ${e.team ? `<span class="md-event-team-tag">${e.team}</span>` : ""}
          ${labelClass ? `<span class="md-event-type-label ${labelClass}">${typeLabel}</span>` : ""}
          ${e.player ? `<span class="md-event-player">${playerLink(e.player, e.player_id)}</span>` : ""}
          <div class="md-event-desc">${e.description || ""}</div>
          ${e.assist ? `<div class="md-event-assist">Assist: ${e.assist}</div>` : ""}
        </div>
      </div>
    `;
    })
    .join("");

  return `
    <section class="md-section" style="background: var(--ink-2);" id="md-timeline">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
        </div>
        <h3 class="md-section-title">Event Timeline</h3>
      </div>
      <div class="md-timeline">${eventsHtml}</div>
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 6 — LINEUPS & FORMATIONS
   Inspiration: FotMob's formation pitch display showing
   player positions on a green pitch with shirt numbers.
   Significant because it's the tactical heart of the match
   page — users can see exactly how each team lined up.
   ════════════════════════════════════════════════════════════ */
function renderMD_Lineups(match) {
  const homeLineup = match.lineups?.home || {};
  const awayLineup = match.lineups?.away || {};

  /* ── FORMATION COORDINATES (12 formations) ── */
  const formationCoords = {
    "4-3-3": [
      { x: 50, y: 92 },
      { x: 15, y: 72 },
      { x: 38, y: 75 },
      { x: 62, y: 75 },
      { x: 85, y: 72 },
      { x: 25, y: 48 },
      { x: 50, y: 52 },
      { x: 75, y: 48 },
      { x: 20, y: 20 },
      { x: 50, y: 15 },
      { x: 80, y: 20 },
    ],
    "4-4-2": [
      { x: 50, y: 92 },
      { x: 15, y: 72 },
      { x: 38, y: 75 },
      { x: 62, y: 75 },
      { x: 85, y: 72 },
      { x: 15, y: 45 },
      { x: 38, y: 48 },
      { x: 62, y: 48 },
      { x: 85, y: 45 },
      { x: 35, y: 18 },
      { x: 65, y: 18 },
    ],
    "3-5-2": [
      { x: 50, y: 92 },
      { x: 25, y: 75 },
      { x: 50, y: 78 },
      { x: 75, y: 75 },
      { x: 12, y: 50 },
      { x: 32, y: 52 },
      { x: 50, y: 48 },
      { x: 68, y: 52 },
      { x: 88, y: 50 },
      { x: 35, y: 18 },
      { x: 65, y: 18 },
    ],
    "5-3-2": [
      { x: 50, y: 92 },
      { x: 10, y: 72 },
      { x: 30, y: 75 },
      { x: 50, y: 78 },
      { x: 70, y: 75 },
      { x: 90, y: 72 },
      { x: 25, y: 48 },
      { x: 50, y: 52 },
      { x: 75, y: 48 },
      { x: 35, y: 18 },
      { x: 65, y: 18 },
    ],
    "4-2-3-1": [
      { x: 50, y: 92 },
      { x: 15, y: 72 },
      { x: 38, y: 75 },
      { x: 62, y: 75 },
      { x: 85, y: 72 },
      { x: 30, y: 55 },
      { x: 70, y: 55 },
      { x: 20, y: 35 },
      { x: 50, y: 38 },
      { x: 80, y: 35 },
      { x: 50, y: 15 },
    ],
    "3-4-3": [
      { x: 50, y: 92 },
      { x: 25, y: 75 },
      { x: 50, y: 78 },
      { x: 75, y: 75 },
      { x: 15, y: 48 },
      { x: 38, y: 50 },
      { x: 62, y: 50 },
      { x: 85, y: 48 },
      { x: 20, y: 18 },
      { x: 50, y: 15 },
      { x: 80, y: 18 },
    ],
    "4-5-1": [
      { x: 50, y: 92 },
      { x: 15, y: 72 },
      { x: 38, y: 75 },
      { x: 62, y: 75 },
      { x: 85, y: 72 },
      { x: 12, y: 45 },
      { x: 30, y: 48 },
      { x: 50, y: 50 },
      { x: 70, y: 48 },
      { x: 88, y: 45 },
      { x: 50, y: 18 },
    ],
    "3-4-2-1": [
      { x: 50, y: 92 },
      { x: 25, y: 75 },
      { x: 50, y: 78 },
      { x: 75, y: 75 },
      { x: 15, y: 48 },
      { x: 38, y: 50 },
      { x: 62, y: 50 },
      { x: 85, y: 48 },
      { x: 35, y: 25 },
      { x: 65, y: 25 },
      { x: 50, y: 12 },
    ],
    "4-1-4-1": [
      { x: 50, y: 92 },
      { x: 15, y: 72 },
      { x: 38, y: 75 },
      { x: 62, y: 75 },
      { x: 85, y: 72 },
      { x: 50, y: 58 },
      { x: 15, y: 38 },
      { x: 38, y: 40 },
      { x: 62, y: 40 },
      { x: 85, y: 38 },
      { x: 50, y: 15 },
    ],
    "5-4-1": [
      { x: 50, y: 92 },
      { x: 10, y: 72 },
      { x: 30, y: 75 },
      { x: 50, y: 78 },
      { x: 70, y: 75 },
      { x: 90, y: 72 },
      { x: 20, y: 45 },
      { x: 40, y: 48 },
      { x: 60, y: 48 },
      { x: 80, y: 45 },
      { x: 50, y: 15 },
    ],
    "4-2-4": [
      { x: 50, y: 92 },
      { x: 15, y: 72 },
      { x: 38, y: 75 },
      { x: 62, y: 75 },
      { x: 85, y: 72 },
      { x: 25, y: 55 },
      { x: 75, y: 55 },
      { x: 12, y: 22 },
      { x: 38, y: 20 },
      { x: 62, y: 20 },
      { x: 88, y: 22 },
    ],
    "6-2-2": [
      { x: 50, y: 92 },
      { x: 8, y: 70 },
      { x: 26, y: 75 },
      { x: 44, y: 78 },
      { x: 62, y: 78 },
      { x: 80, y: 75 },
      { x: 92, y: 70 },
      { x: 30, y: 45 },
      { x: 70, y: 45 },
      { x: 35, y: 15 },
      { x: 65, y: 15 },
    ],
  };

  /* ── POSITION GROUPING (for color-coding) ── */
  const posGroups = {
    GK: "gk",
    RB: "def",
    LB: "def",
    CB: "def",
    DEF: "def",
    RWB: "def",
    LWB: "def",
    CDM: "mid",
    CM: "mid",
    CAM: "mid",
    MID: "mid",
    LW: "fwd",
    RW: "fwd",
    ST: "fwd",
    CF: "fwd",
    FWD: "fwd",
  };

  /* ── POSITION SORT ORDER (GK -> DEF -> MID -> FWD) ── */
  const posOrder = {
    GK: 0,
    RB: 1,
    LB: 1,
    CB: 1,
    DEF: 1,
    RWB: 1,
    LWB: 1,
    CDM: 2,
    CM: 2,
    CAM: 2,
    MID: 2,
    LW: 3,
    RW: 3,
    ST: 3,
    CF: 3,
    FWD: 3,
  };

  /* ── POSITION SIDE (left → center → right within each line) ── */
  const positionSide = {
    GK: 1,
    LB: 0,
    LWB: 0,
    LM: 0,
    LW: 0,
    LF: 0,
    CB: 1,
    DEF: 1,
    CDM: 1,
    CM: 1,
    CAM: 1,
    MID: 1,
    ST: 1,
    CF: 1,
    FWD: 1,
    RB: 2,
    RWB: 2,
    RM: 2,
    RW: 2,
    RF: 2,
  };

  function renderPitch(lineup, isHome) {
    let players = lineup.starting_xi || [];
    if (!players.length) return '<div class="md-pitch"></div>';

    const formation = lineup.formation || "4-3-3";
    const coords = formationCoords[formation] || formationCoords["4-3-3"];

    // Parse formation to get line sizes: "4-3-3" → [4,3,3], "4-2-3-1" → [4,2,3,1]
    const lineSizes = formation
      .split("-")
      .map(Number)
      .filter((n) => !isNaN(n));

    // Sort by position group first (GK=0 → DEF=1 → MID=2 → FWD=3)
    players = [...players].sort(
      (a, b) => (posOrder[a.position] ?? 2) - (posOrder[b.position] ?? 2),
    );

    // Split into lines: GK (1) + each line from formation string
    const lines = [];
    let idx = 0;
    lines.push(players.slice(0, 1)); // GK line
    idx = 1;
    for (const size of lineSizes) {
      lines.push(players.slice(idx, idx + size));
      idx += size;
    }

    // Within each line, sort left-to-right by position side
    // This places LB on the left, RB on the right, CB in center, etc.
    lines.forEach((line) => {
      line.sort(
        (a, b) =>
          (positionSide[a.position] ?? 1) - (positionSide[b.position] ?? 1),
      );
    });

    // Flatten back to single array, now ordered correctly
    const sorted = lines.flat();

    const playersHtml = sorted
      .map((p, i) => {
        const c = coords[i] || { x: 50, y: 50 };
        const group = posGroups[p.position] || "mid";
        const rating = p.rating || 0;
        const ratingClass =
          rating >= 7.5 ? "high" : rating >= 6.5 ? "mid" : "low";
        const lastName = p.name ? p.name.split(" ").pop() : "";
        return `
        <div class="md-pitch-player md-pitch-player--${group}" data-nation="${natKey(p.nation) || ""}" style="left:${c.x}%;top:${c.y}%">
          <div class="md-pitch-player-circle">${p.shirt_number || ""}</div>
          <div class="md-pitch-player-name">${playerLink(lastName || p.name || "", p.player_id)}</div>
          <div class="md-pitch-player-rating ${ratingClass}">${rating > 0 ? rating.toFixed(1) : ""}</div>
        </div>
      `;
      })
      .join("");

    return `<div class="md-pitch">${playersHtml}</div>`;
  }

  function renderSubs(lineup, match) {
    const subs = lineup.substitutes || [];
    if (!subs.length) return "";

    // Cross-reference with timeline to verify sub times
    const timelineEvents = (match && match.timeline) || [];
    const subEvents = timelineEvents.filter(
      (e) => e.event_type === "substitution",
    );

    const subsHtml = subs
      .map((s) => {
        // Try to find the sub time from timeline if minute_in is missing
        let minute = s.minute_in || "";
        if (!minute) {
          const tlEvent = subEvents.find(
            (e) =>
              e.player === s.name ||
              (e.description && e.description.includes(s.name)),
          );
          minute = tlEvent ? tlEvent.minute : "";
        }
        return `
      <div class="md-sub-item">
        <span class="md-sub-minute">${minute ? minute + "'" : ""}</span>
        <span class="md-sub-name">${playerLink(s.name, s.player_id)}</span>
        ${s.replaced ? `<span class="md-sub-replaced">↔ ${s.replaced}</span>` : ""}
      </div>
    `;
      })
      .join("");
    return `
      <div class="md-subs-list">
        <div class="md-subs-title">Substitutes</div>
        ${subsHtml}
      </div>
    `;
  }

  return `
    <section class="md-section dark-bg" id="md-lineups">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="12" x2="22" y2="12"/></svg>
        </div>
        <h3 class="md-section-title">Lineups & Formations</h3>
      </div>
      <div class="md-lineups">
        <div class="md-lineup-team"${natKey(match.home_team?.name||"")?` data-nation="${natKey(match.home_team?.name||"")}"`:""}>
          <div class="md-lineup-team-header">
            <div class="md-lineup-team-name">${flagImg(match.home_team?.name || "", 20)} ${match.home_team?.name || "Home"}</div>
            <div class="md-lineup-formation">${homeLineup.formation || "4-3-3"}</div>
            <div class="md-lineup-manager">Manager: ${homeLineup.manager || "TBA"}</div>
          </div>
          ${renderPitch(homeLineup, true)}
          ${renderSubs(homeLineup, match)}
        </div>
        <div class="md-lineup-team"${natKey(match.away_team?.name||"")?` data-nation="${natKey(match.away_team?.name||"")}"`:""}>
          <div class="md-lineup-team-header">
            <div class="md-lineup-team-name">${flagImg(match.away_team?.name || "", 20)} ${match.away_team?.name || "Away"}</div>
            <div class="md-lineup-formation">${awayLineup.formation || "4-3-3"}</div>
            <div class="md-lineup-manager">Manager: ${awayLineup.manager || "TBA"}</div>
          </div>
          ${renderPitch(awayLineup, false)}
          ${renderSubs(awayLineup, match)}
        </div>
      </div>
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 7 — PLAYER RATINGS
   Inspiration: FotMob's player ratings with MOTM highlighted
   in gold, color-coded rating badges (green/amber/red),
   and key stats per player.
   Significant because it's where users go to find out who
   played well — the MOTM badge and color coding make it
   instantly scannable.
   ════════════════════════════════════════════════════════════ */
function renderMD_Ratings(match) {
  const motm = match.man_of_the_match || {};
  const homeRatings = match.player_ratings?.home || [];
  const awayRatings = match.player_ratings?.away || [];
  const allRatings = [
    ...homeRatings.map((r) => ({
      ...r,
      team: match.home_team?.name || "Home",
    })),
    ...awayRatings.map((r) => ({
      ...r,
      team: match.away_team?.name || "Away",
    })),
  ].sort((a, b) => (b.rating || 0) - (a.rating || 0));

  function ratingClass(r) {
    if (r >= 7.5) return "md-rating-value--high";
    if (r >= 6.5) return "md-rating-value--mid";
    return "md-rating-value--low";
  }

  const rowsHtml = allRatings
    .map((r) => {
      const isMotm = motm.name && r.name === motm.name;
      return `
      <div class="md-rating-row ${isMotm ? "md-rating-row--motm" : ""}">
        <span class="md-rating-shirt">${r.shirt_number || ""}</span>
        <span class="md-rating-pos">${r.position || ""}</span>
        <span class="md-rating-name">${isMotm ? '<span class="md-rating-motm-icon">⭐</span> ' : ""}${playerLink(r.name, r.player_id)}</span>
        <span class="md-rating-stat">${r.goals ? r.goals + "G" : ""}</span>
        <span class="md-rating-stat">${r.assists ? r.assists + "A" : ""}</span>
        <span class="md-rating-stat">${r.key_passes ? r.key_passes + "KP" : ""}</span>
        <span class="md-rating-value ${ratingClass(r.rating || 0)}">${(r.rating || 0).toFixed(1)}</span>
      </div>
    `;
    })
    .join("");

  return `
    <section class="md-section" style="background: var(--ink-2);" id="md-ratings">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L7 20l2-7-5.5-4h7z"/></svg>
        </div>
        <h3 class="md-section-title">Player Ratings</h3>
      </div>
      ${
        motm.name
          ? `
        <div class="md-motm">
          <div class="md-motm-label">⭐ Player of the Match</div>
          <div class="md-motm-name">${playerLink(motm.name, motm.player_id)} <span class="md-motm-rating">${motm.rating?.toFixed(1) || ""}</span></div>
          <div class="md-motm-reason">${motm.reason || ""}</div>
        </div>
      `
          : ""
      }
      <div class="md-ratings-list">${rowsHtml}</div>
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 8 — HEAD-TO-HEAD
   Inspiration: FotMob's H2H record with all-time W/D/L
   summary, previous meetings, and form guide badges.
   Significant because it provides historical context —
   users want to know the rivalry history between teams.
   ════════════════════════════════════════════════════════════ */
function renderMD_H2H(match) {
  const h2h = match.head_to_head || {};
  const record = h2h.all_time_record || {};
  const meetings = h2h.previous_meetings || [];
  const form = match.form_guide || {};
  const homeName = match.home_team?.name || "Home";
  const awayName = match.away_team?.name || "Away";

  const meetingsHtml = meetings
    .map(
      (m) => `
    <div class="md-h2h-meeting">
      <span class="md-h2h-date">${m.date || ""}</span>
      <span class="md-h2h-competition">${m.competition || ""}</span>
      <span class="md-h2h-result">${m.result || ""}</span>
      <span class="md-h2h-winner">${m.winner || "Draw"}</span>
    </div>
  `,
    )
    .join("");

  function renderForm(team, name) {
    const last5 = team.last_5 || [];
    const badges = last5
      .map((r) => `<div class="md-form-badge md-form-badge--${r}">${r}</div>`)
      .join("");
    return `
      <div class="md-form-team">
        <div class="md-form-team-name">${name}</div>
        <div class="md-form-badges">${badges}</div>
      </div>
    `;
  }

  return `
    <section class="md-section dark-bg" id="md-h2h">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v18M16 3v18M3 8h18M3 16h18"/></svg>
        </div>
        <h3 class="md-section-title">Head-to-Head & Form Guide</h3>
      </div>
      ${
        record.total_matches
          ? `
        <div class="md-h2h-record">
          <div class="md-h2h-record-item">
            <div class="md-h2h-record-value">${record.spain_wins || record[Object.keys(record)[1]] || 0}</div>
            <div class="md-h2h-record-team">${homeName}</div>
            <div class="md-h2h-record-label">Wins</div>
          </div>
          <div class="md-h2h-record-item">
            <div class="md-h2h-record-value">${record.draws || 0}</div>
            <div class="md-h2h-record-label">Draws</div>
          </div>
          <div class="md-h2h-record-item">
            <div class="md-h2h-record-value">${record.argentina_wins || record[Object.keys(record)[3]] || 0}</div>
            <div class="md-h2h-record-team">${awayName}</div>
            <div class="md-h2h-record-label">Wins</div>
          </div>
        </div>
      `
          : ""
      }
      ${
        meetings.length
          ? `
        <div class="md-h2h-meetings">${meetingsHtml}</div>
      `
          : ""
      }
      ${
        form.home || form.away
          ? `
        <div class="md-form-guide">
          ${renderForm(form.home || {}, homeName)}
          ${renderForm(form.away || {}, awayName)}
        </div>
      `
          : ""
      }
    </section>
  `;
}

/* ════════════════════════════════════════════════════════════
   MD SECTION 9 — MATCH CONTEXT
   Inspiration: FotMob's match context showing tournament
   stage, what's next, post-match quotes, and broadcasting.
   Significant because it situates the match within the
   wider tournament narrative and provides closure with
   quotes and broadcasting info.
   ════════════════════════════════════════════════════════════ */
function renderMD_Context(match) {
  const ctx = match.tournament_context || {};
  const post = match.post_match || {};
  const quotes = post.quotes || [];
  const broadcast = match.broadcasting || {};
  const homeName = match.home_team?.name || "Home";
  const awayName = match.away_team?.name || "Away";

  const quotesHtml = quotes
    .map(
      (q) => `
    <div class="md-quote">
      <div class="md-quote-text">"${q.quote}"</div>
      <div class="md-quote-author">${playerLink(q.person, q.player_id)}</div>
      <div class="md-quote-role">${q.role || ""}</div>
    </div>
  `,
    )
    .join("");

  return `
    <section class="md-section" style="background: var(--ink-2);" id="md-context">
      <div class="md-section-header">
        <div class="md-section-header-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l2 2"/></svg>
        </div>
        <h3 class="md-section-title">Match Context</h3>
      </div>
      <div class="md-context-info">
        <div class="md-context-card">
          <div class="md-context-label">Tournament Stage</div>
          <div class="md-context-value">${ctx.tournament_stage || match.round || ""}</div>
        </div>
        <div class="md-context-card">
          <div class="md-context-label">Match Position</div>
          <div class="md-context-value">${ctx.tournament_position || ""}</div>
        </div>
        <div class="md-context-card">
          <div class="md-context-label">Previous Round</div>
          <div class="md-context-value">${ctx.previous_round_result?.home || ""}<br>${ctx.previous_round_result?.away || ""}</div>
        </div>
        <div class="md-context-card">
          <div class="md-context-label">What's Next</div>
          <div class="md-context-value">${ctx.what_next?.home || ""}<br>${ctx.what_next?.away || ""}</div>
        </div>
        <div class="md-context-card">
          <div class="md-context-label">Broadcaster</div>
          <div class="md-context-value">${broadcast.broadcaster || "TBA"}</div>
        </div>
        <div class="md-context-card">
          <div class="md-context-label">Global Viewership</div>
          <div class="md-context-value">${broadcast.viewership_global || "TBA"}</div>
        </div>
      </div>
      ${
        quotes.length
          ? `
        <div class="md-quotes" style="margin-top: var(--space-xl);">${quotesHtml}</div>
      `
          : ""
      }
    </section>
  `;
}

function renderBasicMatchDetail(match) {
  const homeName = match.home_team || "TBD";
  const awayName = match.away_team || "TBD";
  const homeScore = match.home_score ?? 0;
  const awayScore = match.away_score ?? 0;

  // Determine winner correctly using score comparison
  let winnerText = "Draw";
  if (homeScore > awayScore) winnerText = `${homeName} won`;
  else if (awayScore > homeScore) winnerText = `${awayName} won`;
  if (match.result_type === "Pens") winnerText += " (Penalties)";
  else if (match.result_type === "AET") winnerText += " (AET)";

  return `
    <div class="match-detail-container">
      <div class="match-detail-header">
        <div class="match-detail-round">${match.round || "Match"}</div>
        <div class="match-detail-teams">
          <div class="match-detail-team">
            ${flagImg(homeName, 80)}
            <div class="match-detail-team-name">${homeName}</div>
          </div>
          <div class="match-detail-score">${homeScore} - ${awayScore}</div>
          <div class="match-detail-team">
            ${flagImg(awayName, 80)}
            <div class="match-detail-team-name">${awayName}</div>
          </div>
        </div>
        <div style="margin-top: var(--space-md); color: var(--ink-muted); font-size: var(--font-size-small);">
          ${winnerText} · ${match.venue || "Venue TBA"} · ${match.date || ""}
        </div>
      </div>
      <div class="match-detail-placeholder">
        <h2>Detailed Data Coming Soon</h2>
        <p>This match's full data (lineups, timeline, stats, MOTM) hasn't been generated yet. Use Prompt 2 in RESULTS_PROMPTS.md to generate all 104 match entries.</p>
      </div>
      <a href="results.html" class="match-detail-back">← Back to Results</a>
    </div>
  `;
}

/* ── RENDER ALL ── */
function renderAll() {
  renderHero();
  renderLatestResults();
  renderAwards();
  renderStats();
  renderKeyMoments();
  renderGroupsNav();
  renderGroupContent();
  renderBracketNav();
  renderBracketContent();
  renderRankings();
  renderTeamOfTournament();
  renderUpsets();
  renderTimeline();
  renderMoments();
  renderRecords();
  renderConfederations();
  updateDataFreshnessBadge();
}

/* ── SECTION 1: HERO ── */
function renderHero() {
  const info = resultsState.indexData.tournament_info;
  const stats = resultsState.indexData.tournament_stats;
  const strip = document.getElementById("hero-stats-strip");
  if (strip) {
    strip.innerHTML = [
      { v: info.total_matches, l: "Matches" },
      { v: info.total_teams, l: "Teams" },
      { v: stats.total_goals, l: "Goals" },
      { v: stats.goals_per_match, l: "Goals/Match" },
      { v: stats.total_clean_sheets, l: "Clean Sheets" },
      { v: stats.total_red_cards, l: "Red Cards" },
    ]
      .map(
        (s) =>
          `<div class="hero-stat"><div class="hero-stat-value">${s.v}</div><div class="hero-stat-label">${s.l}</div></div>`,
      )
      .join("");
  }
  const podium = document.getElementById("hero-podium");
  if (podium) {
    const order = [
      { place: "silver", rank: 2, nation: info.runner_up, label: "Runners-up" },
      { place: "gold", rank: 1, nation: info.champion, label: "Champions" },
      {
        place: "bronze",
        rank: 3,
        nation: info.third_place,
        label: "Third Place",
      },
    ];
    podium.innerHTML = order
      .map(
        (p) =>
          `<div class="podium-card ${p.place}"><img class="podium-flag" src="${getFlagUrl(p.nation, 80)}" alt="${p.nation}"/><div class="podium-rank">${p.rank}</div><div class="podium-name">${p.nation}</div><div class="podium-label">${p.label}</div></div>`,
      )
      .join("");
  }
}

/* ── SECTION 2: LATEST RESULTS (NEW) ── */
function renderLatestResults() { /* p26-phase3 */
  const grid = document.getElementById("latest-results-grid");
  if (!grid) return;

  const idx = resultsState.indexData;
  const allMatches = [];
  const ko = idx.knockout_stage || {};
  if (ko.final) allMatches.push(Object.assign({}, ko.final, { round: "Final" }));
  if (ko.third_place) allMatches.push(Object.assign({}, ko.third_place, { round: "Third Place" }));
  if (ko.semi_finals) ko.semi_finals.forEach(function (m) { allMatches.push(Object.assign({}, m, { round: m.round || "Semi-finals" })); });
  if (ko.quarter_finals) ko.quarter_finals.slice(0, 4).forEach(function (m) { allMatches.push(Object.assign({}, m, { round: m.round || "Quarter-finals" })); });

  function nationKey(n) { return typeof window.P26_NATION_KEY === "function" ? window.P26_NATION_KEY(n) : ""; }

  grid.innerHTML = allMatches.slice(0, 8).map(function (m) {
    const slug = m.slug || buildMatchSlug(m.home_team, m.away_team);
    const hs = Number(m.home_score == null ? 0 : m.home_score);
    const as_ = Number(m.away_score == null ? 0 : m.away_score);
    const rawScore = m.score || "";
    const suffix = rawScore.indexOf("AET") > -1 ? "AET" : (rawScore.indexOf("Pens") > -1 || rawScore.indexOf("(") > -1) ? "PENS" : "";
    const total = hs + as_;
    let homeWidth = total > 0 ? Math.round(hs / total * 100) : 50;
    homeWidth = Math.max(12, Math.min(88, homeWidth));
    const hk = nationKey(m.home_team), ak = nationKey(m.away_team);
    return '<a class="latest-result-card" href="results.html?slug=' + slug + '">' +
      '<div class="latest-result-top"><div class="latest-result-round">' + m.round + '</div>' + (suffix ? '<span class="latest-result-suffix">' + suffix + '</span>' : '') + '</div>' +
      '<div class="latest-result-teams">' +
        '<div class="latest-result-team' + (hs > as_ ? ' is-winner' : '') + '"' + (hk ? ' data-nation="' + hk + '"' : '') + '>' + flagImg(m.home_team, 24) + '<span class="latest-result-name">' + m.home_team + '</span><span class="latest-result-score">' + hs + '</span></div>' +
        '<div class="latest-result-team' + (as_ > hs ? ' is-winner' : '') + '"' + (ak ? ' data-nation="' + ak + '"' : '') + '>' + flagImg(m.away_team, 24) + '<span class="latest-result-name">' + m.away_team + '</span><span class="latest-result-score">' + as_ + '</span></div>' +
      '</div>' +
      '<div class="latest-result-bar" aria-hidden="true"><span' + (hk ? ' data-nation="' + hk + '"' : '') + ' style="width:' + homeWidth + '%"></span><span' + (ak ? ' data-nation="' + ak + '"' : '') + ' style="width:' + (100 - homeWidth) + '%"></span></div>' +
      '<div class="latest-result-meta"><span>' + (m.date || '') + (m.kickoff_time ? ' · ' + m.kickoff_time : '') + '</span><span class="latest-result-link">View Details →</span></div>' +
      '</a>';
  }).join("");
}

/* ── SECTION 3: AWARDS — Champion-themed with player images ── */
/* p26-phase5: resolve a nation name to its accent key (shared with phase 3) */
function natKey(n) {
  return typeof window !== "undefined" && typeof window.P26_NATION_KEY === "function"
    ? window.P26_NATION_KEY(n)
    : "";
}
function renderAwards() {
  const a = resultsState.indexData.awards;
  const grid = document.getElementById("awards-grid");
  if (!grid) return;

  /* Award images (in assets/awards/) */
  const awardImages = {
    golden_ball: "assets/awards/rodri-golden-ball.avif",
    golden_boot: "assets/awards/mbappe-golden-boot.avif",
    golden_glove: "assets/awards/simon-golden-glove.avif",
    best_young: "assets/awards/cubarsi-young-poty.avif",
  };

  /* Trophy SVG icons (kept for the badge overlay) */
  const icons = {
    golden_ball: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 2L14 8L8 6L10 12L4 14L10 16L8 22L14 20L16 26L18 20L24 22L22 16L28 14L22 12L24 6L18 8Z"/><circle cx="16" cy="14" r="4" fill="currentColor" opacity="0.15"/></svg>`,
    golden_boot: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 24h24M6 24l1.5-12a3 3 0 0 1 3-2.5h9a4 4 0 0 1 4 4V24"/><path d="M23.5 24v-4a3 3 0 0 1 3-3h1.5a3 3 0 0 1 3 3v4"/><circle cx="28" cy="9" r="1.5" fill="currentColor"/></svg>`,
    golden_glove: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 14V6a2.5 2.5 0 0 1 5 0v8M15 14V5a2.5 2.5 0 0 1 5 0v9M20 14V7a2.5 2.5 0 0 1 5 0v10M10 14a2.5 2.5 0 0 0-5 0v8a6 6 0 0 0 6 6h8a6 6 0 0 0 6-6v-6a2.5 2.5 0 0 0-5 0"/></svg>`,
    best_young: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 2l3 9.5H29l-7.5 5.5L24 27l-8-5.5L8 27l2.5-10L3 11.5h10z"/></svg>`,
  };

  /* Accent colors per award */
  /* spec 5.3 families: attack amber, playmaking sky, goalkeeping green,
   young player blue, discipline orange, best team red */
const awardFamily = {
    golden_ball: "sky",
    golden_boot: "amber",
    golden_glove: "green",
    best_young: "blue",
  };

  var cards = [
    {
      key: "golden_ball",
      title: "Golden Ball",
      data: a.golden_ball,
      detail: a.golden_ball.description || "",
      stats: [
        { label: "Duels Won", value: "80%" },
        { label: "Pass Accuracy", value: "96%" },
        { label: "Tackles", value: "26" },
      ],
    },
    {
      key: "golden_boot",
      title: "Golden Boot",
      data: a.golden_boot,
      detail:
        "Top scorer of the tournament — first player to win consecutive Golden Boots, becoming the all-time World Cup top scorer with 22 goals.",
      stats: [
        { label: "Goals", value: a.golden_boot.goals },
        { label: "Assists", value: a.golden_boot.assists },
        { label: "Matches", value: a.golden_boot.matches_played },
        { label: "Goals/90", value: a.golden_boot.goals_per_90 },
      ],
    },
    {
      key: "golden_glove",
      title: "Golden Glove",
      data: a.golden_glove,
      detail:
        "Best goalkeeper of the tournament — conceded just one goal in eight matches, anchoring Spain's title-winning defence.",
      stats: [
        { label: "Clean Sheets", value: a.golden_glove.clean_sheets },
        { label: "Saves", value: a.golden_glove.saves },
        { label: "Save %", value: a.golden_glove.save_percentage + "%" },
        { label: "Goals Conceded", value: a.golden_glove.goals_conceded },
      ],
    },
    {
      key: "best_young",
      title: "Best Young Player",
      data: a.best_young_player,
      detail: a.best_young_player.description || "",
      stats: [
        { label: "Age", value: a.best_young_player.age },
        { label: "Goals", value: a.best_young_player.goals || 0 },
        { label: "Assists", value: a.best_young_player.assists || 0 },
      ],
    },
  ];

  grid.innerHTML = cards
    .map(function (c) {
      var family = awardFamily[c.key] || "amber";
      var img = awardImages[c.key] || "";
      var winner = c.data.winner || c.data.name || "";
      var nation = c.data.nation || "";
      var pid = c.data.player_id;
      var desc = c.detail || "";

      var statsHtml = (c.stats || [])
        .map(function (s) {
          return (
            '<div class="award-stat-item">' +
            '<span class="award-stat-value">' +
            s.value +
            "</span>" +
            '<span class="award-stat-label">' +
            s.label +
            "</span>" +
            "</div>"
          );
        })
        .join("");

      var imgHtml = img
        ? '<div class="award-card-image-wrap">' +
          '<img src="' +
          img +
          '" alt="' +
          winner +
          " — " +
          c.title +
          '" class="award-card-image" loading="lazy" />' +
          '<div class="award-card-trophy">' +
          (icons[c.key] || "") +
          "</div>" +
          "</div>"
        : '<div class="award-card-icon">' + (icons[c.key] || "") + "</div>";

      return (
        '<div class="award-card award-card--champion" data-award="' + family + '">' +
        imgHtml +
        '<div class="award-card-body">' +
        '<div class="award-card-trophy-label">' +
        c.title +
        "</div>" +
        '<div class="award-card-winner">' +
        playerLink(winner, pid) +
        "</div>" +
        '<div class="award-card-nation"' + (natKey(nation) ? ' data-nation="' + natKey(nation) + '"' : '') + '>' +
        flagImg(nation, 20) +
        " " +
        nation +
        "</div>" +
        (statsHtml
          ? '<div class="award-stats-row">' + statsHtml + "</div>"
          : "") +
        (desc ? '<p class="award-card-detail">' + desc + "</p>" : "") +
        "</div>" +
        "</div>"
      );
    })
    .join("");

  renderScorersTable("golden-boot-table", a.golden_boot_top_5, "goals");
  renderScorersTable("top-assists-table", a.top_assists, "assists");
  renderScorersTable("top-saves-table", a.top_saves, "saves");
}
function renderScorersTable(id, data, key) {
  const el = document.getElementById(id);
  if (!el || !data) return;
  el.innerHTML = data
    .map((item) => {
      const meta = [];
      if (item.goals !== undefined && key !== "goals")
        meta.push(`${item.goals}G`);
      if (item.assists !== undefined && key !== "assists")
        meta.push(`${item.assists}A`);
      if (item.clean_sheets !== undefined) meta.push(`${item.clean_sheets}CS`);
      if (item.save_pct !== undefined) meta.push(`${item.save_pct}%`);
      if (item.matches) meta.push(`${item.matches}m`);
      const nk = natKey(item.nation);
      return `<div class="scorer-row"${nk ? ' data-nation="' + nk + '"' : ''}><span class="scorer-rank">${item.rank}</span>${flagImg(item.nation, 20)}<span class="scorer-name">${playerLink(item.name, item.player_id)}</span><span class="scorer-stat">${item[key] || 0}</span><span class="scorer-meta">${meta.join(" · ")}</span></div>`;
    })
    .join("");
}

/* ── SECTION 4: STATISTICS ── */
function renderStats() {
  const s = resultsState.indexData.tournament_stats;
  const grid = document.getElementById("tournament-stats-grid");
  if (grid) {
    const tiles = [
      { v: s.total_goals, l: "Total Goals" },
      { v: s.goals_per_match, l: "Goals/Match" },
      { v: s.total_yellow_cards, l: "Yellow Cards" },
      { v: s.total_red_cards, l: "Red Cards" },
      { v: s.total_penalties_awarded, l: "Penalties" },
      { v: s.total_clean_sheets, l: "Clean Sheets" },
      { v: s.total_hattricks, l: "Hat-tricks" },
      { v: s.total_own_goals, l: "Own Goals" },
      { v: s.comeback_wins || 0, l: "Comeback Wins" },
      { v: s.goals_in_extra_time || 0, l: "ET Goals" },
    ];
    grid.innerHTML = tiles
      .map(
        (t) =>
          `<div class="stat-tile"><div class="stat-tile-value">${t.v}</div><div class="stat-tile-label">${t.l}</div></div>`,
      )
      .join("");
  }
  const rsEl = document.getElementById("round-stats-table");
  if (rsEl && resultsState.indexData.round_stats) {
    const headers = [
      "Round",
      "Matches",
      "Goals",
      "Avg",
      "Clean Sheets",
      "Red Cards",
      "Avg Attendance",
    ];
    let html = `<div class="round-stats-row header">${headers.map((h) => `<span>${h}</span>`).join("")}</div>`;
    resultsState.indexData.round_stats.forEach((r) => {
      html += `<div class="round-stats-row"><span>${r.round}</span><span>${r.matches}</span><span>${r.goals}</span><span>${r.avg_goals.toFixed(2)}</span><span>${r.clean_sheets}</span><span>${r.red_cards}</span><span>${r.avg_attendance.toLocaleString()}</span></div>`;
    });
    rsEl.innerHTML = html;
  }
  const scEl = document.getElementById("scoreline-bars");
  if (scEl && resultsState.indexData.scoreline_distribution) {
    scEl.innerHTML = resultsState.indexData.scoreline_distribution
      .map(
        (s) =>
          `<div class="scoreline-bar-row"><span class="scoreline-label">${s.score}</span><div class="scoreline-track"><div class="scoreline-fill" style="width:${s.percentage}%"><span class="scoreline-count">${s.count}</span></div></div><span class="scoreline-pct">${s.percentage}%</span></div>`,
      )
      .join("");
  }
}

/* ── SECTION 5: GOALS OF THE TOURNAMENT ── */
function renderKeyMoments() {
  var container = document.getElementById("goals-grid");
  if (!container) return;
  var km = resultsState.indexData.key_moments;

  // Backward compat: old goals_of_tournament array
  if (!km && resultsState.indexData.goals_of_tournament) {
    var oldGoals = resultsState.indexData.goals_of_tournament;
    container.innerHTML = oldGoals
      .map(function (g) {
        var videoHtml = "";
        if (g.video_url) {
          var embedUrl = g.video_url;
          videoHtml =
            '<div class="goal-video"><a href="  ' +
            embedUrl +
            '">Watch On Youtube</a></div>';
        }
        return (
          '<div class="goal-card"' + (natKey(g.nation) ? ' data-nation="' + natKey(g.nation) + '"' : "") + ">" +
          '<div class="goal-rank">#' +
          g.rank +
          "</div>" +
          '<div class="goal-scorer">' + playerLink(g.scorer, g.player_id) + "</div>" +
          '<div class="goal-nation"' + (natKey(g.nation) ? ' data-nation="' + natKey(g.nation) + '"' : "") + ">" +
          flagImg(g.nation, 20) + " " + g.nation + "</div>" +
          '<span class="goal-type">' +
          g.goal_type.replace(/_/g, " ") +
          "</span>" +
          '<div class="goal-meta">' +
          g.match +
          " &middot; " +
          g.round +
          ' &middot; <span class="goal-minute">' +
          g.minute +
          "'</span></div>" +
          '<p class="goal-description">' +
          g.description +
          "</p>" +
          videoHtml +
          "</div>"
        );
      })
      .join("");
    return;
  }

  if (!km) return;

  // If key_moments is an array (very old format), use legacy renderer
  if (Array.isArray(km)) {
    container.innerHTML = km
      .map(function (g) {
        var videoHtml = "";
        if (g.video_url) {
          videoHtml =
            '<a class="goal-youtube-link" href="' +
            g.video_url +
            '" target="_blank" rel="noopener noreferrer">' +
            '<svg class="km-youtube-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>' +
            "Watch on YouTube</a>";
        } else {
          videoHtml =
            '<div class="goal-video-placeholder">Video coming soon</div>';
        }
        return (
          '<div class="goal-card"' + (natKey(g.nation) ? ' data-nation="' + natKey(g.nation) + '"' : "") + ">" +
          '<div class="goal-rank">#' +
          g.rank +
          "</div>" +
          '<div class="goal-scorer">' + playerLink(g.scorer, g.player_id) + "</div>" +
          '<div class="goal-nation"' + (natKey(g.nation) ? ' data-nation="' + natKey(g.nation) + '"' : "") + ">" +
          flagImg(g.nation, 20) + " " + g.nation + "</div>" +
          '<span class="goal-type">' +
          g.goal_type.replace(/_/g, " ") +
          "</span>" +
          '<div class="goal-meta">' +
          g.match +
          " &middot; " +
          g.round +
          ' &middot; <span class="goal-minute">' +
          g.minute +
          "'</span></div>" +
          '<p class="goal-description">' +
          g.description +
          "</p>" +
          videoHtml +
          "</div>"
        );
      })
      .join("");
    return;
  }

  // New format: key_moments is an object with 7 stat-leader categories
  var html = "";

  var sections = [
    {
      key: "top_goals",
      mentionsKey: "top_goals_honourable_mentions",
      title: "Top Goals",
      showVideo: true,
      nameField: "scorer",
    },
    {
      key: "top_assists",
      mentionsKey: "top_assists_honourable_mentions",
      title: "Top Assists",
      showVideo: false,
      nameField: "name",
    },
    {
      key: "top_saves",
      mentionsKey: "top_saves_honourable_mentions",
      title: "Top Saves",
      showVideo: false,
      nameField: "name",
    },
    {
      key: "top_dribbles",
      mentionsKey: "top_dribbles_honourable_mentions",
      title: "Top Dribbles",
      showVideo: false,
      nameField: "name",
    },
    {
      key: "top_tackles",
      mentionsKey: "top_tackles_honourable_mentions",
      title: "Top Tackles",
      showVideo: false,
      nameField: "name",
    },
    {
      key: "top_key_passes",
      mentionsKey: "top_key_passes_honourable_mentions",
      title: "Top Key Passes",
      showVideo: false,
      nameField: "name",
    },
    {
      key: "top_interceptions",
      mentionsKey: "top_interceptions_honourable_mentions",
      title: "Top Interceptions",
      showVideo: false,
      nameField: "name",
    },
  ];

  sections.forEach(function (s) {
    var items = km[s.key];
    var mentions = km[s.mentionsKey] || [];
    if (!items || !items.length) return;
    html += renderStatLeaderSection(s, items, mentions);
  });

  container.innerHTML = html;
}

function renderStatLeaderSection(sectionConfig, items, mentions) {
  var title = sectionConfig.title;
  var showVideo = sectionConfig.showVideo;
  var nameField = sectionConfig.nameField;

  var html = '<div class="km-subsection">';
  html += '<h3 class="km-subsection-title">' + title + "</h3>";
  html += '<div class="km-grid">';

  items.forEach(function (item) {
    var name = item[nameField] || item.name || item.scorer || "Unknown";
    var pid = item.player_id;

    html += '<div class="km-card"' + (natKey(item.nation) ? ' data-nation="' + natKey(item.nation) + '"' : '') + '>';
    html += '<div class="km-rank">#' + (item.rank || "") + "</div>";
    html +=
      '<div class="km-player">' +
      flagImg(item.nation, 20) +
      " " +
      playerLink(name, pid) +
      "</div>";

    // Type-specific stat line
    var statLine = "";
    if (item.assists != null) {
      statLine =
        item.assists +
        " assists &middot; " +
        (item.matches || "?") +
        " matches";
    } else if (item.saves != null) {
      statLine =
        item.saves +
        " saves &middot; " +
        (item.clean_sheets || 0) +
        " CS &middot; " +
        (item.save_pct || 0) +
        "%";
    } else if (item.dribbles != null) {
      statLine =
        item.dribbles +
        " dribbles &middot; " +
        (item.dribble_success_rate || 0) +
        "% success";
    } else if (item.tackles != null) {
      statLine =
        item.tackles +
        " tackles &middot; " +
        (item.tackle_success_rate || 0) +
        "% success";
    } else if (item.key_passes != null) {
      statLine =
        item.key_passes +
        " key passes &middot; " +
        (item.matches || "?") +
        " matches";
    } else if (item.interceptions != null) {
      statLine =
        item.interceptions +
        " interceptions &middot; " +
        (item.matches || "?") +
        " matches";
    } else if (item.minute != null) {
      statLine =
        item.minute +
        "' &middot; " +
        (item.match || "") +
        " &middot; " +
        (item.round || "");
    }

    if (statLine) {
      html += '<div class="km-stat">' + statLine + "</div>";
    }

    // Goal type badge (only for top_goals)
    if (item.goal_type) {
      html +=
        '<span class="km-badge">' +
        item.goal_type.replace(/_/g, " ") +
        "</span>";
    }

    // Description (varies by type)
    var desc =
      item.description ||
      item.key_assist_description ||
      item.key_save_description ||
      "";
    if (desc) {
      html += '<p class="km-description">' + desc + "</p>";
    }

    // YouTube link button (replaces old iframe approach)
    if (showVideo && item.video_url) {
      html +=
        '<a class="km-youtube-link" href="' +
        item.video_url +
        '" target="_blank" rel="noopener noreferrer">' +
        '<svg class="km-youtube-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>' +
        "Watch on YouTube</a>";
    } else if (showVideo && !item.video_url) {
      html += '<div class="km-video-placeholder">Video coming soon</div>';
    }

    html += "</div>";
  });

  html += "</div>";

  // Honourable mentions
  if (mentions && mentions.length) {
    html +=
      '<div class="km-mentions"><span class="km-mentions-label">Honourable mentions:</span> ';
    html += mentions
      .map(function (m) {
        return flagImg(m.nation, 20) + " " + playerLink(m.name, m.player_id);
      })
      .join(", ");
    html += "</div>";
  }

  html += "</div>";
  return html;
}

/* ── SECTION 6: GROUP STAGE ── */
function renderGroupsNav() {
  const nav = document.getElementById("groups-nav");
  if (!nav) return;
  const groups = Object.keys(resultsState.indexData.group_stage).sort();
  nav.innerHTML = groups
    .map((g) => {
      const l = g.replace("Group_", "");
      return `<button class="group-pill ${l === resultsState.activeGroup ? "active" : ""}" data-group="${l}">Group ${l}</button>`;
    })
    .join("");
  nav.querySelectorAll(".group-pill").forEach((p) =>
    p.addEventListener("click", () => {
      resultsState.activeGroup = p.dataset.group;
      nav
        .querySelectorAll(".group-pill")
        .forEach((x) => x.classList.remove("active"));
      p.classList.add("active");
      renderGroupContent();
    }),
  );
}
function renderGroupContent() {
  const c = document.getElementById("groups-content");
  if (!c) return;
  const g =
    resultsState.indexData.group_stage[`Group_${resultsState.activeGroup}`];
  if (!g) return;
  let html = `<table class="group-standings"><thead><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr></thead><tbody>`;
  g.standings.forEach((s) => {
    html += `<tr class="${s.advanced ? "advanced" : ""}"><td>${flagImg(s.team, 20)} ${s.team}</td><td>${s.played}</td><td>${s.won}</td><td>${s.drawn}</td><td>${s.lost}</td><td>${s.goals_for}</td><td>${s.goals_against}</td><td>${s.goal_difference > 0 ? "+" : ""}${s.goal_difference}</td><td class="group-standings-pts">${s.points}</td></tr>`;
  });
  html += `</tbody></table><div class="group-matches">`;
  g.matches.forEach((m) => {
    const slug = m.slug || buildMatchSlug(m.home_team, m.away_team);
    html += `<div class="group-match"><span class="group-match-date">${m.date || ""}</span><div class="group-match-teams"><div class="group-match-team">${flagImg(m.home_team, 20)} ${m.home_team}</div><span class="group-match-score">${m.score}</span><div class="group-match-team">${flagImg(m.away_team, 20)} ${m.away_team}</div></div><a class="group-match-link" href="results.html?slug=${slug}">View →</a></div>`;
  });
  html += `</div>`;
  c.innerHTML = html;
}

/* ── SECTION 7: KNOCKOUT ── */
function renderBracketNav() {
  const nav = document.getElementById("bracket-nav");
  if (!nav) return;
  const rounds = [
    { k: "round_of_32", l: "Round of 32" },
    { k: "round_of_16", l: "Round of 16" },
    { k: "quarter_finals", l: "Quarter-finals" },
    { k: "semi_finals", l: "Semi-finals" },
    { k: "third_place", l: "Third Place" },
    { k: "final", l: "Final" },
  ];
  nav.innerHTML = rounds
    .map(
      (r) =>
        `<button class="bracket-pill ${r.k === resultsState.activeBracketRound ? "active" : ""}" data-round="${r.k}">${r.l}</button>`,
    )
    .join("");
  nav.querySelectorAll(".bracket-pill").forEach((p) =>
    p.addEventListener("click", () => {
      resultsState.activeBracketRound = p.dataset.round;
      nav
        .querySelectorAll(".bracket-pill")
        .forEach((x) => x.classList.remove("active"));
      p.classList.add("active");
      renderBracketContent();
    }),
  );
}
function renderBracketContent() {
  const c = document.getElementById("bracket-content");
  if (!c) return;
  const roundKey = resultsState.activeBracketRound;
  const data = resultsState.indexData.knockout_stage[roundKey];
  if (!data) {
    c.innerHTML = '<p class="no-data">No data available.</p>';
    return;
  }
  const matches = Array.isArray(data) ? data : [data];
  const roundLabels = {
    round_of_32: "Round of 32",
    round_of_16: "Round of 16",
    quarter_finals: "Quarter-finals",
    semi_finals: "Semi-finals",
    third_place: "Third Place Playoff",
    final: "Final",
  };

  c.innerHTML = matches
    .map((m) => {
      const slug = m.slug || buildMatchSlug(m.home_team, m.away_team);
      const hs = Number(m.home_score ?? 0);
      const as_ = Number(m.away_score ?? 0);
      const result = m.result || "";
      let hw, aw;
      if (hs > as_) {
        hw = true;
        aw = false;
      } else if (as_ > hs) {
        hw = false;
        aw = true;
      } else {
        hw = result === "W";
        aw = result === "L";
      }

      // Check for extra time / penalties
      const scoreStr = m.score || "";
      const isAET = scoreStr.includes("AET");
      const isPens = scoreStr.includes("pens") || (hs === as_ && result);
      const extraLabel =
        isAET && isPens ? "AET · Pens" : isAET ? "AET" : isPens ? "Pens" : "";

      // Format date
      const matchDate = m.date
        ? new Date(m.date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })
        : "";
      const roundLabel = m.round || roundLabels[roundKey] || "";

      return `<div class="bracket-match">
        <div class="bracket-match-meta">
          <span class="bracket-match-date">${matchDate}</span>
          ${extraLabel ? `<span class="bracket-match-extra">${extraLabel}</span>` : ""}
        </div>
        <div class="bracket-match-venue">${m.venue || ""}</div>
        <div class="bracket-match-teams">
          <div class="bracket-team-row ${hw ? "winner" : "loser"}"${natKey(m.home_team) ? ' data-nation="' + natKey(m.home_team) + '"' : ''}>
            ${flagImg(m.home_team, 20)}
            <span class="bracket-team-name">${m.home_team}</span>${hw ? '<span class="bracket-win-icon" aria-hidden="true">&#10003;</span>' : ''}
            <span class="bracket-team-score">${m.home_score}</span>
          </div>
          <div class="bracket-team-row ${aw ? "winner" : "loser"}"${natKey(m.away_team) ? ' data-nation="' + natKey(m.away_team) + '"' : ''}>
            ${flagImg(m.away_team, 20)}
            <span class="bracket-team-name">${m.away_team}</span>
            <span class="bracket-team-score">${m.away_score}</span>
          </div>
        </div>
        <a class="bracket-match-link" href="results.html?slug=${slug}">View →</a>
      </div>`;
    })
    .join("");
}

/* ── SECTION 8: POWER RANKINGS ── */
function renderRankings() {
  const allPlayers =
    resultsState.indexData.top_performers?.top_rated_players || [];
  // Filter out DNP players (avg_rating === 0)
  const players = allPlayers.filter((p) => (p.avg_rating || 0) > 0);
  const el = document.getElementById("rankings-list");
  if (!el || !players.length) return;
  el.innerHTML = players
    .map(
      (p) => `
    <div class="ranking-row ${p.rank <= 5 ? "top-5" : ""}">
      <div class="ranking-number">${p.rank}</div>
      ${flagImg(p.nation, 20)}
      <div class="ranking-info">
        <div class="ranking-name">${playerLink(p.name, p.player_id)}</div>
        <div class="ranking-meta">${p.nation} · ${p.position} · ${p.matches} matches</div>
      </div>
      <div class="ranking-stats">
        <div class="ranking-stat"><div class="ranking-stat-value">${p.goals}</div><div class="ranking-stat-label">Goals</div></div>
        <div class="ranking-stat"><div class="ranking-stat-value">${p.assists}</div><div class="ranking-stat-label">Assists</div></div>
      </div>
      <div class="ranking-rating ${p.avg_rating >= 8 ? "is-high" : p.avg_rating < 7.5 ? "is-low" : ""}"><span class="rr-num">${p.avg_rating.toFixed(2)}</span><span class="rr-star" aria-hidden="true">★</span></div>
      <div class="ranking-reason">${p.reason || ""}</div>
    </div>
  `,
    )
    .join("");
}

/* ── SECTION 9: TEAM OF THE TOURNAMENT ── */
function renderTeamOfTournament() {
  const tot = resultsState.indexData.team_of_tournament;
  const display = document.getElementById("tot-formation-display");
  const subsEl = document.getElementById("tot-subs");
  if (!tot) return;

  /* Formation coordinates (percentages) */
  const coords = {
    GK: [{ x: 50, y: 86 }],
    LB: [{ x: 14, y: 64 }],
    RB: [{ x: 86, y: 64 }],
    CB: [
      { x: 36, y: 68 },
      { x: 64, y: 68 },
    ],
    CDM: [{ x: 50, y: 50 }],
    CM: [
      { x: 28, y: 38 },
      { x: 72, y: 38 },
    ],
    CAM: [{ x: 50, y: 36 }],
    LW: [{ x: 18, y: 16 }],
    RW: [{ x: 82, y: 16 }],
    ST: [{ x: 50, y: 12 }],
    CF: [{ x: 50, y: 12 }],
    FWD: [
      { x: 25, y: 14 },
      { x: 50, y: 10 },
      { x: 75, y: 14 },
    ],
    MID: [
      { x: 28, y: 38 },
      { x: 50, y: 42 },
      { x: 72, y: 38 },
    ],
    DEF: [
      { x: 14, y: 64 },
      { x: 38, y: 68 },
      { x: 62, y: 68 },
      { x: 86, y: 64 },
    ],
  };
  const posGroups = {
    GK: "gk",
    RB: "def",
    LB: "def",
    CB: "def",
    DEF: "def",
    CDM: "mid",
    CM: "mid",
    CAM: "mid",
    MID: "mid",
    LW: "fwd",
    RW: "fwd",
    ST: "fwd",
    CF: "fwd",
    FWD: "fwd",
  };
  const posLabels = {
    GK: "GK",
    LB: "LB",
    RB: "RB",
    CB: "CB",
    CDM: "CDM",
    CM: "CM",
    CAM: "CAM",
    LW: "LW",
    RW: "RW",
    ST: "ST",
    CF: "CF",
  };
  let coordIdx = {};
  Object.keys(coords).forEach((k) => (coordIdx[k] = 0));

  /* Find player image URL from appState (players.json).
     Returns the wikipedia_image_url if available.
     All stored URLs are pre-verified at build time (2026-09 data
     audit) — a null means the player has no English Wikipedia
     page, so callers render the initials placeholder directly. */
  function findPlayerImage(pid) {
    if (!window.appState || !window.appState.players) return null;
    const p = window.appState.players.find((pp) => pp.id === pid);
    if (p && p.wikipedia_image_url) return p.wikipedia_image_url;
    return null;
  }

  /* Get full player data from appState */
  function findPlayerData(pid) {
    if (!window.appState || !window.appState.players) return null;
    return window.appState.players.find((pp) => pp.id === pid) || null;
  }

  /* Position badge color */
  const posColors = {
    gk: "#4cc9f0",
    def: "#2bcf9c",
    mid: "#8b5cf6",
    fwd: "#f2b705",
  };

  if (display) {
    var html = '<div class="tot-pitch">';
    html += '<div class="tot-pitch-line tot-pitch-line--center"></div>';
    html += '<div class="tot-pitch-circle tot-pitch-circle--center"></div>';
    html += '<div class="tot-pitch-box tot-pitch-box--top"></div>';
    html += '<div class="tot-pitch-box tot-pitch-box--bottom"></div>';

    html += tot.players
      .map(function (p) {
        var pos = p.position;
        var group = posGroups[pos] || "mid";
        var coordList = coords[pos] || coords.MID;
        var ci = coordIdx[pos] || 0;
        if (!coordList[ci]) {
          coordList = coords.MID;
          ci = 0;
        }
        coordIdx[pos] = (coordIdx[pos] || 0) + 1;
        var c = coordList[ci] || { x: 50, y: 50 };

        var imgUrl = findPlayerImage(p.player_id);
        var initials = p.name
          .split(" ")
          .map(function (n) {
            return n[0];
          })
          .slice(0, 2)
          .join("");
        var posColor = posColors[group] || "#f2b705";
        var displayName = p.name.length > 14 ? p.name.split(" ").pop() : p.name;

        var playerIdx = tot.players.indexOf(p);
        var imgHtml = imgUrl
          ? '<img src="' +
            imgUrl +
            '" alt="' +
            p.name +
            '" class="tot-player-photo" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'" />' +
            '<span class="tot-player-initials" style="display:none;">' +
            initials +
            "</span>"
          : '<img alt="' +
            p.name +
            '" class="tot-player-photo tot-player-photo--lazy" data-wiki-name="' +
            p.name +
            '" loading="lazy" style="display:none;" />' +
            '<span class="tot-player-initials">' +
            initials +
            "</span>";

        return (
          '<div class="tot-player ' +
          group +
          '" ' + (natKey(p.nation) ? 'data-nation="' + natKey(p.nation) + '" ' : '') + 'style="left:' +
          c.x +
          "%;top:" +
          c.y +
          '%;" ' +
          'data-player-id="' +
          p.player_id +
          '" data-tot-name="' +
          p.name +
          '" data-tot-nation="' +
          p.nation +
          '" data-tot-pos="' +
          pos +
          '" data-tot-rating="' +
          p.rating +
          '" data-tot-reason="' +
          (p.reason || "") +
          '">' +
          '<div class="tot-player-circle" style="--pos-color:' +
          posColor +
          ';">' +
          imgHtml +
          "</div>" +
          '<div class="tot-player-pos-badge">' +
          (posLabels[pos] || pos) +
          "</div>" +
          '<div class="tot-player-name">' +
          displayName +
          "</div>" +
          '<div class="tot-player-rating">' +
          p.rating.toFixed(2) +
          "</div>" +
          "</div>"
        );
      })
      .join("");
    html += "</div>";
    display.innerHTML = html;
  }

  if (subsEl && tot.substitutes) {
    subsEl.innerHTML =
      '<div class="tot-subs-title">Substitutes</div>' +
      '<div class="tot-subs-grid">' +
      tot.substitutes
        .map(function (s) {
          var imgUrl = findPlayerImage(s.player_id);
          var initials = s.name
            .split(" ")
            .map(function (n) {
              return n[0];
            })
            .slice(0, 2)
            .join("");
          var group = posGroups[s.position] || "mid";
          var posColor = posColors[group] || "#f2b705";

          var imgHtml = imgUrl
            ? '<img src="' +
              imgUrl +
              '" alt="' +
              s.name +
              '" class="tot-sub-photo" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'" />' +
              '<span class="tot-sub-initials" style="display:none;">' +
              initials +
              "</span>"
            : '<img alt="' +
              s.name +
              '" class="tot-sub-photo tot-sub-photo--lazy" data-wiki-name="' +
              s.name +
              '" loading="lazy" style="display:none;" />' +
              '<span class="tot-sub-initials">' +
              initials +
              "</span>";

          return (
            '<div class="tot-sub-card" data-player-id="' +
            s.player_id +
            '" data-tot-name="' +
            s.name +
            '" data-tot-nation="' +
            s.nation +
            '" data-tot-pos="' +
            s.position +
            '" data-tot-rating="' +
            s.rating +
            '">' +
            '<div class="tot-sub-photo-wrap" style="--pos-color:' +
            posColor +
            ';">' +
            imgHtml +
            "</div>" +
            '<div class="tot-sub-info">' +
            '<div class="tot-sub-name">' +
            s.name +
            "</div>" +
            '<div class="tot-sub-meta">' +
            s.position +
            " · " +
            s.rating.toFixed(2) +
            "</div>" +
            "</div>" +
            "</div>"
          );
        })
        .join("") +
      "</div>";
  }

  /* Players rendered as --lazy have no stored image URL. Since the
   2026-09 build-time data audit, "no stored URL" means the player has
   no English Wikipedia page — the already-visible initials placeholder
   is the final state, so no runtime lookups happen here. */

  /* Attach click handlers to open the player modal */
  document
    .querySelectorAll(
      ".tot-player[data-player-id], .tot-sub-card[data-player-id]",
    )
    .forEach(function (el) {
      el.addEventListener("click", function () {
        var pid = parseInt(this.getAttribute("data-player-id"));
        var totName = this.getAttribute("data-tot-name") || "";
        var totNation = this.getAttribute("data-tot-nation") || "";
        var totPos = this.getAttribute("data-tot-pos") || "";
        var totRating = parseFloat(this.getAttribute("data-tot-rating")) || 0;
        var totReason = this.getAttribute("data-tot-reason") || "";
        openTotPlayerModal(
          pid,
          totName,
          totNation,
          totPos,
          totRating,
          totReason,
        );
      });
    });
}

/* ── Player Card Modal ── */
function openTotPlayerModal(
  pid,
  totName,
  totNation,
  totPos,
  totRating,
  totReason,
) {
  // Find player in appState (players.json already loaded)
  var player = null;
  if (window.appState && window.appState.players) {
    player = window.appState.players.find(function (p) {
      return p.id === pid;
    });
  }

  // Build modal HTML
  var name = (player && player.name) || totName;
  var nation = totNation || (player && player.nationality) || "";
  var position =
    totPos ||
    (player && player.detailed_position) ||
    (player && player.position) ||
    "";
  var club = player && player.current_club ? player.current_club.name : "";
  var clubLeague =
    player && player.current_club ? player.current_club.league : "";
  var age = player && player.age ? player.age : "";
  var height = player && player.height_cm ? player.height_cm + " cm" : "";
  var weight = player && player.weight_kg ? player.weight_kg + " kg" : "";
  var foot = player && player.preferred_foot ? player.preferred_foot : "";
  var imgUrl =
    player && player.wikipedia_image_url ? player.wikipedia_image_url : "";
  var wikiUrl = player && player.wikipedia_url ? player.wikipedia_url : "";
  var quote = player && player.quote ? player.quote : "";
  var playingStyle = player && player.playing_style ? player.playing_style : "";
  var marketValue =
    player && player.market_value_eur
      ? "€" + (player.market_value_eur / 1000000).toFixed(1) + "M"
      : "";

  // Tournament stats
  var ts = player && player.tournament_2026 ? player.tournament_2026 : {};
  var tApps = ts.appearances !== undefined ? ts.appearances : 0;
  var tMins = ts.minutes_played !== undefined ? ts.minutes_played : 0;
  var tGoals = ts.goals !== undefined ? ts.goals : 0;
  var tAssists = ts.assists !== undefined ? ts.assists : 0;
  var tRating = ts.avg_rating !== undefined ? ts.avg_rating : totRating || 0;
  var tYC = ts.yellow_cards !== undefined ? ts.yellow_cards : 0;
  var tRC = ts.red_cards !== undefined ? ts.red_cards : 0;
  var tForm = ts.form_score !== undefined ? ts.form_score : 0;

  // International caps
  var caps =
    player && player.all_time_international
      ? player.all_time_international.caps || 0
      : 0;
  var intGoals =
    player && player.all_time_international
      ? player.all_time_international.goals || 0
      : 0;

  // Achievements
  var achievements = player && player.achievements ? player.achievements : [];

  // Career history
  var career = player && player.career_history ? player.career_history : [];

  // Build stat tiles
  function statTile(label, value) {
    return (
      '<div class="tpm-stat-tile"><span class="tpm-stat-value">' +
      value +
      '</span><span class="tpm-stat-label">' +
      label +
      "</span></div>"
    );
  }

  // Determine if GK for stat display
  var isGK = position === "GK" || (player && player.position === "GK");
  var cleanSheets =
    isGK && ts.clean_sheets !== undefined ? ts.clean_sheets : "";

  // Build match log (first 5)
  var matchLog = ts.match_log || [];
  var matchLogHtml = "";
  if (matchLog.length) {
    matchLogHtml =
      '<div class="tpm-match-log"><h4 class="tpm-section-title">Tournament Match Log</h4><div class="tpm-match-log-list">';
    matchLog.slice(0, 8).forEach(function (m) {
      var ratingClass =
        m.rating >= 8
          ? "tpm-rating-high"
          : m.rating >= 7
            ? "tpm-rating-mid"
            : "tpm-rating-low";
      var events =
        m.key_events && m.key_events.length ? m.key_events.join(", ") : "";
      matchLogHtml +=
        '<div class="tpm-match-row">' +
        '<div class="tpm-match-opp">' +
        flagImg(m.opponent, 18) +
        " " +
        m.opponent +
        "</div>" +
        '<div class="tpm-match-info">' +
        (m.date || "") +
        " · " +
        (m.minutes || 0) +
        "'</div>" +
        '<div class="tpm-match-stats">' +
        (m.goals ? "⚽ " + m.goals + "  " : "") +
        (m.assists ? "🅰 " + m.assists + "  " : "") +
        (m.yellow ? "🟨 " + m.yellow + "  " : "") +
        "</div>" +
        '<div class="tpm-match-rating ' +
        ratingClass +
        '">' +
        (m.rating != null ? parseFloat(m.rating).toFixed(1) : "--") +
        "</div>" +
        "</div>";
    });
    matchLogHtml += "</div></div>";
  }

  // Build achievements
  var achHtml = "";
  if (achievements.length) {
    achHtml =
      '<div class="tpm-achievements"><h4 class="tpm-section-title">Honours</h4><div class="tpm-ach-list">';
    achievements.slice(0, 6).forEach(function (a) {
      achHtml +=
        '<div class="tpm-ach-item"><span class="tpm-ach-icon">🏆</span><span class="tpm-ach-text">' +
        a.title +
        " " +
        a.year +
        "</span></div>";
    });
    achHtml += "</div></div>";
  }

  // Build career timeline
  var careerHtml = "";
  if (career.length) {
    careerHtml =
      '<div class="tpm-career"><h4 class="tpm-section-title">Career Path</h4><div class="tpm-career-list">';
    career.forEach(function (c) {
      careerHtml +=
        '<div class="tpm-career-item"><span class="tpm-career-club">' +
        c.club +
        '</span><span class="tpm-career-years">' +
        c.years +
        '</span><span class="tpm-career-stats">' +
        (c.apps || 0) +
        " apps, " +
        (c.goals || 0) +
        " goals</span></div>";
    });
    careerHtml += "</div></div>";
  }

  // Photo — multi-tier like player.js:
  // 1. wikipedia_image_url → onerror fetches from Wikipedia API → initials
  // 2. No stored URL → fetch from Wikipedia API → initials
  var initials = name
    .split(" ")
    .map(function (n) {
      return n[0];
    })
    .slice(0, 2)
    .join("");
  var photoHtml = imgUrl
    ? '<img src="' +
      imgUrl +
      '" alt="' +
      name +
      '" class="tpm-photo" loading="lazy" onerror="tpmPhotoFallback(this,\'' +
      name.replace(/'/g, "\\'") +
      "','" +
      initials +
      '\')" /><span class="tpm-photo-fallback" style="display:none;">' +
      initials +
      "</span>"
    : '<img alt="' +
      name +
      '" class="tpm-photo tpm-photo--lazy" data-wiki-name="' +
      name +
      '" loading="lazy" style="display:none;" /><span class="tpm-photo-fallback">' +
      initials +
      "</span>";

  // Build the modal
  var modal =
    '<div class="tpm-overlay" id="tpm-overlay">' +
    '<div class="tpm-modal" id="tpm-modal">' +
    '<button class="tpm-close" id="tpm-close" aria-label="Close">&times;</button>' +
    '<div class="tpm-header">' +
    '<div class="tpm-photo-wrap">' +
    photoHtml +
    "</div>" +
    '<div class="tpm-header-info">' +
    '<div class="tpm-name">' +
    name +
    "</div>" +
    '<div class="tpm-nation">' +
    flagImg(nation, 22) +
    " " +
    nation +
    "</div>" +
    '<div class="tpm-position">' +
    position +
    "</div>" +
    (club
      ? '<div class="tpm-club">' +
        club +
        (clubLeague ? " · " + clubLeague : "") +
        "</div>"
      : "") +
    (totReason ? '<div class="tpm-tot-reason">' + totReason + "</div>" : "") +
    "</div>" +
    "</div>" +
    '<div class="tpm-stats-row">' +
    statTile("Apps", tApps) +
    statTile("Minutes", tMins) +
    (isGK ? statTile("Clean Sheets", cleanSheets) : statTile("Goals", tGoals)) +
    (isGK
      ? statTile("Save %", ts.save_percentage || "--")
      : statTile("Assists", tAssists)) +
    statTile(
      "Avg Rating",
      typeof tRating === "number" ? tRating.toFixed(2) : tRating,
    ) +
    statTile("Form", tForm) +
    "</div>" +
    '<div class="tpm-physical-row">' +
    (age ? statTile("Age", age) : "") +
    (height ? statTile("Height", height) : "") +
    (weight ? statTile("Weight", weight) : "") +
    (foot ? statTile("Foot", foot) : "") +
    (marketValue ? statTile("Market Value", marketValue) : "") +
    (caps ? statTile("Int. Caps", caps) : "") +
    "</div>" +
    (playingStyle
      ? '<div class="tpm-section-block"><h4 class="tpm-section-title">Playing Style</h4><p class="tpm-playing-style">' +
        playingStyle +
        "</p></div>"
      : "") +
    (quote ? '<div class="tpm-quote">"' + quote + '"</div>' : "") +
    matchLogHtml +
    achHtml +
    careerHtml +
    (wikiUrl
      ? '<a class="tpm-wiki-link" href="' +
        wikiUrl +
        '" target="_blank" rel="noopener noreferrer">View on Wikipedia →</a>'
      : "") +
    '<a class="tpm-profile-link" href="encyclopedia/player.html?id=' +
    pid +
    '">View Full Profile →</a>' +
    "</div>" +
    "</div>";

  // Remove any existing modal
  var existing = document.getElementById("tpm-overlay");
  if (existing) existing.remove();

  // Insert modal
  document.body.insertAdjacentHTML("beforeend", modal);

  // Prevent body scroll
  document.body.style.overflow = "hidden";

  // Close handlers
  var overlay = document.getElementById("tpm-overlay");
  document
    .getElementById("tpm-close")
    .addEventListener("click", closeTotPlayerModal);
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) closeTotPlayerModal();
  });
  document.addEventListener("keydown", function escClose(e) {
    if (e.key === "Escape") {
      closeTotPlayerModal();
      document.removeEventListener("keydown", escClose);
    }
  });
}

function closeTotPlayerModal() {
  var overlay = document.getElementById("tpm-overlay");
  if (overlay) {
    overlay.classList.add("tpm-closing");
    setTimeout(function () {
      overlay.remove();
    }, 200);
  }
  document.body.style.overflow = "";
}

/* Photo fallback for the modal — called via onerror when a stored
   wikipedia_image_url ever fails. Shows the initials placeholder
   (stored URLs are pre-verified at build time, so this is rare). */
function tpmPhotoFallback(imgEl, playerName, initials) {
  imgEl.style.display = "none";
  var fallbackEl = imgEl.nextElementSibling;
  if (fallbackEl) fallbackEl.style.display = "flex";
}

/* Lazy modal photos (tpm-photo--lazy) have no stored URL — since the
   2026-09 build-time data audit that means no English Wikipedia page,
   so the visible initials placeholder is already the final state. */

/* ── SECTION 10: UPSETS ── */
function renderUpsets() {
  const upsets = resultsState.indexData.upsets;
  const grid = document.getElementById("upsets-grid");
  if (!grid || !upsets) return;
  grid.innerHTML = upsets
    .map(
      (u) => `
    <div class="upset-card">
      <div class="upset-rank">Upset #${u.rank}</div>
      <div class="upset-title">${u.title}</div>
      <div class="upset-meta">${u.match} · ${u.round} · ${u.score}</div>
      <p class="upset-description">${u.description}</p>
      <div class="upset-shock-meter">
        <div class="upset-shock-label">Shock Factor: ${u.shock_factor}/10</div>
        <div class="upset-shock-track"><div class="upset-shock-fill" style="width:${u.shock_factor * 10}%"></div></div>
      </div>
    </div>
  `,
    )
    .join("");
}

/* ── SECTION 11: TIMELINE ── */
function renderTimeline() {
  const timeline = resultsState.indexData.tournament_timeline;
  const track = document.getElementById("timeline-track");
  if (!track || !timeline) return;
  track.innerHTML = timeline
    .map(
      (t, i) => `
    <div class="timeline-entry">
      <div class="timeline-dot">${i + 1}</div>
      <div class="timeline-content">
        <div class="timeline-date">${t.date}</div>
        <div class="timeline-title">${t.title}</div>
        <p class="timeline-desc">${t.description}</p>
      </div>
    </div>
  `,
    )
    .join("");
}

/* ── SECTION 12: KEY MOMENTS ── */
function renderMoments() {
  return;
}

/* ── SECTION 13: RECORDS ── */
function renderRecords() {
  const r = resultsState.indexData.records;
  const stats = resultsState.indexData.tournament_stats;
  const grid = document.getElementById("records-grid");
  if (!grid || !r) return;
  const items = [
    {
      l: "Most Goals (Team)",
      v: r.most_goals_team.team,
      d: `${r.most_goals_team.goals} goals in ${r.most_goals_team.matches} matches`,
    },
    {
      l: "Fewest Conceded",
      v: r.fewest_goals_conceded.team,
      d: `${r.fewest_goals_conceded.goals_conceded} in ${r.fewest_goals_conceded.matches} matches`,
    },
    {
      l: "Most Wins",
      v: r.most_wins.team,
      d: `${r.most_wins.wins} wins in ${r.most_wins.matches} matches`,
    },
    {
      l: "Best Attack Rate",
      v: r.best_attack_rate.team,
      d: `${r.best_attack_rate.goals_per_match} goals per match`,
    },
    {
      l: "Best Defense Rate",
      v: r.best_defense_rate.team,
      d: `${r.best_defense_rate.goals_conceded_per_match} conceded per match`,
    },
    {
      l: "Most Clean Sheets",
      v: r.most_clean_sheets.team,
      d: `${r.most_clean_sheets.clean_sheets} clean sheets`,
    },
    {
      l: "Youngest Scorer",
      v: r.youngest_scorer.name,
      d: `${r.youngest_scorer.nation} · ${r.youngest_scorer.age} years · ${r.youngest_scorer.goals} goals`,
    },
    {
      l: "Oldest Scorer",
      v: r.oldest_scorer.name,
      d: `${r.oldest_scorer.nation} · ${r.oldest_scorer.age} years · ${r.oldest_scorer.goals} goals`,
    },
    {
      l: "Highest Scoring Match",
      v: stats.highest_scoring_match.match,
      d: `${stats.highest_scoring_match.score} · ${stats.highest_scoring_match.round}`,
    },
    {
      l: "Biggest Win",
      v: stats.biggest_win.match,
      d: `${stats.biggest_win.score} · ${stats.biggest_win.round}`,
    },
    {
      l: "Fastest Goal",
      v: stats.fastest_goal.scorer,
      d: `${stats.fastest_goal.minute}' · ${stats.fastest_goal.match}`,
    },
    {
      l: "Latest Goal",
      v: stats.latest_goal.scorer,
      d: `${stats.latest_goal.minute}' · ${stats.latest_goal.match}`,
    },
    {
      l: "Most Assists (Single Match)",
      v: r.most_assists_single_match?.name || "N/A",
      d: r.most_assists_single_match
        ? `${r.most_assists_single_match.assists} assists · ${r.most_assists_single_match.match}`
        : "N/A",
    },
    {
      l: "Most Saves (Single Match)",
      v: r.most_saves_single_match?.name || "N/A",
      d: r.most_saves_single_match
        ? `${r.most_saves_single_match.saves} saves · ${r.most_saves_single_match.match}`
        : "N/A",
    },
    {
      l: "Highest Pass Accuracy",
      v: r.highest_pass_accuracy?.name || "N/A",
      d: r.highest_pass_accuracy
        ? `${r.highest_pass_accuracy.accuracy}% · ${r.highest_pass_accuracy.matches} matches`
        : "N/A",
    },
  ];
  grid.innerHTML = items
    .map(
      (item) =>
        `<div class="record-card"><div class="record-label">${item.l}</div><div class="record-value">${item.v}</div><div class="record-detail">${item.d}</div></div>`,
    )
    .join("");
}

/* ── SECTION 14: CONFEDERATIONS ── */
function renderConfederations() {
  const confs = resultsState.indexData.confederation_performance;
  const grid = document.getElementById("confederations-grid");
  if (!grid || !confs) return;
  grid.innerHTML = confs
    .map(
      (c) => `
    <div class="confederation-card" data-conf="${c.confederation}">
      <div class="confederation-name">${c.confederation}</div>
      <div class="confederation-best">${c.best_result}</div>
      <div class="confederation-stats">
        <div class="conf-stat"><div class="conf-stat-value">${c.teams}</div><div class="conf-stat-label">Teams</div></div>
        <div class="conf-stat"><div class="conf-stat-value">${c.advanced_knockout}</div><div class="conf-stat-label">Advanced</div></div>
        <div class="conf-stat"><div class="conf-stat-value">${c.avg_goals_per_match.toFixed(2)}</div><div class="conf-stat-label">G/M</div></div>
        <div class="conf-stat"><div class="conf-stat-value">${(c.win_rate * 100).toFixed(0)}%</div><div class="conf-stat-label">Win Rate</div></div>
      </div>
    </div>
  `,
    )
    .join("");
}

/* ── DATA FRESHNESS ── */
function updateDataFreshnessBadge() {
  const b = document.getElementById("data-freshness");
  if (b)
    b.textContent = "All tournament data retrospectively compiled · July 2026";
}

/* ── MOBILE NAV (from encyclopedia.js pattern) ── */
function initSectionScrollSpy(navSelector, linkSelector, sectionPrefix) {
  const navLinks = document.querySelectorAll(linkSelector);
  const sections = document.querySelectorAll('[id^="' + sectionPrefix + '"]');
  if (!navLinks.length || !sections.length) return;
  const observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var id = entry.target.id;
          navLinks.forEach(function (link) {
            link.classList.toggle(
              "active",
              link.getAttribute("href") === "#" + id,
            );
          });
        }
      });
    },
    { rootMargin: "-100px 0px -60% 0px" },
  );
  sections.forEach(function (s) {
    observer.observe(s);
  });
}

function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (!toggle || !links) return;

  // Guard against double-binding (main.js + results.js both call this)
  if (toggle.dataset.navBound === "true") return;
  toggle.dataset.navBound = "true";

  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    links.classList.toggle("open", !expanded);
  });

  document.addEventListener("click", (e) => {
    if (!toggle.contains(e.target) && !links.contains(e.target)) {
      toggle.setAttribute("aria-expanded", "false");
      links.classList.remove("open");
    }
  });
}

/* ── INIT ── */
document.addEventListener("DOMContentLoaded", async () => {
  if (typeof window.initAppState === "function") await window.initAppState();
  await loadResultsData();
  initMobileNav();
});

/* p26-phase7 */

/* p26-phase8: 10px scoreline bar, split by goals, both segments floored at 12% */
function p26ScoreBar(h, a) {
  var hs = Number((h && h.score) || 0), as = Number((a && a.score) || 0), t = hs + as;
  var w = t > 0 ? Math.round(hs / t * 100) : 50;
  w = Math.max(12, Math.min(88, w));
  var hk = natKey(h && h.name), ak = natKey(a && a.name);
  return '<div class="md-score-bar">' +
    '<span' + (hk ? ' data-nation="' + hk + '"' : '') + ' style="width:' + w + '%"></span>' +
    '<span' + (ak ? ' data-nation="' + ak + '"' : '') + ' style="width:' + (100 - w) + '%"></span></div>';
}
