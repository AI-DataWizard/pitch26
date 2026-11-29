/* ============================================================
   TRIVIA.JS — Trivia Challenge game logic (Phase 3 Task 3.1.2)
   Visual Identity: "The Quiz Show" — amber accent, neon timer
   Loads: data/fanzone_trivia.json (100 questions)
   ============================================================ */


  // P26 daily removed — strip any daily mode button that the markup still renders
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-mode="daily"], [data-fz-mode="daily"]').forEach(function (b) {
      (b.closest(".fz-mode-card, .mode-card, li") || b).remove();
    });
  });
(function () {
  "use strict";

  // ─── STATE ─────────────────────────────────────────────
  var triviaData = null;
  var selectedMode = "classic";
  var selectedCategory = "mixed";
  var currentQuestions = [];
  var currentQuestionIndex = 0;
  var totalScore = 0;
  var baseScore = 0;
  var timeBonus = 0;
  var streakBonus = 0;
  var correctCount = 0;
  var currentStreak = 0;
  var bestStreak = 0;
  var timerSeconds = 30;
  var timerInterval = null;
  var timerStarted = false;
  var answered = false;
  var questionStartTime = 0;
  var categoriesPlayed = [];
  var questionResults = []; // Track per-question correctness for progress dots

  // ─── MODE CONFIG ───────────────────────────────────────
  var MODE_CONFIG = {
    classic: { questions: 10, time: 30, label: "Classic" },
    // P26 daily removed — time-gated modes are out of scope for V2
    speed: { questions: 10, time: 10, label: "Speed" },
    marathon: { questions: 30, time: 20, label: "Marathon" },
  };

  // ─── DOM ELEMENTS ──────────────────────────────────────
  var el = {};
  function cacheElements() {
    el.setup = document.getElementById("fz-trivia-setup");
    el.game = document.getElementById("fz-trivia-game");
    el.results = document.getElementById("fz-trivia-results");
    el.dailyLocked = document.getElementById("fz-daily-locked");
    el.modeGrid = document.getElementById("fz-mode-grid");
    el.categoryPills = document.getElementById("fz-category-pills");
    el.startBtn = document.getElementById("fz-start-game");
    el.timerFill = document.getElementById("fz-timer-fill");
    el.progressDots = document.getElementById("fz-progress-dots");
    el.streakFlame = document.getElementById("fz-streak-flame");
    el.streakCount = document.getElementById("fz-streak-count");
    el.questionCategory = document.getElementById("fz-question-category");
    el.questionDifficulty = document.getElementById("fz-question-difficulty");
    el.questionText = document.getElementById("fz-question-text");
    el.options = document.getElementById("fz-options");
    el.explanation = document.getElementById("fz-explanation");
    el.explanationText = document.getElementById("fz-explanation-text");
    el.resultsScore = document.getElementById("fz-results-score");
    el.resultsCorrect = document.getElementById("fz-results-correct");
    el.resultsAccuracy = document.getElementById("fz-results-accuracy");
    el.resultsStreak = document.getElementById("fz-results-streak");
    el.resultsBase = document.getElementById("fz-results-base");
    el.resultsTimeBonus = document.getElementById("fz-results-timebonus");
    el.resultsStreakBonus = document.getElementById("fz-results-streakbonus");
    el.resultsXP = document.getElementById("fz-results-xp");
    el.playAgain = document.getElementById("fz-play-again");
    el.sidebarBest = document.getElementById("fz-sidebar-best");
    el.sidebarPlayed = document.getElementById("fz-sidebar-played");
    el.subnavScore = document.querySelector(".fz-subnav-score");
    el.subnavLevel = document.querySelector(".fz-subnav-level");
    el.questionCard = document.getElementById("fz-question-card");
  }

  // ─── DATA LOADING ──────────────────────────────────────
  async function loadData() {
    triviaData = await FZ.loadData("fanzone_trivia.json");
    if (!triviaData || !triviaData.questions) {
      console.error("[Trivia] Failed to load trivia data");
      return false;
    }
    return true;
  }

  // ─── HELPER: Get correct answer text from question ─────
  function getCorrectAnswer(q) {
    if (q.correct_index !== undefined) {
      return q.options[q.correct_index];
    }
    if (q.correct_answer !== undefined) {
      return q.correct_answer;
    }
    return null;
  }

  // ─── MODE + CATEGORY SELECTION ─────────────────────────
  function initModeSelection() {
    el.modeGrid.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mode]");
      if (!btn) return;
      var mode = btn.dataset.mode;

      // Daily mode: check if already completed today
      if (mode === "daily") {
        var dc = FZ.getDailyChallenge();
        if (dc.game === "trivia" && dc.completed) {
          showDailyLocked();
          return;
        }
      }

      selectedMode = mode;
      el.modeGrid.querySelectorAll(".fz-mode-btn").forEach(function (b) {
        b.classList.toggle("selected", b === btn);
      });

      // Disable category selection for daily mode (pre-set)
      if (mode === "daily") {
        el.categoryPills
          .querySelectorAll(".fz-category-pill")
          .forEach(function (p) {
            p.classList.remove("selected");
            p.style.opacity = "0.4";
            p.style.pointerEvents = "none";
          });
      } else {
        el.categoryPills
          .querySelectorAll(".fz-category-pill")
          .forEach(function (p) {
            p.style.opacity = "";
            p.style.pointerEvents = "";
          });
      }
    });
  }

  function initCategorySelection() {
    el.categoryPills.addEventListener("click", function (e) {
      var pill = e.target.closest("[data-category]");
      if (!pill) return;
      if (pill.style.pointerEvents === "none") return;

      selectedCategory = pill.dataset.category;
      el.categoryPills
        .querySelectorAll(".fz-category-pill")
        .forEach(function (p) {
          p.classList.toggle("selected", p === pill);
        });
    });
  }

  // ─── START GAME ────────────────────────────────────────
  function startGame() {
    var config = MODE_CONFIG[selectedMode];
    if (!config) return;

    // Filter questions
    var pool = triviaData.questions.slice();

    // Daily mode: use daily challenge config
    if (selectedMode === "daily") {
      var dc = FZ.getDailyChallenge();
      // Use the daily challenge's category if set
      if (dc.category && dc.category !== "mixed") {
        pool = pool.filter(function (q) {
          return q.category === dc.category;
        });
      }
      // Override config with daily settings
      config = {
        questions: dc.question_count || 5,
        time: dc.time_limit || 20,
        label: "Daily",
      };
    } else if (selectedCategory !== "mixed") {
      pool = pool.filter(function (q) {
        return q.category === selectedCategory;
      });
      // Track categories played for polymath achievement
      if (categoriesPlayed.indexOf(selectedCategory) === -1) {
        categoriesPlayed.push(selectedCategory);
      }
    } else {
      // Mixed: track all categories played
      triviaData.questions.forEach(function (q) {
        if (categoriesPlayed.indexOf(q.category) === -1) {
          categoriesPlayed.push(q.category);
        }
      });
    }

    // Shuffle and pick
    pool = FZ.shuffle(pool);
    currentQuestions = pool.slice(0, config.questions);
    currentQuestionIndex = 0;
    totalScore = 0;
    baseScore = 0;
    timeBonus = 0;
    streakBonus = 0;
    correctCount = 0;
    currentStreak = 0;
    bestStreak = 0;
    questionResults = [];

    // Show game screen
    el.setup.style.display = "none";
    el.game.classList.add("active");
    el.results.classList.remove("active");
    el.dailyLocked.style.display = "none";

    // Render progress dots
    renderProgressDots();

    // Start first question
    showQuestion();
  }

  // ─── SHOW QUESTION ─────────────────────────────────────
  function showQuestion() {
    if (currentQuestionIndex >= currentQuestions.length) {
      endGame();
      return;
    }

    answered = false;
    var q = currentQuestions[currentQuestionIndex];
    var config = MODE_CONFIG[selectedMode];
    if (selectedMode === "daily") {
      var dc = FZ.getDailyChallenge();
      config = { time: dc.time_limit || 20 };
    }

    // Update progress dots
    updateProgressDots();

    // Question meta
    el.questionCategory.textContent = q.category;
    el.questionDifficulty.textContent =
      q.difficulty.charAt(0).toUpperCase() + q.difficulty.slice(1);
    el.questionDifficulty.className = "fz-difficulty-badge " + q.difficulty;
    el.questionText.textContent = q.question;

    // Explanation (hidden until answered)
    el.explanation.classList.remove("show");

    // Build shuffled options
    var options = FZ.shuffle(q.options.slice());
    el.options.innerHTML = "";

    options.forEach(function (opt, i) {
      var btn = document.createElement("button");
      btn.className = "fz-option-btn";
      btn.dataset.value = opt;

      var letter = String.fromCharCode(65 + i); // A, B, C, D
      btn.innerHTML =
        '<span class="fz-option-letter">' +
        letter +
        "</span>" +
        "<span>" +
        FZ.escapeHtml(opt) +
        "</span>";
      btn.addEventListener("click", function () {
        handleAnswer(opt, btn);
      });

      el.options.appendChild(btn);
    });

    // Remove any existing next button
    removeNextButton();

    // Start timer
    timerSeconds = config.time;
    timerStarted = true;
    questionStartTime = Date.now();
    startTimer();

    // Scroll the whole question card into view, below the sticky nav/subnav
    scrollWithOffset(el.questionCard || el.questionText);
  }

  // ─── SCROLL POSITIONING ─────────────────────────────────
  // FZ.scrollToElement ignores its offset argument and uses
  // scrollIntoView({ block: 'start' }), which parks the target under the
  // sticky main nav + Fan Zone subnav (~109px of chrome) — the player then
  // has to scroll back up to see the question. Scroll manually instead,
  // clearing the measured sticky height plus a small margin.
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

  // ─── TIMER ──────────────────────────────────────────────
  function startTimer() {
    clearInterval(timerInterval);
    updateTimerBar();

    timerInterval = setInterval(function () {
      if (!timerStarted) return;
      timerSeconds--;
      updateTimerBar();

      if (timerSeconds <= 0) {
        clearInterval(timerInterval);
        timerStarted = false;
        if (!answered) {
          handleTimeout();
        }
      }
    }, 1000);
  }

  function updateTimerBar() {
    var config = MODE_CONFIG[selectedMode];
    if (selectedMode === "daily") {
      var dc = FZ.getDailyChallenge();
      config = { time: dc.time_limit || 20 };
    }
    var maxTime = config.time;
    var pct = Math.max(0, (timerSeconds / maxTime) * 100);

    el.timerFill.style.width = pct + "%";

    // Warning state in last 5 seconds
    if (timerSeconds <= 5) {
      el.timerFill.classList.add("warning");
    } else {
      el.timerFill.classList.remove("warning");
    }
  }

  // ─── HANDLE ANSWER ──────────────────────────────────────
  function handleAnswer(selectedValue, clickedBtn) {
    if (answered) return;
    answered = true;

    clearInterval(timerInterval);
    timerStarted = false;

    var q = currentQuestions[currentQuestionIndex];
    var correctAnswer = getCorrectAnswer(q);
    var isCorrect = selectedValue === correctAnswer;
    var remaining = Math.max(0, timerSeconds);

    // Speed Demon easter egg: answer in under 2 seconds
    var answerTime = (Date.now() - questionStartTime) / 1000;
    if (answerTime < 2) {
      FZ.discoverEasterEgg("speed_demon");
    }

    // Fast Answer achievement (ach_003): correct answer in under 3 seconds
    if (isCorrect && answerTime < 3) {
      var ts = FZ.getProfile().trivia_stats || {};
      ts.fast_answers = (ts.fast_answers || 0) + 1;
      FZ.updateProfile({ trivia_stats: ts });
      FZ.unlockAchievement("ach_003");
    }

    // Lock all buttons and highlight
    el.options.querySelectorAll(".fz-option-btn").forEach(function (btn) {
      btn.classList.add("locked");

      // Highlight correct answer (green)
      if (btn.dataset.value === correctAnswer) {
        btn.classList.add("correct");
      }

      // Mark wrong selection (red)
      if (btn === clickedBtn && !isCorrect) {
        btn.classList.add("wrong");
      }
    });

    // Show explanation
    if (q.explanation) {
      el.explanationText.textContent = q.explanation;
      el.explanation.classList.add("show");
    }

    // Record result for progress dots
    questionResults.push(isCorrect);

    // Calculate score
    if (isCorrect) {
      correctCount++;
      currentStreak++;
      if (currentStreak > bestStreak) bestStreak = currentStreak;

      var config = MODE_CONFIG[selectedMode];
      var maxTime = config ? config.time : 30;

      // Base score
      var base = 100;
      if (selectedMode === "marathon") base = 50;

      // Time bonus: remaining × 10 (Speed mode: ×2)
      var tBonus = remaining * 10;
      if (selectedMode === "speed") tBonus *= 2;

      // Streak bonus: current_streak × 20
      var sBonus = currentStreak * 20;

      var questionScore = base + tBonus + sBonus;

      baseScore += base;
      timeBonus += tBonus;
      streakBonus += sBonus;
      totalScore += questionScore;

      updateStreakDisplay();
    } else {
      currentStreak = 0;
      updateStreakDisplay();
    }

    // Update sub-nav score (without destroying the level badge)
    updateSubnavScore();

    // Show "Next Question" button (instead of auto-advance)
    showNextButton();

    // Update progress dots
    updateProgressDots();
  }

  // ─── HANDLE TIMEOUT ────────────────────────────────────
  function handleTimeout() {
    if (answered) return;
    answered = true;

    var q = currentQuestions[currentQuestionIndex];
    var correctAnswer = getCorrectAnswer(q);
    currentStreak = 0;
    updateStreakDisplay();

    // Record as wrong for progress dots
    questionResults.push(false);

    // Reveal correct answer
    el.options.querySelectorAll(".fz-option-btn").forEach(function (btn) {
      btn.classList.add("locked");
      if (btn.dataset.value === correctAnswer) {
        btn.classList.add("correct");
      }
    });

    if (q.explanation) {
      el.explanationText.textContent = q.explanation;
      el.explanation.classList.add("show");
    }

    // Update sub-nav score
    updateSubnavScore();

    // Show next button (labelled differently for timeout)
    showNextButton();

    // Update progress dots
    updateProgressDots();
  }

  // ─── NEXT BUTTON ────────────────────────────────────────
  function showNextButton() {
    removeNextButton();

    var isLast = currentQuestionIndex === currentQuestions.length - 1;
    var btn = document.createElement("button");
    btn.className = "fz-btn fz-btn-primary";
    btn.id = "fz-next-question";
    btn.style.cssText =
      "width: 100%; margin-top: " +
      "var(--space-md, 1rem); min-height: 52px; font-size: 16px; font-weight: 700;";
    btn.textContent = isLast ? "See Results" : "Next Question →";

    btn.addEventListener("click", function () {
      currentQuestionIndex++;
      showQuestion();
    });

    // Insert after the question card
    el.questionCard = document.getElementById("fz-question-card");
    el.questionCard.appendChild(btn);
  }

  function removeNextButton() {
    var existing = document.getElementById("fz-next-question");
    if (existing) existing.remove();
  }

  // ─── SUBNAV SCORE UPDATE (without destroying level) ───
  function updateSubnavScore() {
    if (el.subnavScore) {
      el.subnavScore.textContent = "Score: " + totalScore;
      el.subnavScore.classList.add("visible");
    }
  }

  // ─── SUBNAV LEVEL REFRESH ───────────────────────────────
  // FZ.renderSubNav refreshes the level badge from the stored profile.
  // Game scores are stored per mode (e.g. 'trivia_classic'), so the best
  // score is computed across all trivia modes here.
  function refreshSubnav() {
    if (FZ.renderSubNav) FZ.renderSubNav("trivia");
    if (!el.subnavScore) return;
    var best = 0;
    var scores = FZ.getAllGameScores ? FZ.getAllGameScores() : {};
    Object.keys(scores).forEach(function (k) {
      if (k === "trivia" || k.indexOf("trivia_") === 0) {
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

  // ─── STREAK DISPLAY ────────────────────────────────────
  function updateStreakDisplay() {
    el.streakFlame.dataset.streak = currentStreak;
    el.streakCount.textContent = "Streak: " + currentStreak;
  }

  // ─── PROGRESS DOTS ─────────────────────────────────────
  function renderProgressDots() {
    el.progressDots.innerHTML = "";
    for (var i = 0; i < currentQuestions.length; i++) {
      var dot = document.createElement("span");
      dot.className = "fz-progress-dot";
      el.progressDots.appendChild(dot);
    }
  }

  function updateProgressDots() {
    var dots = el.progressDots.querySelectorAll(".fz-progress-dot");
    dots.forEach(function (dot, i) {
      dot.classList.remove("current", "correct", "wrong");
      if (i < currentQuestionIndex) {
        // Past questions — use tracked results
        dot.classList.add(questionResults[i] ? "correct" : "wrong");
      } else if (i === currentQuestionIndex) {
        if (answered && questionResults[currentQuestionIndex] !== undefined) {
          // Current question just answered
          dot.classList.add(
            questionResults[currentQuestionIndex] ? "correct" : "wrong",
          );
        } else {
          dot.classList.add("current");
        }
      }
    });
  }

  // ─── END GAME ──────────────────────────────────────────
  function endGame() {
    clearInterval(timerInterval);
    timerStarted = false;

    // Perfect round bonus
    var isPerfect =
      correctCount === currentQuestions.length && currentQuestions.length > 0;
    if (isPerfect) {
      totalScore = Math.round(totalScore * 1.5);
    }

    // XP calculation
    var xp = Math.floor(totalScore / 10);

    // Daily mode XP bonus
    if (selectedMode === "daily") {
      xp = Math.round(xp * 1.5);
    }

    // Streak multiplier from fanzone-core
    var streakMult = FZ.getStreakMultiplier ? FZ.getStreakMultiplier() : 1;
    xp = Math.round(xp * streakMult);

    // Update results display
    el.resultsScore.textContent = "0";
    countUp(el.resultsScore, totalScore, 800);

    el.resultsCorrect.textContent =
      correctCount + " / " + currentQuestions.length;
    var accuracy =
      currentQuestions.length > 0
        ? Math.round((correctCount / currentQuestions.length) * 100)
        : 0;
    el.resultsAccuracy.textContent = accuracy + "%";
    el.resultsStreak.textContent = bestStreak;
    el.resultsBase.textContent = baseScore;
    el.resultsTimeBonus.textContent = "+" + timeBonus;
    el.resultsStreakBonus.textContent = "+" + streakBonus;
    el.resultsXP.textContent =
      xp + (streakMult > 1 ? " (×" + streakMult + " streak)" : "");

    // Show results
    el.game.classList.remove("active");
    el.results.classList.add("active");

    // Save score
    FZ.recordGameScore("trivia", totalScore, selectedMode);
    FZ.checkCardUnlocks();

    // Award XP
    FZ.addXP(xp, "Trivia " + selectedMode);

    // Refresh the subnav — XP just awarded may have changed the level
    refreshSubnav();

    // Update streak
    if (FZ.updateStreak) FZ.updateStreak();

    // Complete daily challenge
    if (selectedMode === "daily") {
      if (FZ.completeDailyChallenge) {
        FZ.completeDailyChallenge(totalScore);
      }
    }

    // Achievement checks
    checkAchievements(isPerfect, accuracy);

    // Update sidebar
    updateSidebar();

    // Auto-scroll to results
    scrollWithOffset(el.results);
  }

  // ─── ACHIEVEMENT CHECKS ────────────────────────────────
  function checkAchievements(isPerfect, accuracy) {
    // Track the best number of correct answers in a single game
    var ts = FZ.getProfile().trivia_stats || {};
    if (correctCount > (ts.best_game_correct || 0)) {
      ts.best_game_correct = correctCount;
      FZ.updateProfile({ trivia_stats: ts });
    }

    // Quiz Genius (ach_036): score 900+ in a single game
    if (totalScore >= 900) {
      FZ.unlockAchievement("ach_036");
    }

    // Quiz Champion (ach_060): score 1000+ in a single game
    if (totalScore >= 1000) {
      FZ.unlockAchievement("ach_060");
    }

    // Perfect Mind (ach_037): 10 correct answers in one game
    if (correctCount >= 10) {
      FZ.unlockAchievement("ach_037");
    }
  }

  // ─── COUNT-UP ANIMATION ────────────────────────────────
  function countUp(el, target, duration) {
    if (!el) return;
    duration = duration || 800;
    var startTime = null;

    function animate(timestamp) {
      if (!startTime) startTime = timestamp;
      var progress = Math.min((timestamp - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var current = Math.round(target * eased);
      el.textContent = FZ.formatNumber
        ? FZ.formatNumber(current)
        : current.toLocaleString();
      if (progress < 1) requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  }

  // ─── SIDEBAR UPDATE ────────────────────────────────────
  function updateSidebar() {
    if (!el.sidebarBest) return;
    var best = 0;
    var allScores = FZ.getAllGameScores();
    Object.keys(allScores).forEach(function (key) {
      if (key.indexOf("trivia") === 0) {
        best = Math.max(best, allScores[key].high || 0);
      }
    });
    el.sidebarBest.textContent = FZ.formatNumber ? FZ.formatNumber(best) : best;

    var totalPlays = 0;
    Object.keys(allScores).forEach(function (key) {
      if (key.indexOf("trivia") === 0) {
        totalPlays += allScores[key].plays || 0;
      }
    });
    el.sidebarPlayed.textContent = totalPlays;
  }

  // ─── DAILY LOCKED ──────────────────────────────────────
  function showDailyLocked() {
    el.setup.style.display = "none";
    el.dailyLocked.style.display = "block";
  }

  // ─── PLAY AGAIN ────────────────────────────────────────
  function playAgain() {
    el.results.classList.remove("active");
    el.game.classList.remove("active");
    el.setup.style.display = "block";
    el.dailyLocked.style.display = "none";

    // Reset mode to classic (daily can't be replayed)
    selectedMode = "classic";
    el.modeGrid.querySelectorAll(".fz-mode-btn").forEach(function (b) {
      b.classList.toggle("selected", b.dataset.mode === "classic");
    });

    // Re-enable categories
    el.categoryPills
      .querySelectorAll(".fz-category-pill")
      .forEach(function (p) {
        p.style.opacity = "";
        p.style.pointerEvents = "";
        p.classList.toggle("selected", p.dataset.category === "mixed");
      });
    selectedCategory = "mixed";

    // Reset subnav to the saved Best score + current level
    refreshSubnav();

    scrollWithOffset(el.setup);
  }

  // ─── INIT ──────────────────────────────────────────────
  async function init() {
    cacheElements();
    if (!el.setup) return;

    // Init selectors
    initModeSelection();
    initCategorySelection();

    // Start button
    el.startBtn.addEventListener("click", async function () {
      el.startBtn.disabled = true;
      el.startBtn.textContent = "Loading...";

      if (!triviaData) {
        var loaded = await loadData();
        if (!loaded) {
          el.startBtn.textContent = "Error loading data";
          return;
        }
      }

      el.startBtn.disabled = false;
      el.startBtn.textContent = "Start Quiz";
      startGame();
    });

    // Play again
    el.playAgain.addEventListener("click", playAgain);

    // Update sidebar + subnav on load
    updateSidebar();
    refreshSubnav();

    // Check if daily is already completed
    var dc = FZ.getDailyChallenge();
    if (dc.game === "trivia" && dc.completed) {
      var dailyBtn = el.modeGrid.querySelector('[data-mode="daily"]');
      if (dailyBtn) {
        dailyBtn.style.opacity = "0.5";
        dailyBtn.textContent = "Daily (Done)";
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
