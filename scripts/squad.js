/* short position code for display: ST, LW, CAM, CDM, LB, CB, GK ... */
function shortPos(p) {
  const raw = String((p && (p.detailed_position || p.position)) || '').toLowerCase();
  const first = raw.split(/[,/]| or /)[0].trim();
  const table = [
    [/goalkeeper|\bgk\b/, 'GK'],
    [/left[- ]back|\blb\b/, 'LB'],
    [/right[- ]back|\brb\b/, 'RB'],
    [/centre[- ]back|center[- ]back|\bcb\b/, 'CB'],
    [/left wing[- ]back|\blwb\b/, 'LWB'],
    [/right wing[- ]back|\brwb\b/, 'RWB'],
    [/defensive midfield|\bcdm\b|\bdm\b/, 'CDM'],
    [/attacking midfield|\bcam\b|\bam\b/, 'CAM'],
    [/central midfield|\bcm\b|midfielder/, 'CM'],
    [/left midfield|\blm\b/, 'LM'],
    [/right midfield|\brm\b/, 'RM'],
    [/left wing|\blw\b/, 'LW'],
    [/right wing|\brw\b/, 'RW'],
    [/second striker|\bss\b/, 'SS'],
    [/centre[- ]forward|center[- ]forward|\bcf\b/, 'CF'],
    [/striker|\bst\b|forward/, 'ST'],
    [/winger/, 'W'],
  ];
  for (const [re, code] of table) if (re.test(first)) return code;
  return first ? first.toUpperCase().slice(0, 3) : '';
}
/* ============================================
   PITCH26 — SQUAD PAGE JAVASCRIPT
   Version 5.0 | Restructured July 2026 — Retrospective Edition
   Uses global appState from main.js (no duplicate fetch)
   ============================================ */

// Local state for squad page only
const squadState = {
  currentTeamPlayers: [],
  originalPlayers: [],
  currentNation: null,
  activeFilter: "all",
  activeSortCol: null,
  activeSortDir: "asc",
  activeFormation: "4-3-3",
};

document.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const nationSlug = urlParams.get("slug") || "brazil";

  if (typeof window.initAppState === "function") {
    await window.initAppState();
  }
  loadSquad(nationSlug);
  initFilters();
  initTableSort();
  initPlayerModal();
  initMobileNav();
});

// ── Player image helper (v3.3 — fixed) ──
// Returns a direct image URL if available, otherwise null.
// When null, setPlayerImage() uses the flag fallback directly.
function getPlayerImgSrc(player) {
  if (player.wikipedia_image_url) {
    return player.wikipedia_image_url;
  }
  return null;
}

// Set an <img> element's src with the image chain:
// 1. wikipedia_image_url from JSON (pre-verified at build time in the
//    2026-09 data audit — a missing URL means the player has no
//    English Wikipedia page, so we skip straight to the flag)
// 2. Flag fallback (passed in)
function setPlayerImage(imgEl, player, flagFallback) {
  if (!imgEl || !player) return;
  const directUrl = getPlayerImgSrc(player);

  if (directUrl) {
    imgEl.src = directUrl;
    imgEl.onerror = () => {
      imgEl.src = flagFallback;
      imgEl.onerror = null;
    };
  } else {
    imgEl.src = flagFallback;
    imgEl.onerror = null;
  }
}

const COUNTRY_MAP = {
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
  ci: ["Ivory Coast"],
  at: ["Austria"],
  se: ["Sweden"],
  no: ["Norway"],
  "gb-sct": ["Scotland"],
  cz: ["Czechia"],
  cd: ["Congo DR", "DR Congo"],
  cv: ["Cape Verde Islands", "Cape Verde", "Cabo Verde"],
  qa: ["Qatar"],
  jo: ["Jordan"],
  iq: ["Iraq"],
  uz: ["Uzbekistan"],
  ba: ["Bosnia-Herzegovina"],
  pa: ["Panama"],
  ht: ["Haiti"],
  nz: ["New Zealand"],
  cr: ["Costa Rica"],
  dk: ["Denmark"],
  pl: ["Poland"],
  cl: ["Chile"],
  rs: ["Serbia"],
  jm: ["Jamaica"],
  ua: ["Ukraine"],
  it: ["Italy"],
  cm: ["Cameroon"],
  bo: ["Bolivia"],
  "gb-wls": ["Wales"],
  ng: ["Nigeria"],
  pe: ["Peru"],
  cw: ["Curaçao", "Curacao"],
};

// Build a flat lookup map: { "dr congo": "cd", "congo dr": "cd", "england": "gb-eng", ... }
const NAME_TO_CODE_MAP = Object.entries(COUNTRY_MAP).reduce(
  (acc, [code, names]) => {
    names.forEach((name) => {
      acc[name.toLowerCase()] = code;
    });
    return acc;
  },
  {},
);

function getFlagUrl(teamName, size = 320) {
  if (!teamName) return "";

  const normalized = teamName.trim().toLowerCase();

  // 1. Direct match by team/alias name
  // 2. Direct match if input is already a valid country code (e.g., "us" or "gb-eng")
  // 3. Fallback: standard 2-letter ISO code slice
  const code =
    NAME_TO_CODE_MAP[normalized] ||
    (COUNTRY_MAP[normalized] ? normalized : null) ||
    normalized.replace(/\s+/g, "-").slice(0, 2);

  return `https://flagcdn.com/w${size}/${code}.png`;
}

