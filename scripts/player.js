/* PITCH26 — PLAYER PROFILE JS v7.0
   Uses global appState from main.js (no duplicate fetch) */

// ── Country name → flag code lookup (local fallback) ──
const PLAYER_COUNTRY_MAP = {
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
  tr: ["Turkey", "Türkiye"],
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
  ba: ["Bosnia-Herzegovina", "Bosnia and Herzegovina"],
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
const PLAYER_NAME_TO_CODE_MAP = Object.entries(PLAYER_COUNTRY_MAP).reduce(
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
  const code =
    PLAYER_NAME_TO_CODE_MAP[normalized] ||
    (PLAYER_COUNTRY_MAP[normalized] ? normalized : null) ||
    normalized.replace(/\s+/g, "-").slice(0, 2);
  return `https://flagcdn.com/w${size}/${code}.png`;
}

document.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const playerId =
    parseInt(urlParams.get("id") || urlParams.get("player")) || 1;
  if (typeof window.initAppState === "function") {
    await window.initAppState();
  }
  loadPlayerData(playerId);
  initMobileNav();
});

function loadPlayerData(playerId) {
  let player = null;
  let nation = null;
  if (window.appState && window.appState.players) {
    player = window.appState.players.find((p) => p.id === playerId);
  }
  if (player && window.appState && window.appState.nations) {
    nation = window.appState.nations.find(
      (t) => t.team_slug === player.team_slug,
    );
  }
  if (!player) {
    showFallbackPlayer();
    return;
  }
  hydratePage(player, nation);
  initCardTilt();
  initCardFlip();
}

function initCardTilt() {
  const card = document.getElementById("tc-card");
  if (!card) return;
  const holoOverlay = card.querySelector(".tc-holo-overlay");
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (prefersReduced) return;
  card.addEventListener("mousemove", (e) => {
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    card.style.transform = `perspective(1000px) rotateX(${(y - 0.5) * -8}deg) rotateY(${(x - 0.5) * 8}deg) translateY(-4px)`;
    if (holoOverlay) {
      holoOverlay.style.background = `linear-gradient(${135 + x * 30}deg, transparent 0%, transparent 35%, rgba(255,255,255,${0.04 + x * 0.04}) 50%, transparent 65%, transparent 100%)`;
    }
  });
  card.addEventListener("mouseleave", () => {
    card.style.transform = "";
    if (holoOverlay) {
      holoOverlay.style.background = "";
    }
  });
}

function initCardFlip() {
  const container = document.getElementById("tc-flip-container");
  const flipBtn = document.getElementById("tc-flip-button");
  if (!container || !flipBtn) return;
  const flipText = flipBtn.querySelector(".tc-flip-text");
  const iconFront = flipBtn.querySelector(".tc-flip-icon-front");
  const iconBack = flipBtn.querySelector(".tc-flip-icon-back");
  flipBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    container.classList.toggle("is-flipped");
    const isFlipped = container.classList.contains("is-flipped");
    if (flipText) flipText.textContent = isFlipped ? "Flip Back" : "Flip Card";
    if (iconFront) iconFront.style.display = isFlipped ? "none" : "";
    if (iconBack) iconBack.style.display = isFlipped ? "" : "none";
  });
}

// ── Position helpers ──
function isGK(player) {
  const pos = (player.detailed_position || player.position || "").toUpperCase();
  return pos === "GK" || pos === "GOALKEEPER";
}
function isDefender(player) {
  const pos = (player.detailed_position || player.position || "").toUpperCase();
  return ["CB", "RB", "LB", "WB", "RWB", "LWB", "DEF", "DEFENDER"].includes(
    pos,
  );
}

