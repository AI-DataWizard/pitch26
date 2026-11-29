/* ============================================================
   FANZONE-ACHIEVEMENTS.JS - Trophy Room
   57 achievements across 5 tiers including Platinum "World Champion"
   ============================================================ */

(function () {
  "use strict";

  var achievementsData = [];
  var unlockedIds = [];
  var filters = { tier: "all", game: "all", status: "all" };

  var ICON_MAP = {
    football: "\u26BD",
    brain: "\uD83E\uDDE0",
    lightning: "\u26A1",
    target: "\uD83C\uDFAF",
    eye: "\uD83D\uDD0D",
    shield: "\uD83D\uDEE1\uFE0F",
    star: "\u2B50",
    fire: "\uD83D\uDD25",
    trophy: "\uD83C\uDFC6",
  };

  var GAME_NAMES = {
    global: "Global",
    trivia: "Trivia",
    simulator: "Simulator",
    whoami: "Who Am I",
    statbattle: "Stat Battle",
    guesscore: "Guess the Score",
    guessscore: "Guess the Score",
    personality: "Personality Quiz",
    quiz: "Personality Quiz",
    collection: "Collection",
    easter_egg: "Easter Egg",
  };

  // --- TIER META ---
  // Platinum is the ultimate tier — above legendary. It represents
  // the "World Champion" achievement for unlocking everything else.
  // In World Cup terms, it's lifting the trophy itself.
  var TIER_META = {
    bronze: { color: "#cd7f32", label: "Bronze", xp: 50, order: 1 },
    silver: { color: "#c0c0c0", label: "Silver", xp: 100, order: 2 },
    gold: { color: "#ffd700", label: "Gold", xp: 250, order: 3 },
    legendary: { color: "#ff4500", label: "Legendary", xp: 500, order: 4 },
    platinum: {
      color: "#e5e4e2",
      label: "Platinum",
      xp: 5000,
      order: 5,
    },
  };

  document.addEventListener("DOMContentLoaded", function () {
    init();
  });

  function init() {
    updateSubNav();

    FZ.loadData("fanzone_achievements.json")
      .then(function (data) {
        if (!data || !data.achievements) {
          showEmptyState("Failed to load achievements data.");
          return;
        }
        achievementsData = data.achievements;
        unlockedIds = FZ.getAchievements() || [];
        renderAll();
        bindFilters();
      })
      .catch(function (err) {
        console.error("[FZ Achievements] Load error:", err);
        showEmptyState("Failed to load achievements.");
      });
  }

  // -------------------------------------------------------
  // PLATINUM CHECK: Has the user unlocked all non-platinum
  // achievements? This is the "World Champion" condition.
  // -------------------------------------------------------
  function checkAllAchievements() {
    if (achievementsData.length === 0) return false;
    var nonPlatinum = achievementsData.filter(function (a) {
      return a.tier !== "platinum";
    });
    var allUnlocked = true;
    nonPlatinum.forEach(function (ach) {
      if (!isAchievementUnlocked(ach)) allUnlocked = false;
    });
    return allUnlocked;
  }

  // -------------------------------------------------------
  // Evaluate an achievement's condition against live profile.
  // The JSON uses IDs like "ach_001" but games unlock with
  // IDs like "first_game" -- they never match. By evaluating
  // conditions directly we get correct unlock status.
  // -------------------------------------------------------

  // Maps the achievement JSON game field to the actual storage key
  // used by recordGameScore in core.js.
  // JSON uses "guesscore" but scores are stored as "guessscore_*".
  // JSON uses "personality" but scores are stored as "quiz_*".
  function normalizeGameKey(game) {
    var map = {
      guesscore: "guessscore",
      personality: "quiz",
    };
    return map[game] || game;
  }

  function evaluateCondition(ach) {
    if (!ach.condition) return false;
    var cond = ach.condition;
    var profile = FZ.getProfile();

    switch (cond.type) {
      case "games_played":
        if (ach.game === "global") {
          return FZ.getTotalGamesPlayed() >= cond.target;
        }
        return FZ.getGameTotalPlays(normalizeGameKey(ach.game)) >= cond.target;

      case "specific":
        if (ach.game === "global") {
          if (cond.stat === "total_games")
            return FZ.getTotalGamesPlayed() >= cond.target;
          if (cond.stat === "min_game_plays")
            return FZ.getMinGamePlays() >= cond.target;
          return FZ.getGameDiversity() >= cond.target;
        }
        if (ach.game === "whoami") {
          return FZ.getGameTotalPlays("whoami") >= cond.target;
        }
        if (ach.game === "statbattle") {
          var sb = profile.game_scores || {};
          var wins = 0;
          Object.keys(sb).forEach(function (k) {
            if (k.indexOf("statbattle") === 0) wins += sb[k].wins || 0;
          });
          if (wins === 0)
            return FZ.getGameTotalPlays("statbattle") >= cond.target;
          return wins >= cond.target;
        }
        if (ach.game === "guesscore") {
          var gKey = normalizeGameKey(ach.game); // "guessscore"
          var gs = profile.game_scores || {};
          var perfect = 0;
          Object.keys(gs).forEach(function (k) {
            if (k.indexOf(gKey) === 0) perfect += gs[k].perfects || 0;
          });
          if (perfect === 0) return FZ.getGameTotalPlays(gKey) >= cond.target;
          return perfect >= cond.target;
        }
        if (ach.game === "simulator") {
          return FZ.getGameTotalPlays("simulator") >= cond.target;
        }
        if (ach.game === "personality") {
          return (
            FZ.getGameTotalPlays(normalizeGameKey(ach.game)) >= cond.target
          );
        }
        if (ach.game === "trivia") {
          var tstats = profile.trivia_stats || {};
          if (cond.stat === "fast_answers")
            return (tstats.fast_answers || 0) >= cond.target;
          if (cond.stat === "best_game_correct")
            return (tstats.best_game_correct || 0) >= cond.target;
          return FZ.getGameTotalPlays("trivia") >= cond.target;
        }
        return false;

      case "game_score":
        return FZ.getGameHighScore(normalizeGameKey(ach.game)) >= cond.target;

      case "collection":
        return FZ.getCardCount() >= cond.target;

      case "easter_egg":
        // ach_018 (Night Owl) — unlocked by playing at 0-2 AM
        // ach_035 (Secret Scout) — 10 eggs discovered
        // ach_045 (Golden Boot Secrets) — all eggs in the live catalogue
        if (ach.id === "ach_018") {
          return FZ.getEasterEggs().indexOf("clean_sheet") !== -1;
        }
        if (ach.id === "ach_035") {
          return (FZ.getEasterEggs() || []).length >= 10;
        }
        if (ach.id === "ach_045") {
          var eggStats = FZ.getEasterEggStats
            ? FZ.getEasterEggStats()
            : { found: (FZ.getEasterEggs() || []).length, total: 14 };
          return eggStats.found >= eggStats.total;
        }
        return false;

      case "all_achievements":
        return checkAllAchievements();

      default:
        return false;
    }
  }

  // -------------------------------------------------------
  // An achievement is unlocked if EITHER its ID is stored,
  // a legacy ID is stored, OR its condition evaluates true.
  // -------------------------------------------------------
  function isAchievementUnlocked(ach) {
    if (unlockedIds.indexOf(ach.id) !== -1) return true;
    var legacyId = mapToLegacyId(ach);
    if (legacyId && unlockedIds.indexOf(legacyId) !== -1) return true;
    return evaluateCondition(ach);
  }

  function mapToLegacyId(ach) {
    var map = {
      ach_010: "cards_starter",
      ach_019: "cards_starter",
      ach_030: "cards_halfway",
      ach_041: "cards_collector",
      ach_047: "cards_legend",
      ach_005: "wai_first_try",
      ach_014: "wai_first_try",
      ach_025: "wai_perfect_classic",
      ach_038: "wai_perfect_expert",
      ach_046: "wai_high_scorer",
      ach_006: "sb_first_win",
      ach_016: "gts_exact_score",
      ach_027: "gts_exact_score",
      ach_033: "gts_perfect",
      ach_008: "pq_completed",
      ach_017: "pq_completed",
      ach_001: "first_game",
      ach_021: "all_games",
    };
    return map[ach.id] || null;
  }

  // -------------------------------------------------------
  // Calculate progress toward an achievement.
  // CAPS at target to prevent overflow display.
  // -------------------------------------------------------
  function getProgress(ach) {
    if (!ach.condition) return null;
    var cond = ach.condition;
    var profile = FZ.getProfile();
    var current = 0;
    var target = cond.target || 0;

    switch (cond.type) {
      case "games_played":
        if (ach.game === "global") {
          current = FZ.getTotalGamesPlayed();
        } else {
          current = FZ.getGameTotalPlays(normalizeGameKey(ach.game));
        }
        break;

      case "specific":
        if (ach.game === "global") {
          if (cond.stat === "total_games") current = FZ.getTotalGamesPlayed();
          else if (cond.stat === "min_game_plays")
            current = FZ.getMinGamePlays();
          else current = FZ.getGameDiversity();
        } else if (ach.game === "whoami") {
          current = FZ.getGameTotalPlays("whoami");
        } else if (ach.game === "statbattle") {
          var sb = profile.game_scores || {};
          Object.keys(sb).forEach(function (k) {
            if (k.indexOf("statbattle") === 0)
              current += sb[k].wins || sb[k].plays || 0;
          });
        } else if (ach.game === "guesscore") {
          var gKey = normalizeGameKey(ach.game);
          var gs = profile.game_scores || {};
          Object.keys(gs).forEach(function (k) {
            if (k.indexOf(gKey) === 0)
              current += gs[k].perfects || gs[k].plays || 0;
          });
        } else if (ach.game === "simulator") {
          current = FZ.getGameTotalPlays("simulator");
        } else if (ach.game === "personality") {
          current = FZ.getGameTotalPlays(normalizeGameKey(ach.game));
        } else if (ach.game === "trivia") {
          var tstats = profile.trivia_stats || {};
          current = tstats[cond.stat] || 0;
        } else {
          return null;
        }
        break;

      case "game_score":
        current = FZ.getGameHighScore(normalizeGameKey(ach.game));
        break;

      case "collection":
        current = FZ.getCardCount();
        break;

      case "easter_egg":
        var eggCount = (FZ.getEasterEggs() || []).length;
        if (ach.id === "ach_018") {
          current = FZ.getEasterEggs().indexOf("clean_sheet") !== -1 ? 1 : 0;
          return { current: current, target: 1 };
        }
        if (ach.id === "ach_035") {
          return { current: Math.min(eggCount, 10), target: 10 };
        }
        if (ach.id === "ach_045") {
          var eggTot = FZ.getEggTotal ? FZ.getEggTotal() : 14;
          return { current: Math.min(eggCount, eggTot), target: eggTot };
        }
        return null;

      case "all_achievements":
        var nonPlatinum = achievementsData.filter(function (a) {
          return a.tier !== "platinum";
        });
        var unlockedCount = 0;
        nonPlatinum.forEach(function (a) {
          if (isAchievementUnlocked(a)) unlockedCount++;
        });
        return { current: unlockedCount, target: nonPlatinum.length };

      default:
        return null;
    }

    return { current: current, target: target };
  }

  function updateSubNav() {
    var levelEl = document.querySelector(".fz-subnav-level .lvl-num");
    var titleEl = document.querySelector(".fz-subnav-level .lvl-title");
    if (levelEl) levelEl.textContent = FZ.getLevel();
    if (titleEl) titleEl.textContent = FZ.getLevelTitle(FZ.getLevel());
  }

  function renderAll() {
    renderOverview();
    renderTierBreakdown();
    renderGrid();
    updateSubNavCount();
  }

  function renderOverview() {
    var unlocked = 0;
    var xpEarned = 0;

    achievementsData.forEach(function (ach) {
      if (isAchievementUnlocked(ach)) {
        unlocked++;
        xpEarned += ach.xp_reward || 0;
      }
    });

    var total = achievementsData.length;
    var pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;

    setText("fz-ach-unlocked", unlocked);
    setText("fz-ach-total", total);
    setText(
      "fz-ach-xp",
      FZ.formatNumber ? FZ.formatNumber(xpEarned) : xpEarned,
    );

    var ring = document.getElementById("fz-ach-ring");
    var ringText = document.getElementById("fz-ach-ring-text");
    if (ring) {
      var circumference = 2 * Math.PI * 52;
      var offset = circumference - (pct / 100) * circumference;
      ring.style.strokeDashoffset = circumference;
      ring.getBoundingClientRect();
      ring.style.strokeDashoffset = offset;
    }
    if (ringText) ringText.textContent = pct + "%";
  }

  function renderTierBreakdown() {
    var tiers = {
      bronze: 0,
      silver: 0,
      gold: 0,
      legendary: 0,
      platinum: 0,
    };

    achievementsData.forEach(function (ach) {
      if (isAchievementUnlocked(ach) && tiers[ach.tier] !== undefined) {
        tiers[ach.tier]++;
      }
    });

    setTierCount("fz-ach-t-bronze", tiers.bronze);
    setTierCount("fz-ach-t-silver", tiers.silver);
    setTierCount("fz-ach-t-gold", tiers.gold);
    setTierCount("fz-ach-t-legendary", tiers.legendary);
    setTierCount("fz-ach-t-platinum", tiers.platinum);
  }

  function setTierCount(id, count) {
    var el = document.getElementById(id);
    if (el) {
      var countEl = el.querySelector(".fz-ach-tier-count");
      if (countEl) countEl.textContent = count;
    }
  }

  function updateSubNavCount() {
    var unlocked = 0;
    achievementsData.forEach(function (ach) {
      if (isAchievementUnlocked(ach)) unlocked++;
    });

    var el = document.getElementById("fz-ach-count");
    if (el) {
      el.textContent = unlocked + "/" + achievementsData.length;
      el.classList.add("visible");
    }

    // Also update hub page count if present
    var hubEl = document.getElementById("fz-achievement-count");
    if (hubEl) {
      hubEl.textContent = unlocked + " / " + achievementsData.length;
    }
  }

  function renderGrid() {
    var grid = document.getElementById("fz-ach-grid");
    if (!grid) return;

    var filtered = filterAchievements();
    var noResults = document.getElementById("fz-ach-no-results");

    if (filtered.length === 0) {
      paintEggProgressBar(grid);
      grid.innerHTML = "";
      if (noResults) noResults.hidden = false;
      return;
    }

    if (noResults) noResults.hidden = true;

    var html = "";
    filtered.forEach(function (ach) {
      try {
        var unlocked = isAchievementUnlocked(ach);
        var progress = getProgress(ach);
        html += renderBadge(ach, unlocked, progress);
      } catch (err) {
        console.error("[FZ Achievements] Error rendering badge", ach.id, err);
        html += renderFallbackBadge(ach);
      }
    });

    grid.innerHTML = html;
    paintEggProgressBar(grid);

    grid.querySelectorAll(".fz-ach-badge").forEach(function (badge) {
      badge.addEventListener("click", function () {
        var id = this.getAttribute("data-ach-id");
        var ach = achievementsData.find(function (a) {
          return a.id === id;
        });
        if (ach) showTooltip(ach, isAchievementUnlocked(ach));
      });
    });
  }

  function renderBadge(ach, isUnlocked, progress) {
    var iconChar = ICON_MAP[ach.icon] || "\uD83C\uDFC5";
    var tierClass = "tier-" + ach.tier;
    var tierLabel = TIER_META[ach.tier] ? TIER_META[ach.tier].label : ach.tier;

    var stateClass = "locked";
    var hasProgress =
      progress && progress.current !== undefined && progress.target > 0;

    if (isUnlocked) {
      stateClass = "unlocked";
    } else if (hasProgress && progress.current > 0) {
      stateClass = "in-progress";
    }

    var html = "";
    html += '<div class="fz-ach-badge ' + tierClass + " " + stateClass + '"';
    html += ' data-ach-id="' + ach.id + '"';
    html += ' tabindex="0" role="button"';
    html += ' aria-label="' + FZ.escapeHtml(ach.title) + " - " + tierLabel;
    if (isUnlocked) html += " - Unlocked";
    else if (stateClass === "in-progress") html += " - In Progress";
    else html += " - Locked";
    html += '">';

    html +=
      '<div class="fz-ach-badge-icon" aria-hidden="true">' +
      iconChar +
      "</div>";
    html +=
      '<div class="fz-ach-badge-title">' + FZ.escapeHtml(ach.title) + "</div>";
    html +=
      '<div class="fz-ach-badge-desc">' +
      FZ.escapeHtml(ach.description) +
      "</div>";
    html += '<span class="fz-ach-badge-tier">' + tierLabel + "</span>";

    if (isUnlocked) {
      html += '<span class="fz-ach-badge-xp">+' + ach.xp_reward + " XP</span>";
    } else if (hasProgress) {
      var pct = Math.min(
        100,
        Math.round((progress.current / progress.target) * 100),
      );
      html += '<div class="fz-ach-badge-progress">';
      html += '<div class="fz-ach-badge-progress-bar">';
      html +=
        '<div class="fz-ach-badge-progress-fill" style="width:' +
        pct +
        '%"></div>';
      html += "</div>";
      html +=
        '<div class="fz-ach-badge-progress-text">' +
        progress.current +
        "/" +
        progress.target +
        "</div>";
      html += "</div>";
    }

    html += "</div>";
    return html;
  }

  function renderFallbackBadge(ach) {
    var tierLabel = TIER_META[ach.tier] ? TIER_META[ach.tier].label : ach.tier;
    var iconChar = ICON_MAP[ach.icon] || "\uD83C\uDFC5";
    return (
      '<div class="fz-ach-badge tier-' +
      ach.tier +
      ' locked" data-ach-id="' +
      ach.id +
      '" tabindex="0" role="button" aria-label="' +
      FZ.escapeHtml(ach.title) +
      '">' +
      '<div class="fz-ach-badge-icon" aria-hidden="true">' +
      iconChar +
      "</div>" +
      '<div class="fz-ach-badge-title">' +
      FZ.escapeHtml(ach.title) +
      "</div>" +
      '<div class="fz-ach-badge-desc">' +
      FZ.escapeHtml(ach.description) +
      "</div>" +
      '<span class="fz-ach-badge-tier">' +
      tierLabel +
      "</span>" +
      "</div>"
    );
  }

  function filterAchievements() {
    return achievementsData.filter(function (ach) {
      if (filters.tier !== "all" && ach.tier !== filters.tier) return false;
      if (filters.game !== "all" && ach.game !== filters.game) return false;
      var unlocked = isAchievementUnlocked(ach);
      if (filters.status === "unlocked" && !unlocked) return false;
      if (filters.status === "locked" && unlocked) return false;
      return true;
    });
  }

  function bindFilters() {
    var tierChips = document.querySelectorAll(
      "#fz-ach-filter-tier .fz-ach-chip",
    );
    tierChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        tierChips.forEach(function (c) {
          c.classList.remove("selected");
        });
        this.classList.add("selected");
        filters.tier = this.getAttribute("data-tier");
        renderGrid();
      });
    });

    var gameSelect = document.getElementById("fz-ach-filter-game");
    if (gameSelect) {
      gameSelect.addEventListener("change", function () {
        filters.game = this.value;
        renderGrid();
      });
    }

    var statusChips = document.querySelectorAll(
      "#fz-ach-filter-status .fz-ach-chip",
    );
    statusChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        statusChips.forEach(function (c) {
          c.classList.remove("selected");
        });
        this.classList.add("selected");
        filters.status = this.getAttribute("data-status");
        renderGrid();
      });
    });

    var clearBtn = document.getElementById("fz-ach-clear-filters");
    if (clearBtn) {
      clearBtn.addEventListener("click", clearFilters);
    }
  }

  function clearFilters() {
    filters = { tier: "all", game: "all", status: "all" };

    var tierChips = document.querySelectorAll(
      "#fz-ach-filter-tier .fz-ach-chip",
    );
    tierChips.forEach(function (c) {
      c.classList.toggle("selected", c.getAttribute("data-tier") === "all");
    });

    var statusChips = document.querySelectorAll(
      "#fz-ach-filter-status .fz-ach-chip",
    );
    statusChips.forEach(function (c) {
      c.classList.toggle("selected", c.getAttribute("data-status") === "all");
    });

    var gameSelect = document.getElementById("fz-ach-filter-game");
    if (gameSelect) gameSelect.value = "all";

    renderGrid();
  }

  function showTooltip(ach, isUnlocked) {
    var existing = document.querySelector(".fz-ach-tooltip");
    if (existing) existing.remove();
    var existingOverlay = document.querySelector(".fz-ach-tooltip-overlay");
    if (existingOverlay) existingOverlay.remove();

    var tierMeta = TIER_META[ach.tier] || {
      color: "#ccc",
      label: ach.tier,
    };
    var iconChar = ICON_MAP[ach.icon] || "\uD83C\uDFC5";
    var progress = getProgress(ach);
    var gameName = GAME_NAMES[ach.game] || ach.game;

    var overlay = document.createElement("div");
    overlay.className = "fz-ach-tooltip-overlay";

    var tooltip = document.createElement("div");
    tooltip.className = "fz-ach-tooltip tier-" + ach.tier;
    if (isUnlocked) tooltip.classList.add("unlocked");

    var html =
      '<button class="fz-ach-tooltip-close" aria-label="Close">&times;</button>';
    html +=
      '<div class="fz-ach-tooltip-icon" style="color:' +
      tierMeta.color +
      '">' +
      iconChar +
      "</div>";
    html +=
      '<h3 class="fz-ach-tooltip-title">' + FZ.escapeHtml(ach.title) + "</h3>";
    html +=
      '<div class="fz-ach-tooltip-tier"><span style="color:' +
      tierMeta.color +
      '">' +
      tierMeta.label +
      "</span></div>";
    html +=
      '<p class="fz-ach-tooltip-desc">' +
      FZ.escapeHtml(ach.description) +
      "</p>";
    html += '<div class="fz-ach-tooltip-meta">';

    html += '<div class="fz-ach-tooltip-meta-item">';
    html += '<div class="fz-ach-tooltip-meta-label">XP Reward</div>';
    html += '<div class="fz-ach-tooltip-meta-val">+' + ach.xp_reward + "</div>";
    html += "</div>";

    html += '<div class="fz-ach-tooltip-meta-item">';
    html += '<div class="fz-ach-tooltip-meta-label">Game</div>';
    html +=
      '<div class="fz-ach-tooltip-meta-val">' +
      FZ.escapeHtml(gameName) +
      "</div>";
    html += "</div>";

    if (isUnlocked) {
      html += '<div class="fz-ach-tooltip-meta-item">';
      html += '<div class="fz-ach-tooltip-meta-label">Status</div>';
      html += '<div class="fz-ach-tooltip-meta-val">Unlocked</div>';
      html += "</div>";
    } else if (progress && progress.current !== undefined) {
      var pct = Math.min(
        100,
        Math.round((progress.current / progress.target) * 100),
      );
      html += '<div class="fz-ach-tooltip-meta-item">';
      html += '<div class="fz-ach-tooltip-meta-label">Progress</div>';
      html +=
        '<div class="fz-ach-tooltip-meta-val">' +
        progress.current +
        "/" +
        progress.target +
        "</div>";
      html += "</div>";
      html += '<div class="fz-ach-tooltip-meta-item">';
      html += '<div class="fz-ach-tooltip-meta-label">Completion</div>';
      html += '<div class="fz-ach-tooltip-meta-val">' + pct + "%</div>";
      html += "</div>";
    } else {
      html += '<div class="fz-ach-tooltip-meta-item">';
      html += '<div class="fz-ach-tooltip-meta-label">Status</div>';
      html += '<div class="fz-ach-tooltip-meta-val">Locked</div>';
      html += "</div>";
    }

    html += "</div>";

    tooltip.innerHTML = html;

    document.body.appendChild(overlay);
    document.body.appendChild(tooltip);

    tooltip
      .querySelector(".fz-ach-tooltip-close")
      .addEventListener("click", closeTooltip);
    overlay.addEventListener("click", closeTooltip);
    document.addEventListener("keydown", function esc(e) {
      if (e.key === "Escape") {
        document.removeEventListener("keydown", esc);
        closeTooltip();
      }
    });

    function closeTooltip() {
      tooltip.remove();
      overlay.remove();
    }
  }

  function showEmptyState(msg) {
    var container = document.getElementById("feature-container");
    if (container) {
      container.innerHTML =
        '<div class="fz-empty-state">' +
        '<p class="fz-empty-state-text">' +
        FZ.escapeHtml(msg) +
        "</p>" +
        '<a href="../fanzone.html" class="fz-btn fz-btn-secondary fz-btn-sm" style="margin-top:16px;display:inline-flex;">Back to Fan Zone</a>' +
        "</div>";
    }
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }
})();

  // Easter egg progress bar — reads the same numbers as the eggs page and hub.
  function paintEggProgressBar(grid) {
    try {
      if (!grid || !grid.parentNode) return;
      var stats = FZ.getEasterEggStats
        ? FZ.getEasterEggStats()
        : { found: 0, total: 14, pct: 0, remaining: 14 };
      var id = "fz-ach-egg-progress";
      var bar = document.getElementById(id);
      if (!bar) {
        bar = document.createElement("div");
        bar.id = id;
        bar.style.cssText = "margin:0 0 22px;padding:18px 20px;border-radius:14px;" +
          "border:1px solid var(--fz-line, rgba(255,255,255,.14));" +
          "background:var(--fz-surface, rgba(255,255,255,.04));";
        grid.parentNode.insertBefore(bar, grid);
      }
      bar.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:10px;">' +
          '<span style="font:700 13px/1.2 \'Space Grotesk\',sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.75;">Easter eggs</span>' +
          '<span style="font:700 15px/1 \'Space Grotesk\',sans-serif;">' + stats.found + " / " + stats.total + '</span>' +
        '</div>' +
        '<div role="progressbar" aria-valuemin="0" aria-valuemax="' + stats.total +
          '" aria-valuenow="' + stats.found + '" aria-label="Easter eggs found" ' +
          'style="height:10px;border-radius:999px;overflow:hidden;background:rgba(127,127,127,.28);">' +
          '<span style="display:block;height:100%;width:' + stats.pct + '%;border-radius:999px;' +
          'background:linear-gradient(90deg,#f2b705,#2bcf9c);transition:width .4s ease;"></span>' +
        '</div>' +
        '<div style="margin-top:8px;font:500 12px/1.3 \'Space Grotesk\',sans-serif;opacity:.7;">' +
          (stats.complete ? "All secrets found." : stats.remaining + (stats.remaining === 1 ? " secret is still hiding" : " secrets are still hiding")) +
        '</div>';
    } catch (e) {}
  }