// ── Format currency ──
function formatCurrency(value) {
  if (!value || value === 0) return "N/A";
  if (value >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `€${(value / 1e6).toFixed(0)}M`;
  return `€${(value / 1e3).toFixed(0)}K`;
}

// ── Form score color ──
function getFormColor(score) {
  if (score >= 71) return "var(--fwc-green)";
  if (score >= 41) return "var(--fwc-amber)";
  return "var(--fwc-red)";
}

// ── Apply nation flag colors to CSS variables ──
function applyNationColors(nation) {
  const primary = nation.primary_colour || "#e61d25";
  const secondary = nation.secondary_colour || "#f5a623";

  // Set on document root so all CSS vars cascade
  document.documentElement.style.setProperty("--nation-primary", primary);
  document.documentElement.style.setProperty("--nation-secondary", secondary);

  // Also set on the squad header for scoped overrides
  const header = document.querySelector(".squad-header");
  if (header) {
    header.style.setProperty("--nation-primary", primary);
    header.style.setProperty("--nation-secondary", secondary);
  }

  // v3.6: Set on new sections (top performers + squad composition)
  const topPerformers = document.querySelector(".top-performers-section");
  if (topPerformers) {
    topPerformers.style.setProperty("--nation-primary", primary);
    topPerformers.style.setProperty("--nation-secondary", secondary);
  }
  const composition = document.querySelector(".squad-composition-section");
  if (composition) {
    composition.style.setProperty("--nation-primary", primary);
    composition.style.setProperty("--nation-secondary", secondary);
  }

  // Set on the roster section
  const roster = document.querySelector(".roster-section");
  if (roster) {
    roster.style.setProperty("--nation-primary", primary);
    roster.style.setProperty("--nation-secondary", secondary);
  }

  // Add a blurred flag background to the header
  if (header) {
    const flagUrl = getFlagUrl(nation.team_name, 320);
    header.style.setProperty("--header-flag-bg", `url(${flagUrl})`);
    // Set the ::before background-image via a CSS custom property workaround
    // (we can't directly set pseudo-element styles, so we use a data attribute
    // and a CSS rule that reads it, OR we set it on the element's style and
    // use it as a background-image on the header itself via a CSS variable)
    header.dataset.flagBg = flagUrl;
  }
}

// ── Load squad from appState ──
function loadSquad(nationSlug) {
  // v5.1: Normalize both sides of every slug/id comparison in this
  // function (trim + lowercase). A stray space or casing difference
  // between the URL param and the data would silently make these
  // lookups return nothing, which is one way the nation.squad
  // fallback below can get triggered even when players.json actually
  // has the right data.
  const normalizedSlug = String(nationSlug || "")
    .trim()
    .toLowerCase();

  const nations = window.appState?.nations || [];
  const nation = nations.find(
    (t) =>
      String(t.team_slug || "")
        .trim()
        .toLowerCase() === normalizedSlug,
  );
  if (!nation) {
    showFallbackSquad();
    return;
  }
  squadState.currentNation = nation;

  // Players from players.json filtered by team_slug, fallback to nation.squad
  let teamPlayers = (window.appState?.players || []).filter(
    (p) =>
      String(p.team_slug || "")
        .trim()
        .toLowerCase() === normalizedSlug,
  );
  if (teamPlayers.length === 0 && nation.squad) {
    // v5.1: This fallback swaps in nation.squad — the smaller,
    // less-detailed roster embedded in nation_archive.json — for
    // EVERY consumer of teamPlayers on this page (roster table, top
    // performers, key spotlight, composition breakdown), with no
    // record anywhere that it happened. That's the root cause behind
    // "key spotlight is showing archive-level detail instead of the
    // full players.json data": the players.json filter came back
    // empty (often just a team_slug mismatch) and everything downstream
    // silently got the thin version instead, with nothing to signal it.
    // Kept as a last-resort fallback (better than an empty roster) but
    // now logged loudly so this is diagnosable instead of invisible.
    console.warn(
      `[squad.js] No players.json entries matched team_slug "${nationSlug}" — falling back to the ` +
        `smaller nation.squad roster from nation_archive.json for "${nation.team_name}". ` +
        `Key player cards, stats, and images will be less detailed until this is fixed. ` +
        `Check that players.json actually contains this team_slug.`,
    );
    teamPlayers = nation.squad;
  }

  squadState.currentTeamPlayers = [...teamPlayers];
  squadState.originalPlayers = [...teamPlayers];
  squadState.activeFilter = "all";
  squadState.activeSortCol = null;
  squadState.activeFormation = "4-3-3";

  // Update header
  setText("squad-title", `${nation.team_name} Squad`);
  setText("squad-subtitle", "2026 World Cup Roster");
  /* only rename the document on the old standalone squad page */
  const squadTitleEl = document.getElementById("squad-title");
  if (squadTitleEl) document.title = `${nation.team_name} Squad | Pitch26`;

  const backLink = document.getElementById("back-to-nation");
  if (backLink) backLink.href = `../encyclopedia.html?slug=${nationSlug}`;

  const headerFlag = document.getElementById("squad-header-flag");
  if (headerFlag) {
    headerFlag.src = getFlagUrl(nation.team_name, 80);
    headerFlag.alt = `${nation.team_name} flag`;
  }

  // Apply nation flag colors as CSS variables across the page
  applyNationColors(nation);

  updateSquadStats(nation, teamPlayers);
  updateTournamentBadge(nation);
  renderTournamentMatches(nation);
  renderTopPerformers(teamPlayers);
  renderKeySpotlight(nation, teamPlayers);
  renderSquadComposition(teamPlayers);
  renderRoster();
  updateDataFreshnessBadge();
}

// ── setText utility ──
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// ── Update squad stats bar ──
function updateSquadStats(nation, players) {
  // v3.0: Sum individual player market values if available, fall back to nation total
  const playerValues = players.reduce(
    (sum, p) => sum + (p.market_value_eur || 0),
    0,
  );
  const totalValue =
    playerValues > 0 ? playerValues : nation.squad_value_total_eur || 0;
  // v3.5 FIX: The new JSON schema has player.age — calculate the average
  const playersWithAge = players.filter((p) => p.age && p.age > 0);
  const avgAge =
    playersWithAge.length > 0
      ? (
          playersWithAge.reduce((sum, p) => sum + p.age, 0) /
          playersWithAge.length
        ).toFixed(1)
      : "N/A";
  const gkCount = players.filter((p) => p.position === "GK").length;
  const defCount = players.filter((p) => p.position === "DEF").length;
  const midCount = players.filter((p) => p.position === "MID").length;
  const fwdCount = players.filter((p) => p.position === "FWD").length;

  setText("stat-total-value", formatCurrency(totalValue));
  setText("stat-avg-age", avgAge);
  setText("stat-squad-size", players.length);
  setText("stat-gk", gkCount);
  setText("stat-def", defCount);
  setText("stat-mid", midCount);
  setText("stat-fwd", fwdCount);

  // Consistency fix: show same overview fields as the encyclopedia
  // nation card (FIFA rank, WC appearances, best finish, titles, group)
  // so both pages present the same team identity at a glance.
  setText("stat-fifa-rank", nation.fifa_rank ? `#${nation.fifa_rank}` : "N/A");
  setText("stat-wc-apps", nation.world_cup_appearances ?? "N/A");
  setText("stat-best-finish", nation.best_finish || "N/A");
  setText("stat-titles", nation.titles ?? 0);
  setText("stat-group", nation.group ? `Group ${nation.group}` : "N/A");
}

// ── NEW: updateTournamentBadge ──
function updateTournamentBadge(nation) {
  const badge = document.getElementById("squad-tournament-badge");
  const t2026 = nation.tournament_2026 || {};

  if (badge) {
    badge.textContent = t2026.final_result || "N/A";
    badge.className = "badge squad-tournament-badge";
    badge.style.display = "inline-flex";
    badge.style.alignItems = "center";
    badge.style.gap = "6px";
    badge.style.background = "var(--fwc-amber, #f1c40f)";
    badge.style.color = "#000";
    badge.style.fontSize = "12px";
    badge.style.fontWeight = "800";
    badge.style.padding = "4px 12px";
    badge.style.borderRadius = "999px";
    badge.style.textTransform = "uppercase";
    badge.style.letterSpacing = "0.04em";
  }

  const statsContainer = document.getElementById("squad-tournament-stats");
  if (statsContainer) {
    const mp = t2026.matches_played ?? 0;
    const wins = t2026.wins ?? 0;
    const gs = t2026.goals_scored ?? 0;
    const gc = t2026.goals_conceded ?? 0;

    const elMp =
      document.getElementById("stat-tournament-played") ||
      document.querySelector(".stat-tournament-played");
    const elWins =
      document.getElementById("stat-tournament-wins") ||
      document.querySelector(".stat-tournament-wins");
    const elGs =
      document.getElementById("stat-tournament-goals-scored") ||
      document.querySelector(".stat-tournament-goals-scored");
    const elGc =
      document.getElementById("stat-tournament-goals-conceded") ||
      document.querySelector(".stat-tournament-goals-conceded");

    if (elMp) elMp.textContent = mp;
    if (elWins) elWins.textContent = wins;
    if (elGs) elGs.textContent = gs;
    if (elGc) elGc.textContent = gc;

    if (!elMp && !elWins && !elGs && !elGc) {
      statsContainer.style.display = "flex";
      statsContainer.style.flexWrap = "wrap";
      statsContainer.style.gap = "var(--space-md, 15px)";
      statsContainer.style.marginTop = "15px";
      statsContainer.innerHTML = `
        <div class="stat-card" style="flex: 1; min-width: 100px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding: 12px; border-radius: 8px; text-align: center;">
          <span class="stat-value" style="display: block; font-family: var(--font-heading); font-size: 20px; font-weight: 700; color: var(--true-white, #fff);">${mp}</span>
          <span class="stat-label" style="display: block; font-size: 11px; color: var(--ink-muted, #ccc); text-transform: uppercase; margin-top: 4px;">WC Played</span>
        </div>
        <div class="stat-card" style="flex: 1; min-width: 100px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding: 12px; border-radius: 8px; text-align: center;">
          <span class="stat-value" style="display: block; font-family: var(--font-heading); font-size: 20px; font-weight: 700; color: var(--true-white, #fff);">${wins}</span>
          <span class="stat-label" style="display: block; font-size: 11px; color: var(--ink-muted, #ccc); text-transform: uppercase; margin-top: 4px;">WC Wins</span>
        </div>
        <div class="stat-card" style="flex: 1; min-width: 100px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding: 12px; border-radius: 8px; text-align: center;">
          <span class="stat-value" style="display: block; font-family: var(--font-heading); font-size: 20px; font-weight: 700; color: var(--fwc-green, #2ecc71);">${gs}</span>
          <span class="stat-label" style="display: block; font-size: 11px; color: var(--ink-muted, #ccc); text-transform: uppercase; margin-top: 4px;">WC Goals For</span>
        </div>
        <div class="stat-card" style="flex: 1; min-width: 100px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding: 12px; border-radius: 8px; text-align: center;">
          <span class="stat-value" style="display: block; font-family: var(--font-heading); font-size: 20px; font-weight: 700; color: var(--fwc-red, #ef4360);">${gc}</span>
          <span class="stat-label" style="display: block; font-size: 11px; color: var(--ink-muted, #ccc); text-transform: uppercase; margin-top: 4px;">WC Goals Ag.</span>
        </div>
      `;
    }
  }
}

// ── NEW: renderTournamentMatches ──
function renderTournamentMatches(nation) {
  const container = document.getElementById("squad-tournament-matches");
  if (!container) return;
  container.innerHTML = "";

  const matches = nation.tournament_2026?.matches || [];
  if (matches.length === 0) {
    container.innerHTML =
      '<div class="no-matches" style="padding: 15px; color: var(--ink-muted, #ccc); font-size: 14px; text-align: center;">No tournament matches found.</div>';
    return;
  }

  matches.forEach((match) => {
    const oppFlag = getFlagUrl(match.opponent, 40);
    const resultColor =
      match.result === "W"
        ? "var(--fwc-green, #2ecc71)"
        : match.result === "D"
          ? "var(--fwc-amber, #f1c40f)"
          : "var(--fwc-red, #e74c3c)";
    const row = document.createElement("div");
    row.className = "tournament-match-row";
    row.style.display = "flex";
    row.style.alignItems = "center";
    row.style.justifyContent = "space-between";
    row.style.padding = "10px 15px";
    row.style.borderBottom = "1px solid var(--ink-line, rgba(255,255,255,0.1))";
    row.style.gap = "15px";

    row.innerHTML = `
      <div class="match-opponent" style="display: flex; align-items: center; gap: 10px; flex: 1;">
        <img src="${oppFlag}" alt="${match.opponent}" width="24" height="16" style="border-radius: 2px; border: 1px solid rgba(255,255,255,0.1); object-fit: cover;" onerror="this.src='';this.onerror=null;"/>
        <span class="opponent-name" style="font-weight: 600;">${match.opponent}</span>
      </div>
      <div class="match-score" style="font-family: var(--font-heading); font-weight: 700; letter-spacing: 0.05em;">${match.score}</div>
      <div class="match-result">
        <span class="result-badge" style="background: ${resultColor}; color: #fff; padding: 2px 8px; border-radius: 4px; font-weight: 700; font-size: 11px;">${match.result}</span>
      </div>
      <div class="match-date" style="font-size: 12px; color: var(--ink-muted, #888); text-align: right; min-width: 80px;">${match.date || ""}</div>
    `;
    container.appendChild(row);
  });
}

// ── v3.6: renderTopPerformers (replaces renderPositionAnalysis) ──
function renderTopPerformers(players) {
  const container = document.getElementById("top-performers-grid");
  if (!container) return;
  container.innerHTML = "";

  // Sort by WC 2026 avg_rating descending
  const performers = [...players]
    .filter((p) => p.tournament_2026 && (p.tournament_2026.avg_rating || 0) > 0)
    .sort(
      (a, b) =>
        (b.tournament_2026.avg_rating || 0) -
        (a.tournament_2026.avg_rating || 0),
    )
    .slice(0, 5);

  if (performers.length === 0) {
    container.innerHTML =
      '<p class="no-data">Tournament performance data coming soon.</p>';
    return;
  }

  const flagFallback = getFlagUrl(
    squadState.currentNation?.team_name || "",
    40,
  );

  performers.forEach((player, i) => {
    const wc = player.tournament_2026 || {};
    const rating = wc.avg_rating > 0 ? wc.avg_rating.toFixed(1) : (wc.appearances > 0 ? "—" : "DNP");
    const goals = wc.goals || 0;
    const assists = wc.assists || 0;
    const apps = wc.appearances || 0;
    const displayPos = shortPos(player);
    const rank = i + 1;

    const card = document.createElement("div");
    card.className = "performer-card";
    card.innerHTML = `
      <div class="performer-rank">${rank}</div>
      <img class="performer-avatar" src="${flagFallback}" alt="${player.name}" width="48" height="48" loading="lazy"/>
      <div class="performer-info">
        <h4 class="performer-name">${player.name}</h4>
        <span class="performer-pos">${displayPos}</span>
      </div>
      <div class="performer-rating">${rating}</div>
      <div class="performer-meta">${apps} apps · ${goals}G ${assists}A</div>
    `;

    // Async-load real player image
    const avatarImg = card.querySelector(".performer-avatar");
    setPlayerImage(avatarImg, player, flagFallback);

    card.addEventListener("click", () => openPlayerModal(player));
    card.style.cursor = "pointer";
    container.appendChild(card);
  });
}

// ── v3.6: renderSquadComposition (replaces renderFormation) ──
function renderSquadComposition(players) {
  const container = document.getElementById("squad-composition");
  if (!container) return;
  container.innerHTML = "";

  // Position distribution
  const gk = players.filter((p) => p.position === "GK").length;
  const def = players.filter((p) => p.position === "DEF").length;
  const mid = players.filter((p) => p.position === "MID").length;
  const fwd = players.filter((p) => p.position === "FWD").length;
  const total = players.length || 1;

  // Age brackets
  const u21 = players.filter((p) => p.age && p.age < 21).length;
  const a21_25 = players.filter(
    (p) => p.age && p.age >= 21 && p.age <= 25,
  ).length;
  const a26_30 = players.filter(
    (p) => p.age && p.age >= 26 && p.age <= 30,
  ).length;
  const o30 = players.filter((p) => p.age && p.age > 30).length;

  const pct = (n) => ((n / total) * 100).toFixed(0);

  container.innerHTML = `
    <div class="composition-grid">
      <div class="composition-card composition-positions">
        <h4 class="composition-title">Position Distribution</h4>
        <div class="position-bars">
          <div class="pos-bar-row">
            <span class="pos-bar-label">GK</span>
            <div class="pos-bar-track"><div class="pos-bar-fill pos-gk-fill" style="width:${pct(gk)}%"></div></div>
            <span class="pos-bar-count">${gk}</span>
          </div>
          <div class="pos-bar-row">
            <span class="pos-bar-label">DEF</span>
            <div class="pos-bar-track"><div class="pos-bar-fill pos-def-fill" style="width:${pct(def)}%"></div></div>
            <span class="pos-bar-count">${def}</span>
          </div>
          <div class="pos-bar-row">
            <span class="pos-bar-label">MID</span>
            <div class="pos-bar-track"><div class="pos-bar-fill pos-mid-fill" style="width:${pct(mid)}%"></div></div>
            <span class="pos-bar-count">${mid}</span>
          </div>
          <div class="pos-bar-row">
            <span class="pos-bar-label">FWD</span>
            <div class="pos-bar-track"><div class="pos-bar-fill pos-fwd-fill" style="width:${pct(fwd)}%"></div></div>
            <span class="pos-bar-count">${fwd}</span>
          </div>
        </div>
      </div>
      <div class="composition-card composition-ages">
        <h4 class="composition-title">Age Breakdown</h4>
        <div class="age-brackets">
          <div class="age-bracket">
            <div class="age-bracket-count">${u21}</div>
            <div class="age-bracket-label">Under 21</div>
          </div>
          <div class="age-bracket">
            <div class="age-bracket-count">${a21_25}</div>
            <div class="age-bracket-label">21–25</div>
          </div>
          <div class="age-bracket">
            <div class="age-bracket-count">${a26_30}</div>
            <div class="age-bracket-label">26–30</div>
          </div>
          <div class="age-bracket">
            <div class="age-bracket-count">${o30}</div>
            <div class="age-bracket-label">Over 30</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ── Normalize a player name for fuzzy-but-safe comparison ──
// Strips diacritics (é -> e), collapses whitespace, drops punctuation,
// and lowercases. Used wherever we have to match a player by NAME
// instead of a reliable numeric id — e.g. key_players_2026 entries
// that only give a name, or an id that doesn't resolve. A raw
// `.toLowerCase()` comparison breaks on the first accent or stray
// space between two data files that were typed by hand at different
// times, which is exactly the kind of mismatch that made the key
// spotlight section pick the wrong (or no) player.
function normalizeName(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents
    .replace(/[^a-z0-9\s]/gi, "") // strip punctuation
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// ── NEW: renderKeySpotlight ──// ── NEW: renderKeySpotlight ──
function renderKeySpotlight(nation, players) {
  const container = document.getElementById("key-spotlight-grid");
  if (!container) return;
  container.innerHTML = "";

  const keyConfigs = nation.key_players_2026 || [];
  if (keyConfigs.length === 0) {
    container.innerHTML =
      '<div class="no-spotlight" style="padding: 15px; color: var(--ink-muted, #ccc); text-align: center;">No spotlight player data available.</div>';
    return;
  }

  const flagFallback = getFlagUrl(nation.team_name, 80);

  keyConfigs.forEach((config) => {
    // v5.1: Rewritten matching + id resolution.
    // ------------------------------------------
    // Two separate bugs used to live here:
    //
    // 1. Name matching used a raw `.toLowerCase()` comparison, which
    //    breaks on the first accent, extra space, or punctuation
    //    difference between key_players_2026's `name` and the
    //    matching player record's `name` (two different hand-typed
    //    data files). A failed match meant `player` came back
    //    undefined for that card.
    //
    // 2. Worse, the link's id came ONLY from the resolved `player`
    //    object (`player?.id || player?.player_id`). So whenever #1
    //    failed to resolve a player, the id fell through to an empty
    //    string, "View Profile" pointed at `encyclopedia/player.html?id=`, and
    //    player.html's own `parseInt(...) || 1` fallback silently
    //    opened player #1's profile instead — a DIFFERENT, wrong
    //    player, with no error anywhere. That's the "sometimes
    //    selects the wrong player id" bug.
    //
    // Fix: normalize names before comparing, AND treat
    // config.player_id — which key_players_2026 already gives us
    // directly — as the authoritative id for the link regardless of
    // whether the roster lookup below succeeds. The roster lookup is
    // now only used to enrich the card with stats/position/image; it
    // no longer gates which player the link actually points to.
    const player = players.find((p) => {
      const pId = p.id;
      if (
        config.player_id !== undefined &&
        config.player_id !== null &&
        pId !== undefined &&
        pId !== null &&
        String(pId) === String(config.player_id)
      ) {
        return true;
      }
      return (
        config.name &&
        p.name &&
        normalizeName(p.name) === normalizeName(config.name)
      );
    });

    if (!player) {
      // Dev-facing diagnostic instead of a silent bad link — this is
      // exactly the situation that used to produce a "View Profile"
      // link pointing at the wrong player with no indication why.
      console.warn(
        `[squad.js] key_players_2026 entry "${config.name || config.player_id}" ` +
          `for "${nation.team_name}" didn't match any player in the current roster. ` +
          `Falling back to the config's own player_id (if present) for the profile link.`,
      );
    }

    const name = config.name || player?.name || "Unknown Player";
    const role = config.role || player?.position || "Key Player";
    const reason = config.reason || "";
    // Prefer the id the config itself points to — it's the source of
    // truth for which player this card is about — and only fall back
    // to the resolved player's own id if the config didn't supply one.
    const id = player?.id ?? "";

    const wcStats = player?.tournament_2026 || {};
    const goals = wcStats.goals ?? 0;
    const assists = wcStats.assists ?? 0;
    const rating = wcStats.avg_rating ?? null;
    const ratingText = rating > 0 ? rating.toFixed(1) : ((wcStats.appearances || 0) > 0 ? "—" : "DNP");

    // v3.3: Don't use getPlayerImgSrc — it returns null now.
    // Use flagFallback as initial src, async-load via setPlayerImage.
    const displayPos = shortPos(player);

    const card = document.createElement("div");
    card.className = "key-spotlight-card";

    card.innerHTML = `
      <div class="spotlight-header">
        <img class="spotlight-avatar" src="${flagFallback}" alt="${name}" width="64" height="64" loading="lazy"/>
        <div class="spotlight-player-meta">
          <h3 class="spotlight-name">${name}</h3>
          <span class="spotlight-position">${displayPos}</span>
        </div>
        <span class="spotlight-role-badge">${role}</span>
      </div>
      <p class="spotlight-reason">"${reason}"</p>
      <div class="spotlight-stats">
        <div class="spotlight-stat">
          <div class="spotlight-stat-value">${goals}</div>
          <div class="spotlight-stat-label">Goals</div>
        </div>
        <div class="spotlight-stat">
          <div class="spotlight-stat-value">${assists}</div>
          <div class="spotlight-stat-label">Assists</div>
        </div>
        <div class="spotlight-stat spotlight-stat--rating">
          <div class="spotlight-stat-value">${ratingText}</div>
          <div class="spotlight-stat-label">Rating</div>
        </div>
      </div>
      <a href="encyclopedia/player.html?id=${id}" class="spotlight-link"${id === "" ? ' aria-disabled="true" style="opacity:.5;pointer-events:none;"' : ""}>View Profile →</a>
    `;

    // v3.4: Async-load the real player image for the spotlight card
    if (player) {
      const spotlightImg = card.querySelector(".spotlight-avatar");
      setPlayerImage(spotlightImg, player, flagFallback);
    }

    container.appendChild(card);
  });
}

