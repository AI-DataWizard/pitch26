/* ============================================================
   FANZONE-GUESS-SCORE.JS — "Guess the Score" prediction game
   Loads: data/fanzone_guessthescore.json (104 matches)
   Visual identity: Amber accent (#f59e0b), scoreboard aesthetic

   FIXES APPLIED:
   1. Fixed renderSubNav calls — was passing 'guessscore' as title
   2. Fixed showToast — was passing string, API expects { type, message }
   3. Added nation flags next to team names
   4. Added nation-colored accent borders on match cards
   5. Added per-answer XP awards
   6. Added keyboard support (Enter to submit)
   7. Dynamic Next button text on last match
   8. scrollWithOffset pattern (from trivia.js) — start/next match
      scroll to the top of the game section below the sticky chrome;
      results scroll replaced the offset-ignoring FZ.scrollToElement.
   ============================================================ */

(function () {
  "use strict";

  // ─── STATE ─────────────────────────────────────────────
  var matchData = null;
  var selectedMode = "classic";
  var currentMatches = [];
  var currentMatchIndex = 0;
  var totalScore = 0;
  var hintUsed = false;
  var answered = false;
  var matchResults = [];

  // ─── SCROLL HELPER ─────────────────────────────────────
  // FZ.scrollToElement ignores its offset argument and pins targets
  // under the sticky nav + subnav (~109px), forcing users to scroll up.
  // (Same fix as scripts/trivia.js.)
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

  // ─── MODE CONFIG ───────────────────────────────────────
  var MODE_CONFIG = {
    classic: { matches: 5, hints: false, label: "Classic" },
    expert: { matches: 10, hints: true, label: "Expert" },
    // P26 daily mode removed — time-gated modes are out of scope for V2
  };

  // ─── NATION FLAGS ──────────────────────────────────────
  var FLAG_CODES = {
    Argentina: "ar",
    Brazil: "br",
    France: "fr",
    England: "gb-eng",
    Spain: "es",
    Germany: "de",
    Portugal: "pt",
    Netherlands: "nl",
    Belgium: "be",
    Italy: "it",
    Croatia: "hr",
    Uruguay: "uy",
    Mexico: "mx",
    USA: "us",
    Canada: "ca",
    Colombia: "co",
    Japan: "jp",
    "South Korea": "kr",
    Australia: "au",
    Morocco: "ma",
    Senegal: "sn",
    Ghana: "gh",
    Nigeria: "ng",
    Cameroon: "cm",
    Tunisia: "tn",
    Poland: "pl",
    Switzerland: "ch",
    Serbia: "rs",
    Denmark: "dk",
    Sweden: "se",
    Norway: "no",
    Wales: "gb-wls",
    Scotland: "gb-sct",
    Ireland: "ie",
    Iceland: "is",
    Turkey: "tr",
    Greece: "gr",
    Austria: "at",
    Hungary: "hu",
    Romania: "ro",
    Ukraine: "ua",
    Russia: "ru",
    Egypt: "eg",
    Algeria: "dz",
    Ecuador: "ec",
    Peru: "pe",
    Chile: "cl",
    Paraguay: "py",
    "Costa Rica": "cr",
    "Saudi Arabia": "sa",
    Iran: "ir",
    Qatar: "qa",
    "South Africa": "za",
    "New Zealand": "nz",
    "Bosnia-Herzegovina": "ba",
    "Cape Verde": "cv",
    "DR Congo": "cd",
    Curaçao: "cw",
    Czechia: "cz",
    Haiti: "ht",
    Iraq: "iq",
    "Ivory Coast": "ci",
    Jordan: "jo",
    Panama: "pa",
    Uzbekistan: "uz",
    England: "gb-eng",
    "United States": "us",
    "Cape Verde Islands": "cv",
    "Congo DR": "cd",
  };

  function getFlagCode(nation) {
    return FLAG_CODES[nation] || "";
  }

  function getFlagHTML(nation) {
    var code = getFlagCode(nation);
    if (!code) return "";
    return (
      '<img src="https://flagcdn.com/w40/' +
      code +
      '.png" alt="' +
      FZ.escapeHtml(nation) +
      '" class="fz-gts-flag" loading="lazy">'
    );
  }

  // ─── DOM ────────────────────────────────────────────────
  var el = {};
  function cacheElements() {
    el.container = document.getElementById("game-container");
    el.setup = document.getElementById("fz-gts-setup");
    el.game = document.getElementById("fz-gts-game");
    el.results = document.getElementById("fz-gts-results");
    el.dailyLocked = document.getElementById("fz-gts-daily-locked");
    el.modeGrid = document.getElementById("fz-gts-mode-grid");
    el.startBtn = document.getElementById("fz-gts-start");
    el.progressText = document.getElementById("fz-gts-progress-text");
    el.progressDots = document.getElementById("fz-gts-progress-dots");
    el.round = document.getElementById("fz-gts-round");
    el.context = document.getElementById("fz-gts-context");
    el.home = document.getElementById("fz-gts-home");
    el.away = document.getElementById("fz-gts-away");
    el.homeLabel = document.getElementById("fz-gts-home-label");
    el.awayLabel = document.getElementById("fz-gts-away-label");
    el.homeScore = document.getElementById("fz-gts-home-score");
    el.awayScore = document.getElementById("fz-gts-away-score");
    el.hintBtn = document.getElementById("fz-gts-hint");
    el.submitBtn = document.getElementById("fz-gts-submit");
    el.feedback = document.getElementById("fz-gts-feedback");
    el.nextWrapper = document.getElementById("fz-gts-next-wrapper");
    el.nextBtn = document.getElementById("fz-gts-next");
    el.finalScore = document.getElementById("fz-gts-final-score");
    el.breakdown = document.getElementById("fz-gts-breakdown");
    el.againBtn = document.getElementById("fz-gts-again");
    el.matchCard = document.getElementById("fz-gts-match-card");
  }

  // ─── INIT ──────────────────────────────────────────────
  function init() {
    cacheElements();

    // Mode selection
    el.modeGrid.addEventListener("click", function (e) {
      var btn = e.target.closest(".fz-gts-mode-btn");
      if (!btn) return;
      selectedMode = btn.dataset.mode;
      el.modeGrid.querySelectorAll(".fz-gts-mode-btn").forEach(function (b) {
        b.classList.toggle("selected", b === btn);
      });
    });

    el.startBtn.addEventListener("click", startGame);
    el.submitBtn.addEventListener("click", submitPrediction);
    el.hintBtn.addEventListener("click", function () {
      // Curious Mind easter egg: use a hint
      FZ.discoverEasterEgg("triple_seven");
      showHint();
    });
    el.nextBtn.addEventListener("click", nextMatch);
    el.againBtn.addEventListener("click", resetGame);

    // Keyboard support — Enter to submit
    document.addEventListener("keydown", function (e) {
      if (el.game.style.display === "none") return;
      if (e.key === "Enter") {
        e.preventDefault();
        if (answered) {
          if (el.nextWrapper.style.display !== "none") el.nextBtn.click();
        } else {
          submitPrediction();
        }
      }
    });

    loadData();
  }

  // ─── LOAD DATA ─────────────────────────────────────────
  function loadData() {
    fetch("../data/fanzone_guessthescore.json")
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        matchData = data;
        el.setup.style.display = "block";
        FZ.renderSubNav("Guess the Score");
      })
      .catch(function (err) {
        console.error("[GuessScore] Failed to load:", err);
        el.container.innerHTML =
          '<div class="fz-empty-state"><p class="fz-empty-state-text">Failed to load matches. Please refresh.</p></div>';
      });
  }

  // ─── START GAME ────────────────────────────────────────
  function startGame() {
    if (!matchData || !matchData.matches) return;

    var config = MODE_CONFIG[selectedMode];

    // Daily check
    if (selectedMode === "daily") {
      var dailyKey =
        "gts_daily_" + new Date().toDateString().replace(/ /g, "_");
      if (FZ.Store.get(dailyKey)) {
        el.setup.style.display = "none";
        el.dailyLocked.style.display = "block";
        return;
      }
    }

    // Pick matches
    var pool = FZ.shuffle(matchData.matches.slice());
    currentMatches = pool.slice(0, config.matches);
    currentMatchIndex = 0;
    totalScore = 0;
    matchResults = [];

    // Switch screens
    el.setup.style.display = "none";
    el.game.style.display = "block";
    el.results.style.display = "none";
    el.dailyLocked.style.display = "none";

    renderProgressDots();
    loadMatch();

    // Start the run at the top of the game section, below the sticky chrome
    scrollWithOffset(el.game);
  }

  // ─── LOAD MATCH ────────────────────────────────────────
  function loadMatch() {
    var match = currentMatches[currentMatchIndex];
    var config = MODE_CONFIG[selectedMode];
    hintUsed = false;
    answered = false;

    // Progress
    el.progressText.textContent =
      "Match " + (currentMatchIndex + 1) + " of " + currentMatches.length;

    // Match info
    el.round.textContent = match.round;
    el.context.textContent = match.context;

    // Team names with flags
    el.home.innerHTML =
      getFlagHTML(match.home_team) + " " + FZ.escapeHtml(match.home_team);
    el.away.innerHTML =
      getFlagHTML(match.away_team) + " " + FZ.escapeHtml(match.away_team);
    el.homeLabel.textContent = match.home_team;
    el.awayLabel.textContent = match.away_team;

    // Reset inputs
    el.homeScore.value = "";
    el.awayScore.value = "";
    el.homeScore.disabled = false;
    el.awayScore.disabled = false;

    // Hint button
    if (config.hints) {
      el.hintBtn.style.display = "inline-block";
      el.hintBtn.disabled = false;
      el.hintBtn.textContent = "💡 Show Hint (-20 pts)";
    } else {
      el.hintBtn.style.display = "none";
    }

    // Remove any existing hint display
    var existingHint = document.querySelector(".fz-gts-hint-display");
    if (existingHint) existingHint.remove();

    // Reset feedback
    el.feedback.style.display = "none";
    el.feedback.innerHTML = "";
    el.nextWrapper.style.display = "none";
    el.submitBtn.disabled = false;
    el.submitBtn.textContent = "Submit Prediction";

    // Focus home score
    el.homeScore.focus();
  }

  // ─── SHOW HINT ─────────────────────────────────────────
  function showHint() {
    if (hintUsed || answered) return;
    var match = currentMatches[currentMatchIndex];
    hintUsed = true;
    el.hintBtn.disabled = true;
    el.hintBtn.textContent = "💡 Hint used";

    // Display hint
    var hintEl = document.createElement("div");
    hintEl.className = "fz-gts-hint-display";
    hintEl.textContent = match.hint;
    el.hintBtn.parentElement.appendChild(hintEl);
  }

  // ─── SUBMIT PREDICTION ─────────────────────────────────
  function submitPrediction() {
    if (answered) return;

    var match = currentMatches[currentMatchIndex];
    var homeGuess = parseInt(el.homeScore.value, 10);
    var awayGuess = parseInt(el.awayScore.value, 10);

    // Validate
    if (isNaN(homeGuess) || isNaN(awayGuess)) {
      FZ.showToast({
        type: "error",
        message: "Please enter scores for both teams",
      });
      return;
    }

    homeGuess = Math.max(0, Math.min(20, homeGuess));
    awayGuess = Math.max(0, Math.min(20, awayGuess));

    answered = true;

    // Disable inputs
    el.homeScore.disabled = true;
    el.awayScore.disabled = true;
    el.submitBtn.disabled = true;
    el.hintBtn.disabled = true;

    // Calculate score
    var actualHome = match.actual_score_home;
    var actualAway = match.actual_score_away;
    var points = 0;
    var tier = "wrong";

    if (homeGuess === actualHome && awayGuess === actualAway) {
      // Exact match
      points = 100;
      tier = "exact";
    } else if (homeGuess - awayGuess === actualHome - actualAway) {
      // Correct goal difference
      points = 50;
      tier = "partial";
    } else if (
      (homeGuess > awayGuess && actualHome > actualAway) ||
      (homeGuess < awayGuess && actualHome < actualAway) ||
      (homeGuess === awayGuess && actualHome === actualAway)
    ) {
      // Correct winner (or both draws but wrong score)
      points = 25;
      tier = "partial";
    }

    // Hint penalty
    if (hintUsed) {
      points = Math.max(0, points - 20);
    }

    // Expert mode bonus
    if (selectedMode === "expert") {
      points = Math.round(points * 1.25);
    }

    totalScore += points;

    // Award XP per answer
    if (points > 0) {
      FZ.addXP(points, "Guess the Score: " + tier);
    }

    matchResults.push({
      match: match,
      homeGuess: homeGuess,
      awayGuess: awayGuess,
      actualHome: actualHome,
      actualAway: actualAway,
      tier: tier,
      points: points,
      hintUsed: hintUsed,
    });

    // Show feedback
    showFeedback(
      tier,
      match,
      homeGuess,
      awayGuess,
      actualHome,
      actualAway,
      points,
    );

    // Show next button with dynamic text
    el.nextWrapper.style.display = "block";
    el.nextBtn.textContent =
      currentMatchIndex >= currentMatches.length - 1
        ? "See Results →"
        : "Next Match →";

    // Update progress dots
    updateProgressDots(currentMatchIndex, tier);
  }

  // ─── SHOW FEEDBACK ─────────────────────────────────────
  function showFeedback(tier, match, hg, ag, ah, aa, points) {
    var titles = {
      exact: "✅ Perfect Score!",
      partial: "🟡 Close!",
      wrong: "❌ Not quite",
    };

    var homeFlag = getFlagHTML(match.home_team);
    var awayFlag = getFlagHTML(match.away_team);

    var html = '<div class="fz-gts-feedback ' + tier + '">';
    html +=
      '<div class="fz-gts-feedback-title">' +
      (titles[tier] || titles.wrong) +
      "</div>";
    html += '<div class="fz-gts-feedback-actual">';
    html +=
      homeFlag +
      " " +
      FZ.escapeHtml(match.home_team) +
      " " +
      ah +
      " — " +
      aa +
      " " +
      FZ.escapeHtml(match.away_team) +
      " " +
      awayFlag;
    html += "</div>";
    html +=
      '<div class="fz-gts-feedback-detail">Your prediction: ' +
      hg +
      " — " +
      ag +
      "</div>";
    if (match.key_fact) {
      html +=
        '<div class="fz-gts-feedback-fact">' +
        FZ.escapeHtml(match.key_fact) +
        "</div>";
    }
    if (points > 0) {
      html +=
        '<div class="fz-gts-feedback-points">+' + points + " points</div>";
    }
    html += "</div>";

    el.feedback.innerHTML = html;
    el.feedback.style.display = "block";
    renderScorerBonus(match);
  }


  // --- BONUS: who scored? (roadmap B4) -----------------------------------
  function scorerPool(match) {
    var out = [];
    (match.timeline || []).forEach(function (e) {
      if (e && e.player && /goal/i.test(e.event_type || "")) out.push(e.player);
    });
    return out;
  }

  function buildScorerBonus(match) {
    var scorers = scorerPool(match);
    if (!scorers.length) return null;
    var correct = scorers[0];
    var others = [];
    (currentMatches || []).forEach(function (m) {
      if (m === match) return;
      scorerPool(m).forEach(function (p) {
        if (p !== correct && others.indexOf(p) === -1) others.push(p);
      });
    });
    others = FZ.shuffle ? FZ.shuffle(others) : others;
    var opts = [correct].concat(others.slice(0, 3));
    opts = FZ.shuffle ? FZ.shuffle(opts) : opts;
    return { correct: correct, options: opts };
  }

  function renderScorerBonus(match) {
    var bonus = buildScorerBonus(match);
    if (!bonus) return;
    var html = '<div class="fz-gts-feedback-bonus">';
    html += '<div class="fz-gts-feedback-bonus-title">Bonus: who scored?</div>';
    html += '<div class="fz-gts-feedback-bonus-opts">';
    bonus.options.forEach(function (o) {
      html += '<button type="button" class="fz-gts-bonus-opt" data-scorer="' +
        FZ.escapeHtml(o) + '">' + FZ.escapeHtml(o) + "</button>";
    });
    html += "</div><div class=\"fz-gts-bonus-result\"></div></div>";
    el.feedback.insertAdjacentHTML("beforeend", html);

    el.feedback.querySelectorAll(".fz-gts-bonus-opt").forEach(function (b) {
      b.addEventListener("click", function () {
        var right = b.dataset.scorer === bonus.correct;
        el.feedback.querySelectorAll(".fz-gts-bonus-opt").forEach(function (x) {
          x.disabled = true;
          if (x.dataset.scorer === bonus.correct) x.classList.add("correct");
        });
        if (!right) b.classList.add("wrong");
        var box = el.feedback.querySelector(".fz-gts-bonus-result");
        if (box) {
          box.textContent = right
            ? "Correct, +5 bonus points"
            : "It was " + bonus.correct;
        }
        if (right && FZ.addXP) FZ.addXP(5);
      });
    });
  }

  // ─── NEXT MATCH ───────────────────────────────────────
  function nextMatch() {
    currentMatchIndex++;
    if (currentMatchIndex >= currentMatches.length) {
      showResults();
    } else {
      loadMatch();
      // Always jump back to the top of the game (below the sticky chrome)
      // so the next match starts in view instead of the user sitting at
      // the bottom of the previous match's feedback.
      scrollWithOffset(el.game);
    }
  }

  // ─── SHOW RESULTS ─────────────────────────────────────
  function showResults() {
    el.game.style.display = "none";
    el.results.style.display = "block";

    el.finalScore.textContent = totalScore;

    // Breakdown
    var html = "";
    var exactCount = 0;
    matchResults.forEach(function (r) {
      var icon = r.tier === "exact" ? "✅" : r.tier === "partial" ? "🟡" : "❌";
      var homeFlag = getFlagHTML(r.match.home_team);
      var awayFlag = getFlagHTML(r.match.away_team);
      html += '<div class="fz-gts-results-row">';
      html +=
        "<span>" +
        icon +
        " " +
        homeFlag +
        " " +
        FZ.escapeHtml(r.match.home_team) +
        " " +
        r.actualHome +
        "-" +
        r.actualAway +
        " " +
        FZ.escapeHtml(r.match.away_team) +
        " " +
        awayFlag;
      html +=
        ' <span style="color: var(--ink-muted); font-size: 0.8rem;">(' +
        r.homeGuess +
        "-" +
        r.awayGuess +
        ")</span></span>";
      html += "<span>" + (r.points > 0 ? "+" + r.points : "0") + "</span>";
      html += "</div>";
      if (r.tier === "exact") exactCount++;
    });
    html += '<div class="fz-gts-results-row">';
    html +=
      "<span>Total (" +
      exactCount +
      " exact / " +
      matchResults.length +
      ")</span>";
    html += "<span>" + totalScore + "</span>";
    html += "</div>";
    el.breakdown.innerHTML = html;

    // Record
    FZ.recordGameScore("guessscore", totalScore, selectedMode);

    if (selectedMode === "daily") {
      var dailyKey =
        "gts_daily_" + new Date().toDateString().replace(/ /g, "_");
      FZ.Store.set(dailyKey, {
        score: totalScore,
        date: new Date().toISOString(),
      });
      FZ.completeDailyChallenge("guessscore", totalScore);
    }

    // Achievements
    if (exactCount === matchResults.length) FZ.unlockAchievement("gts_perfect");
    // Mode Master easter egg: play all 3 modes of Guess the Score
    var modesPlayed = JSON.parse(
      localStorage.getItem("fz_gts_modes_played") || "[]",
    );
    if (modesPlayed.indexOf(selectedMode) === -1) {
      modesPlayed.push(selectedMode);
    }
    // Daily mode is locked after one play per day — credit it if today's
    // daily challenge has already been completed (even in an earlier session)
    var todayKey = "gts_daily_" + new Date().toDateString().replace(/ /g, "_");
    if (FZ.Store.get(todayKey) && modesPlayed.indexOf("daily") === -1) {
      modesPlayed.push("daily");
    }
    localStorage.setItem("fz_gts_modes_played", JSON.stringify(modesPlayed));
    if (modesPlayed.length >= 3) {
      FZ.discoverEasterEgg("chain_master");
    }
    if (exactCount >= 1) FZ.unlockAchievement("gts_exact_score");
    if (totalScore >= 400) FZ.unlockAchievement("gts_high_scorer");

    if (exactCount === matchResults.length) FZ.fireConfetti();
    FZ.checkCardUnlocks();

    FZ.renderSubNav("Guess the Score", totalScore);
    scrollWithOffset(el.results);
  }

  // ─── RESET ─────────────────────────────────────────────
  function resetGame() {
    el.results.style.display = "none";
    el.setup.style.display = "block";
    el.game.style.display = "none";
    FZ.renderSubNav("Guess the Score");
  }

  // ─── PROGRESS DOTS ─────────────────────────────────────
  function renderProgressDots() {
    el.progressDots.innerHTML = "";
    for (var i = 0; i < currentMatches.length; i++) {
      var dot = document.createElement("span");
      dot.className = "fz-gts-progress-dot" + (i === 0 ? " active" : "");
      el.progressDots.appendChild(dot);
    }
  }

  function updateProgressDots(index, tier) {
    var dots = el.progressDots.querySelectorAll(".fz-gts-progress-dot");
    dots.forEach(function (dot, i) {
      dot.classList.remove("active");
      if (i < index + 1) {
        dot.classList.add(
          tier === "exact" ? "exact" : tier === "partial" ? "partial" : "wrong",
        );
      } else if (i === index + 1) {
        dot.classList.add("active");
      }
    });
  }

  // ─── BOOT ─────────────────────────────────────────────
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

// P26 daily DOM strip — remove any daily mode control the markup still renders
document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll('[data-mode="daily"], [data-fz-mode="daily"]').forEach(function (b) {
    (b.closest(".fz-mode-card, .mode-card, li, button") || b).remove();
  });
});
