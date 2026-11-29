/* ============================================================
   FANZONE-STATS.JS
   My Stats — Full analytics dashboard for the Pitch26 Fan Zone.
   Pulls data from FZ core API (fanzone-core.js) and renders
   overview tiles, level progression, game performance,
   collection progress, activity, and a composite
   Fan Zone Score with breakdown.
   ============================================================ */

(function () {
  "use strict";

  // Game metadata for display
  var GAMES = [
    { id: "trivia", name: "Trivia Challenge", icon: "🧠", href: "trivia.html" },
    { id: "whoami", name: "Who Am I?", icon: "🕵️", href: "whoami.html" },
    {
      id: "statbattle",
      name: "Stat Battle",
      icon: "⚔️",
      href: "statbattle.html",
    },
    {
      id: "guessscore",
      name: "Guess the Score",
      icon: "🎯",
      href: "guess-score.html",
    },
    {
      id: "simulator",
      name: "Match Simulator",
      icon: "🎮",
      href: "simulator.html",
    },
    { id: "quiz", name: "Personality Quiz", icon: "✨", href: "quiz.html" },
  ];

  // ─── SHARED CONSTANTS ──────────────────────────────────
  var CARD_TOTAL = 64;
  var EGG_TOTAL = 15;
  var SCORE_WEIGHTS = { achievements: 500, cards: 300, eggs: 200 };
  var SCORE_MAX =
    SCORE_WEIGHTS.achievements + SCORE_WEIGHTS.cards + SCORE_WEIGHTS.eggs;

  // Fan Zone Score = completion index out of 1,000.
  // Each component is a simple ratio of what you own vs what exists —
  // no double counting of XP/level (those are already on their own tiles).
  function computeFanZoneScore(achUnlocked, achTotal, cardCount, eggCount) {
    var achPct = achTotal > 0 ? achUnlocked / achTotal : 0;
    var cardPct = cardCount / CARD_TOTAL;
    var eggPct = eggCount / EGG_TOTAL;
    return Math.round(
      achPct * SCORE_WEIGHTS.achievements +
        cardPct * SCORE_WEIGHTS.cards +
        eggPct * SCORE_WEIGHTS.eggs,
    );
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (typeof FZ === "undefined") {
      showFatal("FZ core not loaded. Check script order.");
      return;
    }
    init();
  });

  function init() {
    updateSubNav();
    renderOverview();
    renderLevelProgression();
    renderGamePerformance();
    renderCollectionProgress();
    renderFanZoneScore();
  }

  // ─── SUB-NAV ────────────────────────────────────────────
  function updateSubNav() {
    var levelEl = document.querySelector(".fz-subnav-level .lvl-num");
    var titleEl = document.querySelector(".fz-subnav-level .lvl-title");
    if (levelEl) levelEl.textContent = FZ.getLevel();
    if (titleEl) titleEl.textContent = FZ.getLevelTitle(FZ.getLevel());
  }

  // ─── OVERVIEW TILES ─────────────────────────────────────
  function renderOverview() {
    var profile = FZ.getProfile();
    var level = FZ.getLevel();
    var xp = profile.xp || 0;
    var totalGames = FZ.getTotalGamesPlayed();
    var cardCount = FZ.getCardCount();
    var gameDiversity = FZ.getGameDiversity();
    var eggCount = (profile.easter_eggs || []).length;
    var streak = (profile.streak || {}).current || 0;

    // Level progression
    var prog = FZ.getLevelProgress();
    var xpToNext = Math.max(0, prog.next_level_xp - prog.current_xp);

    setText("fz-stat-level", level);
    setText("fz-stat-level-title", FZ.getLevelTitle(level));
    if (FZ.getNextLevelUnlock) {
      var next = FZ.getNextLevelUnlock();
      setText(
        "fz-stat-next-unlock",
        next ? "Next unlock at level " + next.level + ": " + next.unlocks.join(", ") : "",
      );
    }
    setText("fz-stat-xp", fmt(xp));
    setText("fz-stat-xp-next", fmt(xpToNext) + " XP to next level");
    setText("fz-stat-games", fmt(totalGames));
    setText("fz-stat-games-diversity", gameDiversity + " of 6 games tried");
    setText("fz-stat-cards", fmt(cardCount));
    setText("fz-stat-cards-sub", "of " + fmt(CARD_TOTAL) + " total");
    setText("fz-stat-eggs", eggCount);
    setText("fz-stat-eggs-sub", "of " + EGG_TOTAL + " discovered");
    setText("fz-stat-streak", streak);
    setText("fz-stat-streak-sub", "consecutive days active");

    // Achievements + Fan Zone Score mini tile use the live evaluated count
    // (stored IDs + rule-based evaluation) so they match the achievements page.
    FZ.getAchievementStats().then(function (stats) {
      setText("fz-stat-achievements", fmt(stats.unlocked));
      setText("fz-stat-achievements-sub", "of " + stats.total + " unlocked");
      setText(
        "fz-stat-fz-score-mini",
        fmt(
          computeFanZoneScore(stats.unlocked, stats.total, cardCount, eggCount),
        ),
      );
      setText(
        "fz-stat-fz-score-mini-sub",
        "of " + fmt(SCORE_MAX) + " possible",
      );
    });
  }

  // ─── LEVEL PROGRESSION ──────────────────────────────────
  function renderLevelProgression() {
    var level = FZ.getLevel();
    var prog = FZ.getLevelProgress();
    var profile = FZ.getProfile();

    setText("fz-stats-lvl-num", level);
    setText("fz-stats-lvl-title", FZ.getLevelTitle(level));
    setText(
      "fz-stats-lvl-xp",
      prog.current_xp + " / " + prog.next_level_xp + " XP",
    );

    var bar = document.getElementById("fz-stats-lvl-bar");
    if (bar) bar.style.width = Math.round(prog.pct) + "%";

    setText("fz-stats-lvl-meta", "");
  }

  // ─── GAME PERFORMANCE ──────────────────────────────────
  function renderGamePerformance() {
    var container = document.getElementById("fz-stats-games-list");
    if (!container) return;

    var scores = FZ.getAllGameScores();
    var html = "";

    GAMES.forEach(function (game) {
      var high = FZ.getGameHighScore(game.id);
      var plays = FZ.getGameTotalPlays(game.id);

      // Calculate total XP from this game. Defensively coerce — a
      // historical bug could leave total_xp as a garbled non-numeric
      // string (mode name string-concatenated in by mistake); core.js
      // self-heals this on profile load, but guard here too so display
      // can never show anything but a real number.
      var totalXP = 0;
      Object.keys(scores).forEach(function (key) {
        if (key === game.id || key.indexOf(game.id + "_") === 0) {
          totalXP += Number(scores[key].total_xp) || 0;
        }
      });

      var hasPlayed = plays > 0;
      var highDisplay = hasPlayed ? fmt(high) : "—";

      // Structured stats line: plays and XP as two distinct, clearly
      // labeled chips instead of one dot-joined string (which is what
      // let a corrupted totalXP render as unreadable mixed-in text).
      var statsLine = hasPlayed
        ? '<span class="fz-game-row-plays">' +
          plays +
          (plays === 1 ? " play" : " plays") +
          "</span>" +
          '<span class="fz-game-row-xp-pill">' +
          fmt(totalXP) +
          ' <span class="fz-game-row-xp-unit">XP</span></span>'
        : '<span class="fz-game-row-plays fz-game-row-plays--empty">Not played yet</span>';

      html +=
        '<div class="fz-game-row">' +
        '<div class="fz-game-row-icon">' +
        game.icon +
        "</div>" +
        '<div class="fz-game-row-info">' +
        '<div class="fz-game-row-name">' +
        game.name +
        "</div>" +
        '<div class="fz-game-row-stats">' +
        statsLine +
        "</div>" +
        "</div>" +
        '<div class="fz-game-row-high">' +
        '<div class="fz-game-row-high-val">' +
        highDisplay +
        "</div>" +
        '<div class="fz-game-row-high-label">Best</div>' +
        "</div>" +
        "</div>";
    });

    container.innerHTML = html;
  }

  // ─── COLLECTION PROGRESS ───────────────────────────────
  function renderCollectionProgress() {
    var cardCount = FZ.getCardCount();
    var cardTotal = 64;
    var cardPct = cardTotal > 0 ? (cardCount / cardTotal) * 100 : 0;

    FZ.getAchievementStats().then(function (stats) {
      var achPct = stats.total > 0 ? (stats.unlocked / stats.total) * 100 : 0;
      setText("fz-stats-ach-current", stats.unlocked);
      setText("fz-stats-ach-total", "/ " + stats.total);
      setWidth("fz-stats-ach-bar", achPct);
    });

    setText("fz-stats-card-current", fmt(cardCount));
    setText("fz-stats-card-total", "/ " + fmt(cardTotal));
    setWidth("fz-stats-card-bar", cardPct);
  }

  // ─── FAN ZONE SCORE ─────────────────────────────────────
  function renderFanZoneScore() {
    var profile = FZ.getProfile();
    var cardCount = FZ.getCardCount();
    var eggCount = (profile.easter_eggs || []).length;

    FZ.getAchievementStats().then(function (stats) {
      var components = [
        {
          label: "Achievements",
          progress: stats.unlocked + " / " + stats.total,
          pct: stats.total > 0 ? stats.unlocked / stats.total : 0,
          weight: SCORE_WEIGHTS.achievements,
        },
        {
          label: "Player Cards",
          progress: fmt(cardCount) + " / " + fmt(CARD_TOTAL),
          pct: cardCount / CARD_TOTAL,
          weight: SCORE_WEIGHTS.cards,
        },
        {
          label: "Easter Eggs",
          progress: eggCount + " / " + EGG_TOTAL,
          pct: eggCount / EGG_TOTAL,
          weight: SCORE_WEIGHTS.eggs,
        },
      ];

      var total = computeFanZoneScore(
        stats.unlocked,
        stats.total,
        cardCount,
        eggCount,
      );
      setText("fz-stats-fz-score", fmt(total));

      var breakdownEl = document.getElementById("fz-stats-score-breakdown");
      if (breakdownEl) {
        var html = "";
        components.forEach(function (c) {
          var earned = Math.round(c.pct * c.weight);
          html +=
            '<div class="fz-stats-breakdown-item">' +
            '<span class="fz-stats-breakdown-label">' +
            c.label +
            " (" +
            c.progress +
            " · worth " +
            c.weight +
            ")" +
            "</span>" +
            '<div class="fz-stats-breakdown-bar">' +
            '<div class="fz-stats-breakdown-fill" style="width:' +
            (c.pct * 100).toFixed(1) +
            '%"></div>' +
            "</div>" +
            '<span class="fz-stats-breakdown-val">+' +
            fmt(earned) +
            "</span>" +
            "</div>";
        });
        breakdownEl.innerHTML = html;
      }
    });
  }

  // ─── HELPERS ────────────────────────────────────────────
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setWidth(id, pct) {
    var el = document.getElementById(id);
    if (el) el.style.width = Math.min(100, Math.max(0, pct)) + "%";
  }

  function fmt(n) {
    if (typeof FZ.formatNumber === "function") return FZ.formatNumber(n);
    return String(n);
  }

  function showFatal(msg) {
    var container = document.getElementById("feature-container");
    if (container) {
      container.innerHTML =
        '<div class="fz-empty-state">' +
        '<p class="fz-empty-state-text">' +
        msg +
        "</p>" +
        "</div>";
    }
  }
})();

/* P26 run line — independent painter so it never depends on another patch's
   anchor. Waits for the level tile, then inserts the stored tournament run. */
(function () {
  function paintRunLine() {
    try {
      if (document.getElementById("fz-stat-run")) return;
      var run = window.FZ && FZ.Store ? FZ.Store.get("p26_tournament_run", null) : null;
      var host = document.getElementById("fz-stat-next-unlock");
      if (!run || !host) return;
      var node = document.createElement("div");
      node.id = "fz-stat-run";
      node.className = "fz-stat-tile-sub";
      node.textContent =
        "Last tournament run: " + run.team + " — " + (run.stage || "group stage") +
        (run.champion ? " · champion: " + run.champion : "");
      host.insertAdjacentElement("afterend", node);
    } catch (e) {}
  }
  function boot() {
    paintRunLine();
    setTimeout(paintRunLine, 600);
    setTimeout(paintRunLine, 1600);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