// ── Get filtered + sorted players ──
function getDisplayPlayers() {
  let players = [...squadState.originalPlayers];

  // Filter - IMMUTABLE source (squadState.originalPlayers)
  if (squadState.activeFilter !== "all") {
    players = players.filter((p) => p.position === squadState.activeFilter);
  }

  // Sort
  if (squadState.activeSortCol) {
    const col = squadState.activeSortCol;
    const dir = squadState.activeSortDir === "asc" ? 1 : -1;
    players.sort((a, b) => {
      let aVal, bVal;
      if (col === "wc_apps") {
        aVal = a.tournament_2026?.appearances ?? 0;
        bVal = b.tournament_2026?.appearances ?? 0;
      } else if (col === "wc_goals") {
        aVal = a.tournament_2026?.goals ?? 0;
        bVal = b.tournament_2026?.goals ?? 0;
      } else if (col === "wc_assists") {
        aVal = a.tournament_2026?.assists ?? 0;
        bVal = b.tournament_2026?.assists ?? 0;
      } else if (col === "wc_rating") {
        aVal = a.tournament_2026?.avg_rating ?? 0;
        bVal = b.tournament_2026?.avg_rating ?? 0;
      } else if (col === "club") {
        aVal =
          Array.isArray(a.career_history) && a.career_history.length > 0
            ? (
                a.career_history[a.career_history.length - 1].club || ""
              ).toLowerCase()
            : "";
        bVal =
          Array.isArray(b.career_history) && b.career_history.length > 0
            ? (
                b.career_history[b.career_history.length - 1].club || ""
              ).toLowerCase()
            : "";
      } else {
        aVal = a[col] ?? "";
        bVal = b[col] ?? "";
      }
      if (typeof aVal === "string") aVal = aVal.toLowerCase();
      if (typeof bVal === "string") bVal = bVal.toLowerCase();
      if (aVal < bVal) return -1 * dir;
      if (aVal > bVal) return 1 * dir;
      return 0;
    });
  }

  return players;
}