// ── Hydrate page ──
function hydratePage(player, nation) {
  const teamName = player.team_name || (nation ? nation.team_name : "Unknown");
  const gk = isGK(player);
  const def = isDefender(player);

  applyNationColors(nation);

  setText("player-name", player.name);
  setText(
    "player-meta",
    `${teamName} • ${player.detailed_position || player.position}`,
  );
  setText("badge-position", player.detailed_position || player.position);
  setText("badge-number", `#${player.shirt_number || "--"}`);
  setText("badge-nation", teamName);

  // Card serial + foil
  const serialStr = player.id
    ? `#${String(player.id).padStart(3, "0").slice(-3)}`
    : "#000";
  setText("tc-card-serial", serialStr);
  setText("tc-nation-label", teamName);
  setText("tc-back-nation-label", teamName);
  setText("tc-back-serial", serialStr);

  // ── CARD BACK DATA (2x2 grid, no scroll) ──
  const career = Array.isArray(player.career_history)
    ? player.career_history
    : [];
  setText("tc-back-clubs", career.length || "--");
  setText(
    "tc-back-total-apps",
    career.reduce((s, c) => s + (c.apps || 0), 0) || "--",
  );
  setText(
    "tc-back-total-goals",
    career.reduce((s, c) => s + (c.goals || 0), 0) || "--",
  );
  const intl = player.all_time_international || {};
  setText("tc-back-caps", intl.caps || "--");
  setText("tc-back-int-goals", intl.goals || "--");
  setText(
    "tc-back-int-rating",
    intl.avg_rating ? intl.avg_rating.toFixed(1) : "--",
  );
  setText("tc-back-height", player.height_cm ? `${player.height_cm}cm` : "--");
  setText("tc-back-weight", player.weight_kg ? `${player.weight_kg}kg` : "--");
  setText("tc-back-foot", player.preferred_foot || "--");
  const tour = player.tournament_2026 || {};
  setText(
    "tc-back-wc-apps",
    tour.appearances !== undefined ? tour.appearances : "--",
  );
  setText("tc-back-wc-goals", tour.goals !== undefined ? tour.goals : "--");
  setText(
    "tc-back-wc-rating",
    tour.avg_rating > 0 ? parseFloat(tour.avg_rating).toFixed(1) : "--",
  );
  const backQuote = document.getElementById("tc-back-quote-text");
  if (backQuote)
    backQuote.textContent = player.quote
      ? `"${player.quote}"`
      : "Quote coming soon.";

  // ── Photo ──
  const photoEl = document.getElementById("player-photo");
  if (photoEl) {
    const fallbackInitials = () => {
      photoEl.innerHTML = `<span class="player-initials">${getInitials(player.name)}</span>`;
    };
    // All image URLs in players.json are pre-verified at build time
    // (2026-09 data audit). A missing URL means the player has no
    // English Wikipedia page, so we go straight to the initials —
    // no runtime API calls, nothing in the console.
    if (player.wikipedia_image_url) {
      const img = document.createElement("img");
      img.src = player.wikipedia_image_url;
      img.alt = player.name;
      img.loading = "lazy";
      img.onerror = fallbackInitials;
      photoEl.innerHTML = "";
      photoEl.appendChild(img);
    } else {
      fallbackInitials();
    }
  }

  // ── STAT STRIP — position-aware (FIX #2) ──
  const clubStats = player.club_stats_2025_26 || {};
  const intlStats = player.all_time_international || {};
  const tournament = player.tournament_2026;

  setText(
    "stat-appearances",
    clubStats.appearances || intlStats.caps || player.caps || 0,
  );
  setText(
    "stat-rating",
    (clubStats.avg_rating || player.avg_match_rating || 0).toFixed(1),
  );
  setText(
    "stat-form",
    player.form_score || (tournament && tournament.form_score) || "--",
  );
  setText("stat-value", formatValue(player.market_value_eur));

  // For GK: stat 2 = Clean Sheets, stat 3 = Pen Saved
  // For DEF: stat 2 = Clean Sheets, stat 3 = Assists (keep assists)
  // For others: stat 2 = Goals, stat 3 = Assists (default)
  const stat2El = document.getElementById("tc-stat-2");
  const stat3El = document.getElementById("tc-stat-3");

  if (gk) {
    setText("stat-label-goals", "Clean Sheets");
    setText(
      "stat-goals",
      tournament
        ? tournament.clean_sheets !== undefined
          ? tournament.clean_sheets
          : 0
        : "--",
    );
    setText("stat-label-assists", "Pen Saved");
    setText(
      "stat-assists",
      tournament
        ? tournament.penalties_saved !== undefined
          ? tournament.penalties_saved
          : 0
        : "--",
    );
    if (stat2El) stat2El.classList.add("is-gk-accent");
    if (stat3El) stat3El.classList.add("is-gk-accent");
  } else if (def) {
    setText("stat-label-goals", "Clean Sheets");
    setText(
      "stat-goals",
      tournament
        ? tournament.clean_sheets !== undefined
          ? tournament.clean_sheets
          : 0
        : "--",
    );
    setText("stat-label-assists", "Assists");
    setText(
      "stat-assists",
      clubStats.assists || player.current_season_assists || 0,
    );
    if (stat2El) stat2El.classList.add("is-gk-accent");
  } else {
    setText("stat-label-goals", "Goals");
    setText("stat-goals", clubStats.goals || player.current_season_goals || 0);
    setText("stat-label-assists", "Assists");
    setText(
      "stat-assists",
      clubStats.assists || player.current_season_assists || 0,
    );
  }

  // ── TOURNAMENT BADGE ──
  if (tournament) {
    const tApps =
      tournament.appearances !== undefined ? tournament.appearances : 0;
    const tGoals = tournament.goals !== undefined ? tournament.goals : 0;
    if (gk) {
      const tCS =
        tournament.clean_sheets !== undefined ? tournament.clean_sheets : 0;
      setText(
        "player-tournament-badge",
        `${tApps} ${tApps === 1 ? "App" : "Apps"} • ${tCS} ${tCS === 1 ? "CS" : "CS"}`,
      );
    } else {
      setText(
        "player-tournament-badge",
        `${tApps} ${tApps === 1 ? "App" : "Apps"} • ${tGoals} ${tGoals === 1 ? "Goal" : "Goals"}`,
      );
    }
  } else {
    setText("player-tournament-badge", "--");
  }

  // ── SCOREBOARD — position-aware (FIX #2) ──
  const sbCellGoals = document.getElementById("sb-cell-goals");
  const sbCellCS = document.getElementById("sb-cell-cs");
  const sbCellPS = document.getElementById("sb-cell-ps");

  if (tournament) {
    setText(
      "wc-appearances",
      tournament.appearances !== undefined ? tournament.appearances : 0,
    );
    setText(
      "wc-minutes",
      tournament.minutes_played !== undefined ? tournament.minutes_played : 0,
    );
    setText("wc-goals", tournament.goals !== undefined ? tournament.goals : 0);
    setText(
      "wc-assists",
      tournament.assists !== undefined ? tournament.assists : 0,
    );
    setText(
      "wc-rating",
      tournament.avg_rating > 0
        ? parseFloat(tournament.avg_rating).toFixed(1)
        : "DNP",
    );
    setText(
      "wc-yellow",
      tournament.yellow_cards !== undefined ? tournament.yellow_cards : 0,
    );
    setText(
      "wc-red",
      tournament.red_cards !== undefined ? tournament.red_cards : 0,
    );
    setText(
      "wc-clean-sheets",
      tournament.clean_sheets !== undefined ? tournament.clean_sheets : 0,
    );
    setText(
      "wc-penalties-saved",
      tournament.penalties_saved !== undefined ? tournament.penalties_saved : 0,
    );

    // Show/hide cells based on position
    if (gk) {
      // Show clean sheets (highlighted) + pen saved, de-emphasize goals
      if (sbCellCS) {
        sbCellCS.style.display = "";
        sbCellCS.classList.add("is-gk-highlight");
      }
      if (sbCellPS) sbCellPS.style.display = "";
      if (sbCellGoals) sbCellGoals.classList.add("is-gk-muted");
    } else if (def) {
      // Show clean sheets (highlighted), de-emphasize goals, hide pen saved
      if (sbCellCS) {
        sbCellCS.style.display = "";
        sbCellCS.classList.add("is-gk-highlight");
      }
      if (sbCellPS) sbCellPS.style.display = "none";
      if (sbCellGoals) sbCellGoals.classList.add("is-gk-muted");
    } else {
      if (sbCellCS) sbCellCS.style.display = "none";
      if (sbCellPS) sbCellPS.style.display = "none";
      if (sbCellGoals) {
        sbCellGoals.classList.remove("is-gk-muted");
      }
    }
  } else {
    setText("wc-appearances", "--");
    setText("wc-minutes", "--");
    setText("wc-goals", "--");
    setText("wc-assists", "--");
    setText("wc-rating", "DNP");
    setText("wc-yellow", "--");
    setText("wc-red", "--");
    if (sbCellCS) sbCellCS.style.display = "none";
    if (sbCellPS) sbCellPS.style.display = "none";
  }

  // ── MATCH LOG TABLE ──
  const matchLogEl = document.getElementById("wc-match-log");
  if (
    matchLogEl &&
    tournament &&
    Array.isArray(tournament.match_log) &&
    tournament.match_log.length > 0
  ) {
    let tableHtml = `<div class="wc-match-log-table-wrapper"><table class="wc-match-log-table"><thead><tr><th>Opponent</th><th>Date</th><th style="text-align:center;">Rating</th><th style="text-align:center;">Min</th><th style="text-align:center;">G</th><th style="text-align:center;">A</th><th style="text-align:center;">Y</th><th style="text-align:center;">R</th><th>Key Events</th></tr></thead><tbody>`;
    tournament.match_log.forEach((match) => {
      const opponentName = match.opponent || "Unknown";
      const flagUrl = getFlagUrl(opponentName, 40);
      const formattedDate = formatDate(match.date) || match.date || "--";
      const ratingVal =
        match.rating !== undefined && parseFloat(match.rating) > 0
          ? parseFloat(match.rating).toFixed(1)
          : "DNP";
      const ratingClass = getRatingClass(match.rating);
      const min = match.minutes !== undefined ? match.minutes : "--";
      const goals = match.goals !== undefined ? match.goals : 0;
      const assists = match.assists !== undefined ? match.assists : 0;
      const yellowCard =
        match.yellow > 0
          ? `<span class="card-chip card-chip--yellow">${match.yellow}</span>`
          : "0";
      const redCard =
        match.red > 0
          ? `<span class="card-chip card-chip--red">${match.red}</span>`
          : "0";
      const keyEvents = Array.isArray(match.key_events)
        ? match.key_events.join(", ")
        : match.key_events || "--";
      tableHtml += `<tr><td style="display:flex;align-items:center;gap:8px;"><img src="${flagUrl}" alt="${opponentName}" style="width:20px;height:auto;border-radius:2px;" onerror="this.src='https://flagcdn.com/w40/un.png';this.onerror=null;"/><span>${opponentName}</span></td><td style="white-space:nowrap;">${formattedDate}</td><td class="rating-cell ${ratingClass}">${ratingVal}</td><td style="text-align:center;">${min}</td><td style="text-align:center;font-weight:${goals > 0 ? "bold" : "normal"};">${goals}</td><td style="text-align:center;font-weight:${assists > 0 ? "bold" : "normal"};">${assists}</td><td style="text-align:center;">${yellowCard}</td><td style="text-align:center;">${redCard}</td><td class="event-cell">${keyEvents}</td></tr>`;
    });
    tableHtml += `</tbody></table></div>`;
    matchLogEl.innerHTML = tableHtml;
  } else if (matchLogEl) {
    matchLogEl.innerHTML = '<p class="no-data">Tournament data coming soon</p>';
  }

  // ── SCOUTING REPORT — redesigned (FIX #3) ──
  setText(
    "physical-height",
    player.height_cm ? `${player.height_cm} cm` : "N/A",
  );
  setText(
    "physical-weight",
    player.weight_kg ? `${player.weight_kg} kg` : "N/A",
  );
  setText("physical-foot", player.preferred_foot || "N/A");
  setText("scout-age", player.age || "--");

  // Height/weight percentile sub-labels
  const heightPctEl = document.getElementById("scout-height-pct");
  if (heightPctEl && player.height_cm) {
    const pct = Math.min((player.height_cm / 210) * 100, 100);
    heightPctEl.textContent = `${pct.toFixed(0)}% of max`;
  }
  const weightPctEl = document.getElementById("scout-weight-pct");
  if (weightPctEl && player.weight_kg) {
    const pct = Math.min((player.weight_kg / 120) * 100, 100);
    weightPctEl.textContent = `${pct.toFixed(0)}% of max`;
  }
  // Age group sub-label
  const ageGroupEl = document.getElementById("scout-age-group");
  if (ageGroupEl && player.age) {
    if (player.age < 21) ageGroupEl.textContent = "Young Prospect";
    else if (player.age < 28) ageGroupEl.textContent = "Prime Years";
    else if (player.age < 33) ageGroupEl.textContent = "Experienced";
    else ageGroupEl.textContent = "Veteran";
  }
  // Market value + tier
  setText("scout-value", formatValue(player.market_value_eur));
  const valueTierEl = document.getElementById("scout-value-tier");
  if (valueTierEl && player.market_value_eur) {
    if (player.market_value_eur >= 50e6) valueTierEl.textContent = "Elite Tier";
    else if (player.market_value_eur >= 10e6)
      valueTierEl.textContent = "High Value";
    else if (player.market_value_eur >= 1e6)
      valueTierEl.textContent = "Mid Value";
    else valueTierEl.textContent = "Prospect";
  } else if (valueTierEl) {
    valueTierEl.textContent = "N/A";
  }

  // Preferred foot indicator — highlight active side
  const footLeft = document.getElementById("scout-foot-left");
  const footRight = document.getElementById("scout-foot-right");
  if (footLeft && footRight && player.preferred_foot) {
    const foot = player.preferred_foot.toLowerCase();
    if (foot.includes("left")) {
      footLeft.classList.add("is-active");
      footRight.classList.remove("is-active");
    } else if (foot.includes("right")) {
      footRight.classList.add("is-active");
      footLeft.classList.remove("is-active");
    } else {
      footLeft.classList.add("is-active");
      footRight.classList.add("is-active");
    }
  }

  // Playing style
  setText(
    "playing-style-text",
    player.playing_style || "Playing style analysis coming soon.",
  );

  // ── DOSSIER STAMP + FLAG (FIX #4) ──
  const dossierStamp = document.getElementById("dossier-nation-stamp");
  if (dossierStamp) dossierStamp.textContent = teamName;
  const dossierFlag = document.getElementById("dossier-flag");
  if (dossierFlag) {
    const flagImg = document.createElement("img");
    flagImg.src = getFlagUrl(teamName, 80);
    flagImg.alt = `${teamName} flag`;
    flagImg.onerror = () => {
      dossierFlag.style.display = "none";
    };
    dossierFlag.innerHTML = "";
    dossierFlag.appendChild(flagImg);
  }

  // ── BIOGRAPHY ──
  setText("bio-dob", formatDate(player.dob) || "Unknown");
  setText("bio-age", player.age || "--");
  setText("bio-nationality", player.nationality || teamName);
  setText("bio-number", `#${player.shirt_number || "--"}`);
  setText("bio-position", player.detailed_position || player.position);
  const clubName = player.current_club
    ? player.current_club.name
    : player.club || "N/A";
  setText("bio-club", clubName);
  setText("bio-description", buildDescription(player, teamName));

  // Dossier key stats — fills the narrative bottom
  const intStats2 = player.all_time_international || {};
  setText("bio-key-caps", intStats2.caps || player.caps || 0);
  setText("bio-key-goals", intStats2.goals || player.international_goals || 0);
  setText(
    "bio-key-clubs",
    Array.isArray(player.career_history) ? player.career_history.length : 0,
  );
  setText("bio-key-value", formatValue(player.market_value_eur));

  const wikiLink = document.getElementById("bio-wikipedia");
  if (wikiLink) {
    if (player.wikipedia_url) {
      wikiLink.href = player.wikipedia_url;
      wikiLink.target = "_blank";
      wikiLink.rel = "noopener noreferrer";
      wikiLink.style.display = "inline-flex";
    } else {
      wikiLink.style.display = "none";
    }
  }

  // ── CAREER TIMELINE ──
  const timelineEl = document.getElementById("career-timeline");
  if (timelineEl) {
    if (
      Array.isArray(player.career_history) &&
      player.career_history.length > 0
    ) {
      let timelineHtml = "";
      player.career_history.forEach((history) => {
        const club = history.club || "Unknown Club";
        const years = history.years || "--";
        const apps = history.apps !== undefined ? history.apps : 0;
        const goals = history.goals !== undefined ? history.goals : 0;
        const goalsText =
          goals > 0 ? ` • ${goals} ${goals === 1 ? "Goal" : "Goals"}` : "";
        timelineHtml += `<div class="career-node"><h4 class="club-name">${club}</h4><span class="years">${years}</span><p class="stats">${apps} ${apps === 1 ? "App" : "Apps"}${goalsText}</p></div>`;
      });
      timelineEl.innerHTML = timelineHtml;
    } else {
      timelineEl.innerHTML =
        '<p class="no-data">Career history coming soon.</p>';
    }
  }

  // ── ACHIEVEMENTS ──
  const achievementsEl = document.getElementById("achievements-grid");
  if (achievementsEl) {
    if (Array.isArray(player.achievements) && player.achievements.length > 0) {
      let achievementsHtml = "";
      player.achievements.forEach((ach) => {
        const title = ach.title || "Achievement";
        const year = ach.year || "--";
        const type = ach.type || "club";
        const icon = ach.icon || "trophy";
        const desc = ach.description || "";
        const typeClass =
          type === "international"
            ? "achievement-type--international"
            : type === "individual"
              ? "achievement-type--individual"
              : "achievement-type--club";
        const iconSvg = getAchievementIcon(icon);
        let rarity = "common";
        let rarityLabel = "Common";
        const legendaryIcons = [
          "ballon_dor",
          "golden_boot",
          "golden_ball",
          "golden_glove",
          "young_player",
        ];
        if (type === "international" || legendaryIcons.includes(icon)) {
          rarity = "legendary";
          rarityLabel = "Legendary";
        } else if (type === "individual") {
          rarity = "rare";
          rarityLabel = "Rare";
        }
        achievementsHtml += `<div class="achievement-badge achievement-icon--${icon} rarity-${rarity}-card"><span class="achievement-rarity rarity-${rarity}">${rarityLabel}</span><span class="achievement-icon">${iconSvg}</span><h4 class="achievement-title">${title}</h4><span class="achievement-year">${year}</span>${desc ? `<p class="achievement-desc">${desc}</p>` : ""}<span class="achievement-type ${typeClass}">${type}</span></div>`;
      });
      achievementsEl.innerHTML = achievementsHtml;
    } else {
      achievementsEl.innerHTML =
        '<p class="no-data">Achievements coming soon.</p>';
    }
  }

  // ── INTERNATIONAL CAREER ──
  const intStats = player.all_time_international || {};
  setText("int-caps", intStats.caps || player.caps || 0);
  setText("int-goals", intStats.goals || player.international_goals || 0);
  setText("int-nation", teamName);
  const passportNation = document.getElementById("passport-nation-name");
  if (passportNation) passportNation.textContent = teamName;
  // Passport flag
  const passportFlag = document.getElementById("passport-flag-img");
  if (passportFlag) {
    passportFlag.src = getFlagUrl(teamName, 80);
    passportFlag.alt = `${teamName} flag`;
    passportFlag.style.display = "";
  }
  if (player.international_debut) {
    const debut = player.international_debut;
    setText("int-debut-date", formatDate(debut.date) || debut.date || "N/A");
    setText("int-debut-opponent", debut.opponent || "N/A");
    setText("int-debut-age", debut.age ? `${debut.age} years` : "N/A");
  } else {
    setText("int-debut-date", "N/A");
    setText("int-debut-opponent", "N/A");
    setText("int-debut-age", "N/A");
  }

  // ── PLAYER QUOTE ──
  const quoteEl = document.getElementById("player-quote");
  const quoteCite = document.getElementById("quote-cite");
  if (quoteEl) {
    if (player.quote) {
      quoteEl.textContent = `"${player.quote}"`;
      if (quoteCite) quoteCite.textContent = `— ${player.name}, ${teamName}`;
      const s =
        quoteEl.closest(".player-quote-section") || quoteEl.parentElement;
      if (s) s.style.display = "block";
    } else {
      const s =
        quoteEl.closest(".player-quote-section") || quoteEl.parentElement;
      if (s) s.style.display = "none";
    }
  }

  // ── COLLECTOR'S CORNER (FIX #7) ──
  // Card details
  setText("cc-serial", serialStr);
  setText("cc-nation", teamName);
  setText("cc-position", player.detailed_position || player.position || "--");
  setText("cc-number", `#${player.shirt_number || "--"}`);
  // Rarity computation
  const rarityEl = document.getElementById("cc-rarity");
  if (rarityEl) {
    let cardRarity = "common";
    let cardRarityLabel = "Common";
    const achCount = Array.isArray(player.achievements)
      ? player.achievements.length
      : 0;
    const hasLegendary =
      Array.isArray(player.achievements) &&
      player.achievements.some((a) =>
        ["ballon_dor", "golden_boot", "golden_ball", "golden_glove"].includes(
          a.icon,
        ),
      );
    if (hasLegendary || player.market_value_eur >= 50e6 || achCount >= 10) {
      cardRarity = "legendary";
      cardRarityLabel = "Legendary";
    } else if (player.market_value_eur >= 10e6 || achCount >= 5) {
      cardRarity = "rare";
      cardRarityLabel = "Rare";
    }
    rarityEl.textContent = cardRarityLabel;
    rarityEl.className = `collectors-detail-value collectors-rarity-badge rarity-${cardRarity}`;
  }
  // Wiki link in collector's corner
  const ccWiki = document.getElementById("cc-wiki");
  if (ccWiki) {
    if (player.wikipedia_url) {
      ccWiki.href = player.wikipedia_url;
      ccWiki.style.display = "inline-flex";
    } else {
      ccWiki.style.display = "none";
    }
  }

  // Social media links
  const socialInstaEl = document.getElementById("social-instagram");
  const socialTwitterEl = document.getElementById("social-twitter");
  const noSocialEl = document.getElementById("collectors-no-social");
  let hasInsta = false;
  let hasTwitter = false;
  const instagramIcon = `<svg viewBox="0 0 24 24" fill="currentColor" class="social-icon-svg"><path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.43.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.43.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.72 3.72 0 0 1-1.38-.9 3.72 3.72 0 0 1-.9-1.38c-.16-.43-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.43-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16Zm0 1.62c-3.15 0-3.5.01-4.74.07-.9.04-1.39.19-1.71.32-.43.17-.74.37-1.06.69-.32.32-.52.63-.69 1.06-.13.32-.28.81-.32 1.71-.06 1.24-.07 1.59-.07 4.74s.01 3.5.07 4.74c.04.9.19 1.39.32 1.71.17.43.37.74.69 1.06.32.32.63.52 1.06.69.32.13.81.28 1.71.32 1.24.06 1.59.07 4.74.07s3.5-.01 4.74-.07c.9-.04 1.39-.19 1.71-.32.43-.17.74-.37 1.06-.69.32-.32.52-.63.69-1.06.13-.32.28-.81.32-1.71.06-1.24.07-1.59.07-4.74s-.01-3.5-.07-4.74c-.04-.9-.19-1.39-.32-1.71a2.86 2.86 0 0 0-.69-1.06 2.86 2.86 0 0 0-1.06-.69c-.32-.13-.81-.28-1.71-.32-1.24-.06-1.59-.07-4.74-.07Zm0 2.76a5.46 5.46 0 1 1 0 10.92 5.46 5.46 0 0 1 0-10.92Zm0 9a3.54 3.54 0 1 0 0-7.08 3.54 3.54 0 0 0 0 7.08Zm6.95-9.22a1.28 1.28 0 1 1-2.56 0 1.28 1.28 0 0 1 2.56 0Z"/></svg>`;
  const twitterIcon = `<svg viewBox="0 0 24 24" fill="currentColor" class="social-icon-svg"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;
  if (player.social_media) {
    const instaLink = getSocialLink(player.social_media.instagram, "instagram");
    const twitterLink = getSocialLink(player.social_media.twitter, "twitter");
    if (socialInstaEl) {
      if (instaLink) {
        socialInstaEl.href = instaLink;
        socialInstaEl.innerHTML = `${instagramIcon}<span class="social-handle">${player.social_media.instagram}</span>`;
        socialInstaEl.style.display = "inline-flex";
        hasInsta = true;
      } else {
        socialInstaEl.style.display = "none";
      }
    }
    if (socialTwitterEl) {
      if (twitterLink) {
        socialTwitterEl.href = twitterLink;
        socialTwitterEl.innerHTML = `${twitterIcon}<span class="social-handle">${player.social_media.twitter}</span>`;
        socialTwitterEl.style.display = "inline-flex";
        hasTwitter = true;
      } else {
        socialTwitterEl.style.display = "none";
      }
    }
  } else {
    if (socialInstaEl) socialInstaEl.style.display = "none";
    if (socialTwitterEl) socialTwitterEl.style.display = "none";
  }
  if (noSocialEl) {
    noSocialEl.style.display = hasInsta || hasTwitter ? "none" : "block";
  }

  // Page title
  document.title = `${player.name} — Pitch26`;
  // Back link
  const backLink = document.getElementById("back-to-squad");
  if (backLink && player.team_slug) {
    backLink.href = `../encyclopedia.html?slug=${player.team_slug}#squad`;
  }
  // Section bg letter — show position
  const sbBgPos = document.getElementById("sb-bg-pos");
  if (sbBgPos)
    sbBgPos.textContent = (
      player.detailed_position ||
      player.position ||
      "POS"
    ).toUpperCase();
}

