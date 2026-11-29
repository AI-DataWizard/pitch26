/* ============================================================
   FANZONE-HUB.JS — Hub page logic for fanzone.html (Phase 2)
   Handles dashboard, game card scores, featured
   carousel, streak calendar, count-up, auto-scroll on return.
   ============================================================ */

(function () {
  function FZ_EGG_TOTAL() {
    return (window.FZ && FZ.getEggTotal) ? FZ.getEggTotal() : 14;
  }
  "use strict";

  // ─── GAMES METADATA ────────────────────────────────────
  // Page filename for each game id (they are NOT always identical!)
  const GAME_PAGES = {
    trivia: "trivia.html",
    simulator: "simulator.html",
    whoami: "whoami.html",
    statbattle: "statbattle.html",
    guessscore: "guess-score.html",
    quiz: "quiz.html",
  };

  const GAMES = [
    {
      id: "trivia",
      title: "Trivia Challenge",
      desc: "100 questions across 5 categories. Beat the clock for bonus XP.",
      accent: "var(--fwc-amber)",
      iconSvg:
        '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    },
    {
      id: "simulator",
      title: "Match Simulator",
      desc: "Pick two teams and watch the simulation unfold with live commentary.",
      accent: "var(--fwc-green)",
      iconSvg:
        '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    },
    {
      id: "whoami",
      title: "Who Am I?",
      desc: "Guess the player from progressive clues. Fewer clues = more points.",
      accent: "#a855f7",
      iconSvg:
        '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    },
    {
      id: "statbattle",
      title: "Stat Battle",
      desc: "Head-to-head player stat comparisons. Who has the better numbers?",
      accent: "#4cc9f0",
      iconSvg:
        '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    },
    {
      id: "guessscore",
      title: "Guess the Score",
      desc: "Predict the final score of memorable 2026 World Cup matches.",
      accent: "#f97316",
      iconSvg:
        '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    },
    {
      id: "quiz",
      title: "Personality Quiz",
      desc: "Which 2026 World Cup player are you? Answer 10 questions to find out.",
      accent: "var(--fwc-red)",
      iconSvg:
        '<path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4-6.2-4.5-6.2 4.5 2.4-7.4L2 9.4h7.6z"/>',
    },
  ];

  // ─── COUNT-UP ANIMATION ─────────────────────────────────
  function countUp(el, target, duration) {
    if (!el) return;
    duration = duration || 800;
    var start = 0;
    var startTime = null;

    function animate(timestamp) {
      if (!startTime) startTime = timestamp;
      var progress = Math.min((timestamp - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      var current = Math.round(start + (target - start) * eased);
      el.textContent = FZ.formatNumber
        ? FZ.formatNumber(current)
        : current.toLocaleString();
      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        el.classList.add("fz-counted");
      }
    }

    requestAnimationFrame(animate);
  }

  // ─── INIT DASHBOARD ─────────────────────────────────────
  function initDashboard() {
    var profile = FZ.getProfile();

    // Profile name + avatar
    var nameEl = document.getElementById("fz-profile-name");
    var avatarEl = document.getElementById("fz-profile-avatar");
    if (nameEl) nameEl.textContent = profile.display_name || "Guest";
    if (avatarEl) {
      avatarEl.textContent = (profile.display_name || "G")
        .charAt(0)
        .toUpperCase();
    }

    // Level + rank
    var level = FZ.getLevel();
    var rankBadge = document.getElementById("fz-rank-badge");
    var rankTitle = document.getElementById("fz-rank-title");
    if (rankBadge) rankBadge.textContent = "Lv " + level;
    if (rankTitle) rankTitle.textContent = FZ.getLevelTitle(level);

    // XP progress
    var progress = FZ.getLevelProgress();
    var progressFill = document.getElementById("fz-level-progress");
    var xpCurrent = document.getElementById("fz-xp-current");
    var xpNext = document.getElementById("fz-xp-next");
    if (progressFill) progressFill.style.width = progress.pct + "%";
    if (xpCurrent) xpCurrent.textContent = progress.current_xp;
    if (xpNext) xpNext.textContent = progress.next_level_xp;

    // Profile stats
    var gamesEl = document.getElementById("fz-profile-games");
    var cardsEl = document.getElementById("fz-profile-cards");
    var streakEl = document.getElementById("fz-profile-streak");
    if (gamesEl) gamesEl.textContent = FZ.getTotalGamesPlayed();
    if (cardsEl) cardsEl.textContent = FZ.getCardCount();
    if (streakEl) streakEl.textContent = (profile.streak || {}).current || 0;

    // Easter Egg Hunt card (dashboard strip)
    var eggCount = (profile.easter_eggs || []).length;
    var eggBadge = document.getElementById("fz-egg-badge");
    var eggBar = document.getElementById("fz-egg-bar");
    var eggCountEl = document.getElementById("fz-egg-found-count");
    var eggHint = document.getElementById("fz-egg-hint");
    if (eggBadge) eggBadge.textContent = eggCount + " / " + FZ_EGG_TOTAL();
    if (eggBar) eggBar.style.width = (eggCount / FZ_EGG_TOTAL()) * 100 + "%";
    if (eggCountEl) eggCountEl.textContent = eggCount;
    if (eggHint) {
      var remaining = FZ_EGG_TOTAL() - eggCount;
      eggHint.textContent =
        remaining === 0
          ? "All secrets found. Legendary!"
          : remaining === 1
            ? "1 secret is still hiding"
            : remaining + " secrets are still hiding";
    }

    // Hero stats strip with count-up
    var heroGames = document.getElementById("fz-stat-games");
    var heroHighScore = document.getElementById("fz-stat-highscore");
    var heroAchievements = document.getElementById("fz-stat-achievements");
    var heroLastPlayed = document.getElementById("fz-stat-lastplayed");

    if (heroGames) countUp(heroGames, FZ.getTotalGamesPlayed());
    if (heroHighScore) countUp(heroHighScore, profile.xp || 0);
    if (heroAchievements) {
      FZ.getAchievementStats().then(function (stats) {
        countUp(heroAchievements, stats.unlocked);
      });
    }

    // Last played date
    var scores = FZ.getAllGameScores();
    var lastDate = null;
    Object.keys(scores).forEach(function (key) {
      var s = scores[key];
      if (s.last_played && (!lastDate || s.last_played > lastDate)) {
        lastDate = s.last_played;
      }
    });
    if (heroLastPlayed) {
      heroLastPlayed.textContent = lastDate
        ? new Date(lastDate).toLocaleDateString("en", {
            month: "short",
            day: "numeric",
          })
        : "—";
    }

    // Feature counts
    var collectionCount = document.getElementById("fz-collection-count");
    var achievementCount = document.getElementById("fz-achievement-count");
    var streakCount = document.getElementById("fz-streak-count");
    if (collectionCount)
      collectionCount.textContent = FZ.getCardCount() + " / " + 64;
    if (achievementCount) {
      // Live count — identical to how the achievements page counts them
      FZ.getAchievementStats().then(function (stats) {
        achievementCount.textContent = stats.unlocked + " / " + stats.total;
      });
    }
    if (streakCount)
      streakCount.textContent = ((profile.streak || {}).current || 0) + " days";
  }

  // ─── INIT GAME CARD SCORES ──────────────────────────────
  // FIX: FZ.getGameScore(game.id) does an exact-key lookup ("trivia"),
  // but every game always records under a mode-suffixed key
  // ("trivia_classic", "statbattle_speed", ...) — so this always
  // returned null and every card showed "Not played yet" regardless of
  // how many times it had actually been played. Switched to the
  // aggregate helpers (FZ.getGameHighScore / FZ.getGameTotalPlays,
  // already used correctly by the stats page) which sum across ALL
  // modes of a game. Also now shows the play count alongside the best
  // score, matching the stats page's level of detail instead of just
  // a bare high score.
  function initGameScores() {
    GAMES.forEach(function (game) {
      var scoreEl = document.getElementById("fz-score-" + game.id);
      if (!scoreEl) return;

      var plays = FZ.getGameTotalPlays(game.id);
      var high = FZ.getGameHighScore(game.id);
      if (plays > 0) {
        var playsLabel = plays === 1 ? "1 play" : plays + " plays";
        scoreEl.textContent = playsLabel + " · Best: " + high;
        scoreEl.classList.remove("none");
        scoreEl.classList.add("played");
      } else {
        scoreEl.textContent = "Not played yet";
        scoreEl.classList.add("none");
        scoreEl.classList.remove("played");
      }
    });
  }

  // ─── FEATURED GAME CAROUSEL ────────────────────────────
  var carouselIndex = 0;
  var carouselTimer = null;
  var carouselPaused = false;

  function initFeaturedCarousel() {
    var carousel = document.getElementById("fz-featured-carousel");
    if (!carousel) return;

    var track = carousel.querySelector(".fz-featured-track");
    var dotsContainer = carousel.querySelector(".fz-featured-dots");
    if (!track || !dotsContainer) return;

    // Build slides
    var slidesHtml = "";
    GAMES.forEach(function (game, i) {
      slidesHtml +=
        '<div class="fz-featured-slide" style="--slide-accent: ' +
        game.accent +
        '">';
      slidesHtml +=
        '<div class="fz-featured-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        game.iconSvg +
        "</svg></div>";
      slidesHtml += '<div class="fz-featured-text">';
      slidesHtml +=
        '<div class="fz-featured-label">Featured Game ' +
        (i + 1) +
        " of " +
        GAMES.length +
        "</div>";
      slidesHtml += '<div class="fz-featured-title">' + game.title + "</div>";
      slidesHtml += '<div class="fz-featured-desc">' + game.desc + "</div>";
      slidesHtml +=
        '<a href="fanzone/' +
        (GAME_PAGES[game.id] || game.id + ".html") +
        '" class="fz-btn fz-btn-sm fz-btn-primary" style="margin-top: 8px;">Play Now</a>';
      slidesHtml += "</div>";
      slidesHtml += "</div>";
    });
    track.innerHTML = slidesHtml;

    // Build dots
    var dotsHtml = "";
    GAMES.forEach(function (_, i) {
      dotsHtml +=
        '<button class="fz-featured-dot' +
        (i === 0 ? " active" : "") +
        '" data-index="' +
        i +
        '" aria-label="Slide ' +
        (i + 1) +
        '"></button>';
    });
    dotsContainer.innerHTML = dotsHtml;

    // Dot click
    dotsContainer.querySelectorAll(".fz-featured-dot").forEach(function (dot) {
      dot.addEventListener("click", function () {
        carouselIndex = parseInt(this.dataset.index);
        updateCarousel(track, dotsContainer);
        restartTimer();
      });
    });

    // Pause on hover (desktop)
    carousel.addEventListener("mouseenter", function () {
      carouselPaused = true;
    });
    carousel.addEventListener("mouseleave", function () {
      carouselPaused = false;
    });

    // Pause on touch, resume after 3s of no interaction
    carousel.addEventListener(
      "touchstart",
      function () {
        carouselPaused = true;
      },
      { passive: true },
    );
    var touchResumeTimer = null;
    carousel.addEventListener(
      "touchend",
      function () {
        clearTimeout(touchResumeTimer);
        touchResumeTimer = setTimeout(function () {
          carouselPaused = false;
        }, 3000);
      },
      { passive: true },
    );

    // Touch swipe
    var touchStartX = 0;
    carousel.addEventListener(
      "touchstart",
      function (e) {
        touchStartX = e.touches[0].clientX;
      },
      { passive: true },
    );

    carousel.addEventListener(
      "touchend",
      function (e) {
        var diff = touchStartX - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 50) {
          if (diff > 0) {
            carouselIndex = Math.min(carouselIndex + 1, GAMES.length - 1);
          } else {
            carouselIndex = Math.max(carouselIndex - 1, 0);
          }
          updateCarousel(track, dotsContainer);
          restartTimer();
        }
      },
      { passive: true },
    );

    // Start auto-rotation (5s interval)
    carouselTimer = setInterval(function () {
      if (!carouselPaused) {
        carouselIndex = (carouselIndex + 1) % GAMES.length;
        updateCarousel(track, dotsContainer);
      }
    }, 5000);
  }

  function updateCarousel(track, dotsContainer) {
    track.style.transform = "translateX(-" + carouselIndex * 100 + "%)";
    dotsContainer
      .querySelectorAll(".fz-featured-dot")
      .forEach(function (dot, i) {
        dot.classList.toggle("active", i === carouselIndex);
      });
  }

  function restartTimer() {
    if (carouselTimer) clearInterval(carouselTimer);
    carouselTimer = setInterval(function () {
      if (!carouselPaused) {
        carouselIndex = (carouselIndex + 1) % GAMES.length;
        var track = document.querySelector(".fz-featured-track");
        var dots = document.querySelector(".fz-featured-dots");
        if (track && dots) updateCarousel(track, dots);
      }
    }, 5000);
  }

  // ─── STREAK MINI-CALENDAR ───────────────────────────────
  function initStreakCalendar() {
    var container = document.getElementById("fz-streak-calendar");
    if (!container) return;

    var profile = FZ.getProfile();
    var streak = profile.streak || {};
    var lastActive = streak.last_active_date;
    var today = new Date();
    var todayStr = today.toISOString().slice(0, 10);

    // Build last 7 days
    var html = "";
    var dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

    // Check which days were active (we only track last_active_date, so
    // approximate: if streak >= 7, all 7 days active; otherwise count from today)
    var activeDays = {};
    if (streak.current >= 7) {
      for (var i = 0; i < 7; i++) activeDays[i] = true;
    } else {
      // Mark last N days as active (N = current streak), counting back from today
      for (var j = 0; j < streak.current; j++) {
        var d = new Date();
        d.setDate(d.getDate() - j);
        activeDays[6 - j] = true; // 6 is today's index in the 7-day array
      }
    }

    for (var i = 6; i >= 0; i--) {
      var d = new Date();
      d.setDate(d.getDate() - i);
      var dayName = dayNames[d.getDay()];
      var isToday = i === 0;
      var isActive = activeDays[6 - i];

      var dotClass = "fz-streak-dot";
      if (isToday) dotClass += " today";
      else if (isActive) dotClass += " active";

      html += '<div class="fz-streak-day">';
      html += '<div class="' + dotClass + '"></div>';
      html += '<div class="fz-streak-day-label">' + dayName + "</div>";
      html += "</div>";
    }

    var flame =
      streak.current >= 3 ? '<span class="fz-streak-flame">🔥</span>' : "";
    container.innerHTML = flame + html;
  }

  // ─── AUTO-SCROLL ON RETURN FROM GAME ───────────────────
  function checkReturnFromGame() {
    var referrer = document.referrer;
    if (!referrer) return;

    // Check if returning from a fanzone game page
    var match = referrer.match(/fanzone\/([a-z-]+)\.html/);
    if (!match) return;

    // Page slugs can contain hyphens (guess-score) — card ids don't
    var gameId = match[1].replace(/-/g, "");
    var card = document.getElementById("fz-card-" + gameId);
    if (!card) return;

    // Highlight and scroll after a short delay
    setTimeout(function () {
      card.classList.add("returned");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(function () {
        card.classList.remove("returned");
      }, 2000);
    }, 300);
  }

  // ─── ACHIEVEMENT TOASTS FROM PREVIOUS SESSION ──────────
  function checkPendingToasts() {
    // Check for any achievements unlocked in the last session
    var pending = FZ.Store.get("pending_toasts", []);
    if (pending && pending.length > 0) {
      pending.forEach(function (toast, i) {
        setTimeout(
          function () {
            FZ.showToast(toast);
          },
          500 + i * 1500,
        );
      });
      FZ.Store.remove("pending_toasts");
    }
  }

  // ─── INIT ON LOAD ───────────────────────────────────────
  function init() {
    initDashboard();
    initGameScores();
    initFeaturedCarousel();
    initStreakCalendar();
    checkReturnFromGame();
    checkPendingToasts();
  }

  // Re-run dashboard/score refresh (without re-running one-time setup like
  // the carousel/toasts) whenever this page becomes visible again — covers
  // browser back/forward cache (bfcache) restores and tab refocus, which
  // otherwise leave the achievement/collection/score badges stuck on
  // whatever they were before the user went and played a game.
  function refreshLiveStats() {
    initDashboard();
    initGameScores();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.addEventListener("pageshow", function (e) {
    if (e.persisted) refreshLiveStats();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") refreshLiveStats();
  });

  // keep the hub counter honest the moment an egg is discovered
  window.addEventListener("fz:egg", function () { try { updateEggCount(); } catch (e) {} });
  window.addEventListener("fz:easteregg", function () { try { updateEggCount(); } catch (e) {} });
  // Update easter egg count on hub
  (function updateEggCount() {
    try {
      var total = FZ_EGG_TOTAL();
      var found = window.FZ && FZ.getEasterEggStats
        ? FZ.getEasterEggStats().found
        : Math.min((window.FZ && FZ.getEasterEggs ? FZ.getEasterEggs() : []).length, total);
      var label = found + " / " + total;
      var countEl = document.getElementById("fz-egg-count");
      if (countEl) countEl.textContent = label;
      var badgeEl = document.getElementById("fz-egg-badge");
      if (badgeEl) badgeEl.textContent = label;
      var descEl = document.getElementById("fz-egg-desc");
      if (descEl) descEl.textContent = total + " hidden secrets to discover across the Fan Zone.";
    } catch (e) {}
  })();
})();

/* P26 hub progress strip — cards, level, next unlock and last run in one place */
(function () {
  function paintHubProgress() {
    try {
      if (document.getElementById("fz-hub-progress")) return;
      if (!window.FZ) return;
      var grid = document.querySelector(".fz-features-grid");
      if (!grid) return;
      var cards = FZ.getCardCount ? FZ.getCardCount() : 0;
      var level = FZ.getLevel ? FZ.getLevel() : 1;
      var title = FZ.getLevelTitle ? FZ.getLevelTitle(level) : "";
      var next = null;
      try { next = FZ.getNextLevelUnlock ? FZ.getNextLevelUnlock() : null; } catch (e) {}
      var run = null;
      try { run = FZ.Store.get("p26_tournament_run", null); } catch (e) {}

      var wrap = document.createElement("div");
      wrap.id = "fz-hub-progress";
      wrap.className = "fz-hub-progress";
      var items = [
        ["Cards", cards + " / 64"],
        ["Level " + level, title || ""],
        ["Next unlock", next ? "Lv " + next.level + ": " + next.unlocks.slice(0, 2).join(", ") : "Max"],
        ["Last run", run ? run.team + " — " + (run.stage || "group stage") : "No run yet"],
      ];
      wrap.innerHTML =
        '<div class="fz-hub-progress-title">Your progress</div><div class="fz-hub-progress-grid">' +
        items.map(function (it) {
          return '<div class="fz-hub-progress-item"><span class="fz-hub-progress-label">' +
            it[0] + '</span><span class="fz-hub-progress-value">' + it[1] + '</span></div>';
        }).join("") + '</div>';
      grid.parentNode.insertBefore(wrap, grid);
    } catch (e) {}
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(paintHubProgress, 700); });
  } else {
    setTimeout(paintHubProgress, 700);
  }
})();