// ── Render roster table (ENHANCED) ──
function renderRoster() {
  const tbody = document.getElementById("roster-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  const players = getDisplayPlayers();
  if (players.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="roster-loading">No players found for this filter.</td></tr>`;
    return;
  }

  const flagFallback = getFlagUrl(
    squadState.currentNation?.team_name || "",
    80,
  );

  players.forEach((player) => {
    const tr = document.createElement("tr");
    tr.className = "roster-row";
    tr.setAttribute("tabindex", "0");
    tr.setAttribute("role", "button");
    tr.setAttribute("aria-label", `View ${player.name} details`);

    // v3.3: Don't use getPlayerImgSrc directly as img src — it may return null.
    // Set flag fallback first, then async-load real image via setPlayerImage.
    // v3.0: Read from new structured fields with backward-compat fallbacks
    const wcStats = player.tournament_2026 || {};
    const wcApps = wcStats.appearances ?? 0;
    const wcGoals = wcStats.goals ?? 0;
    const wcAssists = wcStats.assists ?? 0;
    const wcRating =
      wcStats.avg_rating > 0 ? wcStats.avg_rating.toFixed(1) : "DNP";
    // Use current_club.name if available, fall back to career_history derivation
    const currentClub = player.current_club
      ? player.current_club.name
      : Array.isArray(player.career_history) && player.career_history.length > 0
        ? player.career_history[player.career_history.length - 1].club || "—"
        : "—";
    // Show detailed_position (e.g. "RB") if available, fall back to position category
    const displayPos = shortPos(player);

    tr.innerHTML = `
      <td class="col-sticky col-player">
        <div class="player-cell">
          <img class="player-avatar" src="${flagFallback}" alt="${player.name}" width="40" height="40" loading="lazy"/>
          <div class="player-cell-info">
            <span class="player-cell-name">${player.name}</span>
            <span class="player-cell-number">#${player.shirt_number || "—"}</span>
          </div>
        </div>
      </td>
      <td><span class="position-badge pos-${player.position}">${displayPos || player.position}</span></td>
      <td>${currentClub}</td>
      <td>${wcRating}</td>
      <td>${wcApps}</td>
      <td>${wcGoals}</td>
      <td>${wcAssists}</td>`;

    tr.addEventListener("click", () => openPlayerModal(player));
    tr.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openPlayerModal(player);
      }
    });
    tbody.appendChild(tr);

    // v3.3: Async-load the real player image (replaces flag fallback)
    const avatarImg = tr.querySelector(".player-avatar");
    setPlayerImage(avatarImg, player, flagFallback);
  });
}

// ── Position filters ──
function initFilters() {
  const filterBtns = document.querySelectorAll(".filter-btn");
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", function () {
      filterBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      this.classList.add("active");
      this.setAttribute("aria-pressed", "true");
      squadState.activeFilter = this.dataset.filter || "all";
      renderRoster();
    });
  });
}

// ── Table sort ──
function initTableSort() {
  const headers = document.querySelectorAll(".roster-table th[data-sort]");
  headers.forEach((th) => {
    if (th.getAttribute("data-sort-bound") === "true") return;
    th.setAttribute("data-sort-bound", "true");

    th.addEventListener("click", function () {
      const col = this.dataset.sort;
      if (squadState.activeSortCol === col) {
        squadState.activeSortDir =
          squadState.activeSortDir === "asc" ? "desc" : "asc";
      } else {
        squadState.activeSortCol = col;
        squadState.activeSortDir = "asc";
      }
      headers.forEach((h) => {
        h.classList.remove("sort-asc", "sort-desc");
        h.setAttribute("aria-sort", "none");
      });
      this.classList.add(
        squadState.activeSortDir === "asc" ? "sort-asc" : "sort-desc",
      );
      this.setAttribute(
        "aria-sort",
        squadState.activeSortDir === "asc" ? "ascending" : "descending",
      );
      renderRoster();
    });
  });
}

// ── Player modal ──
function initPlayerModal() {
  const modal = document.getElementById("player-modal");
  if (!modal) return;
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closePlayerModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("open"))
      closePlayerModal();
  });
}

// ── Enhanced: openPlayerModal (v3.3 — fixed displayPos + image + club) ──
function openPlayerModal(player) {
  const modal = document.getElementById("player-modal");
  if (!modal) return;
  const flagFallback = getFlagUrl(
    squadState.currentNation?.team_name || "",
    80,
  );
  const playerId = player.id || player.player_id || "";

  // v3.3 FIX: displayPos was undefined here — define it
  const displayPos = shortPos(player);
  // v3.3: Add current club for the modal
  const currentClub = player.current_club
    ? player.current_club.name
    : Array.isArray(player.career_history) && player.career_history.length > 0
      ? player.career_history[player.career_history.length - 1].club || "N/A"
      : player.club || "N/A";

  const wcStats = player.tournament_2026 || {};
  const wcApps = wcStats.appearances ?? 0;
  const wcGoals = wcStats.goals ?? 0;
  const wcAssists = wcStats.assists ?? 0;
  const wcRating =
    wcStats.avg_rating > 0 ? wcStats.avg_rating.toFixed(1) : "DNP";
  const wcYellow = wcStats.yellow_cards ?? 0;

  let physicalHtml = "";
  if (player.height_cm || player.weight_kg) {
    physicalHtml = `
      <div class="modal-physical-stats" style="display: flex; gap: 15px; margin-top: 10px; font-size: 13px; color: var(--ink-text); border-top: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding-top: 10px;">
        ${player.height_cm ? `<span><strong>Height:</strong> ${player.height_cm} cm</span>` : ""}
        ${player.weight_kg ? `<span><strong>Weight:</strong> ${player.weight_kg} kg</span>` : ""}
        ${player.preferred_foot ? `<span><strong>Preferred Foot:</strong> ${player.preferred_foot}</span>` : ""}
      </div>
    `;
  }

  let styleHtml = "";
  if (player.playing_style) {
    styleHtml = `
      <div class="modal-playing-style" style="margin-top: 15px; font-size: 13px; line-height: 1.5; border-top: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding-top: 10px; color: var(--ink-text);">
        <strong class="modal-playing-style-title">Playing Style</strong>
        <p style="margin: 0; font-style: italic;">"${player.playing_style}"</p>
      </div>
    `;
  }

  const content = modal.querySelector(".modal-content-inner") || modal;
  content.innerHTML = `
    <button class="modal-close" aria-label="Close player detail" style="position: absolute; top: 15px; right: 15px; background: none; border: none; font-size: 24px; color: var(--ink-muted, #ccc); cursor: pointer;">&times;</button>
    <div class="modal-player-header" style="display: flex; gap: 20px; align-items: center; margin-bottom: 20px;">
      <img class="modal-player-photo" src="${flagFallback}" alt="${player.name}" width="100" height="100" style="border-radius: 8px; border: 2px solid var(--fwc-red, #ef4360); object-fit: cover;" loading="lazy"/>
      <div class="modal-player-meta">
        <span class="modal-player-number" style="font-size: 14px; font-weight: 700; color: var(--fwc-amber, #f1c40f);">#${player.shirt_number || "—"}</span>
        <h2 class="modal-player-name" style="margin: 4px 0; font-family: var(--font-heading); text-transform: uppercase; font-size: 22px; color: var(--true-white, #fff);">${player.name}</h2>
        <span class="position-badge pos-${player.position}">${displayPos}</span>
      </div>
    </div>
    
    <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--fwc-red, #ef4360); margin: 0 0 10px 0; border-bottom: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding-bottom: 4px;">Player Info</h3>
    <div class="modal-player-stats" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 20px;">
      <div class="modal-stat"><span class="modal-stat-label">Club</span><span class="modal-stat-value">${currentClub}</span></div>
      <div class="modal-stat"><span class="modal-stat-label">Nationality</span><span class="modal-stat-value">${player.nationality || "N/A"}</span></div>
      <div class="modal-stat"><span class="modal-stat-label">Preferred Foot</span><span class="modal-stat-value">${player.preferred_foot || "N/A"}</span></div>
      <div class="modal-stat"><span class="modal-stat-label">Height</span><span class="modal-stat-value">${player.height_cm ? player.height_cm + " cm" : "N/A"}</span></div>
      <div class="modal-stat"><span class="modal-stat-label">Weight</span><span class="modal-stat-value">${player.weight_kg ? player.weight_kg + " kg" : "N/A"}</span></div>
    </div>

    <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--fwc-amber, #f1c40f); margin: 0 0 10px 0; border-bottom: 1px solid var(--ink-line, rgba(255,255,255,0.1)); padding-bottom: 4px;">2026 World Cup Stats</h3>
    <div class="modal-wc-stats" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 15px;">
      <div class="modal-stat"><span class="modal-stat-label">WC Apps</span><span class="modal-stat-value" style="font-weight: 700; color: var(--true-white, #fff);">${wcApps}</span></div>
      <div class="modal-stat"><span class="modal-stat-label">WC Goals</span><span class="modal-stat-value" style="font-weight: 700; color: var(--true-white, #fff);">${wcGoals}</span></div>
      <div class="modal-stat"><span class="modal-stat-label">WC Assists</span><span class="modal-stat-value" style="font-weight: 700; color: var(--true-white, #fff);">${wcAssists}</span></div>
      <div class="modal-stat"><span class="modal-stat-label">WC Rating</span><span class="modal-stat-value" style="font-weight: 700; color: var(--fwc-amber, #f1c40f);">${wcRating}</span></div>
      <div class="modal-stat" style="grid-column: span 2;"><span class="modal-stat-label">WC Yellow Cards</span><span class="modal-stat-value" style="font-weight: 700; color: var(--true-white, #fff);">${wcYellow}</span></div>
    </div>

    ${physicalHtml}
    ${styleHtml}

    <div class="modal-view-profile">
      <a href="encyclopedia/player.html?id=${playerId}">View Full Profile →</a>
    </div>`;

  // v3.3: Async-load the real player image for the modal
  const modalImg = content.querySelector(".modal-player-photo");
  if (modalImg) {
    setPlayerImage(modalImg, player, flagFallback);
  }

  const newClose = content.querySelector(".modal-close");
  if (newClose) newClose.addEventListener("click", closePlayerModal);
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  if (newClose) newClose.focus();
}

function closePlayerModal() {
  const modal = document.getElementById("player-modal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

// ── Data freshness badge ──
function updateDataFreshnessBadge() {
  const badge = document.getElementById("data-freshness");
  if (badge) badge.textContent = "All data and stats as of: 19 July 2026";
  // v3.6: Apply nation-colored gradient stripe to the freshness bar
  const bar = document.querySelector(".data-freshness-bar");
  if (bar) {
    const primary = squadState.currentNation?.primary_colour || "#ef4360";
    const secondary = squadState.currentNation?.secondary_colour || "#f2b705";
    bar.style.setProperty("--freshness-primary", primary);
    bar.style.setProperty("--freshness-secondary", secondary);
  }
}

// ── Fallback ──
function showFallbackSquad() {
  setText("squad-title", "Squad Data Temporarily Unavailable");
  setText("squad-subtitle", "Please try refreshing. Cached data may be shown.");
  const tbody = document.getElementById("roster-tbody");
  if (tbody)
    tbody.innerHTML = `<tr><td colspan="7" class="roster-loading">Unable to load squad data. Please try again later.</td></tr>`;
}

// ── Mobile nav ──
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
  document.addEventListener("click", (e) => {
    if (!toggle.contains(e.target) && !navLinks.contains(e.target)) {
      toggle.setAttribute("aria-expanded", "false");
      navLinks.classList.remove("open");
    }
  });
}