// ── Color functions (unchanged from v4.2) ──
function applyNationColors(nation) {
  const root = document.documentElement.style;
  const primaryRaw = nation && findNationColor(nation, "primary");
  const secondaryRaw = nation && findNationColor(nation, "secondary");
  const primary = isValidColor(primaryRaw) ? primaryRaw.trim() : null;
  const secondary = isValidColor(secondaryRaw) ? secondaryRaw.trim() : null;
  if (primary) {
    root.setProperty("--nation-primary", primary);
    root.setProperty("--nation-primary-shadow", toRgba(primary, 0.25));
    root.setProperty("--nation-on-color", onNationColor(primary));
    root.setProperty("--nation-primary-mixed-paper", mixTowardPaper(primary));
    root.setProperty(
      "--nation-secondary-mixed-paper",
      secondary ? mixTowardPaper(secondary) : mixTowardPaper(primary),
    );
  } else {
    root.removeProperty("--nation-primary");
    root.removeProperty("--nation-primary-mixed");
    root.removeProperty("--nation-primary-shadow");
    root.removeProperty("--nation-on-color");
    root.removeProperty("--nation-primary-mixed-paper");
    root.removeProperty("--nation-secondary-mixed-paper");
    if (nation)
      console.warn(
        `Pitch26: no usable primary color for ${nation.team_name || nation.team_slug || "this nation"}`,
      );
  }
  if (secondary) {
    root.setProperty("--nation-secondary", secondary);
    root.setProperty(
      "--nation-secondary-mixed",
      mixTowardInk(secondary, adaptiveMixRatio(secondary)),
    );
    root.setProperty("--nation-secondary-shadow", toRgba(secondary, 0.22));
  } else {
    root.removeProperty("--nation-secondary");
    root.removeProperty("--nation-secondary-mixed");
    root.removeProperty("--nation-secondary-shadow");
  }
}
function findNationColor(nation, which) {
  const directKeys =
    which === "primary"
      ? [
          "primary_colour",
          "primary_color",
          "primaryColor",
          "color_primary",
          "primaryColour",
        ]
      : [
          "secondary_colour",
          "secondary_color",
          "secondaryColor",
          "color_secondary",
          "secondaryColour",
        ];
  for (const key of directKeys) {
    if (nation[key]) return nation[key];
  }
  const nested = [nation.colors, nation.colours, nation.kit_colors];
  for (const c of nested) {
    if (c && c[which]) return c[which];
  }
  return null;
}
function hexToRgb(color) {
  if (!color) return null;
  if (typeof color !== "string") return null;
  const hex = color.replace("#", "").trim();
  if (/^[0-9a-fA-F]{6}$/.test(hex))
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  if (/^[0-9a-fA-F]{3}$/.test(hex))
    return {
      r: parseInt(hex[0] + hex[0], 16),
      g: parseInt(hex[1] + hex[1], 16),
      b: parseInt(hex[2] + hex[2], 16),
    };
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return { r: parseInt(m[1]), g: parseInt(m[2]), b: parseInt(m[3]) };
  return null;
}
function isValidColor(color) {
  return color && typeof color === "string" && hexToRgb(color) !== null;
}
function adaptiveMixRatio(color) {
  const rgb = hexToRgb(color);
  if (!rgb) return 0.7;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.65 ? 0.45 : 0.7;
}
/* Text variants must LIFT the accent on dark surfaces, not sink it toward ink.
   55% toward white measured 7:1+ across all 48 nation palettes on #11162b. */

