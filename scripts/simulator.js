/* ============================================================
   SIMULATOR.JS — Match Simulator game logic v4
   Visual Identity: "The Broadcast Booth" — pitch green accent
   Loads: data/fanzone_simulator.json (48 teams + ratings + key players)
          data/fanzone_stats.json (1248 players, display_name, overall,
            squad_ratings with official FIFA pots)
   ============================================================
   v3: flagcdn flags, real player data, result-card fix,
       third-place table, WC26 rules, optimizations
   ============================================================ */

(function () {
  "use strict";
  // v4.4 — SELF-CONTAINED: flags + <450px mobile are fixed by THIS FILE ALONE.
  // It injects its own <style> tag, so you do NOT need to replace CSS/HTML
  // for the fix to land. Replace only simulator.js, hard-refresh, and check
  // console for "[Simulator] v4.4 loaded" + <html data-sim-version="4.4">.
  // Loads ONLY data/fanzone_stats.json.
  try {
    document.documentElement.setAttribute("data-sim-version", "4.4");
    console.log(
      "[Simulator] v4.4 loaded (self-contained p26-flag + <450px fix, stats only)",
    );
  } catch (e) {}

  // ─── STATE ─────────────────────────────────────────────
  var simData = null;
  var statsData = null;
  var teams = [];
  var playerDB = {}; // nation name → array of players
  var allPlayersData = null; // players.json data for age lookup
  var teamIdToNation = {}; // team_id → nation name in stats
  var teamIdToSlug = {}; // team_id → encyclopedia slug (for nation links)

  // Nation name → encyclopedia slug (from nation_archive_merged.json)
  var NATION_SLUG_MAP = {
    Uruguay: "uruguay",
    Germany: "germany",
    Spain: "spain",
    Paraguay: "paraguay",
    Argentina: "argentina",
    Ghana: "ghana",
    Brazil: "brazil",
    Portugal: "portugal",
    Japan: "japan",
    Mexico: "mexico",
    England: "england",
    "United States": "united-states",
    "South Korea": "south-korea",
    France: "france",
    "South Africa": "south-africa",
    Algeria: "algeria",
    Australia: "australia",
    "New Zealand": "new-zealand",
    Switzerland: "switzerland",
    Ecuador: "ecuador",
    Sweden: "sweden",
    Czechia: "czechia",
    Croatia: "croatia",
    "Saudi Arabia": "saudi-arabia",
    Tunisia: "tunisia",
    Turkey: "turkey",
    Senegal: "senegal",
    Belgium: "belgium",
    Morocco: "morocco",
    Austria: "austria",
    Colombia: "colombia",
    Egypt: "egypt",
    Canada: "canada",
    Haiti: "haiti",
    Iran: "iran",
    "Bosnia-Herzegovina": "bosnia-herzegovina",
    Panama: "panama",
    "Cape Verde Islands": "cape-verde-islands",
    "Congo DR": "congo-dr",
    "Ivory Coast": "ivory-coast",
    Qatar: "qatar",
    Jordan: "jordan",
    Iraq: "iraq",
    Uzbekistan: "uzbekistan",
    Netherlands: "netherlands",
    Norway: "norway",
    Scotland: "scotland",
    Curaçao: "curacao",
  };

  // Nation flag colors (from nation_archive_merged.json) for personalized team info styling
  var NATION_COLORS = {
    Uruguay: ["#6CA0C8", "#FFD200"],
    Germany: ["#E60000", "#FFCC00"],
    Spain: ["#C8102E", "#FFD100"],
    Paraguay: ["#D52B1E", "#1A4FCB"],
    Argentina: ["#BAD6EF", "#FFEB80"],
    Ghana: ["#00A65A", "#FCD116"],
    Brazil: ["#00A843", "#FFDF00"],
    Portugal: ["#0A8A30", "#E50000"],
    Japan: ["#BC002D", "#F5F5F5"],
    Mexico: ["#0A8A5B", "#CE1126"],
    England: ["#CE1124", "#F5F5F5"],
    "United States": ["#5050A0", "#B22234"],
    "South Korea": ["#1A5BC4", "#CD2E3D"],
    France: ["#2563D0", "#EF4135"],
    "South Africa": ["#00A060", "#FFB81C"],
    Algeria: ["#0A9050", "#D21034"],
    Australia: ["#1A2A8E", "#E4002B"],
    "New Zealand": ["#1A3AAD", "#E4002B"],
    Switzerland: ["#DA291C", "#F5F5F5"],
    Ecuador: ["#FFD300", "#1A4FCB"],
    Sweden: ["#1A7AC4", "#FECC00"],
    Czechia: ["#2050A0", "#D7141A"],
    Croatia: ["#E60000", "#2A2AC8"],
    "Saudi Arabia": ["#0A9050", "#F5F5F5"],
    Tunisia: ["#E70013", "#F5F5F5"],
    Turkey: ["#E30A17", "#F5F5F5"],
    Senegal: ["#0A9C50", "#FDEF42"],
    Belgium: ["#FAE042", "#EF3340"],
    Morocco: ["#C1272D", "#0A9050"],
    Austria: ["#ED2939", "#F5F5F5"],
    Colombia: ["#FCD116", "#1A4FCB"],
    Egypt: ["#CE1126", "#CDA732"],
    Canada: ["#FF0000", "#F5F5F5"],
    Haiti: ["#1A3AD0", "#D21034"],
    Iran: ["#2BB850", "#DA0000"],
    "Bosnia-Herzegovina": ["#1A1AB8", "#FCD116"],
    Panama: ["#1A6CD0", "#D21034"],
    "Cape Verde Islands": ["#1A4DC5", "#E03C31"],
    "Congo DR": ["#1A8FFF", "#FCD116"],
    "Ivory Coast": ["#F77F00", "#00A050"],
    Qatar: ["#A02050", "#F5F5F5"],
    Jordan: ["#CE1126", "#00A050"],
    Iraq: ["#CF0A2C", "#00A050"],
    Uzbekistan: ["#1FB1E6", "#00A050"],
    Netherlands: ["#FF6600", "#2A4BCC"],
    Norway: ["#D01530", "#1A3A9E"],
    Scotland: ["#1A70D0", "#F5F5F5"],
    Curaçao: ["#1A3A9E", "#F9D616"],
  };

  // ─── OFFICIAL FIFA 2026 POTS ───────────────────────────────────
  // Pots come from the draw, NOT from OVR thresholds. The old code did:
  //   overall >= 85 -> Pot 1, >= 80 -> Pot 2, >= 75 -> Pot 3, else Pot 4
  // which put Algeria (OVR 70 in the old file) in Pot 4. FIFA put
  // Algeria in Pot 3. Hosts Canada / Mexico / USA are Pot 1 by hosting,
  // and all six playoff winners (Bosnia, Czechia, Congo DR, Iraq,
  // Turkey, Sweden) are Pot 4. Keep this table in sync with
  // fanzone_stats.json -> squad_ratings[*].fifa_pot_2026.
  var P26_OFFICIAL_POTS = {
    Spain: 1,
    Argentina: 1,
    France: 1,
    England: 1,
    Brazil: 1,
    Portugal: 1,
    Netherlands: 1,
    Belgium: 1,
    Germany: 1,
    "United States": 1,
    Mexico: 1,
    Canada: 1,
    Croatia: 2,
    Morocco: 2,
    Colombia: 2,
    Uruguay: 2,
    Switzerland: 2,
    Japan: 2,
    Senegal: 2,
    Iran: 2,
    "South Korea": 2,
    Ecuador: 2,
    Austria: 2,
    Australia: 2,
    Algeria: 3,
    Scotland: 3,
    Paraguay: 3,
    Tunisia: 3,
    "Ivory Coast": 3,
    Uzbekistan: 3,
    Qatar: 3,
    "Saudi Arabia": 3,
    "South Africa": 3,
    Norway: 3,
    Panama: 3,
    Egypt: 3,
    Turkey: 4,
    Sweden: 4,
    Czechia: 4,
    "Congo DR": 4,
    Iraq: 4,
    "Bosnia-Herzegovina": 4,
    Jordan: 4,
    "Cape Verde Islands": 4,
    Ghana: 4,
    Curaçao: 4,
    Haiti: 4,
    "New Zealand": 4,
  };
  function p26OfficialPot(teamName) {
    var pot = P26_OFFICIAL_POTS[teamName];
    return pot ? "Pot " + pot : "Pot -";
  }
  // FIFA-style short name for display. stats file adds display_name
  // ("Riyad Mahrez"); the full name ("Riyad Karim Mahrez") is kept for
  // joins/lookups and must never be shown in the UI.
  function p26DisplayName(p) {
    return (p && p.display_name) || (p && p.name) || "";
  }
  // A match rating exists only when the player actually played in the
  // qualifier window (rating > 0 AND appearances > 0). 0 apps in the
  // file means "no sample", not 0.0. stats file also sets
  // stats.rating_is_missing for these players.
  function p26HasMatchRating(p) {
    if (!p || !p.stats) return false;
    if (p.stats.rating_is_missing) return false;
    return (
      typeof p.stats.rating === "number" &&
      p.stats.rating > 0 &&
      typeof p.stats.appearances === "number" &&
      p.stats.appearances > 0
    );
  }

  // SELF-CONTAINED FIX — injected LAST, beats every stylesheet
  // (fz-flags.css, fz-cards.css, fz-nations.css) even if
  // fanzone-simulator.css is cached / not replaced. It does TWO jobs:
  // 1) FLAGS: kills the themed accent-bar ::before/::after on the
  //    team-info card and locks the new p26-flag to a white matte.
  //    The old fz-flag-img / fz-ti-flag classes are the hooks those
  //    shared files paint on, so we no longer emit them.
  // 2) MOBILE <450px: 1-column group grid, compact 8-column tables
  //    (GF/GA hidden, GD kept), smaller flags, wrapping headers.
  function p26InjectFix() {
    try {
      if (document.getElementById("p26-fix")) return;
      var st = document.createElement("style");
      st.id = "p26-fix";
      st.textContent =
        ".p26-flag{display:inline-flex !important;align-items:center !important;justify-content:center !important;flex:0 0 auto !important;padding:0 !important;margin:0 !important;background:#ffffff !important;border:0 !important;outline:0 !important;box-shadow:none !important;overflow:hidden !important;border-radius:3px !important;vertical-align:middle !important;}" +
        ".p26-flag-img{display:block !important;width:100% !important;height:100% !important;object-fit:cover !important;object-position:center !important;background:#ffffff !important;border:0 !important;outline:0 !important;box-shadow:none !important;border-radius:0 !important;}" +
        ".fz-ti-card::before,.fz-ti-card::after,.fz-ti-header::before,.fz-ti-header::after{content:none !important;display:none !important;background:none !important;border:0 !important;}" +
        ".fz-ti-card{border-left:1px solid #2a3a5c !important;}" +
        ".fz-group-team .p26-flag{margin-right:4px !important;}" +
        "@media (max-width:450px){" +
        ".fz-groups-grid{grid-template-columns:1fr !important;gap:12px !important;}" +
        ".fz-group-card{padding:10px 8px !important;overflow-x:auto !important;min-width:0 !important;box-sizing:border-box !important;}" +
        ".fz-group-table{font-size:11px !important;width:100% !important;min-width:0 !important;}" +
        ".fz-group-table th,.fz-group-table td{padding:3px 4px !important;}" +
        ".fz-group-table th:nth-child(7),.fz-group-table td:nth-child(7),.fz-group-table th:nth-child(8),.fz-group-table td:nth-child(8){display:none !important;}" +
        ".fz-group-team{max-width:118px !important;overflow:hidden !important;text-overflow:ellipsis !important;}" +
        ".fz-group-team .p26-flag{width:24px !important;height:18px !important;}" +
        ".fz-ti-header{flex-wrap:wrap !important;gap:6px !important;}" +
        ".fz-ti-name{font-size:13px !important;min-width:0 !important;}" +
        ".fz-scoreboard-main{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) !important;gap:8px !important;}" +
        ".fz-scoreboard-team-name{font-size:12px !important;overflow-wrap:break-word !important;}" +
        ".fz-run-row{grid-template-columns:1fr auto !important;gap:6px !important;}" +
        ".fz-result-modal-card{max-width:calc(100vw - 24px) !important;margin:0 12px !important;box-sizing:border-box !important;}" +
        ".fz-tournament-continue .fz-btn{min-width:0 !important;width:100% !important;box-sizing:border-box !important;}" +
        ".fz-team-sheets-grid,.fz-ratings-grid{grid-template-columns:1fr !important;}" +
        "}";
      document.head.appendChild(st);
    } catch (e) {}
  }
  // Run immediately — do not wait for loadData, or flags painted before
  // data loads would use the old hooked classes.
  try {
    p26InjectFix();
  } catch (e) {}
  function p26NormKey(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }
  function p26SquadRatingFor(teamName) {
    if (!statsData || !statsData.squad_ratings) return null;
    var sr = statsData.squad_ratings;
    if (sr[teamName]) return sr[teamName];
    var norm = p26NormKey(teamName);
    var keys = Object.keys(sr);
    for (var i = 0; i < keys.length; i++) {
      if (p26NormKey(keys[i]) === norm) return sr[keys[i]];
    }
    var statsNation = normalizeNationName(teamName);
    if (sr[statsNation]) return sr[statsNation];
    return null;
  }
  function p26ReadableColor(hex) {
    try {
      var h = String(hex || "").replace("#", "");
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var r = parseInt(h.slice(0, 2), 16),
        g = parseInt(h.slice(2, 4), 16),
        b = parseInt(h.slice(4, 6), 16);
      var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (lum >= 0.45) return hex;
      var mix = function (c) {
        return Math.round(c + (255 - c) * 0.45);
      };
      var toHex = function (c) {
        var s = c.toString(16);
        return s.length === 1 ? "0" + s : s;
      };
      return "#" + toHex(mix(r)) + toHex(mix(g)) + toHex(mix(b));
    } catch (e) {
      return hex;
    }
  }
  function p26ApplySquadRatings() {
    if (!statsData || !statsData.squad_ratings || !teams) return;
    var applied = 0;
    teams.forEach(function (t) {
      var sr = p26SquadRatingFor(t.team_name);
      if (!sr) return;
      if (!t.rating) t.rating = {};
      if (typeof sr.overall === "number") t.rating.overall = sr.overall;
      if (typeof sr.attack === "number") t.rating.attack = sr.attack;
      if (typeof sr.midfield === "number") t.rating.midfield = sr.midfield;
      if (typeof sr.defense === "number") t.rating.defense = sr.defense;
      if (typeof sr.goalkeeping === "number")
        t.rating.goalkeeping = sr.goalkeeping;
      if (!t.fifa_rank && sr.fifa_rank_nov_2025)
        t.fifa_rank = sr.fifa_rank_nov_2025;
      if (sr.fifa_pot_2026) t.fifa_pot_2026 = sr.fifa_pot_2026;
      applied++;
    });
    try {
      console.log("[Simulator] squad_ratings applied to " + applied + " teams");
    } catch (e) {}
  }

  // Look up a team's flag colors by name. Returns { primary, secondary } or null.
  function getNationColor(teamName) {
    var colors = NATION_COLORS[teamName];
    if (!colors) return null;
    return { primary: colors[0], secondary: colors[1] };
  }

  // Generate encyclopedia nation link for a team
  function getNationLink(teamName, teamId) {
    var slug = teamIdToSlug[teamId] || NATION_SLUG_MAP[teamName];
    if (slug) {
      return (
        '<a class="fz-nation-link" href="../encyclopedia.html?slug=' +
        slug +
        '" target="_blank" rel="noopener">' +
        FZ.escapeHtml(teamName) +
        "</a>"
      );
    }
    return FZ.escapeHtml(teamName);
  }
  var selectedMode = "detailed";
  var instantPlayback = false;
  var predictedWinner = null;
  var isSimulating = false;
  var matchHistory = [];

  // ─── FLAG SYSTEM (flagcdn.com) ─────────────────────────
  // Aliases for team names that don't match flagcdn naming
  var FLAG_ALIASES = {
    "ivory coast": "ci",
    "ivory-coast": "ci",
    "bosnia-herzegovina": "ba",
    "bosnia and herzegovina": "ba",
    "cape verde islands": "cv",
    "cape-verde-islands": "cv",
    "cape verde": "cv",
    "cabo verde": "cv",
    "congo dr": "cd",
    "dr congo": "cd",
    "congo-dr": "cd",
    "republic of ireland": "ie",
    usa: "us",
    "u.s.a.": "us",
    "united states": "us",
    "united-states": "us",
    "korea republic": "kr",
    "south korea": "kr",
    "south-korea": "kr",
    "czech republic": "cz",
    czechia: "cz",
    holland: "nl",
    türkiye: "tr",
    turkey: "tr",
    england: "gb-eng",
    scotland: "gb-sct",
    wales: "gb-wls",
    curacao: "cw",
    curaçao: "cw",
    "saudi arabia": "sa",
    "saudi-arabia": "sa",
    "south africa": "za",
    "south-africa": "za",
    "new zealand": "nz",
    "new-zealand": "nz",
    "burkina faso": "bf",
    "burkina-faso": "bf",
  };

  // ISO code map for all 48 WC nations
  var FLAG_CODE_MAP = {
    algeria: "dz",
    argentina: "ar",
    australia: "au",
    austria: "at",
    belgium: "be",
    "bosnia-herzegovina": "ba",
    brazil: "br",
    canada: "ca",
    "cape-verde-islands": "cv",
    colombia: "co",
    "congo-dr": "cd",
    croatia: "hr",
    curacao: "cw",
    czechia: "cz",
    ecuador: "ec",
    egypt: "eg",
    england: "gb-eng",
    france: "fr",
    germany: "de",
    ghana: "gh",
    haiti: "ht",
    iran: "ir",
    iraq: "iq",
    "ivory-coast": "ci",
    japan: "jp",
    jordan: "jo",
    mexico: "mx",
    morocco: "ma",
    netherlands: "nl",
    "new-zealand": "nz",
    norway: "no",
    panama: "pa",
    paraguay: "py",
    portugal: "pt",
    qatar: "qa",
    "saudi-arabia": "sa",
    scotland: "gb-sct",
    senegal: "sn",
    "south-africa": "za",
    "south-korea": "kr",
    spain: "es",
    sweden: "se",
    switzerland: "ch",
    tunisia: "tn",
    turkey: "tr",
    "united-states": "us",
    uruguay: "uy",
    uzbekistan: "uz",
  };

  // Also map by team_name for robustness
  var TEAM_NAME_TO_FLAG = {
    Algeria: "dz",
    Argentina: "ar",
    Australia: "au",
    Austria: "at",
    Belgium: "be",
    "Bosnia-Herzegovina": "ba",
    Brazil: "br",
    Canada: "ca",
    "Cape Verde Islands": "cv",
    Colombia: "co",
    "Congo Dr": "cd",
    Croatia: "hr",
    Curaçao: "cw",
    Czechia: "cz",
    Ecuador: "ec",
    Egypt: "eg",
    England: "gb-eng",
    France: "fr",
    Germany: "de",
    Ghana: "gh",
    Haiti: "ht",
    Iran: "ir",
    Iraq: "iq",
    "Ivory Coast": "ci",
    Japan: "jp",
    Jordan: "jo",
    Mexico: "mx",
    Morocco: "ma",
    Netherlands: "nl",
    "New Zealand": "nz",
    Norway: "no",
    Panama: "pa",
    Paraguay: "py",
    Portugal: "pt",
    Qatar: "qa",
    "Saudi Arabia": "sa",
    Scotland: "gb-sct",
    Senegal: "sn",
    "South Africa": "za",
    "South Korea": "kr",
    Spain: "es",
    Sweden: "se",
    Switzerland: "ch",
    Tunisia: "tn",
    Turkey: "tr",
    "United States": "us",
    Uruguay: "uy",
    Uzbekistan: "uz",
  };

  function getFlagCode(teamId, teamName) {
    // 1. Try team_id direct map
    if (teamId && FLAG_CODE_MAP[teamId]) return FLAG_CODE_MAP[teamId];
    // 2. Try team_name direct map
    if (teamName && TEAM_NAME_TO_FLAG[teamName])
      return TEAM_NAME_TO_FLAG[teamName];
    // 3. Try aliases
    var key = teamName ? teamName.toLowerCase().trim() : "";
    if (FLAG_ALIASES[key]) return FLAG_ALIASES[key];
    if (teamId && FLAG_ALIASES[teamId]) return FLAG_ALIASES[teamId];
    // 4. Best-effort heuristic
    if (teamId) return teamId.replace(/-/g, "").substring(0, 2);
    return "un";
  }

  function getFlagImg(teamId, teamName, size) {
    // p26-flag — old fz-flag-img / fz-ti-flag are hooks fz-flags.css /
    // fz-cards.css paint themed frames + accent bars on, so we no longer
    // emit them. Single wrapper, fresh class no other file knows.
    // Sizing: small = 28x21 (table-friendly, exact 4:3), large = 48x36.
    // display:inline-flex (NOT block) so flag stays BESIDE name in tables.
    // Width/height are deliberately WITHOUT !important inline, so the
    // <450px CSS in p26InjectFix() can shrink them to 24x18 with its own
    // !important. Background/border ARE !important inline, so the white
    // matte always wins over any themed background.
    size = size || 40;
    var code = getFlagCode(teamId, teamName);
    var h = size <= 20 ? 20 : 40;
    var w = size <= 20 ? 28 : 48;
    var hh = size <= 20 ? 21 : 36;
    var wrapStyle =
      "display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:" +
      w +
      "px;height:" +
      hh +
      "px;padding:0;margin:0;background:#ffffff !important;border:0 !important;outline:0 !important;box-shadow:none !important;overflow:hidden;border-radius:3px;vertical-align:middle;";
    var imgStyle =
      "display:block;width:100%;height:100%;object-fit:cover;object-position:center;background:#ffffff !important;border:0 !important;outline:0 !important;box-shadow:none !important;border-radius:0;";
    return (
      '<span class="p26-flag" style="' +
      wrapStyle +
      '"><img class="p26-flag-img" src="https://flagcdn.com/h' +
      h +
      "/" +
      code +
      '.png" alt="' +
      FZ.escapeHtml(teamName || teamId || "") +
      ' flag" width="' +
      w +
      '" height="' +
      hh +
      '" loading="lazy" draggable="false" style="' +
      imgStyle +
      '" onerror="this.onerror=null;this.src=\'https://flagcdn.com/h' +
      h +
      "/un.png'\" /></span>"
    );
  }

  function getFlagImgSmall(teamId, teamName) {
    return getFlagImg(teamId, teamName, 20);
  }

  function getFlagImgLarge(teamId, teamName) {
    return getFlagImg(teamId, teamName, 40);
  }

  // ─── RIVALRIES ─────────────────────────────────────────
  var RIVALRIES = [
    ["argentina", "brazil"],
    ["england", "germany"],
    ["spain", "portugal"],
    ["netherlands", "germany"],
    ["france", "belgium"],
    ["united-states", "mexico"],
    ["italy", "spain"],
    ["colombia", "ecuador"],
  ];

  // ─── DOM ELEMENTS ──────────────────────────────────────
  var el = {};
  function cacheElements() {
    el.setup = document.getElementById("fz-sim-setup");
    el.modeGrid = document.getElementById("fz-sim-mode-grid");
    el.teamSelection = document.getElementById("fz-team-selection");
    el.tournamentSelection = document.getElementById("fz-tournament-selection");
    el.homeSelect = document.getElementById("fz-home-team");
    el.awaySelect = document.getElementById("fz-away-team");
    el.homeInfo = document.getElementById("fz-home-info");
    el.awayInfo = document.getElementById("fz-away-info");
    el.tournamentSelect = document.getElementById("fz-tournament-team");
    el.tournamentInfo = document.getElementById("fz-tournament-info");
    el.predictHome = document.getElementById("fz-predict-home");
    el.predictAway = document.getElementById("fz-predict-away");
    el.randomBtn = document.getElementById("fz-random-match");
    el.rivalryBtn = document.getElementById("fz-rivalry");
    el.startBtn = document.getElementById("fz-sim-start");
    el.simOptions = document.getElementById("fz-sim-options");
    el.simAll = document.getElementById("fz-sim-all");
    el.game = document.getElementById("fz-sim-game");
    el.scoreboard = document.getElementById("fz-scoreboard");
    el.sbHomeFlag = document.getElementById("fz-sb-home-flag");
    el.sbHomeName = document.getElementById("fz-sb-home-name");
    el.sbHomeScore = document.getElementById("fz-sb-home-score");
    el.sbAwayFlag = document.getElementById("fz-sb-away-flag");
    el.sbAwayName = document.getElementById("fz-sb-away-name");
    el.sbAwayScore = document.getElementById("fz-sb-away-score");
    el.sbClock = document.getElementById("fz-sb-clock");
    el.commentaryFeed = document.getElementById("fz-commentary-feed");
    el.keyEvents = document.getElementById("fz-key-events");
    el.matchStats = document.getElementById("fz-match-stats");
    el.tournament = document.getElementById("fz-tournament");
    el.tournamentBracket = document.getElementById("fz-tournament-bracket");
    el.result = document.getElementById("fz-sim-result");
    el.finalScore = document.getElementById("fz-sim-final-score");
    el.winner = document.getElementById("fz-sim-winner");
    el.xpBreakdown = document.getElementById("fz-sim-xp-breakdown");
    el.simAgain = document.getElementById("fz-sim-again");
    el.detailTournament = document.getElementById("fz-detail-tournament");
    el.detailGroups = document.getElementById("fz-detail-groups");
    el.detailBracket = document.getElementById("fz-detail-bracket");
    el.detailStats = document.getElementById("fz-detail-stats");
    // Result card modal
    el.resultModal = document.getElementById("fz-result-modal");
    el.viewAllResults = document.getElementById("fz-view-all-results");
    el.backToSetup = document.getElementById("fz-back-to-setup");
    el.resultModalContent = document.getElementById("fz-result-modal-content");
    el.resultModalClose = document.getElementById("fz-result-modal-close");
    el.resultModalBackdrop = document.getElementById(
      "fz-result-modal-backdrop",
    );
    el.subnavScore = document.querySelector(".fz-subnav-score");
    el.subnavLevel = document.querySelector(".fz-subnav-level");
    el.tournamentSummary = document.getElementById("fz-sim-tournament-summary");
    el.seeFullResult = document.getElementById("fz-see-full-result");
  }

  // Holds the computed full-tournament outcome while the player is still
  // browsing the groups/bracket/stats detail view — showFullTournamentResult
  // only runs once they explicitly click "See My Result".
  var pendingFullTournamentResult = null;
  var p26LastFixtures = [];

  function revealFullTournamentResult() {
    if (!pendingFullTournamentResult) return;
    if (el.detailTournament) el.detailTournament.classList.remove("active");
    var d = pendingFullTournamentResult;
    pendingFullTournamentResult = null;
    showFullTournamentResult(
      d.userTeam,
      d.userResult,
      d.tournamentStats,
      d.champion,
    );
  }

  // ─── SCROLL POSITIONING ─────────────────────────────────
  // FZ.scrollToElement ignores its offset argument and uses
  // scrollIntoView({ block: 'start' }), which parks the target under the
  // sticky main nav + Fan Zone subnav — the player then has to scroll up to
  // see the result. Scroll manually instead, clearing the measured sticky
  // height plus a small margin. (Same fix as scripts/trivia.js.)
  function scrollWithOffset(target, extraMargin) {
    if (!target) return;
    var stickyHeight = 0;
    var nav = document.querySelector(".nav");
    var subnav = document.querySelector(".fz-subnav");
    if (nav) stickyHeight += nav.offsetHeight;
    if (subnav) stickyHeight += subnav.offsetHeight;
    var top =
      target.getBoundingClientRect().top +
      window.pageYOffset -
      stickyHeight -
      (extraMargin || 16);
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }

  // ─── SUBNAV REFRESH ─────────────────────────────────────
  // Simulator scores are stored per-mode (simulator_quick, simulator_detailed,
  // simulator_tournament, simulator_full-tournament) via FZ.recordGameScore,
  // so FZ.renderSubNav("simulator") alone would never find a match — it looks
  // up the plain "simulator" key. Compute the best across all simulator_*
  // modes ourselves and refresh the level badge at the same time.
  function refreshSubnav() {
    if (FZ.renderSubNav) FZ.renderSubNav("simulator");
    if (!el.subnavScore) return;
    var best = 0;
    var scores = FZ.getAllGameScores ? FZ.getAllGameScores() : {};
    Object.keys(scores).forEach(function (k) {
      if (k === "simulator" || k.indexOf("simulator_") === 0) {
        best = Math.max(best, scores[k].high || 0);
      }
    });
    if (best > 0) {
      el.subnavScore.textContent = "Best: " + best;
      el.subnavScore.classList.add("visible");
    } else {
      el.subnavScore.textContent = "";
      el.subnavScore.classList.remove("visible");
    }
  }

  // ─── DATA LOADING ──────────────────────────────────────
  async function loadData() {
    // Load both files in parallel
    var promises = [FZ.loadData("../data/fanzone_simulator.json")];
    if (typeof FZ.loadData === "function") {
      // Also load stats — use fetch directly since FZ.loadData may not support multiple files
      try {
        // Stats: ONLY fanzone_stats.json. No second stats file.
        var statsPromise = fetch("../data/fanzone_stats.json")
          .then(function (r) {
            if (!r.ok) throw new Error("fanzone_stats.json not found");
            return r.json();
          })
          .catch(function (e) {
            console.error("[Simulator] Could not load fanzone_stats.json", e);
            return null;
          });
        promises.push(statsPromise);
        // Also load players.json for age data (Young Player award)
        var playersFullPromise = fetch("../data/players.json")
          .then(function (r) {
            return r.json();
          })
          .catch(function () {
            return null;
          });
        promises.push(playersFullPromise);
        // Also load nation_archive_merged.json for FIFA rank, squad value, and flag colors
        var nationArchivePromise = fetch("../data/nation_archive_merged.json")
          .then(function (r) {
            return r.json();
          })
          .catch(function () {
            return null;
          });
        promises.push(nationArchivePromise);
      } catch (e) {
        console.warn(
          "[Simulator] Could not load fanzone_stats.json, falling back to generic names",
        );
        promises.push(Promise.resolve(null));
      }
    } else {
      promises.push(Promise.resolve(null));
    }

    var results = await Promise.all(promises);
    simData = results[0];
    statsData = results[1];
    // results[2] = players.json data for age lookup (Young Player award)
    if (results[2]) {
      allPlayersData = results[2];
      console.log("[Simulator] players.json loaded for age data");
    }
    // results[3] applied AFTER teams = simData.teams below. Old code
    // merged here when teams was still [], so fifa_rank never landed.
    var archiveData = results[3] || null;

    if (!simData || !simData.teams) {
      console.error("[Simulator] Failed to load simulator data");
      return false;
    }
    teams = simData.teams;
    if (archiveData && archiveData.teams) {
      var archiveMap = {};
      archiveData.teams.forEach(function (t) {
        archiveMap[t.team_name] = t;
      });
      teams.forEach(function (t) {
        var archive = archiveMap[t.team_name];
        if (archive) {
          t.fifa_rank = archive.fifa_rank;
          t.squad_value = archive.squad_value_total_eur;
          t.titles = archive.titles || 0;
        }
      });
      console.log(
        "[Simulator] nation_archive_merged.json loaded for team metadata",
      );
    }
    p26ApplySquadRatings();
    p26InjectFix();
    // Build player database from stats
    if (statsData && statsData.players) {
      statsData.players.forEach(function (p) {
        var nation = p.nation;
        if (!playerDB[nation]) playerDB[nation] = [];
        playerDB[nation].push(p);
      });

      // Build team_id → nation mapping (handle mismatches)
      teams.forEach(function (t) {
        teamIdToNation[t.team_id] = normalizeNationName(t.team_name);
        teamIdToSlug[t.team_id] = NATION_SLUG_MAP[t.team_name] || null;
      });

      console.log(
        "[Simulator] Stats loaded: " +
          statsData.players.length +
          " players across " +
          Object.keys(playerDB).length +
          " nations",
      );
    }

    // Merge players.json (allPlayersData) into playerDB so p26BaseRating()
    // can see tournament_2026 / form_score / market_value_eur IF that file
    // has them. Previously players.json was fetched only for age lookup and
    // never merged, so those fields were always undefined on playerDB
    // players and p26BaseRating() always fell through to its 6.0 default.
    // Match by normalised name, since the two files use different id systems.
    try {
      if (allPlayersData && allPlayersData.players) {
        var flatPlayers = [];
        (allPlayersData.players || []).forEach(function (group) {
          if (Array.isArray(group)) flatPlayers = flatPlayers.concat(group);
          else if (group && group.name) flatPlayers.push(group);
        });
        var byName = {};
        flatPlayers.forEach(function (fp) {
          if (!fp || !fp.name) return;
          var key = String(fp.name)
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();
          if (!byName[key]) byName[key] = fp;
        });
        Object.keys(playerDB).forEach(function (nation) {
          playerDB[nation].forEach(function (p) {
            if (!p || !p.name) return;
            var key = String(p.name)
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .trim();
            var fp = byName[key];
            if (!fp) return;
            if (fp.tournament_2026 && !p.tournament_2026)
              p.tournament_2026 = fp.tournament_2026;
            if (
              typeof fp.form_score === "number" &&
              typeof p.form_score !== "number"
            )
              p.form_score = fp.form_score;
            if (fp.market_value_eur && !p.market_value_eur)
              p.market_value_eur = fp.market_value_eur;
            if (fp.age && !p.age) p.age = fp.age;
          });
        });
      }
    } catch (e) {
      console.warn("[Simulator] players.json merge skipped", e);
    }

    populateTeamDropdowns();
    return true;
  }

  // Normalize nation name to match fanzone_stats.json naming
  function normalizeNationName(teamName) {
    var map = {
      "Congo Dr": "Congo DR",
      Curaçao: "Curaçao",
      "Cape Verde Islands": "Cape Verde",
      "Bosnia-Herzegovina": "Bosnia and Herzegovina",
      "Ivory Coast": "Côte d'Ivoire",
      "South Korea": "South Korea",
      "United States": "United States",
      "Saudi Arabia": "Saudi Arabia",
      "South Africa": "South Africa",
      "New Zealand": "New Zealand",
    };
    return map[teamName] || teamName;
  }

  // Get players for a team from the stats database
  function getTeamPlayers(team) {
    var nation = teamIdToNation[team.team_id] || team.team_name;
    var squad = playerDB[nation] || [];
    // Do NOT stamp a rating onto players here. The old code did
    // `if (!p.stats.rating) p.stats.rating = p26BaseRating(p)`, which
    // turned "no qualifier sample" (0 apps) into a fake 6.0-ish rating
    // and then every renderer displayed that fake number as if it
    // were real. stats.rating stays exactly what the file says;
    // missing stays missing and displays as "—". The sim engine
    // already falls back to 6.5 internally where it needs a number
    // (see simulateMatch), and p26BaseRating() is only for sim use.
    for (var i = 0; i < squad.length; i++) {
      var p = squad[i];
      if (!p.stats) p.stats = {};
    }
    return squad;
  }

  // ─── POPULATE TEAM DROPDOWNS ────────────────────────────
  function populateTeamDropdowns() {
    var sorted = teams.slice().sort(function (a, b) {
      return a.team_name.localeCompare(b.team_name);
    });
    [el.homeSelect, el.awaySelect, el.tournamentSelect].forEach(
      function (select) {
        if (!select) return;
        select.innerHTML = "";
        sorted.forEach(function (t) {
          var opt = document.createElement("option");
          opt.value = t.team_id;
          opt.textContent = t.team_name;
          select.appendChild(opt);
        });
      },
    );
    if (el.homeSelect && el.awaySelect) {
      el.homeSelect.value = sorted[0].team_id;
      el.awaySelect.value = sorted[1] ? sorted[1].team_id : sorted[0].team_id;
      updateTeamInfo(el.homeSelect, el.homeInfo);
      updateTeamInfo(el.awaySelect, el.awayInfo);
    }
    if (el.tournamentSelect) {
      el.tournamentSelect.value = sorted[0].team_id;
      updateTeamInfo(el.tournamentSelect, el.tournamentInfo);
    }
  }

  function updateTeamInfo(select, infoEl) {
    if (!select || !infoEl) return;
    var team = teams.find(function (t) {
      return t.team_id === select.value;
    });
    if (!team) return;
    var players = getTeamPlayers(team);
    var squadSize = players.length > 0 ? players.length + " players" : "";

    // Get nation flag colors for personalized styling
    var colors = NATION_COLORS[team.team_name] || ["#2bcf9c", "#1a2540"];
    var primary = colors[0];
    var secondary = colors[1];

    // Find star players (top 5 by rating for richer display)
    var starPlayers = [];
    if (players.length > 0) {
      // Sort by REAL match rating only. Missing samples sort last
      // (key -1), never as 6.0, so a 0-app bench player can no longer
      // outrank a starter, and a fake 6.0 never appears in the list.
      var top5 = players
        .slice()
        .sort(function (a, b) {
          var ra = p26HasMatchRating(a) ? a.stats.rating : -1;
          var rb = p26HasMatchRating(b) ? b.stats.rating : -1;
          return rb - ra;
        })
        .slice(0, 5);
      starPlayers = top5.map(function (p) {
        var pos = p.position || "";
        var posIcon =
          pos === "GK"
            ? "🧥"
            : pos === "DEF"
              ? "🛡"
              : pos === "MID"
                ? "⚚"
                : "⚽";
        var rating = p26HasMatchRating(p) ? p.stats.rating.toFixed(1) : "—";
        return {
          icon: posIcon,
          // Display name (FIFA short name), lookup still by full name.
          name: playerLinkHTMLForPlayer(p, team.team_id),
          rating: rating,
          position: pos,
        };
      });
    }

    // Official FIFA 2026 pot from the draw table above. Never derive
    // it from OVR: Algeria (OVR 73) is Pot 3, and hosts /
    // playoff winners break any OVR rule (see P26_OFFICIAL_POTS).
    var pot = p26OfficialPot(team.team_name);
    var potColor =
      pot === "Pot 1"
        ? "#FFD700"
        : pot === "Pot 2"
          ? "#C0C0C0"
          : pot === "Pot 3"
            ? "#CD7F32"
            : "#8a9bb8";

    // Get FIFA rank and squad value from archive data if available
    var fifaRank = team.fifa_rank || "—";
    var squadValue = team.squad_value || 0;
    var valStr =
      squadValue > 0 ? "€" + (squadValue / 1e6).toFixed(0) + "M" : "—";

    // Build nation link
    var nationLink = getNationLink(team.team_name, team.team_id);

    // Build rating bars with nation-colored fills
    var ratingBars = [
      { label: "OVR", val: team.rating.overall, max: 95 },
      { label: "ATT", val: team.rating.attack, max: 95 },
      { label: "MID", val: team.rating.midfield, max: 95 },
      { label: "DEF", val: team.rating.defense, max: 95 },
      { label: "GK", val: team.rating.goalkeeping, max: 95 },
    ];

    var barsHtml = ratingBars
      .map(function (r) {
        var pct = Math.min(100, (r.val / r.max) * 100);
        return (
          '<div class="fz-ti-bar-row">' +
          '<span class="fz-ti-bar-label">' +
          r.label +
          "</span>" +
          '<div class="fz-ti-bar-track">' +
          '<div class="fz-ti-bar-fill" style="width:' +
          pct +
          "%;background:" +
          primary +
          '"></div>' +
          "</div>" +
          '<span class="fz-ti-bar-val">' +
          r.val +
          "</span>" +
          "</div>"
        );
      })
      .join("");

    // Build star players list
    var starsHtml =
      starPlayers.length > 0
        ? '<div class="fz-ti-stars">' +
          starPlayers
            .map(function (p) {
              return (
                '<div class="fz-ti-star-row">' +
                '<span class="fz-ti-star-icon">' +
                p.icon +
                "</span>" +
                '<span class="fz-ti-star-name" style="color:#ffffff;">' +
                p.name +
                "</span>" +
                '<span class="fz-ti-star-rating" style="color:' +
                readablePrimary +
                '">' +
                p.rating +
                "</span>" +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        : "";

    // Build the full personalized card. No .fz-ti-flag wrapper — the
    // flag already carries its own single p26-flag wrapper.
    p26InjectFix();
    if (infoEl && infoEl.setAttribute) infoEl.setAttribute("data-sim-v", "4.4");
    var readablePrimary = p26ReadableColor(primary);
    infoEl.innerHTML =
      '<div class="fz-ti-card" style="--ti-primary:' +
      primary +
      ";--ti-secondary:" +
      secondary +
      ';position:relative;isolation:isolate;border-radius:10px;overflow:hidden;border:1px solid #2a3a5c !important;background:#131e36;box-shadow:0 4px 16px rgba(0,0,0,0.3);">' +
      '<div class="fz-ti-header" style="background:' +
      primary +
      ' !important;display:flex;align-items:center;justify-content:space-between;padding:10px 14px;gap:8px;flex-wrap:wrap;">' +
      '<div class="fz-ti-header-left" style="display:flex;align-items:center;gap:8px;min-width:0;">' +
      getFlagImgSmall(team.team_id, team.team_name) +
      '<span class="fz-ti-name" style="font-weight:700;font-size:15px;color:#ffffff;">' +
      nationLink +
      "</span>" +
      "</div>" +
      '<div class="fz-ti-header-right">' +
      '<span class="fz-ti-pot" style="background:' +
      secondary +
      ";color:" +
      primary +
      '">' +
      pot +
      "</span>" +
      '<span class="fz-ti-ovr-big" style="color:' +
      secondary +
      '">' +
      team.rating.overall +
      "</span>" +
      "</div>" +
      "</div>" +
      '<div class="fz-ti-body">' +
      '<div class="fz-ti-meta">' +
      (fifaRank !== "—"
        ? '<span class="fz-ti-meta-item">FIFA Rank: <strong style="color:' +
          primary +
          '">' +
          fifaRank +
          "</strong></span>"
        : "") +
      (squadValue > 0
        ? '<span class="fz-ti-meta-item">Squad Value: <strong style="color:' +
          primary +
          '">' +
          valStr +
          "</strong></span>"
        : "") +
      (squadSize
        ? '<span class="fz-ti-meta-item">Squad: <strong>' +
          squadSize +
          "</strong></span>"
        : "") +
      "</div>" +
      '<div class="fz-ti-bars">' +
      barsHtml +
      "</div>" +
      starsHtml +
      "</div>" +
      "</div>";
  }

  // ─── MODE SELECTION ────────────────────────────────────
  function initInstantToggle() {
    var box = document.getElementById("fz-sim-instant");
    if (!box) return;
    try {
      box.checked = FZ.Store.get("p26_instant_playback", false) === true;
    } catch (e) {}
    instantPlayback = !!box.checked;
    box.addEventListener("change", function () {
      instantPlayback = !!box.checked;
      try {
        FZ.Store.set("p26_instant_playback", instantPlayback);
      } catch (e) {}
    });
  }

  function initModeSelection() {
    el.modeGrid.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      selectedMode = btn.dataset.mode;
      el.modeGrid.querySelectorAll(".fz-sim-mode-btn").forEach(function (b) {
        b.classList.toggle("selected", b === btn);
      });
      if (selectedMode === "full-tournament") {
        el.teamSelection.style.display = "none";
        el.tournamentSelection.style.display = "block";
        el.startBtn.textContent = "Simulate All 104 Matches";
      } else {
        el.teamSelection.style.display = "block";
        el.tournamentSelection.style.display = "none";
        el.startBtn.textContent = "Simulate Match";
      }
    });
  }

  // ─── PREDICTION ────────────────────────────────────────
  function initPrediction() {
    el.predictHome.addEventListener("click", function () {
      if (predictedWinner === "home") {
        predictedWinner = null;
        el.predictHome.classList.remove("selected");
      } else {
        predictedWinner = "home";
        el.predictHome.classList.add("selected");
        el.predictAway.classList.remove("selected");
      }
    });
    el.predictAway.addEventListener("click", function () {
      if (predictedWinner === "away") {
        predictedWinner = null;
        el.predictAway.classList.remove("selected");
      } else {
        predictedWinner = "away";
        el.predictAway.classList.add("selected");
        el.predictHome.classList.remove("selected");
      }
    });
  }

  // ─── RANDOM / RIVALRY ──────────────────────────────────
  function initQuickButtons() {
    el.randomBtn.addEventListener("click", function () {
      var t1 = teams[Math.floor(Math.random() * teams.length)];
      var t2;
      do {
        t2 = teams[Math.floor(Math.random() * teams.length)];
      } while (t2.team_id === t1.team_id);
      el.homeSelect.value = t1.team_id;
      el.awaySelect.value = t2.team_id;
      updateTeamInfo(el.homeSelect, el.homeInfo);
      updateTeamInfo(el.awaySelect, el.awayInfo);
    });
    el.rivalryBtn.addEventListener("click", function () {
      var rivalry = RIVALRIES[Math.floor(Math.random() * RIVALRIES.length)];
      el.homeSelect.value = rivalry[0];
      el.awaySelect.value = rivalry[1];
      updateTeamInfo(el.homeSelect, el.homeInfo);
      updateTeamInfo(el.awaySelect, el.awayInfo);
    });
  }

  // ─── SIMULATION ALGORITHM v4 (Realistic) ───────────────────
  // Multi-factor model: ratings, form, tactical styles, GK quality,
  // player-level influence, red card impact, and fatigue for extra time.
  // ──────────────────────────────────────────────────────────
  function simulateMatch(homeTeam, awayTeam, isKnockout) {
    var r = homeTeam.rating;
    var a = awayTeam.rating;

    // ── 1. Base attacking strength vs defensive solidity ──
    // Attack power = how well the team creates chances
    // Defense power = how well they prevent them
    var homeAttackStrength = (r.attack * 0.6 + r.midfield * 0.4) / 100;
    var awayAttackStrength = (a.attack * 0.6 + a.midfield * 0.4) / 100;
    var homeDefenseStrength = (r.defense * 0.6 + r.goalkeeping * 0.4) / 100;
    var awayDefenseStrength = (a.defense * 0.6 + a.goalkeeping * 0.4) / 100;

    // ── 2. Tactical style interactions ──
    // Teams have styles in the JSON (attacking, defensive, balanced, etc.)
    // Different styles create different match dynamics
    var homeStyle = homeTeam.style || "balanced";
    var awayStyle = awayTeam.style || "balanced";

    // Attacking teams score more but concede more
    var styleAttackMod = {
      attacking: 1.2,
      defensive: 0.7,
      balanced: 1.0,
      counter: 0.9,
      possession: 1.05,
    };
    var styleDefenseMod = {
      attacking: 0.85,
      defensive: 1.2,
      balanced: 1.0,
      counter: 1.1,
      possession: 1.05,
    };

    var homeStyleAtk = styleAttackMod[homeStyle] || 1.0;
    var homeStyleDef = styleDefenseMod[homeStyle] || 1.0;
    var awayStyleAtk = styleAttackMod[awayStyle] || 1.0;
    var awayStyleDef = styleDefenseMod[awayStyle] || 1.0;

    // Counter-attacking teams do better against attacking teams
    if (homeStyle === "counter" && awayStyle === "attacking")
      homeStyleAtk *= 1.15;
    if (awayStyle === "counter" && homeStyle === "attacking")
      awayStyleAtk *= 1.15;

    // ── 3. Form factor ──
    // Teams in good form (from the JSON) get a boost
    var homeForm = homeTeam.form || "mixed";
    var awayForm = awayTeam.form || "mixed";
    var formMod = {
      "W-W-W": 1.15,
      "W-W-D": 1.1,
      "W-D-W": 1.08,
      "D-W-W": 1.05,
      mixed: 1.0,
      "L-D-L": 0.92,
      "L-L-D": 0.88,
      "L-L-L": 0.82,
      "D-L-L": 0.85,
      "W-L-W": 1.0,
    };
    var homeFormMod = formMod[homeForm] || 1.0;
    var awayFormMod = formMod[awayForm] || 1.0;

    // ── 4. Player-level influence ──
    // Top performers boost xG — check if real player data is available
    var homePlayerBoost = 0;
    var awayPlayerBoost = 0;
    var homePlayers = getTeamPlayers(homeTeam);
    var awayPlayers = getTeamPlayers(awayTeam);

    if (homePlayers.length > 0) {
      // Average rating of top 5 outfield players
      var topHome = homePlayers
        .filter(function (p) {
          return p.position !== "GK";
        })
        .sort(function (x, y) {
          return p26BaseRating(y) - p26BaseRating(x);
        })
        .slice(0, 5);
      if (topHome.length > 0) {
        var avgRating =
          topHome.reduce(function (sum, p) {
            return sum + (p.stats.rating || 6.5);
          }, 0) / topHome.length;
        homePlayerBoost = (avgRating - 6.5) * 0.08; // ±0.2 max swing
      }
    }
    if (awayPlayers.length > 0) {
      var topAway = awayPlayers
        .filter(function (p) {
          return p.position !== "GK";
        })
        .sort(function (x, y) {
          return p26BaseRating(y) - p26BaseRating(x);
        })
        .slice(0, 5);
      if (topAway.length > 0) {
        var avgRating =
          topAway.reduce(function (sum, p) {
            return sum + (p.stats.rating || 6.5);
          }, 0) / topAway.length;
        awayPlayerBoost = (avgRating - 6.5) * 0.08;
      }
    }

    // ── 5. Home advantage ──
    // Reduced in knockouts (often neutral venues)
    var homeAdvantage = isKnockout ? 0.1 : 0.25;

    // ── 6. Expected Goals calculation ──
    // xG = (attack strength × style modifier × form) / (opponent defense × their style defense modifier)
    // Clamped to realistic range [0.15, 4.0]
    //
    // ═══════════════════════════════════════════════════════════════
    //  OVR-DRIVEN MATCH ENGINE — v4  (all 4 modes use this same function)
    // ═══════════════════════════════════════════════════════════════
    //  The previous engine used a modest ratio multiplier (0.45 scaling) that
    //  produced upsets far too often — Cape Verde could beat Brazil 3-2 in a
    //  knockout. The new engine applies FOUR reinforcing layers so a team's
    //  OVR rating (which now reflects FIFA rank + transfer value + WC titles)
    //  translates into match results much more reliably:
    //
    //  (A) AGGRESSIVE RATIO MULTIPLIER (0.85, was 0.45)
    //      A 15-point gap now produces ~31% xG swing (was ~18%). Brazil (87) vs
    //      Cape Verde (55) → ratio 1.58 → multiplier 1.49 — Brazil's xG is 49%
    //      higher before any other bonus.
    //
    //  (B) WIDER RATING-GAP THRESHOLD (≥2, was ≥3)
    //      Even a 2-point OVR gap triggers the ratio multiplier.
    //
    //  (C) EXPONENTIAL KNOCKOUT DOMINANCE (base 0.06, exponent 1.3, was 0.03/1.15)
    //      Knockouts amplify the gap harder. A 10-point gap adds +0.19 xG (was
    //      +0.06). A 20-point gap adds +0.53 xG. A 30-point gap adds +1.02.
    //      This makes deep knockout runs by minnows extremely rare.
    //
    //  (D) TIGHTER RANDOMNESS (±3% knockouts, ±8% groups, was ±5%/±12%)
    //      Less dice-rolling means the stronger team's mathematical edge survives
    //      the Poisson conversion more often. Groups still allow some upsets
    //      (that's football), but knockouts are now near-deterministic for gaps >15.
    //
    //  (E) GROUP-STAGE LINEAR BONUS (threshold ≥4, was ≥8)
    //      A 5-point gap already adds +0.02 xG to the stronger side. Previously
    //      needed 8+ points before any bonus applied at all.
    // ═══════════════════════════════════════════════════════════════

    var ratingGap = Math.abs(r.overall - a.overall);
    var homeStronger = r.overall >= a.overall;

    // (A) Aggressive rating ratio multiplier — the core driver
    var strongerRating = Math.max(r.overall, a.overall);
    var weakerRating = Math.min(r.overall, a.overall);
    var ratingRatio = strongerRating / weakerRating;
    var ratioMultiplier = 1 + (ratingRatio - 1) * 0.85; // was 0.45

    // (D) Tighter randomness
    var randomnessRange = isKnockout ? 0.06 : 0.16; // ±3% knockouts, ±8% groups
    var randomnessBase = isKnockout ? 0.97 : 0.92;
    var randomFactor1 = randomnessBase + Math.random() * randomnessRange;
    var randomFactor2 = randomnessBase + Math.random() * randomnessRange;

    var xGHome =
      ((homeAttackStrength * homeStyleAtk * homeFormMod) /
        (awayDefenseStrength * awayStyleDef)) *
        randomFactor1 +
      homeAdvantage +
      homePlayerBoost;
    var xGAway =
      ((awayAttackStrength * awayStyleAtk * awayFormMod) /
        (homeDefenseStrength * homeStyleDef)) *
        randomFactor2 +
      awayPlayerBoost;

    // (A)+(B) Apply ratio multiplier on any gap ≥ 2 (was ≥ 3)
    if (ratingGap >= 2) {
      if (homeStronger) {
        xGHome *= ratioMultiplier;
        xGAway /= ratioMultiplier;
      } else {
        xGAway *= ratioMultiplier;
        xGHome /= ratioMultiplier;
      }
    }

    // (C) Exponential knockout dominance — much stronger than before
    if (isKnockout && ratingGap >= 3) {
      var knockoutBonus = Math.pow((ratingGap - 2) * 0.06, 1.3);
      if (homeStronger) xGHome += knockoutBonus;
      else xGAway += knockoutBonus;
    }
    // (E) Group-stage linear bonus — lower threshold, applies earlier
    if (!isKnockout && ratingGap >= 4) {
      var groupBonus = (ratingGap - 3) * 0.018;
      if (homeStronger) xGHome += groupBonus;
      else xGAway += groupBonus;
    }

    // Clamp to realistic xG values
    xGHome = Math.max(0.15, Math.min(4.0, xGHome));
    xGAway = Math.max(0.1, Math.min(4.0, xGAway));

    // ── 7. Convert xG to goals (Poisson) ──
    var homeGoals = poissonRandom(xGHome);
    var awayGoals = poissonRandom(xGAway);

    // Cap at 7 goals per team (extremely rare in real football)
    homeGoals = Math.min(homeGoals, 7);
    awayGoals = Math.min(awayGoals, 7);

    // ── 8. Generate events & stats ──
    var events = generateEvents(homeTeam, awayTeam, homeGoals, awayGoals);
    var stats = generateStats(
      homeTeam,
      awayTeam,
      homeGoals,
      awayGoals,
      xGHome,
      xGAway,
    );

    var matchResult = {
      homeTeam: homeTeam,
      awayTeam: awayTeam,
      homeGoals: homeGoals,
      awayGoals: awayGoals,
      xG: {
        home: parseFloat(xGHome.toFixed(2)),
        away: parseFloat(xGAway.toFixed(2)),
      },
      events: events,
      stats: stats,
      extraTime: false,
      penalties: null,
    };

    p26ApplyRatings(matchResult);

    // ── 9. Knockout draws → extra time + penalties ──
    if (isKnockout && homeGoals === awayGoals) {
      matchResult = simulateExtraTime(matchResult);
      // Ratings must be recomputed AFTER extra time + shootout, or ET
      // goals and penalty kicks never reach result.ratings.
      p26ApplyRatings(matchResult);
    }

    return matchResult;
  }

  // ─── EXTRA TIME (fatigue-aware: fewer goals, defenders tire) ──
  function simulateExtraTime(matchResult) {
    matchResult.extraTime = true;
    var r = matchResult.homeTeam.rating;
    var a = matchResult.awayTeam.rating;

    // Fatigue reduces attacking output by ~40%
    // Teams that already scored are slightly more defensive (protect the lead)
    var fatigueFactor = 0.6;
    var homeAttackStrength = (r.attack * 0.6 + r.midfield * 0.4) / 100;
    var awayAttackStrength = (a.attack * 0.6 + a.midfield * 0.4) / 100;
    var homeDefenseStrength = (r.defense * 0.6 + r.goalkeeping * 0.4) / 100;
    var awayDefenseStrength = (a.defense * 0.6 + a.goalkeeping * 0.4) / 100;

    var etXGHome =
      ((homeAttackStrength * fatigueFactor) / awayDefenseStrength) *
      (0.8 + Math.random() * 0.4);
    var etXGAway =
      ((awayAttackStrength * fatigueFactor) / homeDefenseStrength) *
      (0.8 + Math.random() * 0.4);

    // Rating gap bonus in extra time — scaled to match v4 engine aggressiveness
    var etRatingGap = Math.abs(r.overall - a.overall);
    if (etRatingGap >= 3) {
      var etBonus = Math.pow((etRatingGap - 2) * 0.04, 1.2);
      if (r.overall > a.overall) etXGHome += etBonus;
      else etXGAway += etBonus;
    }

    etXGHome = Math.max(0.05, Math.min(2.0, etXGHome));
    etXGAway = Math.max(0.05, Math.min(2.0, etXGAway));

    var etHomeGoals = poissonRandom(etXGHome);
    var etAwayGoals = poissonRandom(etXGAway);

    matchResult.homeGoalsET = etHomeGoals;
    matchResult.awayGoalsET = etAwayGoals;
    matchResult.homeGoals += etHomeGoals;
    matchResult.awayGoals += etAwayGoals;

    var etEvents = generateEvents(
      matchResult.homeTeam,
      matchResult.awayTeam,
      etHomeGoals,
      etAwayGoals,
      91,
    );
    etEvents.forEach(function (ev) {
      ev.extraTime = true;
    });
    matchResult.events = matchResult.events.concat(etEvents);

    if (matchResult.homeGoals === matchResult.awayGoals) {
      matchResult = simulatePenalties(matchResult);
    }

    return matchResult;
  }

  // ─── PENALTIES (uses real GK stats if available) ───────
  // Rebuilt: every kick is now recorded — who took it, who was in goal,
  // whether it was scored, missed, or saved. Previously only the totals
  // (home/away/homeTaken/awayTaken) were stored, so the Starting XI
  // could never show who missed a pen or who saved one.
  function simulatePenalties(matchResult) {
    var homeGK = getTeamGK(matchResult.homeTeam);
    var awayGK = getTeamGK(matchResult.awayTeam);
    var homeGKSavePct = matchResult.homeTeam.rating.goalkeeping / 100;
    var awayGKSavePct = matchResult.awayTeam.rating.goalkeeping / 100;
    if (homeGK && homeGK.gk_stats && homeGK.gk_stats.save_pct > 0) {
      homeGKSavePct = homeGK.gk_stats.save_pct / 100;
    }
    if (awayGK && awayGK.gk_stats && awayGK.gk_stats.save_pct > 0) {
      awayGKSavePct = awayGK.gk_stats.save_pct / 100;
    }
    var homeTakers =
      getPenaltyTakers(matchResult.homeTeam) ||
      p26TopXI(matchResult.homeTeam).filter(function (p) {
        return p.position !== "GK";
      });
    var awayTakers =
      getPenaltyTakers(matchResult.awayTeam) ||
      p26TopXI(matchResult.awayTeam).filter(function (p) {
        return p.position !== "GK";
      });
    if (!homeTakers.length) homeTakers = p26TopXI(matchResult.homeTeam);
    if (!awayTakers.length) awayTakers = p26TopXI(matchResult.awayTeam);
    var kicks = [];
    var homePenTaken = 0,
      homePenScored = 0;
    var awayPenTaken = 0,
      awayPenScored = 0;
    function takeKick(
      team,
      takers,
      kickIndex,
      keeper,
      keeperSavePct,
      keeperTeam,
    ) {
      var taker = takers[kickIndex % takers.length] || takers[0];
      var scored = Math.random() < 0.75 - keeperSavePct * 0.15;
      var saved = false;
      if (!scored) saved = Math.random() < keeperSavePct;
      kicks.push({
        minute: 120,
        type: "penalty",
        team: team,
        team_id: team.team_id,
        taker: taker ? taker.name : "Unknown",
        keeper: keeper ? keeper.name : null,
        keeperTeamId: keeperTeam ? keeperTeam.team_id : null,
        scored: scored,
        saved: saved,
      });
      return scored;
    }
    for (var i = 0; i < 5; i++) {
      homePenTaken++;
      if (
        takeKick(
          matchResult.homeTeam,
          homeTakers,
          homePenTaken - 1,
          awayGK,
          awayGKSavePct,
          matchResult.awayTeam,
        )
      )
        homePenScored++;
      awayPenTaken++;
      if (
        takeKick(
          matchResult.awayTeam,
          awayTakers,
          awayPenTaken - 1,
          homeGK,
          homeGKSavePct,
          matchResult.homeTeam,
        )
      )
        awayPenScored++;
      var homeRemaining = 5 - homePenTaken;
      var awayRemaining = 5 - awayPenTaken;
      if (homePenScored > awayPenScored + awayRemaining) break;
      if (awayPenScored > homePenScored + homeRemaining) break;
    }
    while (homePenScored === awayPenScored) {
      homePenTaken++;
      if (
        takeKick(
          matchResult.homeTeam,
          homeTakers,
          homePenTaken - 1,
          awayGK,
          awayGKSavePct,
          matchResult.awayTeam,
        )
      )
        homePenScored++;
      awayPenTaken++;
      if (
        takeKick(
          matchResult.awayTeam,
          awayTakers,
          awayPenTaken - 1,
          homeGK,
          homeGKSavePct,
          matchResult.homeTeam,
        )
      )
        awayPenScored++;
      if (homePenScored !== awayPenScored) break;
    }
    matchResult.penalties = {
      home: homePenScored,
      away: awayPenScored,
      homeTaken: homePenTaken,
      awayTaken: awayPenTaken,
      winner: homePenScored > awayPenScored ? "home" : "away",
      kicks: kicks,
    };
    return matchResult;
  }

  // Get the team's goalkeeper from stats
  function getTeamGK(team) {
    var players = getTeamPlayers(team);
    var gks = players.filter(function (p) {
      return p.position === "GK";
    });
    if (gks.length === 0) return null;
    // Sort by appearances, then rating
    gks.sort(function (a, b) {
      var aApps = (a.gk_stats && a.gk_stats.appearances_gk) || 0;
      var bApps = (b.gk_stats && b.gk_stats.appearances_gk) || 0;
      if (bApps !== aApps) return bApps - aApps;
      return (
        ((b.stats && b.stats.rating) || 0) - ((a.stats && a.stats.rating) || 0)
      );
    });
    return gks[0];
  }

  // Get penalty takers (forwards and midfielders sorted by goals)
  function getPenaltyTakers(team) {
    var players = getTeamPlayers(team);
    var takers = players.filter(function (p) {
      return p.position !== "GK" && p.stats && p.stats.goals > 0;
    });
    takers.sort(function (a, b) {
      return b.stats.goals - a.stats.goals;
    });
    return takers.length > 0 ? takers : null;
  }

  // Poisson random number
  function poissonRandom(lambda) {
    var L = Math.exp(-lambda);
    var k = 0,
      p = 1;
    do {
      k++;
      p *= Math.random();
    } while (p > L);
    return k - 1;
  }

  // ─── GENERATE EVENTS (uses real player data) ───────────
  function generateEvents(
    homeTeam,
    awayTeam,
    homeGoals,
    awayGoals,
    startMinute,
  ) {
    startMinute = startMinute || 1;
    var events = [];
    var usedMinutes = {};

    function addGoalEvents(team, goals, opponent) {
      for (var i = 0; i < goals; i++) {
        var minute;
        do {
          minute =
            startMinute +
            Math.floor(Math.random() * (startMinute > 1 ? 30 : 90));
        } while (usedMinutes[minute]);
        usedMinutes[minute] = true;
        var scorerName = pickScorer(team);
        // Decide the assister ONCE, right here, tied to this exact goal — this is the
        // single source of truth. Nothing downstream re-rolls this; every stats screen
        // (tournament leaderboards, match cards, per-player performance) reads ev.assister
        // directly, so what's displayed always matches what actually happened in the match.
        var assisterName = pickAssister(team, scorerName);
        events.push({
          minute: minute,
          type: "goal",
          team: team,
          opponent: opponent,
          scorer: scorerName,
          assister: assisterName,
        });
      }
    }

    addGoalEvents(homeTeam, homeGoals, awayTeam);
    addGoalEvents(awayTeam, awayGoals, homeTeam);

    var numCards = 1 + Math.floor(Math.random() * 4);
    for (var i = 0; i < numCards; i++) {
      var minute;
      do {
        minute =
          startMinute + Math.floor(Math.random() * (startMinute > 1 ? 30 : 90));
      } while (usedMinutes[minute]);
      usedMinutes[minute] = true;
      // Use a SINGLE random call for team selection so team and player always match
      var cardTeam = Math.random() < 0.5 ? homeTeam : awayTeam;
      events.push({
        minute: minute,
        type: Math.random() < 0.1 ? "redcard" : "card",
        team: cardTeam,
        player: pickCardPlayer(cardTeam),
      });
    }

    events.sort(function (a, b) {
      return a.minute - b.minute;
    });
    return events;
  }

  // ─── PICK SCORER (uses real player data) ───────────────
  function pickScorer(team) {
    var players = getTeamPlayers(team);

    if (players.length > 0) {
      // Build weighted list based on position and actual goals.
      // Highly-rated forwards dominate the weight pool — a 7.8-rated striker gets
      // ~4× the weight of a 6.5-rated midfielder, and a forward with 15 real-world
      // goals gets an additional massive boost. This ensures the Golden Boot race
      // is led by elite forwards (Mbappé, Haaland, Vinícius) rather than random picks.
      var weighted = [];
      players.forEach(function (p) {
        if (p.position === "GK") return; // GKs don't score

        var weight = 1; // Base
        // Position weights — forwards dominate
        if (p.position === "FWD") weight = 16;
        else if (p.position === "MID") weight = 5;
        else if (p.position === "DEF") weight = 1;

        // Boost by actual goals scored (strong multiplier)
        var goals = (p.stats && p.stats.goals) || 0;
        weight += goals * 5;

        // Boost by rating (stronger multiplier, so 7.5+ players dominate)
        var rating = (p.stats && p.stats.rating) || 6.0;
        weight += (rating - 6.0) * 4;

        // Ensure minimum weight
        weight = Math.max(0.5, weight);

        weighted.push({ name: p.name, weight: weight });
      });

      if (weighted.length > 0) {
        var totalWeight = weighted.reduce(function (sum, w) {
          return sum + w.weight;
        }, 0);
        var rand = Math.random() * totalWeight;
        var cumulative = 0;
        for (var i = 0; i < weighted.length; i++) {
          cumulative += weighted[i].weight;
          if (rand < cumulative) return weighted[i].name;
        }
        return weighted[0].name;
      }
    }

    // Fallback: use key_players from simulator data
    if (team.key_players && team.key_players.length > 0) {
      if (Math.random() < 0.6) {
        var totalInfluence = team.key_players.reduce(function (sum, p) {
          return sum + (p.influence || 5);
        }, 0);
        var rand = Math.random() * totalInfluence;
        var cumulative = 0;
        for (var i = 0; i < team.key_players.length; i++) {
          cumulative += team.key_players[i].influence || 5;
          if (rand < cumulative) return team.key_players[i].name;
        }
      }
    }

    // Ultimate fallback
    var fallback = [
      "A. Silva",
      "M. Müller",
      "L. Martínez",
      "K. Walker",
      "J. Timber",
      "R. Bentancur",
    ];
    return fallback[Math.floor(Math.random() * fallback.length)];
  }

  // Pick a player for card events (defenders more likely)
  function pickCardPlayer(team) {
    var players = getTeamPlayers(team);
    if (players.length === 0) return null;

    var weighted = [];
    players.forEach(function (p) {
      var weight = 1;
      if (p.position === "DEF") weight = 6;
      else if (p.position === "MID") weight = 4;
      else if (p.position === "FWD") weight = 2;
      else if (p.position === "GK") weight = 0.5;

      // Boost by actual cards
      var yellows = (p.stats && p.stats.yellow_cards) || 0;
      var reds = (p.stats && p.stats.red_cards) || 0;
      weight += yellows * 0.5 + reds * 2;

      weight = Math.max(0.1, weight);
      weighted.push({ name: p.name, weight: weight });
    });

    var totalWeight = weighted.reduce(function (sum, w) {
      return sum + w.weight;
    }, 0);
    var rand = Math.random() * totalWeight;
    var cumulative = 0;
    for (var i = 0; i < weighted.length; i++) {
      cumulative += weighted[i].weight;
      if (rand < cumulative) return weighted[i].name;
    }
    return null;
  }

  // ─── GENERATE STATS (correlates with match outcome + xG) ──
  function generateStats(
    homeTeam,
    awayTeam,
    homeGoals,
    awayGoals,
    xGHome,
    xGAway,
  ) {
    var r = homeTeam.rating;
    var a = awayTeam.rating;

    // Shots: correlate with xG (typically 3-4 shots per goal, plus xG-based baseline)
    var xGH = xGHome || r.attack / 20;
    var xGA = xGAway || a.attack / 20;
    var homeShots = Math.max(
      3,
      Math.round(xGH * 3.5 + homeGoals * 1.5 + Math.random() * 4),
    );
    var awayShots = Math.max(
      2,
      Math.round(xGA * 3.5 + awayGoals * 1.5 + Math.random() * 4),
    );

    // Shots on target: ~40-50% of shots
    var homeSOT = Math.max(
      1,
      Math.round(homeShots * (0.35 + Math.random() * 0.2)),
    );
    var awaySOT = Math.max(
      1,
      Math.round(awayShots * (0.35 + Math.random() * 0.2)),
    );

    // Possession: based on midfield rating difference
    var possessionDiff = (r.midfield - a.midfield) / 3.5;
    var homePoss = Math.round(50 + possessionDiff + (Math.random() * 8 - 4));
    homePoss = Math.max(28, Math.min(72, homePoss));

    // Passes: correlates with possession
    var homePasses = Math.round(homePoss * 4.5 + Math.random() * 100);
    var awayPasses = Math.round((100 - homePoss) * 4.5 + Math.random() * 100);

    // Corners: more for attacking teams
    var homeCorners = Math.max(
      0,
      Math.round(r.attack / 25 + xGH * 1.5 + Math.random() * 4 - 1),
    );
    var awayCorners = Math.max(
      0,
      Math.round(a.attack / 25 + xGA * 1.5 + Math.random() * 4 - 1),
    );

    // Fouls: defensive teams tend to foul more
    var homeFouls = Math.max(
      4,
      Math.round(6 + r.defense / 25 + Math.random() * 8),
    );
    var awayFouls = Math.max(
      4,
      Math.round(6 + a.defense / 25 + Math.random() * 8),
    );

    // Cards: correlate with fouls
    var homeCards = Math.min(
      5,
      Math.max(0, Math.round(homeFouls / 6 + Math.random() * 1.5)),
    );
    var awayCards = Math.min(
      5,
      Math.max(0, Math.round(awayFouls / 6 + Math.random() * 1.5)),
    );

    return {
      shots: { home: homeShots, away: awayShots },
      shotsOnTarget: { home: homeSOT, away: awaySOT },
      possession: { home: homePoss, away: 100 - homePoss },
      passes: { home: homePasses, away: awayPasses },
      corners: { home: homeCorners, away: awayCorners },
      fouls: { home: homeFouls, away: awayFouls },
      cards: { home: homeCards, away: awayCards },
    };
  }

  // ─── COMMENTARY TEMPLATES ──────────────────────────────
  var COMMENTARY = {
    kickoff: [
      "And we're underway! {home} vs {away}, the atmosphere is electric.",
      "Kickoff! {home} gets us started in this crucial encounter.",
      "The whistle blows and {home} are on the attack early.",
    ],
    goal: [
      "GOAL! {scorer} finds the back of the net for {team}! {team} {score}-{oppScore} {opponent}",
      "What a strike! {scorer} scores for {team}! {team} {score}-{oppScore} {opponent}",
      "{scorer}! That's a clinical finish for {team}! {score}-{oppScore} against {opponent}.",
      "Incredible! {scorer} breaks the deadlock for {team}! {team} {score}-{oppScore} {opponent}",
      "{team} score! {scorer} with a brilliant effort. {score}-{oppScore} against {opponent}.",
    ],
    card: [
      "Yellow card for a clumsy challenge. The referee takes no chances.",
      "That's a booking — the tackle was late and the referee shows a yellow.",
      "The referee reaches for his pocket. Yellow card shown.",
    ],
    redcard: [
      "RED CARD! He's off! The referee shows a straight red!",
      "Off! The referee sends him off — {team} are down to ten!",
      "Red card! That was reckless and the ref has no choice.",
    ],
    halftime: [
      "Half-time. {home} {hScore}-{aScore} {away}. All to play for in the second half.",
      "The whistle goes for half-time. {home} {hScore}-{aScore} {away}.",
    ],
    fulltime: [
      "FULL-TIME! {home} {hScore}-{aScore} {away}. What a match!",
      "That's it! The referee blows the final whistle. {home} {hScore}-{aScore} {away}.",
      "Full-time at the stadium. {home} {hScore}-{aScore} {away}.",
    ],
    extratime: [
      "We're going to extra time! {home} {hScore}-{aScore} {away} after 90 minutes.",
      "Extra time needed — neither side could find a winner in regular time.",
    ],
    penalties: [
      "Penalties! It all comes down to the shootout. {home} {hScore}-{aScore} {away}.",
      "To penalties we go! This is agony for both sets of fans.",
    ],
    pensresult: [
      "{winner} win on penalties ({penScore})! Heartbreak for {loser}.",
      "PENALTIES: {winner} {penScore} {loser}. They did it!",
      "{winner} advance after a dramatic shootout ({penScore}).",
    ],
    save: [
      "Great save by the keeper! That was heading in.",
      "The goalkeeper denies a clear chance with a superb stop.",
      "Fine save! That was a dangerous effort tipped over the bar.",
    ],
    chance: [
      "Half chance for {team}, but the shot goes wide.",
      "{team} build an attack but the final ball is overhit.",
      "Almost! {team} come close but the defender blocks it.",
    ],
  };

  function formatTemplate(template, vars) {
    return template.replace(/\{(\w+)\}/g, function (_, key) {
      return vars[key] !== undefined ? vars[key] : "";
    });
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // ─── DISPLAY: QUICK SIM ────────────────────────────────

  // ─── DISPLAY: DETAILED SIM ──────────────────────────────
  async function showDetailedSim(result) {
    showScoreboard(result);
    el.commentaryFeed.innerHTML = "";
    el.keyEvents.innerHTML = "";
    var live = renderTeamSheets(result);

    addCommentaryLine(pickRandom(COMMENTARY.kickoff), {
      home: result.homeTeam.team_name,
      away: result.awayTeam.team_name,
    });

    var currentHomeScore = 0;
    var currentAwayScore = 0;

    var regularEvents = result.events.filter(function (ev) {
      return !ev.extraTime;
    });
    var extraEvents = result.events.filter(function (ev) {
      return ev.extraTime;
    });

    for (var i = 0; i < regularEvents.length; i++) {
      var ev = regularEvents[i];
      await sleep(2000 + Math.random() * 2000);
      el.sbClock.textContent = ev.minute + "'";

      if (ev.type === "goal") {
        var isHome = ev.team.team_id === result.homeTeam.team_id;
        if (isHome) {
          currentHomeScore++;
          el.sbHomeScore.textContent = currentHomeScore;
        } else {
          currentAwayScore++;
          el.sbAwayScore.textContent = currentAwayScore;
        }

        addCommentaryLine(
          pickRandom(COMMENTARY.goal),
          {
            scorer: ev.scorer,
            team: ev.team.team_name,
            opponent: isHome
              ? result.awayTeam.team_name
              : result.homeTeam.team_name,
            score: isHome ? currentHomeScore : currentAwayScore,
            oppScore: isHome ? currentAwayScore : currentHomeScore,
          },
          "goal",
        );
        addKeyEvent(ev, result);
      } else if (ev.type === "card") {
        addCommentaryLine(pickRandom(COMMENTARY.card), {
          team: ev.team.team_name,
          player: ev.player || ev.scorer || "",
        });
        addKeyEvent(ev, result);
      } else if (ev.type === "redcard") {
        addCommentaryLine(pickRandom(COMMENTARY.redcard), {
          team: ev.team.team_name,
          player: ev.player || ev.scorer || "",
        });
        addKeyEvent(ev, result);
      }

      p26ApplyEventToLive(live, ev, result);
      p26RefreshLiveSheet(live);
      if (Math.random() < 0.3) {
        await sleep(1000);
        var chanceTeam =
          Math.random() < 0.5 ? result.homeTeam : result.awayTeam;
        addCommentaryLine(
          pickRandom(Math.random() < 0.5 ? COMMENTARY.save : COMMENTARY.chance),
          { team: chanceTeam.team_name },
        );
      }
    }

    if (result.extraTime) {
      el.sbClock.textContent = "ET";
      addCommentaryLine(pickRandom(COMMENTARY.extratime), {
        home: result.homeTeam.team_name,
        away: result.awayTeam.team_name,
        hScore: currentHomeScore,
        aScore: currentAwayScore,
      });

      for (var j = 0; j < extraEvents.length; j++) {
        var etEv = extraEvents[j];
        await sleep(1500 + Math.random() * 1500);
        el.sbClock.textContent = etEv.minute + "' (ET)";

        if (etEv.type === "goal") {
          var isHomeET = etEv.team.team_id === result.homeTeam.team_id;
          if (isHomeET) {
            currentHomeScore++;
            el.sbHomeScore.textContent = currentHomeScore;
          } else {
            currentAwayScore++;
            el.sbAwayScore.textContent = currentAwayScore;
          }

          addCommentaryLine(
            pickRandom(COMMENTARY.goal),
            {
              scorer: etEv.scorer,
              team: etEv.team.team_name,
              opponent: isHomeET
                ? result.awayTeam.team_name
                : result.homeTeam.team_name,
              score: isHomeET ? currentHomeScore : currentAwayScore,
              oppScore: isHomeET ? currentAwayScore : currentHomeScore,
            },
            "goal",
          );
          addKeyEvent(etEv, result);
        } else if (etEv.type === "card" || etEv.type === "redcard") {
          addCommentaryLine(
            pickRandom(
              etEv.type === "redcard" ? COMMENTARY.redcard : COMMENTARY.card,
            ),
            { team: etEv.team.team_name },
          );
          addKeyEvent(etEv, result);
        }
        p26ApplyEventToLive(live, etEv, result);
        p26RefreshLiveSheet(live);
      }
    }

    if (result.penalties) {
      el.sbClock.textContent = "PEN";
      var penWinner =
        result.penalties.winner === "home"
          ? result.homeTeam.team_name
          : result.awayTeam.team_name;
      var penLoser =
        result.penalties.winner === "home"
          ? result.awayTeam.team_name
          : result.homeTeam.team_name;
      var penScore = result.penalties.home + "-" + result.penalties.away;
      addCommentaryLine(pickRandom(COMMENTARY.penalties), {
        home: result.homeTeam.team_name,
        away: result.awayTeam.team_name,
        hScore: currentHomeScore,
        aScore: currentAwayScore,
      });
      var kicks = result.penalties.kicks || [];
      for (var k = 0; k < kicks.length; k++) {
        var kick = kicks[k];
        await sleep(1400 + Math.random() * 800);
        var kickText = kick.scored
          ? "SCORES! " +
            kick.taker +
            " finds the corner for " +
            (kick.team ? kick.team.team_name : "") +
            "!"
          : kick.saved
            ? "SAVED! " +
              (kick.keeper || "The keeper") +
              " denies " +
              kick.taker +
              "! Huge save!"
            : "MISSES! " + kick.taker + " blazes it over! Agony!";
        addCommentaryLine(
          kickText,
          { team: kick.team ? kick.team.team_name : "" },
          kick.scored ? "goal" : "card",
        );
        addKeyEvent(
          {
            type: "penalty",
            minute: 120,
            team: kick.team,
            taker: kick.taker,
            keeper: kick.keeper,
            scored: kick.scored,
            saved: kick.saved,
          },
          result,
        );
        p26ApplyPenaltyKickToLive(live, kick, result);
        p26RefreshLiveSheet(live);
      }
      await sleep(1200);
      addCommentaryLine(
        pickRandom(COMMENTARY.pensresult),
        { winner: penWinner, loser: penLoser, penScore: penScore },
        "goal",
      );
    }

    await sleep(1500);
    el.sbClock.textContent = result.extraTime ? "AET" : "FT";
    addCommentaryLine(
      pickRandom(COMMENTARY.fulltime),
      {
        home: result.homeTeam.team_name,
        away: result.awayTeam.team_name,
        hScore: result.homeGoals,
        aScore: result.awayGoals,
      },
      "fulltime",
    );

    p26FinaliseLiveRatings(live, result);
    p26RefreshLiveSheet(live);
    await sleep(500);
    showKeyEvents(result.events, result);
    showStats(result.stats);
    renderMatchReport(result);
    showResult(result);
  }

  // ─── TOURNAMENT MODE ────────────────────────────────────

  // ═══════════════════════════════════════════════════════
  // ═══════════════════════════════════════════════════════
  // ─── FULL TOURNAMENT MODE ( 104 matches, proper bracket) ───
  // 2026 FIFA World Cup format:
  //   Group stage: 12 groups × 6 matches = 72 matches
  //   R32: 16 matches, R16: 8, QF: 4, SF: 2, Final: 1, 3rd place: 1
  //   Total: 72 + 16 + 8 + 4 + 2 + 1 + 1 = 104 matches
  // ═══════════════════════════════════════════════════════
  async function runFullTournament() {
    var userTeam = teams.find(function (t) {
      return t.team_id === el.tournamentSelect.value;
    });
    if (!userTeam) return;

    el.setup.style.display = "none";
    el.game.style.display = "none";
    if (el.detailTournament) el.detailTournament.classList.add("active");
    if (el.detailGroups)
      el.detailGroups.innerHTML =
        '<div class="fz-setup-label">Simulating tournament...</div>';
    if (el.detailBracket) el.detailBracket.innerHTML = "";
    if (el.detailStats) el.detailStats.innerHTML = "";

    matchHistory = [];
    var tournamentStats = {
      scorers: [],
      assisters: [],
      playerRatings: [],
      cleanSheets: [],
      matchesPlayed: 0,
    };

    // ─── GROUP STAGE: 12 groups of 4 (72 matches) ─────────
    // Seeded draw: sort teams by overall rating, distribute to groups
    // (snake draft to balance group strength)
    var sortedTeams = teams.slice().sort(function (a, b) {
      return b.rating.overall - a.rating.overall;
    });
    var groups = [];
    for (var g = 0; g < 12; g++) {
      groups.push({
        name: String.fromCharCode(65 + g),
        teams: [],
        standings: [],
        matches: [],
      });
    }
    // Snake draft: 1,2,..12, 12,11,..1, 1,2,..12, 12,11,..1
    for (var i = 0; i < sortedTeams.length; i++) {
      var round = Math.floor(i / 12);
      var pos = i % 12;
      var groupIdx = round % 2 === 0 ? pos : 11 - pos;
      groups[groupIdx].teams.push(sortedTeams[i]);
    }

    // Simulate all 72 group stage matches
    groups.forEach(function (group) {
      var groupTeams = group.teams;
      for (var i = 0; i < groupTeams.length; i++) {
        for (var j = i + 1; j < groupTeams.length; j++) {
          var result = simulateMatch(groupTeams[i], groupTeams[j], false);
          result.group = group.name;
          result.stage = "Group " + group.name;
          result.stageWeight = 1.0;
          group.matches.push(result);
          matchHistory.push(result);
          tournamentStats.matchesPlayed++;
          trackMatchStats(result, tournamentStats, userTeam);
        }
      }

      // Calculate standings
      group.teams.forEach(function (t) {
        var points = 0,
          gf = 0,
          ga = 0,
          w = 0,
          d = 0,
          l = 0;
        group.matches.forEach(function (m) {
          var isHome = m.homeTeam.team_id === t.team_id;
          var isAway = m.awayTeam.team_id === t.team_id;
          if (!isHome && !isAway) return;
          var myGoals = isHome ? m.homeGoals : m.awayGoals;
          var oppGoals = isHome ? m.awayGoals : m.homeGoals;
          gf += myGoals;
          ga += oppGoals;
          if (myGoals > oppGoals) {
            points += 3;
            w++;
          } else if (myGoals === oppGoals) {
            points += 1;
            d++;
          } else {
            l++;
          }
        });
        group.standings.push({
          team: t,
          played: 3,
          won: w,
          drawn: d,
          lost: l,
          gf: gf,
          ga: ga,
          gd: gf - ga,
          points: points,
        });
      });

      // Sort: points → GD → GF → overall rating (tiebreaker)
      group.standings.sort(function (a, b) {
        if (b.points !== a.points) return b.points - a.points;
        if (b.gd !== a.gd) return b.gd - a.gd;
        if (b.gf !== a.gf) return b.gf - a.gf;
        return b.team.rating.overall - a.team.rating.overall;
      });

      // Tag standings with group
      group.standings.forEach(function (s) {
        s.group = group.name;
      });
    });

    // Render group tables
    renderGroupTables(groups, userTeam);

    // ─── THIRD PLACE TABLE (WC26 rules: top 8 of 12 advance) ──
    var thirdPlace = groups
      .map(function (g) {
        return g.standings[2];
      })
      .filter(Boolean);
    thirdPlace.sort(function (a, b) {
      if (b.points !== a.points) return b.points - a.points;
      if (b.gd !== a.gd) return b.gd - a.gd;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return b.team.rating.overall - a.team.rating.overall;
    });
    renderThirdPlaceTable(thirdPlace, userTeam);

    var bestThird = thirdPlace.slice(0, 8);

    // ─── KNOCKOUT STAGE (32 matches) ──────────────────────
    // Seed: Group winners seeded 1-12, runners-up 13-24, 3rd place 25-32
    // Bracket: 1v32, 2v31, etc. (standard seeding)
    var seeded = [];
    groups.forEach(function (g, idx) {
      if (g.standings[0]) {
        g.standings[0].seed = idx + 1;
        seeded.push(g.standings[0]);
      }
    });
    groups.forEach(function (g, idx) {
      if (g.standings[1]) {
        g.standings[1].seed = 12 + idx + 1;
        seeded.push(g.standings[1]);
      }
    });
    bestThird.forEach(function (s, idx) {
      s.seed = 24 + idx + 1;
      seeded.push(s);
    });

    // Sort by seed (1-32)
    seeded.sort(function (a, b) {
      return a.seed - b.seed;
    });

    // Build bracket pairs: 1v32, 2v31, 16v17, etc.
    var r32Pairs = [];
    for (var p = 0; p < 16; p++) {
      r32Pairs.push([seeded[p], seeded[31 - p]]);
    }

    // ─── Simulate R32 (16 matches) ───
    var r32Results = [];
    r32Pairs.forEach(function (pair) {
      if (!pair[0] || !pair[1]) return;
      var result = simulateMatch(pair[0].team, pair[1].team, true);
      result.stage = "Round of 32";
      result.stageWeight = 1.2;
      result.knockoutRound = "Round of 32";
      r32Results.push(result);
      matchHistory.push(result);
      tournamentStats.matchesPlayed++;
      trackMatchStats(result, tournamentStats, userTeam);
    });

    // ─── Simulate R16 (8 matches) ───
    var r16Teams = r32Results.map(function (r) {
      return getMatchWinner(r);
    });
    var r16Pairs = [];
    for (var p = 0; p < 8; p++) {
      r16Pairs.push([r16Teams[p * 2], r16Teams[p * 2 + 1]]);
    }
    var r16Results = [];
    r16Pairs.forEach(function (pair) {
      var result = simulateMatch(pair[0], pair[1], true);
      result.stage = "Round of 16";
      result.stageWeight = 1.4;
      result.knockoutRound = "Round of 16";
      r16Results.push(result);
      matchHistory.push(result);
      tournamentStats.matchesPlayed++;
      trackMatchStats(result, tournamentStats, userTeam);
    });

    // ─── Simulate QF (4 matches) ───
    var qfTeams = r16Results.map(function (r) {
      return getMatchWinner(r);
    });
    var qfPairs = [];
    for (var p = 0; p < 4; p++) {
      qfPairs.push([qfTeams[p * 2], qfTeams[p * 2 + 1]]);
    }
    var qfResults = [];
    qfPairs.forEach(function (pair) {
      var result = simulateMatch(pair[0], pair[1], true);
      result.stage = "Quarter-Final";
      result.stageWeight = 1.7;
      result.knockoutRound = "Quarter-Finals";
      qfResults.push(result);
      matchHistory.push(result);
      tournamentStats.matchesPlayed++;
      trackMatchStats(result, tournamentStats, userTeam);
    });

    // ─── Simulate SF (2 matches) ───
    var sfTeams = qfResults.map(function (r) {
      return getMatchWinner(r);
    });
    var sfPairs = [
      [sfTeams[0], sfTeams[1]],
      [sfTeams[2], sfTeams[3]],
    ];
    var sfResults = [];
    var sfLosers = [];
    sfPairs.forEach(function (pair) {
      var result = simulateMatch(pair[0], pair[1], true);
      result.stage = "Semi-Final";
      result.stageWeight = 2.0;
      result.knockoutRound = "Semi-Finals";
      sfResults.push(result);
      matchHistory.push(result);
      tournamentStats.matchesPlayed++;
      trackMatchStats(result, tournamentStats, userTeam);
      // Track the loser for 3rd place playoff
      var winner = getMatchWinner(result);
      var loser =
        winner.team_id === result.homeTeam.team_id
          ? result.awayTeam
          : result.homeTeam;
      sfLosers.push(loser);
    });

    // ─── 3rd Place Playoff (1 match) ───
    var thirdPlaceResult = simulateMatch(sfLosers[0], sfLosers[1], true);
    thirdPlaceResult.stage = "Third-Place Playoff";
    thirdPlaceResult.stageWeight = 1.5;
    thirdPlaceResult.knockoutRound = "Third-Place Playoff";
    matchHistory.push(thirdPlaceResult);
    tournamentStats.matchesPlayed++;
    trackMatchStats(thirdPlaceResult, tournamentStats, userTeam);

    // ─── Final (1 match) ───
    var finalists = sfResults.map(function (r) {
      return getMatchWinner(r);
    });
    var finalResult = simulateMatch(finalists[0], finalists[1], true);
    finalResult.stage = "Final";
    finalResult.stageWeight = 2.5;
    finalResult.knockoutRound = "Final";
    matchHistory.push(finalResult);
    tournamentStats.matchesPlayed++;
    trackMatchStats(finalResult, tournamentStats, userTeam);
    var champion = getMatchWinner(finalResult);
    var runnerUp =
      champion.team_id === finalResult.homeTeam.team_id
        ? finalResult.awayTeam
        : finalResult.homeTeam;
    var thirdPlaceWinner = getMatchWinner(thirdPlaceResult);

    // ─── Assemble knockout rounds for rendering ───
    var knockoutRounds = [
      { name: "Round of 32", matches: r32Results, pairs: r32Pairs },
      { name: "Round of 16", matches: r16Results, pairs: r16Pairs },
      { name: "Quarter-Finals", matches: qfResults, pairs: qfPairs },
      { name: "Semi-Finals", matches: sfResults, pairs: sfPairs },
      {
        name: "Third-Place Playoff",
        matches: [thirdPlaceResult],
        pairs: [[sfLosers[0], sfLosers[1]]],
      },
      {
        name: "Final",
        matches: [finalResult],
        pairs: [[finalists[0], finalists[1]]],
      },
    ];

    renderKnockoutBracket(
      knockoutRounds,
      userTeam,
      champion,
      runnerUp,
      thirdPlaceWinner,
    );

    // ─── Tournament Stats ───
    renderTournamentStats(tournamentStats, champion);

    // ─── User Result ───
    // Hold the result instead of auto-showing it — let the player scroll
    // through the groups/bracket/stats they just simulated first, and only
    // reveal the score/XP screen when they click "See My Result". Also
    // means the detail view and the result card are never on-screen at the
    // same time.
    var userResult = getUserTournamentResult(
      userTeam,
      groups,
      knockoutRounds,
      champion,
    );
    pendingFullTournamentResult = {
      userTeam: userTeam,
      userResult: userResult,
      tournamentStats: tournamentStats,
      champion: champion,
      fixtures: p26UserFixtures(userTeam, groups, knockoutRounds),
    };
    p26LastFixtures = pendingFullTournamentResult.fixtures;
    try {
      var _fx0 = p26LastFixtures;
      p26SaveRun({
        team: userTeam.team_name,
        team_id: userTeam.team_id,
        champion: champion ? champion.team_name : null,
        stage: _fx0.length ? _fx0[_fx0.length - 1].stage : "group stage",
        played: _fx0.length,
        won: _fx0.filter(function (f) {
          return f.result === "W";
        }).length,
        when: new Date().toISOString().slice(0, 10),
      });
    } catch (e) {}

    if (el.detailTournament) scrollWithOffset(el.detailTournament);
  }

  // Generate player page link using player_id from fanzone_stats.json
  // Path: from fanzone/ exit to encyclopedia directory
  function getPlayerLink(playerName, teamId) {
    if (!playerName) return null;

    // Tier 1: Look up player_id from fanzone_stats.json
    var nation = teamIdToNation[teamId];
    var players = playerDB[nation];
    if (players) {
      var found = players.find(function (p) {
        return p.name === playerName;
      });
      if (found && found.player_id) {
        return (
          "../encyclopedia/player.html?id=" +
          encodeURIComponent(found.player_id)
        );
      }
    }

    // Tier 2: Fuzzy match in fanzone_stats (normalize accents/case)
    if (players) {
      var norm = playerName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
      var found2 = players.find(function (p) {
        var pNorm = p.name
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .trim();
        return pNorm === norm;
      });
      if (found2 && found2.player_id) {
        return (
          "../encyclopedia/player.html?id=" +
          encodeURIComponent(found2.player_id)
        );
      }
    }

    // Tier 3: Look up in players.json (different ID system: id field)
    if (allPlayersData && allPlayersData.players) {
      var norm2 = playerName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
      for (var i = 0; i < allPlayersData.players.length; i++) {
        var teamList = allPlayersData.players[i];
        if (!Array.isArray(teamList)) continue;
        for (var j = 0; j < teamList.length; j++) {
          var p = teamList[j];
          if (!p.name) continue;
          var pNorm = p.name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();
          if (pNorm === norm2 && p.id) {
            return "../encyclopedia/player.html?id=" + encodeURIComponent(p.id);
          }
        }
      }
    }

    return null;
  }

  // Create an HTML link for a player name (with player page link if available)
  function playerLinkHTML(name, teamId) {
    var link = getPlayerLink(name, teamId);
    if (link) {
      return (
        '<a class="fz-player-link" href="' +
        link +
        '" target="_blank" rel="noopener">' +
        FZ.escapeHtml(name) +
        "</a>"
      );
    }
    return FZ.escapeHtml(name);
  }

  // Player link that looks up by the FULL name (the file's join key)
  // but displays the FIFA short name (display_name). Keeps links
  // working while the UI stops showing "Riyad Karim Mahrez".
  function playerLinkHTMLForPlayer(p, teamId) {
    if (!p) return "";
    var link = getPlayerLink(p.name, teamId);
    var label = FZ.escapeHtml(p26DisplayName(p));
    if (link) {
      return (
        '<a class="fz-player-link" href="' +
        link +
        '" target="_blank" rel="noopener">' +
        label +
        "</a>"
      );
    }
    return label;
  }

  function getMatchWinner(result) {
    if (result.penalties) {
      return result.penalties.winner === "home"
        ? result.homeTeam
        : result.awayTeam;
    }
    return result.homeGoals > result.awayGoals
      ? result.homeTeam
      : result.awayGoals > result.homeGoals
        ? result.awayTeam
        : result.homeTeam;
  }

  function getMatchLoser(result) {
    if (result.penalties) {
      return result.penalties.winner === "home"
        ? result.awayTeam
        : result.homeTeam;
    }
    return result.homeGoals > result.awayGoals
      ? result.awayTeam
      : result.awayGoals > result.homeGoals
        ? result.homeTeam
        : result.homeTeam;
  }

  // ─── TRACK MATCH STATS (scorers, assisters, ratings, clean sheets) ──
  // Lookup player age — now enriched directly in fanzone_stats.json
  function getPlayerAge(name, nation) {
    var players = playerDB[nation];
    if (players) {
      var found = players.find(function (p) {
        return p.name === name;
      });
      if (found && found.age) return found.age;
    }
    // Fallback: try players.json cache
    if (
      typeof allPlayersData !== "undefined" &&
      allPlayersData &&
      allPlayersData.players
    ) {
      var nameLower = name.toLowerCase().trim();
      for (var i = 0; i < allPlayersData.players.length; i++) {
        var teamList = allPlayersData.players[i];
        if (!Array.isArray(teamList)) continue;
        for (var j = 0; j < teamList.length; j++) {
          if (
            teamList[j].name &&
            teamList[j].name.toLowerCase().trim() === nameLower &&
            teamList[j].age
          ) {
            return teamList[j].age;
          }
        }
      }
    }
    return null;
  }

  function trackMatchStats(result, tournamentStats, userTeam) {
    var isUserMatch =
      userTeam &&
      (result.homeTeam.team_id === userTeam.team_id ||
        result.awayTeam.team_id === userTeam.team_id);

    result.events.forEach(function (ev) {
      if (ev.type === "goal" && ev.scorer) {
        // Track scorer
        var scorer = tournamentStats.scorers.find(function (s) {
          return s.name === ev.scorer && s.team_id === ev.team.team_id;
        });
        if (scorer) scorer.goals++;
        else
          tournamentStats.scorers.push({
            name: ev.scorer,
            team: ev.team.team_name,
            team_id: ev.team.team_id,
            goals: 1,
          });

        // Track assister — read directly off the event (decided once, at kick-off of
        // that specific goal). No re-rolling, no artificial caps: this count is a literal
        // tally of assists that happened in the matches actually simulated.
        if (ev.assister) {
          var a = tournamentStats.assisters.find(function (x) {
            return x.name === ev.assister && x.team_id === ev.team.team_id;
          });
          if (a) a.assists++;
          else
            tournamentStats.assisters.push({
              name: ev.assister,
              team: ev.team.team_name,
              team_id: ev.team.team_id,
              assists: 1,
            });
        }
      }
    });

    // Track player ratings (performance-based, not static)
    var matchPlayers = getTeamPlayers(result.homeTeam).concat(
      getTeamPlayers(result.awayTeam),
    );
    if (matchPlayers.length > 0) {
      // Build per-match performance map from events
      var perfMap = {};
      result.events.forEach(function (ev) {
        var playerName = ev.scorer || ev.player;
        if (!playerName) return;
        var key = playerName + "|" + ((ev.team && ev.team.team_id) || "");
        perfMap[playerName] = perfMap[playerName] || {
          goals: 0,
          yellowCards: 0,
          redCards: 0,
        };
        if (!perfMap[key])
          perfMap[key] = {
            goals: 0,
            yellowCards: 0,
            redCards: 0,
            team_id: ev.team.team_id,
          };
        if (ev.type === "goal") perfMap[key].goals++;
        if (ev.type === "card") perfMap[key].yellowCards++;
        if (ev.type === "redcard") perfMap[key].redCards++;
      });

      // Assister performance entries — read directly off the event, same source of
      // truth as the tournament leaderboard, so per-match ratings never contradict it.
      result.events.forEach(function (ev) {
        if (ev.type === "goal" && ev.assister) {
          var key = ev.assister + "|" + ev.team.team_id;
          if (!perfMap[key])
            perfMap[key] = {
              goals: 0,
              yellowCards: 0,
              redCards: 0,
              assists: 0,
              team_id: ev.team.team_id,
            };
          if (!perfMap[key].assists) perfMap[key].assists = 0;
          perfMap[key].assists++;
        }
      });

      // Determine match result for each team
      var winner = getMatchWinner(result);
      var loser = getMatchLoser(result);
      var isDraw = result.homeGoals === result.awayGoals && !result.penalties;
      var homeTeamId = result.homeTeam.team_id;
      var awayTeamId = result.awayTeam.team_id;

      // Track ALL players (not just 6 standouts), but weight ratings toward impactful players
      matchPlayers.forEach(function (p) {
        // Determine which team this player plays for
        var playerTeamId = null;
        var playerTeamName = null;
        var isHome = false;
        if (teamIdToNation[homeTeamId] === p.nation) {
          playerTeamId = homeTeamId;
          playerTeamName = result.homeTeam.team_name;
          isHome = true;
        } else if (teamIdToNation[awayTeamId] === p.nation) {
          playerTeamId = awayTeamId;
          playerTeamName = result.awayTeam.team_name;
          isHome = false;
        }
        if (!playerTeamId) return;

        // === PERFORMANCE-BASED MATCH RATING ===
        // Base from real player data (tournament rating, form, value, position),
        // never a flat 6.0, so an unused squad player and a starter still differ.
        var matchRating = p26BaseRating(p);

        // Get this player's in-match performance
        var perfKey = p.name + "|" + playerTeamId;
        var perf = perfMap[perfKey] ||
          perfMap[p.name + "|" + String(playerTeamId)] ||
          perfMap[p.name] || {
            goals: 0,
            yellowCards: 0,
            redCards: 0,
            assists: 0,
          };

        // Goals: +0.8 per goal (forwards), +1.0 (midfielders), +1.2 (defenders - rare)
        if (perf.goals > 0) {
          var goalBoost =
            p.position === "DEF" ? 1.2 : p.position === "MID" ? 1.0 : 0.8;
          matchRating += perf.goals * goalBoost;
        }

        // Assists: +0.6 per assist
        if (perf.assists > 0) {
          matchRating += perf.assists * 0.6;
        }

        // Cards: penalties
        if (perf.yellowCards > 0) matchRating -= perf.yellowCards * 0.3;
        if (perf.redCards > 0) matchRating -= perf.redCards * 0.8;

        // Team result modifier
        if (isDraw) {
          matchRating += 0.1;
        } else if (winner.team_id === playerTeamId) {
          matchRating += 0.5;
          // Extra boost for winning by multiple goals
          var goalDiff = Math.abs(result.homeGoals - result.awayGoals);
          if (goalDiff >= 3) matchRating += 0.2;
        } else {
          matchRating -= 0.3;
          // Extra penalty for heavy defeat
          var goalDiff = Math.abs(result.homeGoals - result.awayGoals);
          if (goalDiff >= 3) matchRating -= 0.2;
        }

        // Position-specific modifiers
        if (p.position === "GK" || p.position === "DEF") {
          // Clean sheet bonus
          var goalsConceded = isHome ? result.awayGoals : result.homeGoals;
          if (goalsConceded === 0) {
            matchRating += p.position === "GK" ? 0.8 : 0.5;
          } else {
            // Penalty for conceding (scaled by goals)
            matchRating -= goalsConceded * (p.position === "GK" ? 0.35 : 0.2);
          }
        }

        // Player's base rating as minor modifier (max swing: +0.5 for elite, -0.3 for weak)
        var baseRating = (p.stats && p.stats.rating) || 6.5;
        if (baseRating > 7.5) matchRating += 0.3;
        else if (baseRating > 7.0) matchRating += 0.15;
        else if (baseRating < 6.0) matchRating -= 0.2;

        // Small random factor (simulates unmeasurable factors like leadership, work rate)
        matchRating += Math.random() * 0.4 - 0.2;

        // Clamp between 3.0 and 10.0
        matchRating = Math.min(10, Math.max(3, matchRating));

        // Record in tournament stats with stage progression weight
        // Later rounds (QF, SF, Final) carry more weight for Golden Ball
        var stageWeight = result.stageWeight || 1.0;
        var existing = tournamentStats.playerRatings.find(function (r) {
          return r.name === p.name && r.team_id === playerTeamId;
        });
        if (existing) {
          existing.totalRating += matchRating * stageWeight;
          existing.weightSum += stageWeight;
          existing.matches++;
          existing.avgRating = existing.totalRating / existing.weightSum;
          existing.weightedAvg = existing.avgRating;
          // Track if player reached the final
          if (result.stage === "Final") existing.reachedFinal = true;
          if (result.stage === "Semi-Final" || result.stage === "Final")
            existing.reachedSF = true;
          // Track stage reached (for Young Player display)
          if (
            !existing.bestStage ||
            stageWeight > (existing.bestStageWeight || 0)
          ) {
            existing.bestStage = result.stage;
            existing.bestStageWeight = stageWeight;
          }
        } else {
          tournamentStats.playerRatings.push({
            name: p.name,
            team: playerTeamName,
            team_id: playerTeamId,
            totalRating: matchRating * stageWeight,
            weightSum: stageWeight,
            matches: 1,
            avgRating: matchRating,
            weightedAvg: matchRating,
            reachedFinal: result.stage === "Final",
            reachedSF:
              result.stage === "Semi-Final" || result.stage === "Final",
            bestStage: result.stage,
            bestStageWeight: stageWeight,
            // Store age for Young Player award (matched from players.json)
            age: getPlayerAge(p.name, p.nation),
          });
        }
      });
    }

    // Track clean sheets with GK name
    if (result.homeGoals === 0) {
      trackCleanSheet(result.awayTeam, tournamentStats);
    }
    if (result.awayGoals === 0) {
      trackCleanSheet(result.homeTeam, tournamentStats);
    }
  }

  function trackCleanSheet(team, tournamentStats) {
    var gk = getTeamGK(team);
    var gkName = gk ? gk.name : "Unknown";
    var existing = tournamentStats.cleanSheets.find(function (c) {
      return c.team_id === team.team_id;
    });
    if (existing) existing.cleanSheets++;
    else
      tournamentStats.cleanSheets.push({
        team: team.team_name,
        team_id: team.team_id,
        cleanSheets: 1,
        gkName: gkName,
      });
  }

  // Generate an assister for a goal (uses real player data)
  // Only ~65% of goals have assists (realistic football ratio)
  // Assists correlate with goals: a player can't have more assists than their team's total goals
  // Picks the assister for a SPECIFIC goal, at the moment that goal is generated.
  // This is the only place an assist is ever decided — nothing downstream re-rolls it,
  // so every leaderboard/stat screen reflects exactly what happened in the match.
  function pickAssister(team, scorerName) {
    // ~35% of goals have no assist (solo run, penalty, header from a set piece scramble, etc.)
    if (Math.random() < 0.35) return null;

    var players = getTeamPlayers(team);
    if (players.length === 0) return null;

    // Can't assist your own goal
    var candidates = players.filter(function (p) {
      return p.position !== "GK" && p.name !== scorerName;
    });
    if (candidates.length === 0) return null;

    // Build weighted list: real assist output, position, and rating all matter.
    // Playmaking midfielders lead, forwards link up too, defenders occasionally chip in
    // (set-piece flick-ons, overlapping full-backs), goalkeepers never assist.
    var weighted = [];
    candidates.forEach(function (p) {
      var weight = 1;
      if (p.position === "MID") weight = 9;
      else if (p.position === "FWD") weight = 5;
      else if (p.position === "DEF") weight = 1.5;

      var assists = (p.stats && p.stats.assists) || 0;
      weight += assists * 2.5;

      var rating = (p.stats && p.stats.rating) || 6.0;
      weight += (rating - 6.0) * 1.5;

      weight = Math.max(0.3, weight);
      weighted.push({ name: p.name, weight: weight });
    });

    var totalWeight = weighted.reduce(function (sum, w) {
      return sum + w.weight;
    }, 0);
    var rand = Math.random() * totalWeight;
    var cumulative = 0;
    for (var i = 0; i < weighted.length; i++) {
      cumulative += weighted[i].weight;
      if (rand < cumulative) return weighted[i].name;
    }
    return weighted[0].name;
  }

  function getUserTournamentResult(userTeam, groups, knockoutRounds, champion) {
    var userGroupId = groups.findIndex(function (g) {
      return g.teams.some(function (t) {
        return t.team_id === userTeam.team_id;
      });
    });
    var userGroup = userGroupId >= 0 ? groups[userGroupId] : null;
    var userStanding = userGroup
      ? userGroup.standings.find(function (s) {
          return s.team.team_id === userTeam.team_id;
        })
      : null;
    var groupPosition = userStanding
      ? userGroup.standings.indexOf(userStanding) + 1
      : 0;

    var userRound = "Did not advance from group";
    var userWon = false;

    // Check if user team won the tournament
    if (champion && champion.team_id === userTeam.team_id) {
      return {
        round: "Tournament Winner!",
        won: true,
        groupStanding: userStanding,
        group: userGroup,
        groupPosition: groupPosition,
      };
    }

    // Find which knockout round the user was eliminated in
    for (var r = 0; r < knockoutRounds.length; r++) {
      var round = knockoutRounds[r];
      var userMatch = round.matches.find(function (m) {
        return (
          m.homeTeam.team_id === userTeam.team_id ||
          m.awayTeam.team_id === userTeam.team_id
        );
      });
      if (userMatch) {
        var won = getMatchWinner(userMatch).team_id === userTeam.team_id;
        if (!won) {
          userRound = "Eliminated in " + round.name;
          break;
        } else if (r === knockoutRounds.length - 1) {
          userRound = round.name + " — Won!";
        } else {
          userRound = "Reached " + round.name;
        }
      }
    }

    // Check if user didn't advance from group
    if (userStanding && groupPosition > 2) {
      var isBestThird = false;
      // They might have advanced as a 3rd place team
      for (var r = 0; r < knockoutRounds.length; r++) {
        var found = knockoutRounds[r].matches.find(function (m) {
          return (
            m.homeTeam.team_id === userTeam.team_id ||
            m.awayTeam.team_id === userTeam.team_id
          );
        });
        if (found) {
          isBestThird = true;
          break;
        }
      }
      if (!isBestThird)
        userRound = "Eliminated in Group " + (userGroup ? userGroup.name : "");
    }

    return {
      round: userRound,
      won: false,
      groupStanding: userStanding,
      group: userGroup,
      groupPosition: groupPosition,
    };
  }

  // ─── RENDER: GROUP TABLES ──────────────────────────────
  function renderGroupTables(groups, userTeam) {
    if (!el.detailGroups) return;
    var html =
      '<div class="fz-sim-section-header"><div class="fz-sim-section-icon">📊</div><div class="fz-sim-section-title">Group Stage</div><div class="fz-sim-section-sub">12 Groups · 72 Matches · Top 2 + 8 Best Third-Place Teams Advance</div></div>';
    html += '<div class="fz-groups-grid">';

    groups.forEach(function (group) {
      html +=
        '<div class="fz-group-card' +
        (userTeam &&
        group.teams.some(function (t) {
          return t.team_id === userTeam.team_id;
        })
          ? " fz-group-card--user"
          : "") +
        '">';
      html += '<div class="fz-group-card-title">Group ' + group.name + "</div>";
      html += '<table class="fz-group-table">';
      html +=
        "<tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr>";
      group.standings.forEach(function (s, idx) {
        var isQualified = idx < 2;
        var isThird = idx === 2;
        var isUserTeam = userTeam && s.team.team_id === userTeam.team_id;
        var rowClass = isQualified
          ? "qualified"
          : isThird
            ? "third-place-row"
            : "";
        if (isUserTeam) rowClass += " user-team-row";
        html += '<tr class="' + rowClass + '">';
        html += "<td>" + (idx + 1) + "</td>";
        html +=
          '<td class="fz-group-team">' +
          getFlagImgSmall(s.team.team_id, s.team.team_name) +
          " " +
          getNationLink(s.team.team_name, s.team.team_id) +
          (isUserTeam ? ' <span class="fz-user-badge">YOU</span>' : "") +
          "</td>";
        html +=
          "<td>" +
          s.played +
          "</td><td>" +
          s.won +
          "</td><td>" +
          s.drawn +
          "</td><td>" +
          s.lost +
          "</td>";
        html +=
          "<td>" +
          s.gf +
          "</td><td>" +
          s.ga +
          "</td><td>" +
          (s.gd > 0 ? "+" : "") +
          s.gd +
          "</td>";
        html += "<td><strong>" + s.points + "</strong></td>";
        html += "</tr>";
      });
      html += "</table>";
      html += "</div>";
    });

    html += "</div>";
    el.detailGroups.innerHTML = html;
  }

  // ─── RENDER: THIRD PLACE TABLE (WC26 rules) ────────────
  function renderThirdPlaceTable(thirdPlace, userTeam) {
    if (!el.detailGroups) return;
    var current = el.detailGroups.innerHTML;

    var html = '<div class="fz-third-place-section">';
    html +=
      '<div class="fz-sim-section-header"><div class="fz-sim-section-icon">🎯</div><div class="fz-sim-section-title">Third-Place Qualification</div><div class="fz-sim-section-sub">Top 8 Third-Place Teams Advance to Round of 32 · WC 2026 Rules</div></div>';
    html += '<table class="fz-group-table fz-third-place-table">';
    html +=
      "<tr><th>#</th><th>Team</th><th>Grp</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th><th></th></tr>";
    thirdPlace.forEach(function (s, idx) {
      var isAdvancing = idx < 8;
      var isUserTeam = userTeam && s.team.team_id === userTeam.team_id;
      html +=
        '<tr class="' +
        (isAdvancing ? "qualified" : "eliminated") +
        (isUserTeam ? " user-team-row" : "") +
        '">';
      html += "<td>" + (idx + 1) + "</td>";
      html +=
        '<td class="fz-group-team">' +
        getFlagImgSmall(s.team.team_id, s.team.team_name) +
        " " +
        getNationLink(s.team.team_name, s.team.team_id) +
        (isUserTeam ? ' <span class="fz-user-badge">YOU</span>' : "") +
        "</td>";
      html += "<td>" + (s.group || "") + "</td>";
      html +=
        "<td>" +
        s.played +
        "</td><td>" +
        s.won +
        "</td><td>" +
        s.drawn +
        "</td><td>" +
        s.lost +
        "</td>";
      html +=
        "<td>" +
        s.gf +
        "</td><td>" +
        s.ga +
        "</td><td>" +
        (s.gd > 0 ? "+" : "") +
        s.gd +
        "</td>";
      html += "<td><strong>" + s.points + "</strong></td>";
      html +=
        "<td>" +
        (isAdvancing
          ? '<span class="fz-advance-badge">ADV</span>'
          : '<span class="fz-elim-badge">OUT</span>') +
        "</td>";
      html += "</tr>";
    });
    html += "</table>";
    html += "</div>";

    el.detailGroups.innerHTML = current + html;
  }

  // ─── RENDER: KNOCKOUT BRACKET (visual) ──────────────────
  function renderKnockoutBracket(
    knockoutRounds,
    userTeam,
    champion,
    runnerUp,
    thirdPlaceWinner,
  ) {
    if (!el.detailBracket) return;
    var html =
      '<div class="fz-sim-section-header"><div class="fz-sim-section-icon">🏆</div><div class="fz-sim-section-title">Knockout Stage</div><div class="fz-sim-section-sub">Round of 32 → Round of 16 → Quarter-Finals → Semi-Finals → Final</div></div>';
    html += '<div class="fz-bracket-scroll-wrapper">';
    html += '<div class="fz-bracket-container">';

    // Render each round as a column
    knockoutRounds.forEach(function (round, roundIdx) {
      html += '<div class="fz-bracket-round">';
      html += '<div class="fz-bracket-round-title">' + round.name + "</div>";

      round.matches.forEach(function (m, matchIdx) {
        var scoreStr = m.homeGoals + " - " + m.awayGoals;
        if (m.extraTime) scoreStr += " (AET)";
        if (m.penalties)
          scoreStr +=
            " (" + m.penalties.home + "-" + m.penalties.away + " pen)";

        var winner = getMatchWinner(m);
        var loser = getMatchLoser(m);
        var homeWon = winner.team_id === m.homeTeam.team_id;
        var isUserMatch =
          userTeam &&
          (m.homeTeam.team_id === userTeam.team_id ||
            m.awayTeam.team_id === userTeam.team_id);
        var matchIdx2 = matchHistory.indexOf(m);

        html +=
          '<div class="fz-bracket-match' +
          (isUserMatch ? " fz-bracket-match--user" : "") +
          '" data-match-id="' +
          matchIdx2 +
          '">';
        html +=
          '<div class="fz-bracket-match-stage">' +
          (m.stage || round.name) +
          "</div>";
        html +=
          '<div class="fz-bracket-team ' + (homeWon ? "won" : "lost") + '">';
        html +=
          '<span class="fz-bracket-team-flag">' +
          getFlagImgSmall(m.homeTeam.team_id, m.homeTeam.team_name) +
          "</span>";
        html +=
          '<span class="fz-bracket-team-name">' +
          FZ.escapeHtml(m.homeTeam.team_name) +
          "</span>";
        html +=
          '<span class="fz-bracket-team-score">' + m.homeGoals + "</span>";
        html += "</div>";
        html +=
          '<div class="fz-bracket-team ' + (!homeWon ? "won" : "lost") + '">';
        html +=
          '<span class="fz-bracket-team-flag">' +
          getFlagImgSmall(m.awayTeam.team_id, m.awayTeam.team_name) +
          "</span>";
        html +=
          '<span class="fz-bracket-team-name">' +
          FZ.escapeHtml(m.awayTeam.team_name) +
          "</span>";
        html +=
          '<span class="fz-bracket-team-score">' + m.awayGoals + "</span>";
        html += "</div>";
        if (m.penalties) {
          html +=
            '<div class="fz-bracket-pens">Pens: ' +
            m.penalties.home +
            "-" +
            m.penalties.away +
            "</div>";
        }
        html += "</div>";
      });

      html += "</div>";
    });

    html += "</div>"; // bracket-container
    html += "</div>"; // bracket-scroll-wrapper

    // ─── Tournament Summary ───
    html += '<div class="fz-tournament-summary">';
    html += '<div class="fz-tournament-podium">';
    // Champion
    html += '<div class="fz-podium-card fz-podium--gold">';
    html += '<div class="fz-podium-rank">🏆 CHAMPIONS</div>';
    html +=
      '<div class="fz-podium-flag">' +
      getFlagImgLarge(champion.team_id, champion.team_name) +
      "</div>";
    html +=
      '<div class="fz-podium-name">' +
      FZ.escapeHtml(champion.team_name) +
      "</div>";
    html += "</div>";
    // Runner-up
    html += '<div class="fz-podium-card fz-podium--silver">';
    html += '<div class="fz-podium-rank">🥈 RUNNERS-UP</div>';
    html +=
      '<div class="fz-podium-flag">' +
      getFlagImgLarge(runnerUp.team_id, runnerUp.team_name) +
      "</div>";
    html +=
      '<div class="fz-podium-name">' +
      FZ.escapeHtml(runnerUp.team_name) +
      "</div>";
    html += "</div>";
    // Third place
    html += '<div class="fz-podium-card fz-podium--bronze">';
    html += '<div class="fz-podium-rank">🥉 THIRD PLACE</div>';
    html +=
      '<div class="fz-podium-flag">' +
      getFlagImgLarge(thirdPlaceWinner.team_id, thirdPlaceWinner.team_name) +
      "</div>";
    html +=
      '<div class="fz-podium-name">' +
      FZ.escapeHtml(thirdPlaceWinner.team_name) +
      "</div>";
    html += "</div>";
    html += "</div>";
    html += "</div>";

    el.detailBracket.innerHTML = html;

    // Make matches clickable for result cards
    el.detailBracket
      .querySelectorAll(".fz-bracket-match")
      .forEach(function (matchEl) {
        matchEl.style.cursor = "pointer";
        matchEl.addEventListener("click", function () {
          var matchIdx = parseInt(matchEl.dataset.matchId);
          if (matchHistory[matchIdx]) showResultCard(matchHistory[matchIdx]);
        });
      });
  }

  // ─── RENDER: TOURNAMENT STATS ──────────────────────────
  function renderTournamentStats(tournamentStats, champion) {
    if (!el.detailStats) return;
    var html =
      '<div class="fz-sim-section-header"><div class="fz-sim-section-icon">⭐</div><div class="fz-sim-section-title">Tournament Awards</div><div class="fz-sim-section-sub">' +
      tournamentStats.matchesPlayed +
      " Matches Played · Golden Boot · Golden Ball · Young Player · Golden Glove</div></div>";
    html += '<div class="fz-awards-grid">';

    // Sort all stats. Every count here is a direct tally of what happened in the
    // simulated matches (see pickAssister / trackMatchStats) — no artificial capping,
    // so the order you see is always correct highest-to-lowest by the real number.
    var scorers = tournamentStats.scorers.slice().sort(function (a, b) {
      return b.goals - a.goals;
    });
    var assisters = tournamentStats.assisters.slice().sort(function (a, b) {
      return b.assists - a.assists;
    });
    var ratings = tournamentStats.playerRatings.slice().sort(function (a, b) {
      return b.avgRating - a.avgRating;
    });
    var cleanSheets = tournamentStats.cleanSheets.slice().sort(function (a, b) {
      return b.cleanSheets - a.cleanSheets;
    });

    // Top Scorers (Golden Boot)
    html += '<div class="fz-award-card">';
    html +=
      '<div class="fz-award-card-title">⚽ Golden Boot — Top Scorers</div>';
    html += '<div class="fz-award-list">';
    scorers.slice(0, 10).forEach(function (s, idx) {
      html += '<div class="fz-award-row">';
      html += '<span class="fz-award-rank">' + (idx + 1) + "</span>";
      html +=
        "<span>" +
        getFlagImgSmall(s.team_id, s.team) +
        " " +
        playerLinkHTML(s.name, s.team_id) +
        "</span>";
      html += '<span class="fz-award-value">' + s.goals + " goals</span>";
      html += "</div>";
    });
    if (scorers.length === 0)
      html += '<div class="fz-award-empty">No goals recorded</div>';
    html += "</div></div>";

    // Top Assisters
    html += '<div class="fz-award-card">';
    html += '<div class="fz-award-card-title">🅰️ Top Assisters</div>';
    html += '<div class="fz-award-list">';
    assisters.slice(0, 10).forEach(function (a, idx) {
      html += '<div class="fz-award-row">';
      html += '<span class="fz-award-rank">' + (idx + 1) + "</span>";
      html +=
        "<span>" +
        getFlagImgSmall(a.team_id, a.team) +
        " " +
        playerLinkHTML(a.name, a.team_id) +
        "</span>";
      html += '<span class="fz-award-value">' + a.assists + " assists</span>";
      html += "</div>";
    });
    if (assisters.length === 0)
      html += '<div class="fz-award-empty">No assists recorded</div>';
    html += "</div></div>";

    // Golden Ball — Best player of the tournament
    // Realism: Favor players who reached the final/SF + have highest weighted avg
    // Players need at least 2 matches to qualify
    var goldenBallCandidates = ratings.filter(function (r) {
      return r.matches >= 2;
    });
    // Sort by weighted average with final/SF bonus
    goldenBallCandidates.sort(function (a, b) {
      var aScore = a.avgRating || 0;
      var bScore = b.avgRating || 0;
      // Bonus for reaching the final (+0.3) or SF (+0.15)
      if (a.reachedFinal) aScore += 0.3;
      if (a.reachedSF && !a.reachedFinal) aScore += 0.15;
      if (b.reachedFinal) bScore += 0.3;
      if (b.reachedSF && !b.reachedFinal) bScore += 0.15;
      return bScore - aScore;
    });
    html += '<div class="fz-award-card">';
    html +=
      '<div class="fz-award-card-title">⭐ Golden Ball — Best Player</div>';
    html += '<div class="fz-award-list">';
    goldenBallCandidates.slice(0, 10).forEach(function (r, idx) {
      var badge = "";
      if (r.reachedFinal) badge = ' <span class="fz-award-badge">Final</span>';
      else if (r.reachedSF) badge = ' <span class="fz-award-badge">SF</span>';
      html += '<div class="fz-award-row">';
      html += '<span class="fz-award-rank">' + (idx + 1) + "</span>";
      html +=
        "<span>" +
        getFlagImgSmall(r.team_id, r.team) +
        " " +
        playerLinkHTML(r.name, r.team_id) +
        badge +
        "</span>";
      html +=
        '<span class="fz-award-value">' +
        (r.avgRating || 0).toFixed(2) +
        " avg</span>";
      html += "</div>";
    });
    if (goldenBallCandidates.length === 0)
      html += '<div class="fz-award-empty">No ratings recorded</div>';
    html += "</div></div>";

    // Young Player of the Tournament (U21)
    var youngPlayers = ratings.filter(function (r) {
      return r.age !== null && r.age <= 21 && r.matches >= 2;
    });
    youngPlayers.sort(function (a, b) {
      var aScore = a.avgRating || 0;
      var bScore = b.avgRating || 0;
      if (a.reachedFinal) aScore += 0.3;
      if (a.reachedSF && !a.reachedFinal) aScore += 0.15;
      if (b.reachedFinal) bScore += 0.3;
      if (b.reachedSF && !b.reachedFinal) bScore += 0.15;
      return bScore - aScore;
    });
    html += '<div class="fz-award-card">';
    html += '<div class="fz-award-card-title">🌱 Young Player — Best U21</div>';
    html += '<div class="fz-award-list">';
    youngPlayers.slice(0, 10).forEach(function (r, idx) {
      var badge = "";
      if (r.reachedFinal) badge = ' <span class="fz-award-badge">Final</span>';
      else if (r.reachedSF) badge = ' <span class="fz-award-badge">SF</span>';
      html += '<div class="fz-award-row">';
      html += '<span class="fz-award-rank">' + (idx + 1) + "</span>";
      html +=
        "<span>" +
        getFlagImgSmall(r.team_id, r.team) +
        " " +
        playerLinkHTML(r.name, r.team_id) +
        ' <span class="fz-award-age">' +
        r.age +
        "y</span>" +
        badge +
        "</span>";
      html +=
        '<span class="fz-award-value">' +
        (r.avgRating || 0).toFixed(2) +
        " avg</span>";
      html += "</div>";
    });
    if (youngPlayers.length === 0)
      html += '<div class="fz-award-empty">No U21 players qualified</div>';
    html += "</div></div>";

    // Clean Sheets (with GK name)
    html += '<div class="fz-award-card">';
    html +=
      '<div class="fz-award-card-title">🧤 Golden Glove — Clean Sheets</div>';
    html += '<div class="fz-award-list">';
    cleanSheets.slice(0, 10).forEach(function (c, idx) {
      html += '<div class="fz-award-row">';
      html += '<span class="fz-award-rank">' + (idx + 1) + "</span>";
      html +=
        "<span>" +
        getFlagImgSmall(c.team_id, c.team) +
        " " +
        FZ.escapeHtml(c.team) +
        "</span>";
      html +=
        '<span class="fz-award-gk">GK: ' +
        (c.gkName ? playerLinkHTML(c.gkName, c.team_id) : "—") +
        "</span>";
      html += '<span class="fz-award-value">' + c.cleanSheets + " CS</span>";
      html += "</div>";
    });
    if (cleanSheets.length === 0)
      html += '<div class="fz-award-empty">No clean sheets recorded</div>';
    html += "</div></div>";

    html += "</div>";
    el.detailStats.innerHTML = html;
  }

  // ─── RENDER: FULL TOURNAMENT RESULT ────────────────────
  function showFullTournamentResult(
    userTeam,
    userResult,
    tournamentStats,
    champion,
  ) {
    var xp = 200;
    var breakdown =
      '<div class="fz-results-row"><span class="fz-results-row-label">Tournament participation (104 matches)</span><span class="fz-results-row-value">+200</span></div>';

    if (userResult.won) {
      xp += 1000;
      breakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">🏆 Tournament Winner!</span><span class="fz-results-row-value">+1000</span></div>';
    } else if (userResult.round && userResult.round.indexOf("Final") !== -1) {
      xp += 500;
      breakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Reached the Final</span><span class="fz-results-row-value">+500</span></div>';
    } else if (userResult.round && userResult.round.indexOf("Semi") !== -1) {
      xp += 350;
      breakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Reached Semi-Finals</span><span class="fz-results-row-value">+350</span></div>';
    } else if (userResult.round && userResult.round.indexOf("Quarter") !== -1) {
      xp += 200;
      breakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Reached Quarter-Finals</span><span class="fz-results-row-value">+200</span></div>';
    } else if (
      userResult.round &&
      userResult.round.indexOf("Round of 16") !== -1
    ) {
      xp += 100;
      breakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Reached Round of 16</span><span class="fz-results-row-value">+100</span></div>';
    } else if (
      userResult.round &&
      userResult.round.indexOf("Round of 32") !== -1
    ) {
      xp += 50;
      breakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Reached Round of 32</span><span class="fz-results-row-value">+50</span></div>';
    }

    breakdown +=
      '<div class="fz-results-row"><span class="fz-results-row-label">Total XP</span><span class="fz-results-row-value">' +
      xp +
      "</span></div>";

    el.finalScore.textContent = xp + " XP";

    // Personalized message — nation-colored
    var userColor =
      (getNationColor(userTeam.team_name) || {}).primary ||
      "var(--page-accent, #2bcf9c)";
    var champColor = champion
      ? (getNationColor(champion.team_name) || {}).primary || userColor
      : userColor;

    el.finalScore.style.color = userResult.won ? userColor : champColor;
    el.finalScore.style.textShadow =
      "0 0 24px " + (userResult.won ? userColor : champColor) + "40";

    // Headline: short, centered — matches the other sim modes' result style
    var msg = "";
    if (userResult.won) {
      msg =
        '🏆 <span style="color:' +
        userColor +
        '; font-weight:700;">' +
        getFlagImgSmall(userTeam.team_id, userTeam.team_name) +
        " " +
        getNationLink(userTeam.team_name, userTeam.team_id) +
        " ARE WORLD CHAMPIONS!</span>";
    } else {
      msg =
        getFlagImgSmall(userTeam.team_id, userTeam.team_name) +
        ' <span style="color:' +
        userColor +
        '; font-weight:700;">' +
        getNationLink(userTeam.team_name, userTeam.team_id) +
        "</span> — " +
        FZ.escapeHtml(userResult.round || "Tournament Complete");
    }
    el.winner.innerHTML = msg;

    // ─── Structured tournament summary card ───
    // Replaces the old wall of <br>-separated inline-styled spans with a
    // proper nation-accented card: one row per stat, consistent styling.
    if (el.tournamentSummary) {
      var rows = "";

      if (!userResult.won && champion) {
        rows +=
          '<div class="fz-sim-summary-row">' +
          '<span class="fz-sim-summary-label">Champion</span>' +
          '<span class="fz-sim-summary-value" style="color:' +
          champColor +
          ';">' +
          getFlagImgSmall(champion.team_id, champion.team_name) +
          " " +
          getNationLink(champion.team_name, champion.team_id) +
          "</span></div>";
      }

      if (userResult.groupStanding) {
        var gs = userResult.groupStanding;
        rows +=
          '<div class="fz-sim-summary-row">' +
          '<span class="fz-sim-summary-label">Group ' +
          FZ.escapeHtml(userResult.group ? userResult.group.name : "") +
          "</span>" +
          '<span class="fz-sim-summary-value">' +
          gs.points +
          "pts &nbsp;·&nbsp; " +
          gs.won +
          "W " +
          gs.drawn +
          "D " +
          gs.lost +
          "L &nbsp;·&nbsp; " +
          gs.gf +
          "GF " +
          gs.ga +
          "GA</span></div>";
      }

      var userScorers = tournamentStats.scorers
        .filter(function (s) {
          return s.team_id === userTeam.team_id;
        })
        .sort(function (a, b) {
          return b.goals - a.goals;
        })
        .slice(0, 3);
      if (userScorers.length > 0) {
        rows +=
          '<div class="fz-sim-summary-row">' +
          '<span class="fz-sim-summary-label">Top Scorers</span>' +
          '<span class="fz-sim-summary-value">' +
          userScorers
            .map(function (s) {
              return playerLinkHTML(s.name, s.team_id) + " (" + s.goals + ")";
            })
            .join(", ") +
          "</span></div>";
      }

      var userCS = tournamentStats.cleanSheets.find(function (c) {
        return c.team_id === userTeam.team_id;
      });
      if (userCS) {
        rows +=
          '<div class="fz-sim-summary-row">' +
          '<span class="fz-sim-summary-label">Clean Sheets</span>' +
          '<span class="fz-sim-summary-value">' +
          userCS.cleanSheets +
          " (" +
          (userCS.gkName
            ? playerLinkHTML(userCS.gkName, userCS.team_id)
            : "GK") +
          ")</span></div>";
      }

      if (rows) {
        el.tournamentSummary.innerHTML =
          '<div class="fz-sim-summary-card">' +
          '<div class="fz-sim-summary-header" style="background:' +
          userColor +
          '1a;">' +
          getFlagImgSmall(userTeam.team_id, userTeam.team_name) +
          " " +
          '<span style="color:' +
          userColor +
          ';">' +
          FZ.escapeHtml(userTeam.team_name) +
          "</span>" +
          '<span class="fz-sim-summary-header-sub">Tournament Summary</span>' +
          "</div>" +
          rows +
          "</div>";
        el.tournamentSummary.innerHTML += p26JourneyHTML(
          userTeam,
          p26LastFixtures,
        );
        el.tournamentSummary.classList.add("active");
      } else {
        el.tournamentSummary.innerHTML = "";
        el.tournamentSummary.classList.remove("active");
      }
    }

    el.xpBreakdown.innerHTML = breakdown;

    el.tournament.classList.remove("active");
    el.result.classList.add("active");

    FZ.recordGameScore("simulator", xp, "full-tournament");
    refreshSubnav();
    FZ.checkCardUnlocks();
    FZ.addXP(xp, "Full Tournament");
    if (FZ.updateStreak) FZ.updateStreak();
    checkAchievements(xp, 0, 0, "full-tournament");
    scrollWithOffset(el.result);
  }

  // ─── VIEW ALL MATCH RESULTS ──────────────────────────

  // Single close path for every simulator modal: clears the class AND the
  // inline display, unlocks page scroll and drops the wide layout class so the
  // page cannot stay shifted to the left after closing.
  function p26CloseAllModals() {
    [el.resultModal, document.getElementById("fz-result-modal")].forEach(
      function (m) {
        if (!m) return;
        m.classList.remove("active");
        m.style.display = "none";
        var card = m.querySelector(".fz-result-modal-card");
        if (card) card.classList.remove("fz-result-modal-card--wide");
      },
    );
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
  }

  function showAllResultsModal() {
    if (!el.resultModal || !el.resultModalContent) return;
    if (matchHistory.length === 0) return;

    var html = '<div class="fz-rc">';
    html +=
      '<div class="fz-rc-header"><div class="fz-rc-competition">All Match Results</div>';
    html +=
      '<div class="fz-rc-venue">' +
      matchHistory.length +
      " matches played</div></div>";

    // Group by stage
    var stages = {};
    matchHistory.forEach(function (m) {
      var stage = m.stage || m.knockoutRound || m.group || "Match";
      if (!stages[stage]) stages[stage] = [];
      stages[stage].push(m);
    });

    var stageOrder = [
      "Group A",
      "Group B",
      "Group C",
      "Group D",
      "Group E",
      "Group F",
      "Group G",
      "Group H",
      "Group I",
      "Group J",
      "Group K",
      "Group L",
      "Round of 32",
      "Round of 16",
      "Quarter-Finals",
      "Semi-Finals",
      "Third-Place Playoff",
      "Final",
    ];

    // Order the known stages first, then append anything else that was played,
    // so no round (Quarter-Finals, Semi-Finals, a renamed stage) is ever dropped.
    // Stage names are singular in the data ("Quarter-Final") and plural in the
    // canonical list, so compare normalised names. Known rounds keep their
    // bracket order; anything unexpected is appended last so nothing is lost.
    var normStage = function (st) {
      return String(st)
        .toLowerCase()
        .replace(/[^a-z]/g, "")
        .replace(/s$/, "");
    };
    var orderedStages = [];
    stageOrder.forEach(function (st) {
      Object.keys(stages).forEach(function (k) {
        if (normStage(k) === normStage(st) && orderedStages.indexOf(k) === -1) {
          orderedStages.push(k);
        }
      });
    });
    Object.keys(stages).forEach(function (st) {
      if (orderedStages.indexOf(st) === -1) orderedStages.push(st);
    });

    orderedStages.forEach(function (stage) {
      if (!stages[stage]) return;
      html += '<div class="fz-all-results-stage">' + stage + "</div>";
      stages[stage].forEach(function (m) {
        var scoreStr = m.homeGoals + " - " + m.awayGoals;
        if (m.extraTime) scoreStr += " (AET)";
        if (m.penalties)
          scoreStr +=
            " (" + m.penalties.home + "-" + m.penalties.away + " pen)";

        var winner = getMatchWinner(m);
        var homeWon = winner.team_id === m.homeTeam.team_id;
        var matchIdx = matchHistory.indexOf(m);

        html +=
          '<div class="fz-all-results-row" data-match-id="' + matchIdx + '">';
        html +=
          '<span class="fz-all-results-team ' +
          (homeWon ? "won" : "lost") +
          '">' +
          getFlagImgSmall(m.homeTeam.team_id, m.homeTeam.team_name) +
          " " +
          FZ.escapeHtml(m.homeTeam.team_name) +
          "</span>";
        html += '<span class="fz-all-results-score">' + scoreStr + "</span>";
        html +=
          '<span class="fz-all-results-team ' +
          (!homeWon ? "won" : "lost") +
          '">' +
          getFlagImgSmall(m.awayTeam.team_id, m.awayTeam.team_name) +
          " " +
          FZ.escapeHtml(m.awayTeam.team_name) +
          "</span>";
        html += "</div>";
      });
    });

    html += "</div>";

    el.resultModalContent.innerHTML = html;
    el.resultModal.style.display = "flex";
    el.resultModal.classList.add("active");
    var _card = el.resultModal.querySelector(".fz-result-modal-card");
    if (_card) _card.classList.add("fz-result-modal-card--wide");
    document.body.style.overflow = "hidden";
    if (el.resultModalClose)
      el.resultModalClose.onclick = function (e) {
        e.preventDefault();
        p26CloseAllModals();
      };
    if (el.resultModalBackdrop)
      el.resultModalBackdrop.onclick = function (e) {
        e.preventDefault();
        p26CloseAllModals();
      };
    if (!window.__p26EscBound) {
      window.__p26EscBound = true;
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") p26CloseAllModals();
      });
    }

    // Make rows clickable
    el.resultModalContent
      .querySelectorAll(".fz-all-results-row")
      .forEach(function (row) {
        row.style.cursor = "pointer";
        row.addEventListener("click", function () {
          var matchIdx = parseInt(row.dataset.matchId);
          if (matchHistory[matchIdx]) {
            // Close this modal and show the specific result card
            p26CloseAllModals();
            showResultCard(matchHistory[matchIdx]);
          }
        });
      });
  }

  // ─── RESULT CARD (modal — WC26 style) ──────────────────
  function showResultCard(result) {
    if (!el.resultModal) return;

    var homeFlag = getFlagImg(
      result.homeTeam.team_id,
      result.homeTeam.team_name,
      40,
    );
    var awayFlag = getFlagImg(
      result.awayTeam.team_id,
      result.awayTeam.team_name,
      40,
    );
    var scoreStr = result.homeGoals + " - " + result.awayGoals;
    var aetLabel = result.extraTime ? " (AET)" : "";
    var pensLabel = result.penalties
      ? " (" + result.penalties.home + "-" + result.penalties.away + " pen)"
      : "";

    var html = '<div class="fz-rc">';

    // WC26-style match header
    html += '<div class="fz-rc-header">';
    html += '<div class="fz-rc-competition">Match Result</div>';
    html += '<div class="fz-rc-venue">Full Time' + aetLabel + "</div>";
    html += "</div>";

    // Scoreboard
    html += '<div class="fz-rc-scoreboard">';
    html += '<div class="fz-rc-team-home">';
    html += '<div class="fz-rc-team-flag">' + homeFlag + "</div>";
    html +=
      '<div class="fz-rc-team-name">' +
      getNationLink(result.homeTeam.team_name, result.homeTeam.team_id) +
      "</div>";
    html +=
      '<div class="fz-rc-team-rating">OVR ' +
      result.homeTeam.rating.overall +
      "</div>";
    html += "</div>";
    html += '<div class="fz-rc-score-block">';
    html +=
      '<div class="fz-rc-score">' +
      result.homeGoals +
      " - " +
      result.awayGoals +
      "</div>";
    html +=
      '<div class="fz-rc-score-label">' +
      (result.extraTime ? "After Extra Time" : "Full Time") +
      "</div>";
    html += "</div>";
    html += '<div class="fz-rc-team-away">';
    html += '<div class="fz-rc-team-flag">' + awayFlag + "</div>";
    html +=
      '<div class="fz-rc-team-name">' +
      getNationLink(result.awayTeam.team_name, result.awayTeam.team_id) +
      "</div>";
    html +=
      '<div class="fz-rc-team-rating">OVR ' +
      result.awayTeam.rating.overall +
      "</div>";
    html += "</div>";
    html += "</div>";

    // Penalties
    if (result.penalties) {
      var penWinner =
        result.penalties.winner === "home"
          ? result.homeTeam.team_name
          : result.awayTeam.team_name;
      html += '<div class="fz-rc-pens">';
      html += '<div class="fz-rc-pens-label">Penalty Shootout</div>';
      html += '<div class="fz-rc-pens-score">';
      html +=
        getNationLink(result.homeTeam.team_name, result.homeTeam.team_id) +
        " " +
        result.penalties.home +
        " — " +
        result.penalties.away +
        " " +
        getNationLink(result.awayTeam.team_name, result.awayTeam.team_id);
      html += "</div>";
      html +=
        '<div class="fz-rc-pens-winner">' +
        FZ.escapeHtml(penWinner) +
        " win on penalties</div>";
      html += "</div>";
    }

    // Match Stats
    var stats = result.stats;
    html += '<div class="fz-rc-stats">';
    html += '<div class="fz-rc-stats-header">';
    html +=
      "<span>" +
      getFlagImgSmall(result.homeTeam.team_id, result.homeTeam.team_name) +
      "</span>";
    html += '<span class="fz-rc-stats-title">Match Statistics</span>';
    html +=
      "<span>" +
      getFlagImgSmall(result.awayTeam.team_id, result.awayTeam.team_name) +
      "</span>";
    html += "</div>";

    var statRows = [
      {
        label: "Expected Goals (xG)",
        home: result.xG ? result.xG.home.toFixed(2) : "-",
        away: result.xG ? result.xG.away.toFixed(2) : "-",
      },
      { label: "Shots", home: stats.shots.home, away: stats.shots.away },
      {
        label: "Shots on Target",
        home: stats.shotsOnTarget ? stats.shotsOnTarget.home : "-",
        away: stats.shotsOnTarget ? stats.shotsOnTarget.away : "-",
      },
      {
        label: "Possession",
        home: stats.possession.home + "%",
        away: stats.possession.away + "%",
      },
      {
        label: "Passes",
        home: stats.passes ? stats.passes.home : "-",
        away: stats.passes ? stats.passes.away : "-",
      },
      { label: "Corners", home: stats.corners.home, away: stats.corners.away },
      { label: "Fouls", home: stats.fouls.home, away: stats.fouls.away },
      { label: "Cards", home: stats.cards.home, away: stats.cards.away },
    ];

    statRows.forEach(function (row) {
      var homeNum =
        typeof row.home === "number" ? row.home : parseFloat(row.home);
      var awayNum =
        typeof row.away === "number" ? row.away : parseFloat(row.away);
      var total = homeNum + awayNum || 1;
      var homePct = (homeNum / total) * 100;
      var awayPct = (awayNum / total) * 100;

      // For xG and passes, show proportional bars
      // For possession, show actual percentage
      var isPossession = row.label === "Possession";
      if (isPossession) {
        homePct = parseFloat(row.home);
        awayPct = parseFloat(row.away);
      }

      html += '<div class="fz-rc-stat-row">';
      html += '<span class="fz-rc-stat-home">' + row.home + "</span>";
      html += '<div class="fz-rc-stat-bars">';
      html +=
        '<div class="fz-rc-stat-bar-home" style="width:' +
        homePct +
        '%"></div>';
      html +=
        '<div class="fz-rc-stat-bar-away" style="width:' +
        awayPct +
        '%"></div>';
      html += "</div>";
      html += '<span class="fz-rc-stat-away">' + row.away + "</span>";
      html += "</div>";
      html += '<div class="fz-rc-stat-label">' + row.label + "</div>";
    });

    html += "</div>";

    if (
      result.penalties &&
      result.penalties.kicks &&
      result.penalties.kicks.length > 0
    ) {
      html +=
        '<div class="fz-rc-events"><div class="fz-rc-events-title">Penalty Shootout</div>';
      result.penalties.kicks.forEach(function (kick) {
        html +=
          '<div class="fz-rc-event"><span class="fz-rc-event-min">PEN</span><span class="fz-rc-event-icon">' +
          (kick.scored ? "🎯" : kick.saved ? "🧤" : "❌") +
          '</span><span class="fz-rc-event-text">' +
          FZ.escapeHtml(kick.taker || "") +
          (kick.scored
            ? " scored"
            : kick.saved
              ? " — saved by " + FZ.escapeHtml(kick.keeper || "keeper")
              : " — missed") +
          "</span></div>";
      });
      html += "</div>";
    }

    // Key Events
    if (result.events && result.events.length > 0) {
      html += '<div class="fz-rc-events">';
      html += '<div class="fz-rc-events-title">Match Events</div>';
      result.events.forEach(function (ev) {
        var icon =
          ev.type === "goal" ? "⚽" : ev.type === "redcard" ? "🟥" : "🟨";
        var etLabel = ev.extraTime ? " (ET)" : "";
        html += '<div class="fz-rc-event">';
        html +=
          '<span class="fz-rc-event-min">' +
          ev.minute +
          "'" +
          etLabel +
          "</span>";
        html += '<span class="fz-rc-event-icon">' + icon + "</span>";
        html +=
          '<span class="fz-rc-event-team">' +
          getFlagImgSmall(ev.team.team_id, ev.team.team_name) +
          "</span>";
        html +=
          '<span class="fz-rc-event-text">' +
          getNationLink(ev.team.team_name, ev.team.team_id);
        if (ev.scorer)
          html += " — " + playerLinkHTML(ev.scorer, ev.team.team_id);
        if (ev.player)
          html += " — " + playerLinkHTML(ev.player, ev.team.team_id);
        html += "</span>";
        html += "</div>";
      });
      html += "</div>";
    }

    html += "</div>";

    el.resultModalContent.innerHTML = html;
    el.resultModal.classList.add("active");
  }

  function closeResultModal() {
    if (el.resultModal) el.resultModal.classList.remove("active");
  }

  // ─── SCOREBOARD DISPLAY ────────────────────────────────

  // ─── P26 TEAM SHEETS + MATCH REPORT (career-mode journey) ──────────────
  function p26TopXI(team) {
    var players = (getTeamPlayers(team) || []).slice();
    players.sort(function (a, b) {
      return p26BaseRating(b) - p26BaseRating(a);
    });
    var xi = players.slice(0, 11);
    if (
      !xi.some(function (p) {
        return p.position === "GK";
      })
    ) {
      var gk = players.filter(function (p) {
        return p.position === "GK";
      })[0];
      if (gk) xi = [gk].concat(xi.slice(0, 10));
    }
    return xi;
  }

  // ─── P26 RATINGS + DISCIPLINE ───────────────────────────
  function p26BaseRating(p) {
    if (!p) return 6.0;
    var t = p.tournament_2026 || {};
    if (t.avg_rating && t.avg_rating > 0) {
      return Math.min(9.4, Math.max(5.6, t.avg_rating));
    }
    // If players.json merge supplied real form / market value, use the
    // original formula. Do NOT default form to 50 and market value to 0
    // when both are missing — that is exactly 6.0 + 0 + 0 = 6.0 for
    // every player, which is the bug in the screenshot.
    if (typeof p.form_score === "number" || p.market_value_eur) {
      var form = typeof p.form_score === "number" ? p.form_score : 50;
      var mv = p.market_value_eur ? Math.min(1, p.market_value_eur / 1e8) : 0;
      return Math.min(
        8.8,
        Math.max(5.4, 6.0 + ((form - 50) / 50) * 1.1 + mv * 0.7),
      );
    }
    // Fallback: derive from fields fanzone_stats.json players ACTUALLY
    // have — stats.goals / stats.assists / stats cards, plus gk_stats
    // for keepers. Diminishing (log) scaling so a 30-goal striker does
    // not run away to 10.0, and a 0-goal defender does not collapse
    // to the same number as everyone else.
    var st = p.stats || {};
    var goals = typeof st.goals === "number" ? st.goals : 0;
    var assists = typeof st.assists === "number" ? st.assists : 0;
    var yellows = typeof st.yellow_cards === "number" ? st.yellow_cards : 0;
    var reds = typeof st.red_cards === "number" ? st.red_cards : 0;
    var rating = 6.0;
    rating += Math.min(
      1.4,
      Math.log1p(Math.max(0, goals)) * 0.55 +
        Math.log1p(Math.max(0, assists)) * 0.35,
    );
    rating -= Math.min(0.4, yellows * 0.05 + reds * 0.2);
    if (
      p.position === "GK" &&
      p.gk_stats &&
      typeof p.gk_stats.save_pct === "number"
    ) {
      rating += (p.gk_stats.save_pct - 65) * 0.04;
    }
    // Small stable tie-breaker so two players with identical stat lines
    // (e.g. two 0-goal defenders) do not both render as exactly 6.0.
    // Hash of the name, +/-0.15, deterministic across reloads.
    var h = 0;
    var nm = String(p.name || "");
    for (var i = 0; i < nm.length; i++) h = (h * 31 + nm.charCodeAt(i)) | 0;
    rating += ((Math.abs(h) % 31) / 30 - 0.5) * 0.3;
    return Math.min(8.8, Math.max(5.4, Math.round(rating * 10) / 10));
  }

  function p26CardEvents(result, stats) {
    var out = [];
    var want = {
      home: (stats && stats.cards && stats.cards.home) || 0,
      away: (stats && stats.cards && stats.cards.away) || 0,
    };
    [
      ["home", result.homeTeam],
      ["away", result.awayTeam],
    ].forEach(function (pair) {
      var side = pair[0];
      var team = pair[1];
      var n = want[side];
      if (!n) return;
      var xi = p26TopXI(team).filter(function (p) {
        return p.position !== "GK";
      });
      if (!xi.length) return;
      for (var i = 0; i < n; i++) {
        var man = xi[Math.floor(Math.random() * xi.length)];
        var isRed = Math.random() < 0.06;
        out.push({
          minute: 12 + Math.floor(Math.random() * 76),
          type: isRed ? "redcard" : "card",
          team: team,
          player: man.name,
          scorer: man.name,
          description:
            (isRed ? "Red card — " : "Yellow card — ") +
            man.name +
            " (" +
            team.team_name +
            ")",
        });
      }
    });
    return out.sort(function (a, b) {
      return a.minute - b.minute;
    });
  }

  // ─── P26 LIVE RATINGS — Starting XI that reacts to the match ───
  // Single source of truth for the live Starting XI sheet AND the final
  // Player Ratings block. Previously the sheet was rendered once before
  // kickoff from base ratings and never touched again, while
  // p26ApplyRatings() computed a different rating from the same events
  // but was never shown in the detailed sim. Now both read this.
  //
  // Rating formula (per player, clamped 3.0-10.0, 1 decimal):
  //   base (p26BaseRating) + goals*0.85 + assists*0.40
  //   - yellow*0.35 - red*1.00
  //   + penScored*0.50 - penMissed*0.60 + penSaved*0.60
  //   - goalsConceded * (GK 0.25 / DEF 0.12 / MID 0.05 / FWD 0) [open play only]
  //   - penConceded * 0.15 (keeper only, shootout pens do not kill a clean sheet)
  //   + clean-sheet bonus at FT only (GK +0.80 / DEF +0.50 / MID +0.20)
  function p26LiveKey(teamId, name) {
    return teamId + "|" + name;
  }
  function p26MakeLiveEntry(p, team) {
    var base =
      p.stats && typeof p.stats.rating === "number"
        ? p.stats.rating
        : p26BaseRating(p);
    return {
      name: p.name,
      position: p.position || "",
      team_id: team.team_id,
      team_name: team.team_name,
      base: base,
      goals: 0,
      assists: 0,
      yellow: 0,
      red: 0,
      penScored: 0,
      penMissed: 0,
      penSaved: 0,
      penConceded: 0,
      goalsConceded: 0,
      isSub: false,
      rating: base,
    };
  }
  function p26BuildLiveRatings(result) {
    var live = {
      home: [],
      away: [],
      byKey: {},
      homeConceded: 0,
      awayConceded: 0,
      isFinal: false,
    };
    [
      ["home", result.homeTeam],
      ["away", result.awayTeam],
    ].forEach(function (pair) {
      var side = pair[0];
      var team = pair[1];
      p26TopXI(team).forEach(function (p) {
        var e = p26MakeLiveEntry(p, team);
        live[side].push(e);
        live.byKey[p26LiveKey(team.team_id, p.name)] = e;
      });
    });
    result._live = live;
    return live;
  }
  function p26EnsureLivePlayer(live, team, name) {
    if (!team || !name) return null;
    var key = p26LiveKey(team.team_id, name);
    if (live.byKey[key]) return live.byKey[key];
    var squad = getTeamPlayers(team) || [];
    var found = null;
    for (var i = 0; i < squad.length; i++) {
      if (squad[i].name === name) {
        found = squad[i];
        break;
      }
    }
    var e;
    if (found) {
      e = p26MakeLiveEntry(found, team);
    } else {
      e = {
        name: name,
        position: "",
        team_id: team.team_id,
        team_name: team.team_name,
        base: 6.0,
        goals: 0,
        assists: 0,
        yellow: 0,
        red: 0,
        penScored: 0,
        penMissed: 0,
        penSaved: 0,
        penConceded: 0,
        goalsConceded: 0,
        isSub: true,
        rating: 6.0,
      };
    }
    e.isSub = true;
    var side =
      live.home[0] && live.home[0].team_id === team.team_id ? "home" : "away";
    live[side].push(e);
    live.byKey[key] = e;
    return e;
  }
  function p26ComputeLiveRating(e, isFinal) {
    var v =
      e.base +
      e.goals * 0.85 +
      e.assists * 0.4 -
      e.yellow * 0.35 -
      e.red * 1.0 +
      e.penScored * 0.5 -
      e.penMissed * 0.6 +
      e.penSaved * 0.6 -
      (e.penConceded || 0) * 0.15;
    var concedeRate =
      e.position === "GK"
        ? 0.25
        : e.position === "DEF"
          ? 0.12
          : e.position === "MID"
            ? 0.05
            : 0;
    v -= e.goalsConceded * concedeRate;
    if (isFinal && e.goalsConceded === 0) {
      if (e.position === "GK") v += 0.8;
      else if (e.position === "DEF") v += 0.5;
      else if (e.position === "MID") v += 0.2;
    }
    return Math.min(10, Math.max(3, Math.round(v * 10) / 10));
  }
  function p26ApplyEventToLive(live, ev, result) {
    if (!live || !ev) return;
    var team = ev.team;
    if (!team) return;
    var isHomeTeam = team.team_id === result.homeTeam.team_id;
    var concedingSide = isHomeTeam ? "away" : "home";
    if (ev.type === "goal") {
      var scorer = p26EnsureLivePlayer(live, team, ev.scorer);
      if (scorer) scorer.goals += 1;
      if (ev.assister) {
        var assister = p26EnsureLivePlayer(live, team, ev.assister);
        if (assister) assister.assists += 1;
      }
      live[concedingSide].forEach(function (e) {
        e.goalsConceded += 1;
      });
      if (isHomeTeam) live.awayConceded += 1;
      else live.homeConceded += 1;
    } else if (ev.type === "card") {
      var carded = p26EnsureLivePlayer(live, team, ev.player || ev.scorer);
      if (carded) carded.yellow += 1;
    } else if (ev.type === "redcard") {
      var sentOff = p26EnsureLivePlayer(live, team, ev.player || ev.scorer);
      if (sentOff) sentOff.red += 1;
    }
    ["home", "away"].forEach(function (side) {
      live[side].forEach(function (e) {
        e.rating = p26ComputeLiveRating(e, false);
      });
    });
  }
  function p26ApplyPenaltyKickToLive(live, kick, result) {
    if (!live || !kick) return;
    var takerTeam =
      kick.team ||
      (kick.team_id === result.homeTeam.team_id
        ? result.homeTeam
        : result.awayTeam);
    var keeperTeam =
      kick.keeperTeamId === result.homeTeam.team_id
        ? result.homeTeam
        : kick.keeperTeamId === result.awayTeam.team_id
          ? result.awayTeam
          : takerTeam.team_id === result.homeTeam.team_id
            ? result.awayTeam
            : result.homeTeam;
    var taker = p26EnsureLivePlayer(live, takerTeam, kick.taker);
    if (taker) {
      if (kick.scored) taker.penScored += 1;
      else taker.penMissed += 1;
    }
    if (kick.keeper) {
      var keeper = p26EnsureLivePlayer(live, keeperTeam, kick.keeper);
      if (keeper) {
        if (!kick.scored && kick.saved) keeper.penSaved += 1;
        // Shootout goals are NOT open-play concessions: they must not
        // kill a clean-sheet bonus or drop every defender. Only the
        // keeper takes a small -0.15 hit for conceding a shootout pen.
        if (kick.scored) keeper.penConceded = (keeper.penConceded || 0) + 1;
      }
    }
    ["home", "away"].forEach(function (side) {
      live[side].forEach(function (e) {
        e.rating = p26ComputeLiveRating(e, false);
      });
    });
  }
  function p26FinaliseLiveRatings(live, result) {
    if (!live) return;
    live.isFinal = true;
    ["home", "away"].forEach(function (side) {
      live[side].forEach(function (e) {
        e.rating = p26ComputeLiveRating(e, true);
      });
    });
    result.ratings = {
      home: live.home.slice().sort(function (a, b) {
        return b.rating - a.rating;
      }),
      away: live.away.slice().sort(function (a, b) {
        return b.rating - a.rating;
      }),
    };
  }
  function p26ApplyRatings(result) {
    if (
      !result.events.some(function (e) {
        return e.type === "card" || e.type === "redcard";
      })
    ) {
      p26CardEvents(result, result.stats).forEach(function (e) {
        result.events.push(e);
      });
      result.events.sort(function (a, b) {
        return a.minute - b.minute;
      });
    }
    var live = p26BuildLiveRatings(result);
    result.events.forEach(function (ev) {
      p26ApplyEventToLive(live, ev, result);
    });
    if (result.penalties && result.penalties.kicks) {
      result.penalties.kicks.forEach(function (kick) {
        p26ApplyPenaltyKickToLive(live, kick, result);
      });
    }
    p26FinaliseLiveRatings(live, result);
    return result.ratings;
  }
  function p26SheetEventsHTML(e) {
    var parts = [];
    if (e.goals > 0)
      parts.push(
        '<span class="fz-sheet-badge fz-sheet-badge--goal" title="' +
          e.goals +
          ' goal(s)">⚽×' +
          e.goals +
          "</span>",
      );
    if (e.assists > 0)
      parts.push(
        '<span class="fz-sheet-badge fz-sheet-badge--assist" title="' +
          e.assists +
          ' assist(s)">🅰️×' +
          e.assists +
          "</span>",
      );
    if (e.yellow > 0)
      parts.push(
        '<span class="fz-sheet-badge fz-sheet-badge--yellow" title="' +
          e.yellow +
          ' yellow card(s)">🟨×' +
          e.yellow +
          "</span>",
      );
    if (e.red > 0)
      parts.push(
        '<span class="fz-sheet-badge fz-sheet-badge--red" title="' +
          e.red +
          ' red card(s)">🟥×' +
          e.red +
          "</span>",
      );
    if (e.penScored > 0)
      parts.push(
        '<span class="fz-sheet-badge fz-sheet-badge--pen-scored" title="' +
          e.penScored +
          ' penalty scored">🎯 PEN ✓×' +
          e.penScored +
          "</span>",
      );
    if (e.penMissed > 0)
      parts.push(
        '<span class="fz-sheet-badge fz-sheet-badge--pen-missed" title="' +
          e.penMissed +
          ' penalty missed">🎯 PEN ✕×' +
          e.penMissed +
          "</span>",
      );
    if (e.penSaved > 0)
      parts.push(
        '<span class="fz-sheet-badge fz-sheet-badge--pen-saved" title="' +
          e.penSaved +
          ' penalty saved">🧤 SAVE×' +
          e.penSaved +
          "</span>",
      );
    if (!parts.length)
      return '<span class="fz-sheet-events fz-sheet-events--empty">—</span>';
    return '<span class="fz-sheet-events">' + parts.join("") + "</span>";
  }
  function p26SheetRowHTML(e) {
    var ratingClass = "fz-sheet-rating";
    if (e.rating >= 8) ratingClass += " fz-sheet-rating--elite";
    else if (e.rating >= 7) ratingClass += " fz-sheet-rating--good";
    else if (e.rating < 6) ratingClass += " fz-sheet-rating--poor";
    return (
      '<li class="fz-sheet-row" data-live-key="' +
      FZ.escapeHtml(p26LiveKey(e.team_id, e.name)) +
      '" data-team-id="' +
      FZ.escapeHtml(String(e.team_id)) +
      '">' +
      '<span class="fz-sheet-pos">' +
      FZ.escapeHtml(e.position || "") +
      (e.isSub ? '<span class="fz-sheet-sub">SUB</span>' : "") +
      "</span>" +
      '<span class="fz-sheet-main"><span class="fz-sheet-name">' +
      FZ.escapeHtml(e.name || "") +
      "</span>" +
      p26SheetEventsHTML(e) +
      "</span>" +
      '<span class="' +
      ratingClass +
      '">' +
      e.rating.toFixed(1) +
      "</span></li>"
    );
  }
  function p26SheetHTML(team) {
    var fake = {
      homeTeam: team,
      awayTeam: team,
      homeGoals: 0,
      awayGoals: 0,
      events: [],
      stats: {},
    };
    var live = p26BuildLiveRatings(fake);
    var entries = live.home;
    return (
      '<div class="fz-sheet-col"><div class="fz-sheet-team">' +
      getFlagImgSmall(team.team_id, team.team_name) +
      " " +
      FZ.escapeHtml(team.team_name) +
      "</div>" +
      '<div class="fz-sheet-legend">⚽ goal &nbsp; 🅰️ assist &nbsp; 🟨 yellow &nbsp; 🟥 red &nbsp; 🎯 pen &nbsp; 🧤 save</div>' +
      '<ul class="fz-sheet-list">' +
      entries.map(p26SheetRowHTML).join("") +
      "</ul></div>"
    );
  }
  function p26SheetHTMLLive(team, entries) {
    return (
      '<div class="fz-sheet-col" data-sheet-team="' +
      FZ.escapeHtml(String(team.team_id)) +
      '"><div class="fz-sheet-team">' +
      getFlagImgSmall(team.team_id, team.team_name) +
      " " +
      FZ.escapeHtml(team.team_name) +
      "</div>" +
      '<div class="fz-sheet-legend">⚽ goal &nbsp; 🅰️ assist &nbsp; 🟨 yellow &nbsp; 🟥 red &nbsp; 🎯 pen &nbsp; 🧤 save</div>' +
      '<ul class="fz-sheet-list">' +
      entries.map(p26SheetRowHTML).join("") +
      "</ul></div>"
    );
  }
  function renderTeamSheets(result) {
    if (!el.commentaryFeed) return null;
    var live = p26BuildLiveRatings(result);
    var wrap = document.createElement("div");
    wrap.className = "fz-team-sheets";
    wrap.innerHTML =
      '<div class="fz-team-sheets-title">Starting XI <span class="fz-team-sheets-live">● LIVE — ratings update as the match happens</span></div>' +
      '<div class="fz-team-sheets-grid">' +
      p26SheetHTMLLive(result.homeTeam, live.home) +
      p26SheetHTMLLive(result.awayTeam, live.away) +
      "</div>";
    el.commentaryFeed.appendChild(wrap);
    live._wrap = wrap;
    return live;
  }
  function p26UpdateLiveRow(live, entry) {
    if (!live || !live._wrap || !entry) return;
    var row = live._wrap.querySelector(
      '[data-live-key="' +
        CSS.escape(p26LiveKey(entry.team_id, entry.name)) +
        '"]',
    );
    if (!row) {
      var col = live._wrap.querySelector(
        '[data-sheet-team="' +
          CSS.escape(String(entry.team_id)) +
          '"] .fz-sheet-list',
      );
      if (!col) return;
      var tmp = document.createElement("div");
      tmp.innerHTML = p26SheetRowHTML(entry);
      col.appendChild(tmp.firstChild);
      return;
    }
    var ratingEl = row.querySelector(".fz-sheet-rating");
    var oldVal = ratingEl ? parseFloat(ratingEl.textContent) : entry.rating;
    var mainEl = row.querySelector(".fz-sheet-main");
    if (mainEl)
      mainEl.innerHTML =
        '<span class="fz-sheet-name">' +
        FZ.escapeHtml(entry.name || "") +
        "</span>" +
        p26SheetEventsHTML(entry);
    if (ratingEl) {
      ratingEl.textContent = entry.rating.toFixed(1);
      ratingEl.classList.remove(
        "fz-sheet-rating--up",
        "fz-sheet-rating--down",
        "fz-sheet-rating--elite",
        "fz-sheet-rating--good",
        "fz-sheet-rating--poor",
      );
      if (entry.rating >= 8) ratingEl.classList.add("fz-sheet-rating--elite");
      else if (entry.rating >= 7)
        ratingEl.classList.add("fz-sheet-rating--good");
      else if (entry.rating < 6)
        ratingEl.classList.add("fz-sheet-rating--poor");
      if (entry.rating > oldVal) ratingEl.classList.add("fz-sheet-rating--up");
      else if (entry.rating < oldVal)
        ratingEl.classList.add("fz-sheet-rating--down");
      row.classList.remove("fz-sheet-row--flash");
      void row.offsetWidth;
      row.classList.add("fz-sheet-row--flash");
    }
    var posEl = row.querySelector(".fz-sheet-pos");
    if (posEl && entry.isSub && posEl.textContent.indexOf("SUB") === -1) {
      posEl.innerHTML =
        FZ.escapeHtml(entry.position || "") +
        '<span class="fz-sheet-sub">SUB</span>';
    }
  }
  function p26RefreshLiveSheet(live) {
    if (!live) return;
    ["home", "away"].forEach(function (side) {
      live[side].forEach(function (e) {
        p26UpdateLiveRow(live, e);
      });
    });
    if (live.isFinal && live._wrap) {
      ["home", "away"].forEach(function (side) {
        var best = live[side].slice().sort(function (a, b) {
          return b.rating - a.rating;
        })[0];
        if (!best) return;
        var row = live._wrap.querySelector(
          '[data-live-key="' +
            CSS.escape(p26LiveKey(best.team_id, best.name)) +
            '"]',
        );
        if (row) row.classList.add("fz-sheet-row--motm");
      });
    }
  }

  function p26ManOfTheMatch(result) {
    var goals = (result.events || []).filter(function (e) {
      return e.type === "goal";
    });
    var best = null;
    var bestScore = -1;
    goals.forEach(function (g) {
      var key = g.scorer || "";
      var n = goals.filter(function (x) {
        return x.scorer === key;
      }).length;
      if (n > bestScore) {
        bestScore = n;
        best = g;
      }
    });
    if (best)
      return {
        name: best.scorer,
        team: best.team ? best.team.team_name : "",
        goals: bestScore,
      };
    var xi = p26TopXI(result.homeTeam).concat(p26TopXI(result.awayTeam));
    xi.sort(function (a, b) {
      return p26BaseRating(b) - p26BaseRating(a);
    });
    return xi[0] ? { name: xi[0].name, team: "", goals: 0 } : null;
  }

  function p26RatingsHTML(result) {
    if (!result.ratings) return "";
    var side = function (label, rows) {
      if (!rows || !rows.length) return "";
      var list = rows
        .slice(0, 11)
        .map(function (r) {
          return (
            '<li class="fz-rating-row"><span class="fz-rating-main"><span class="fz-rating-name">' +
            FZ.escapeHtml(r.name) +
            "</span>" +
            p26SheetEventsHTML(r) +
            '</span><span class="fz-rating-num">' +
            r.rating.toFixed(1) +
            "</span></li>"
          );
        })
        .join("");
      return (
        '<div class="fz-ratings-col"><div class="fz-ratings-team">' +
        FZ.escapeHtml(label) +
        '</div><ul class="fz-ratings-list">' +
        list +
        "</ul></div>"
      );
    };
    return (
      '<div class="fz-ratings"><div class="fz-ratings-title">Player ratings — final</div><div class="fz-ratings-grid">' +
      side(result.homeTeam.team_name, result.ratings.home) +
      side(result.awayTeam.team_name, result.ratings.away) +
      "</div></div>"
    );
  }

  function renderMatchReport(result) {
    if (!el.commentaryFeed) return;
    var motm = p26ManOfTheMatch(result);
    var st = result.stats || {};
    var line = function (label, h, a) {
      return (
        '<li class="fz-report-row"><span>' +
        h +
        "</span><span>" +
        label +
        "</span><span>" +
        a +
        "</span></li>"
      );
    };
    var html =
      '<div class="fz-match-report"><div class="fz-report-title">Match report</div>' +
      '<div class="fz-report-score">' +
      FZ.escapeHtml(result.homeTeam.team_name) +
      " " +
      result.homeGoals +
      " — " +
      result.awayGoals +
      " " +
      FZ.escapeHtml(result.awayTeam.team_name) +
      "</div>" +
      '<ul class="fz-report-list">' +
      line(
        "xG",
        result.xG ? result.xG.home : "-",
        result.xG ? result.xG.away : "-",
      ) +
      line(
        "Possession",
        st.possession ? st.possession.home + "%" : "-",
        st.possession ? st.possession.away + "%" : "-",
      ) +
      line(
        "Shots",
        st.shots ? st.shots.home : "-",
        st.shots ? st.shots.away : "-",
      ) +
      "</ul>";
    if (motm) {
      html +=
        '<div class="fz-report-motm">Player of the match: <strong>' +
        FZ.escapeHtml(motm.name) +
        "</strong>" +
        (motm.goals > 1 ? " (" + motm.goals + " goals)" : "") +
        "</div>";
    }
    html += "</div>";
    html += p26RatingsHTML(result);
    var wrap = document.createElement("div");
    wrap.innerHTML = html;
    el.commentaryFeed.appendChild(wrap);
  }

  function showScoreboard(result) {
    el.setup.style.display = "none";
    el.game.style.display = "block";
    el.scoreboard.classList.add("active");
    el.result.classList.remove("active");

    el.sbHomeFlag.innerHTML = getFlagImgLarge(
      result.homeTeam.team_id,
      result.homeTeam.team_name,
    );
    el.sbHomeName.textContent = result.homeTeam.team_name;
    el.sbHomeScore.textContent = "0";
    el.sbAwayFlag.innerHTML = getFlagImgLarge(
      result.awayTeam.team_id,
      result.awayTeam.team_name,
    );
    el.sbAwayName.textContent = result.awayTeam.team_name;
    el.sbAwayScore.textContent = "0";
    el.sbClock.textContent = "0'";
  }

  // ─── COMMENTARY LINE ────────────────────────────────────
  function addCommentaryLine(text, vars, className) {
    var line = document.createElement("div");
    line.className = "fz-commentary-line" + (className ? " " + className : "");

    var minute = "";
    if (
      vars.hScore !== undefined &&
      vars.aScore !== undefined &&
      className === "fulltime"
    )
      minute = "FT";
    else if (vars.hScore !== undefined && className === "halftime")
      minute = "HT";
    else minute = el.sbClock.textContent;

    var formatted = formatTemplate(text, vars);
    line.innerHTML =
      '<span class="fz-commentary-minute">' + minute + "</span>" + formatted;

    el.commentaryFeed.appendChild(line);
    el.commentaryFeed.scrollTop = el.commentaryFeed.scrollHeight;
  }

  // ─── KEY EVENTS ────────────────────────────────────────
  function addKeyEvent(ev, result) {
    var chip = document.createElement("span");
    if (ev.type === "penalty") {
      chip.className =
        "fz-key-event penalty " +
        (ev.scored ? "pen-scored" : ev.saved ? "pen-saved" : "pen-missed");
      chip.innerHTML =
        (ev.scored ? "🎯 PEN ✓ " : ev.saved ? "🧤 PEN SAVE " : "🎯 PEN ✕ ") +
        (ev.taker || ev.scorer || ev.player || "");
      el.keyEvents.appendChild(chip);
      return;
    }
    chip.className =
      "fz-key-event " +
      (ev.type === "goal"
        ? "goal"
        : ev.type === "redcard"
          ? "redcard"
          : "card");
    var icon = ev.type === "goal" ? "⚽" : ev.type === "redcard" ? "🟥" : "🟨";
    var etLabel = ev.extraTime ? " (ET)" : "";
    chip.innerHTML =
      icon +
      " " +
      ev.minute +
      "'" +
      etLabel +
      " " +
      (ev.scorer ? ev.scorer : ev.player ? ev.player : "");
    el.keyEvents.appendChild(chip);
  }

  function showKeyEvents(events, result) {
    el.keyEvents.innerHTML = "";
    (events || []).forEach(function (ev) {
      addKeyEvent(ev, result);
    });
    if (result && result.penalties && result.penalties.kicks) {
      result.penalties.kicks.forEach(function (kick) {
        addKeyEvent(
          {
            type: "penalty",
            minute: 120,
            team: kick.team,
            taker: kick.taker,
            keeper: kick.keeper,
            scored: kick.scored,
            saved: kick.saved,
          },
          result,
        );
      });
    }
  }

  // ─── STATS DISPLAY ──────────────────────────────────────
  function showStats(stats) {
    el.matchStats.classList.add("active");
    setStatValues("shots", stats.shots.home, stats.shots.away);
    setStatValues(
      "poss",
      stats.possession.home + "%",
      stats.possession.away + "%",
    );
    setStatValues("corners", stats.corners.home, stats.corners.away);
    setStatValues("fouls", stats.fouls.home, stats.fouls.away);
    setStatValues("cards", stats.cards.home, stats.cards.away);
  }

  function setStatValues(statName, homeVal, awayVal) {
    document.getElementById("fz-stat-home-" + statName).textContent = homeVal;
    document.getElementById("fz-stat-away-" + statName).textContent = awayVal;

    var homeNum = typeof homeVal === "number" ? homeVal : parseInt(homeVal);
    var awayNum = typeof awayVal === "number" ? awayVal : parseInt(awayVal);
    var total = homeNum + awayNum || 1;
    var homePct = (homeNum / total) * 100;
    var awayPct = (awayNum / total) * 100;

    var homeBar = document.getElementById("fz-bar-home-" + statName);
    var awayBar = document.getElementById("fz-bar-away-" + statName);

    setTimeout(function () {
      homeBar.style.width = homePct + "%";
      awayBar.style.width = awayPct + "%";
      if (homeNum > awayNum) homeBar.classList.add("win");
      else if (awayNum > homeNum) awayBar.classList.add("win");
    }, 100);
  }

  // ─── RESULT DISPLAY ────────────────────────────────────
  // The overview card gets nation-colored styling: the score is tinted with the
  // winning team's flag color, and the winner line includes flags + nation links.
  function showResult(result) {
    var totalGoals = result.homeGoals + result.awayGoals;

    // Determine winner
    var winnerTeam = null;
    var isDraw = false;
    if (result.penalties) {
      winnerTeam =
        result.penalties.winner === "home" ? result.homeTeam : result.awayTeam;
    } else if (result.homeGoals > result.awayGoals) {
      winnerTeam = result.homeTeam;
    } else if (result.awayGoals > result.homeGoals) {
      winnerTeam = result.awayTeam;
    } else {
      isDraw = true;
    }

    // Score text
    el.finalScore.textContent = result.homeGoals + " - " + result.awayGoals;

    // Color the score with the winning team's nation color
    var winColor = winnerTeam
      ? (getNationColor(winnerTeam.team_name) || {}).primary
      : null;
    if (winColor) {
      el.finalScore.style.color = winColor;
      el.finalScore.style.textShadow = "0 0 24px " + winColor + "40";
    } else {
      el.finalScore.style.color = "";
      el.finalScore.style.textShadow = "";
    }

    // Winner line: flags + nation links + colored text
    var homeFlag = getFlagImgSmall(
      result.homeTeam.team_id,
      result.homeTeam.team_name,
    );
    var awayFlag = getFlagImgSmall(
      result.awayTeam.team_id,
      result.awayTeam.team_name,
    );
    var homeLink = getNationLink(
      result.homeTeam.team_name,
      result.homeTeam.team_id,
    );
    var awayLink = getNationLink(
      result.awayTeam.team_name,
      result.awayTeam.team_id,
    );
    var homeColor =
      (getNationColor(result.homeTeam.team_name) || {}).primary || "";
    var awayColor =
      (getNationColor(result.awayTeam.team_name) || {}).primary || "";

    var winnerHTML;
    if (result.penalties) {
      var penWinnerName = winnerTeam.team_name;
      var penColor =
        (getNationColor(penWinnerName) || {}).primary ||
        "var(--page-accent, #2bcf9c)";
      winnerHTML =
        '<span style="color:' +
        penColor +
        '; font-weight:700;">' +
        homeFlag +
        " " +
        (winnerTeam === result.homeTeam ? homeLink : awayLink) +
        " win</span> " +
        result.homeGoals +
        "-" +
        result.awayGoals +
        ' <span class="fz-sim-subtext">(AET, pens ' +
        result.penalties.home +
        "-" +
        result.penalties.away +
        ")</span>";
    } else if (result.homeGoals > result.awayGoals) {
      winnerHTML =
        '<span style="color:' +
        homeColor +
        '; font-weight:700;">' +
        homeFlag +
        " " +
        homeLink +
        " win</span> " +
        result.homeGoals +
        "-" +
        result.awayGoals;
    } else if (result.awayGoals > result.homeGoals) {
      winnerHTML =
        '<span style="color:' +
        awayColor +
        '; font-weight:700;">' +
        awayFlag +
        " " +
        awayLink +
        " win</span> " +
        result.awayGoals +
        "-" +
        result.homeGoals;
    } else {
      winnerHTML =
        '<span class="fz-sim-subtext">Draw</span> ' +
        homeFlag +
        " " +
        homeLink +
        " " +
        result.homeGoals +
        "-" +
        result.awayGoals +
        " " +
        awayFlag +
        " " +
        awayLink;
    }

    el.winner.innerHTML = winnerHTML;

    var xp = 50;
    var xpBreakdown =
      '<div class="fz-results-row"><span class="fz-results-row-label">Base</span><span class="fz-results-row-value">+50</span></div>';

    if (selectedMode === "detailed") {
      xp += 50;
      xpBreakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Detailed mode</span><span class="fz-results-row-value">+50</span></div>';
    }

    var homeRating = result.homeTeam.rating.overall;
    var awayRating = result.awayTeam.rating.overall;
    var isUpset = false;
    if (result.homeGoals > result.awayGoals && awayRating > homeRating)
      isUpset = true;
    else if (result.awayGoals > result.homeGoals && homeRating > awayRating)
      isUpset = true;
    if (isUpset) {
      xp += 100;
      xpBreakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Upset alert</span><span class="fz-results-row-value">+100</span></div>';
    }
    if (totalGoals >= 6) {
      xp += 50;
      xpBreakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Scorefest</span><span class="fz-results-row-value">+50</span></div>';
    }
    if (result.penalties) {
      xp += 25;
      xpBreakdown +=
        '<div class="fz-results-row"><span class="fz-results-row-label">Went to penalties</span><span class="fz-results-row-value">+25</span></div>';
    }
    if (predictedWinner) {
      var actualWinner =
        result.homeGoals > result.awayGoals
          ? "home"
          : result.awayGoals > result.homeGoals
            ? "away"
            : null;
      if (result.penalties) actualWinner = result.penalties.winner;
      if (actualWinner && actualWinner === predictedWinner) {
        xp += 75;
        xpBreakdown +=
          '<div class="fz-results-row"><span class="fz-results-row-label">Correct prediction</span><span class="fz-results-row-value">+75</span></div>';
      }
    }

    xpBreakdown +=
      '<div class="fz-results-row"><span class="fz-results-row-label">Total XP</span><span class="fz-results-row-value">' +
      xp +
      "</span></div>";
    el.xpBreakdown.innerHTML = xpBreakdown;

    el.result.classList.add("active");
    // P26 easter eggs: skill-based, no time gating
    try {
      var _homeWon = result.homeGoals > result.awayGoals;
      var _margin = Math.abs(result.homeGoals - result.awayGoals);
      if (_homeWon && result.awayGoals === 0)
        FZ.discoverEasterEgg("clean_sheet");
      if (_margin >= 4) FZ.discoverEasterEgg("big_win");
    } catch (e) {}
    FZ.recordGameScore("simulator", xp, selectedMode);
    refreshSubnav();
    FZ.checkCardUnlocks();
    FZ.addXP(xp, "Simulator " + selectedMode);
    if (FZ.updateStreak) FZ.updateStreak();
    checkAchievements(xp, totalGoals, isUpset ? 1 : 0, selectedMode);
    scrollWithOffset(el.result);
  }

  // ─── ACHIEVEMENT CHECKS ────────────────────────────────
  function checkAchievements(xp, totalGoals, isUpset, mode) {
    var allScores = FZ.getAllGameScores();
    var totalSims = 0;
    Object.keys(allScores).forEach(function (key) {
      if (key.indexOf("simulator") === 0)
        totalSims += allScores[key].plays || 0;
    });
    if (totalSims >= 1) FZ.unlockAchievement("first_sim");
    if (isUpset) FZ.unlockAchievement("upset_alert");
    if (totalGoals >= 6) FZ.unlockAchievement("scorefest");
    // Simulator God easter egg: 5+ goals in one game
    if (totalGoals >= 5) FZ.discoverEasterEgg("simulator_god");

    if (totalSims >= 10) FZ.unlockAchievement("tactical_analyst");
  }

  // ─── P26 TOURNAMENT JOURNEY ─────────────────────────────
  function p26CollectMatches(groups, knockoutRounds) {
    var out = [];
    (groups || []).forEach(function (g) {
      (g.matches || []).forEach(function (m) {
        out.push({ stage: "Group " + (g.letter || g.name || ""), m: m });
      });
    });
    (knockoutRounds || []).forEach(function (r) {
      (r.matches || []).forEach(function (m) {
        out.push({ stage: r.name || "Knockout", m: m });
      });
    });
    return out;
  }

  function p26UserFixtures(userTeam, groups, knockoutRounds) {
    var id = userTeam && userTeam.team_id;
    return p26CollectMatches(groups, knockoutRounds)
      .filter(function (row) {
        var m = row.m;
        if (!m || !m.homeTeam || !m.awayTeam) return false;
        return m.homeTeam.team_id === id || m.awayTeam.team_id === id;
      })
      .map(function (row) {
        var m = row.m;
        var home = m.homeTeam.team_id === id;
        var gf = home ? m.homeGoals : m.awayGoals;
        var ga = home ? m.awayGoals : m.homeGoals;
        var opp = home ? m.awayTeam : m.homeTeam;
        return {
          stage: row.stage,
          opponent: opp.team_name,
          opponent_id: opp.team_id,
          gf: gf,
          ga: ga,
          result: gf > ga ? "W" : gf < ga ? "L" : "D",
        };
      });
  }

  function p26SaveRun(payload) {
    try {
      FZ.Store.set("p26_tournament_run", payload);
    } catch (e) {}
  }

  function p26JourneyHTML(userTeam, fixtures) {
    if (!fixtures || !fixtures.length) return "";
    var rows = fixtures
      .map(function (f) {
        var row = '<li class="fz-run-row">';
        row += '<span class="fz-run-stage">' + f.stage + "</span>";
        row += '<span class="fz-run-opp">' + (f.opponent || "") + "</span>";
        row += '<span class="fz-run-score">' + f.gf + "-" + f.ga + "</span>";
        row +=
          '<span class="fz-run-res fz-run-res--' +
          f.result +
          '">' +
          f.result +
          "</span>";
        return row + "</li>";
      })
      .join("");
    var title = userTeam ? userTeam.team_name : "";
    return (
      '<div class="fz-run-panel"><div class="fz-run-title">Your run — ' +
      title +
      '</div><ol class="fz-run-list">' +
      rows +
      "</ol></div>"
    );
  }

  // Career mode: restore the mode and the team from the stored run so the
  // player can go again without re-picking everything.
  function p26ContinueRun() {
    var run = null;
    try {
      run = FZ.Store.get("p26_tournament_run", null);
    } catch (e) {
      return;
    }
    if (!run) return;

    selectedMode = "full-tournament";
    if (el.modeGrid) {
      el.modeGrid.querySelectorAll(".fz-sim-mode-btn").forEach(function (b) {
        b.classList.toggle("selected", b.dataset.mode === "full-tournament");
      });
    }
    if (el.teamSelection) el.teamSelection.style.display = "none";
    if (el.tournamentSelection) el.tournamentSelection.style.display = "block";
    if (el.startBtn) el.startBtn.textContent = "Simulate All 104 Matches";

    if (el.tournamentSelect && run.team_id) {
      var match = Array.prototype.slice
        .call(el.tournamentSelect.options)
        .filter(function (o) {
          return o.value === run.team_id;
        })[0];
      if (match) {
        el.tournamentSelect.value = run.team_id;
        if (el.tournamentInfo)
          updateTeamInfo(el.tournamentSelect, el.tournamentInfo);
      }
    }
    if (el.result) el.result.classList.remove("active");
    if (el.game) el.game.style.display = "none";
    if (el.setup) el.setup.style.display = "block";
    scrollWithOffset(el.setup);
  }

  function p26LastRunHTML() {
    var run = null;
    try {
      run = FZ.Store.get("p26_tournament_run", null);
    } catch (e) {
      return "";
    }
    if (!run || !run.team) return "";
    return (
      '<div class="fz-last-run">Your last run: <strong>' +
      run.team +
      "</strong> — " +
      (run.stage || "group stage") +
      (run.champion ? " · champion: " + run.champion : "") +
      ' <button type="button" class="fz-last-run-btn" id="fz-continue-run" data-team-id="' +
      (run.team_id || "") +
      '">Run it back</button>' +
      "</div>"
    );
  }

  // ─── UTILS ─────────────────────────────────────────────
  function sleep(ms) {
    // Instant playback collapses every animation delay in the detailed sim
    if (instantPlayback) ms = 0;
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  // ─── START SIMULATION ──────────────────────────────────
  async function startSimulation() {
    if (isSimulating) return;
    isSimulating = true;
    el.startBtn.disabled = true;

    // Scroll to the top of the page for every mode so the player can watch
    // the simulation (scoreboard / bracket / tournament) as it plays out,
    // instead of staying scrolled down at the setup form.
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (el.tournamentSummary) {
      el.tournamentSummary.innerHTML = "";
      el.tournamentSummary.classList.remove("active");
    }

    if (!simData) {
      var loaded = await loadData();
      if (!loaded) {
        el.startBtn.disabled = false;
        isSimulating = false;
        return;
      }
    }

    if (selectedMode === "full-tournament") {
      await runFullTournament();
      isSimulating = false;
      el.startBtn.disabled = false;
      return;
    }

    var homeTeam = teams.find(function (t) {
      return t.team_id === el.homeSelect.value;
    });
    var awayTeam = teams.find(function (t) {
      return t.team_id === el.awaySelect.value;
    });
    if (!homeTeam || !awayTeam) {
      el.startBtn.disabled = false;
      isSimulating = false;
      return;
    }
    if (homeTeam.team_id === awayTeam.team_id) {
      FZ.showToast({
        type: "info",
        title: "Same Team",
        message: "Pick two different teams!",
      });
      el.startBtn.disabled = false;
      isSimulating = false;
      return;
    }

    var result = simulateMatch(homeTeam, awayTeam, false);
    matchHistory.push(result);

    predictedWinner = null;
    el.predictHome.classList.remove("selected");
    el.predictAway.classList.remove("selected");

    if (selectedMode === "quick") showQuickSim(result);
    else if (selectedMode === "detailed") await showDetailedSim(result);

    isSimulating = false;
    el.startBtn.disabled = false;
  }

  // ─── SIMULATE AGAIN ────────────────────────────────────
  function simulateAgain() {
    pendingFullTournamentResult = null;
    el.result.classList.remove("active");
    el.scoreboard.classList.remove("active");
    el.matchStats.classList.remove("active");
    el.game.style.display = "none";
    el.setup.style.display = "block";
    el.tournament.classList.remove("active");
    if (el.detailTournament) el.detailTournament.classList.remove("active");
    el.commentaryFeed.innerHTML = "";
    el.keyEvents.innerHTML = "";
    // Reset nation-colored score styling from previous run
    el.finalScore.style.color = "";
    el.finalScore.style.textShadow = "";

    ["shots", "poss", "corners", "fouls", "cards"].forEach(function (stat) {
      var hb = document.getElementById("fz-bar-home-" + stat);
      var ab = document.getElementById("fz-bar-away-" + stat);
      if (hb) {
        hb.style.width = "0%";
        hb.classList.remove("win");
      }
      if (ab) {
        ab.style.width = "0%";
        ab.classList.remove("win");
      }
    });

    scrollWithOffset(el.setup);
  }

  // ─── INIT ──────────────────────────────────────────────
  async function init() {
    cacheElements();
    if (!el.setup) return;
    try {
      var lastRun = p26LastRunHTML();
      if (lastRun && !document.getElementById("fz-last-run")) {
        el.setup.insertAdjacentHTML(
          "afterbegin",
          lastRun.replace(
            '<div class="fz-last-run">',
            '<div class="fz-last-run" id="fz-last-run">',
          ),
        );
        var _cont = document.getElementById("fz-continue-run");
        if (_cont) _cont.addEventListener("click", p26ContinueRun);
      }
    } catch (e) {}

    initModeSelection();
    initInstantToggle();
    initPrediction();
    initQuickButtons();

    if (el.homeSelect)
      el.homeSelect.addEventListener("change", function () {
        updateTeamInfo(el.homeSelect, el.homeInfo);
      });
    if (el.awaySelect)
      el.awaySelect.addEventListener("change", function () {
        updateTeamInfo(el.awaySelect, el.awayInfo);
      });
    if (el.tournamentSelect)
      el.tournamentSelect.addEventListener("change", function () {
        updateTeamInfo(el.tournamentSelect, el.tournamentInfo);
      });

    el.startBtn.addEventListener("click", startSimulation);
    el.simAgain.addEventListener("click", simulateAgain);
    if (el.seeFullResult)
      el.seeFullResult.addEventListener("click", revealFullTournamentResult);
    if (el.viewAllResults)
      el.viewAllResults.addEventListener("click", showAllResultsModal);
    if (el.backToSetup) el.backToSetup.addEventListener("click", simulateAgain);

    // Result modal close — multiple ways
    if (el.resultModalClose)
      el.resultModalClose.addEventListener("click", closeResultModal);
    if (el.resultModalBackdrop) {
      el.resultModalBackdrop.addEventListener("click", closeResultModal);
    }
    if (el.resultModal) {
      // Also handle clicking on the modal container itself (outside content)
      el.resultModal.addEventListener("click", function (e) {
        if (e.target === el.resultModal || e.target === el.resultModalBackdrop)
          closeResultModal();
      });
    }
    // ESC key to close
    document.addEventListener("keydown", function (e) {
      if (
        e.key === "Escape" &&
        el.resultModal &&
        el.resultModal.classList.contains("active")
      ) {
        closeResultModal();
      }
    });

    refreshSubnav();

    await loadData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