/* Text that sits ON the nation colour must flip to dark for light flags. */
function onNationColor(color) {
  const rgb = hexToRgb(color);
  if (!rgb) return "#ffffff";
  const l = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return l > 0.6 ? "#12141c" : "#ffffff";
}

function mixTowardInk(color, ratio) {
  const rgb = hexToRgb(color);
  if (!rgb) return null;
  const t = 0.55,
    w = 255;
  return `rgb(${Math.round(rgb.r * (1 - t) + w * t)}, ${Math.round(rgb.g * (1 - t) + w * t)}, ${Math.round(rgb.b * (1 - t) + w * t)})`;
}

/* Paper panels stay cream in both themes, so their accent text moves toward
   dark ink instead. Used by the biography and dossier blocks. */
function relativeLuminance(rgb) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(rgb.r) + 0.7152 * f(rgb.g) + 0.0722 * f(rgb.b);
}
function contrastRatio(a, b) {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function mixTowardPaper(color) {
  // Paper panels stay cream in both themes. A fixed 55% mix was too pale for light
  // flags (Argentina's caps read as grey), so mix until it clears 7:1 on paper.
  const rgb = hexToRgb(color);
  if (!rgb) return null;
  const ink = { r: 26, g: 31, b: 58 };
  const paper = { r: 247, g: 241, b: 228 };
  const PAPER_TARGET = 7;
  for (let t = 0.55; t <= 0.95; t += 0.05) {
    const mixed = {
      r: Math.round(rgb.r * (1 - t) + ink.r * t),
      g: Math.round(rgb.g * (1 - t) + ink.g * t),
      b: Math.round(rgb.b * (1 - t) + ink.b * t),
    };
    if (contrastRatio(mixed, paper) >= PAPER_TARGET) {
      return `rgb(${mixed.r}, ${mixed.g}, ${mixed.b})`;
    }
  }
  return "rgb(26, 31, 58)";
}
function toRgba(color, alpha) {
  const rgb = hexToRgb(color);
  if (!rgb) return null;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

// ── Utility functions ──
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}
function getInitials(name) {
  if (!name) return "--";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
function formatValue(value) {
  if (!value || value === 0) return "N/A";
  if (value >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `€${(value / 1e6).toFixed(0)}M`;
  if (value >= 1e3) return `€${(value / 1e3).toFixed(0)}K`;
  return `€${value}`;
}
function formatDate(dob) {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d)) return dob;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
function buildDescription(player, teamName) {
  const pos = player.detailed_position || player.position || "player";
  const club = player.current_club?.name || player.club || teamName;
  const clubStats = player.club_stats_2025_26 || {};
  const intStats = player.all_time_international || {};
  const goals = clubStats.goals || player.current_season_goals || 0;
  const assists = clubStats.assists || player.current_season_assists || 0;
  const caps = intStats.caps || player.caps || 0;
  const intGoals = intStats.goals || player.international_goals || 0;
  let desc = `${player.name} is a ${pos} for ${club}. ${caps > 0 ? `With ${caps} international caps and ${intGoals} goals for ${teamName},` : `Representing ${teamName},`} ${player.name} has contributed ${goals} goals and ${assists} assists in the current club season. ${clubStats.avg_rating || player.avg_match_rating ? `Averaging a ${(clubStats.avg_rating || player.avg_match_rating).toFixed(1)} match rating,` : ""} ${player.name} is a key asset to the squad.`;
  if (player.playing_style) desc += ` ${player.playing_style}`;
  if (player.tournament_2026) {
    const t = player.tournament_2026;
    const tA = t.appearances !== undefined ? t.appearances : 0;
    const tG = t.goals !== undefined ? t.goals : 0;
    const tAs = t.assists !== undefined ? t.assists : 0;
    const tR =
      t.avg_rating !== undefined ? parseFloat(t.avg_rating).toFixed(1) : null;
    desc += ` During the 2026 World Cup, ${player.name} featured in ${tA} ${tA === 1 ? "match" : "matches"}${tG > 0 || tAs > 0 ? `, contributing ${tG} ${tG === 1 ? "goal" : "goals"} and ${tAs} ${tAs === 1 ? "assist" : "assists"}` : ""}${tR ? ` with an average match rating of ${tR}` : ""}.`;
  } else {
    desc += ` Heads into the 2026 World Cup as a key part of the ${teamName} squad.`;
  }
  return desc;
}
function getRatingClass(rating) {
  if (rating === undefined || rating === null) return "rating-dnp";
  const v = parseFloat(rating);
  if (isNaN(v) || v === 0) return "rating-dnp";
  if (v >= 6.5) return "rating-high";
  if (v >= 5.5) return "rating-mid";
  return "rating-low";
}
function getSocialLink(handle, platform) {
  if (!handle) return "";
  const clean = handle.replace(/^@/, "").trim();
  if (!clean) return "";
  if (platform === "instagram") return `https://instagram.com/${clean}`;
  if (platform === "twitter") return `https://x.com/${clean}`;
  return "";
}
function getAchievementIcon(iconCode) {
  const icons = {
    trophy: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h16v8a8 8 0 0 1-16 0V4Z"/><path d="M8 6H4a3 3 0 0 0 0 6h4"/><path d="M24 6h4a3 3 0 0 1 0 6h-4"/><path d="M13 20.5V24l-2 1.5L10 28h12l-1-2.5-2-1.5v-3.5"/><path d="M10 28h12"/><path d="M16 4v16"/></svg>`,
    golden_boot: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 24h24"/><path d="M6 24l1.5-12a3 3 0 0 1 3-2.5h9a4 4 0 0 1 4 4V24"/><path d="M23.5 24v-4a3 3 0 0 1 3-3h1.5a3 3 0 0 1 3 3v4"/></svg>`,
    ballon_dor: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 2L14 8L8 6L10 12L4 14L10 16L8 22L14 20L16 26L18 20L24 22L22 16L28 14L22 12L24 6L18 8Z"/><circle cx="16" cy="14" r="4" fill="currentColor" opacity="0.15"/></svg>`,
    golden_glove: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14V6a2.5 2.5 0 0 1 5 0v8"/><path d="M15 14V5a2.5 2.5 0 0 1 5 0v9"/><path d="M20 14V7a2.5 2.5 0 0 1 5 0v10"/><path d="M10 14a2.5 2.5 0 0 0-5 0v8a6 6 0 0 0 6 6h8a6 6 0 0 0 6-6v-6a2.5 2.5 0 0 0-5 0"/><path d="M10 14v6M15 14v4M20 14v4"/></svg>`,
    golden_ball: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="5" fill="currentColor" opacity="0.12"/><path d="M16 5v4M16 23v4M5 16h4M23 16h4M8.5 8.5l2.8 2.8M20.7 20.7l2.8 2.8M8.5 23.5l2.8-2.8M20.7 11.3l2.8-2.8"/><path d="M16 11l1.5 3.5L21 16l-3.5 1.5L16 21l-1.5-3.5L11 16l3.5-1.5Z"/></svg>`,
    young_player: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 2l3 9.5H29l-7.5 5.5L24 27l-8-5.5L8 27l2.5-10L3 11.5h10z"/><path d="M12 16l4 2.5 4-2.5"/><path d="M16 18.5v4"/></svg>`,
    playmaker: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="7"/><circle cx="16" cy="16" r="3" fill="currentColor" opacity="0.2"/><path d="M16 4v3M16 25v3M4 16h3M25 16h3"/></svg>`,
    medal: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4L6 4L8 14"/><path d="M22 4L26 4L24 14"/><circle cx="16" cy="20" r="7"/><path d="M13 20l2.5 2.5L20 16"/><path d="M10 4L16 12L22 4"/></svg>`,
    record: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v24h24"/><path d="M8 20l5-10 4 5 5-8"/><circle cx="8" cy="20" r="2" fill="currentColor"/><circle cx="13" cy="10" r="2" fill="currentColor"/><circle cx="17" cy="15" r="2" fill="currentColor"/><circle cx="22" cy="7" r="2" fill="currentColor"/></svg>`,
    team_of_year: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 2L4 7v8c0 7 5 12 12 15c7-3 12-8 12-15V7L16 2Z"/><path d="M11 16l3.5 3.5L22 12"/></svg>`,
  };
  return icons[iconCode] || icons.trophy;
}

// ── Fallback ──
function showFallbackPlayer() {
  applyNationColors(null);
  setText("player-name", "Player Not Found");
  setText("player-meta", "Unable to load player data");
  setText("badge-position", "N/A");
  setText("badge-number", "#--");
  setText("badge-nation", "N/A");
  setText("stat-appearances", "--");
  setText("stat-goals", "--");
  setText("stat-assists", "--");
  setText("stat-rating", "--");
  setText("stat-form", "--");
  setText("stat-value", "--");
  setText("bio-dob", "Unknown");
  setText("bio-age", "--");
  setText("bio-nationality", "Unknown");
  setText("bio-number", "--");
  setText("bio-position", "--");
  setText("bio-club", "N/A");
  setText("playing-style-text", "Playing style analysis coming soon.");
  const timelineEl = document.getElementById("career-timeline");
  if (timelineEl)
    timelineEl.innerHTML = '<p class="no-data">Career history coming soon.</p>';
  const achievementsEl = document.getElementById("achievements-grid");
  if (achievementsEl)
    achievementsEl.innerHTML =
      '<p class="no-data">Achievements coming soon.</p>';
  setText("int-debut-date", "N/A");
  setText("int-debut-opponent", "N/A");
  setText("int-debut-age", "N/A");
  const quoteEl = document.getElementById("player-quote");
  if (quoteEl) {
    const s = quoteEl.closest(".player-quote-section") || quoteEl.parentElement;
    if (s) s.style.display = "none";
  }
  const quoteCite = document.getElementById("quote-cite");
  if (quoteCite) quoteCite.textContent = "--";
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
