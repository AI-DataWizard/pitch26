/* ============================================================
   FANZONE-PERSONALITY.JS — Player Personality Quiz
   Loads: data/fanzone_personality.json
   30 questions (6 traits), 112 player results
   Visual identity: Pink accent (#ec4899)
   Manual Next button — no auto-advance
   Result screen: player image, position/club pills,
   player page link + Wikipedia link (like Who Am I)
   Matching: normalized percentage-based Euclidean distance

   FIXES APPLIED:
   1. Player image now comes from players.json (READ-ONLY) — its
      wikipedia_image_url is overlaid onto every result at load and is
      the single image source. No Wikipedia REST lookup, no API-Sports
      CDN. This rescues the 49/112 results that had no image_url at all.
   2. Result-render token guard — a slow image load from a previous
      quiz attempt (via Retake) can no longer land after a new result
      has rendered and overwrite the wrong player's photo.
   ============================================================ */

(function () {
  "use strict";

  // ─── STATE ─────────────────────────────────────────────
  var quizData = null;
  var currentQuestions = [];
  var currentQuestionIndex = 0;
  var traitScores = {
    aggression: 0,
    composure: 0,
    leadership: 0,
    individualism: 0,
    tactical: 0,
    flair: 0,
  };
  var answers = [];
  var selectedOptionIndex = null;
  var QUESTIONS_PER_QUIZ = 10;
  var currentMatch = null; // Store current best match for image loading
  var resultToken = 0; // Bumped on each new result render; guards async image loads
  // ─── P26 PLAYERS.JSON IMAGE OVERLAY ─────────────────────────
  // players.json is READ-ONLY — never modified, never written.
  // It is the SINGLE source of truth for player photos:
  //   players.json = { players: [ [player, ...], ... ] }
  //   each player: { name, team_name/team_slug, wikipedia_image_url }
  // The field is wikipedia_image_url (NOT image_url). All 1248 have one.
  // Do NOT filter by domain — 299 are thesportsdb cutouts, the rest are
  // upload.wikimedia.org / thumb.wikimedia.org. All are valid, use as-is.
  // NO Wikipedia REST lookup. If players.json has the player, its URL wins.
  // If it doesn't (name mismatch), keep the per-game file's image_url.
  // Only if neither exists do we fall to the initials avatar.
  var p26ImageMap = {};
  function p26Norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  }
  function p26ImageKey(name, nation) {
    return p26Norm(name) + "|" + p26Norm(nation);
  }
  function p26BuildImageMap(playersJson) {
    var map = {};
    var groups = (playersJson && playersJson.players) || [];
    groups.forEach(function (group) {
      (group || []).forEach(function (p) {
        if (!p) return;
        var url = p.wikipedia_image_url || p.image_url || p.image;
        if (!url) return;
        map[p26ImageKey(p.name, p.team_name || p.team_slug)] = url;
        if (!map[p26Norm(p.name)]) map[p26Norm(p.name)] = url;
      });
    });
    return map;
  }
  function p26ImageFor(name, nation) {
    return p26ImageMap[p26ImageKey(name, nation)] || p26ImageMap[p26Norm(name)] || null;
  }
  function p26FetchPlayersImages() {
    return fetch("../data/players.json")
      .then(function (r) {
        if (!r.ok) throw new Error("players.json not found");
        return r.json();
      })
      .then(function (data) {
        p26ImageMap = p26BuildImageMap(data);
        try { console.log("[P26] players.json images loaded: " + Object.keys(p26ImageMap).length + " keys"); } catch (e) {}
        return p26ImageMap;
      })
      .catch(function (e) {
        console.error("[P26] Could not load players.json images, keeping per-game image_url", e);
        return {};
      });
  }


  // ─── DOM ────────────────────────────────────────────────
  var el = {};
  function cacheElements() {
    el.container = document.getElementById("game-container");
    el.setup = document.getElementById("fz-pq-setup");
    el.quiz = document.getElementById("fz-pq-quiz");
    el.result = document.getElementById("fz-pq-result");
    el.startBtn = document.getElementById("fz-pq-start");
    el.progressText = document.getElementById("fz-pq-progress-text");
    el.progressFill = document.getElementById("fz-pq-progress-fill");
    el.questionText = document.getElementById("fz-pq-question");
    el.options = document.getElementById("fz-pq-options");
    el.backBtn = document.getElementById("fz-pq-back");
    el.nextWrapper = document.getElementById("fz-pq-next-wrapper");
    el.nextBtn = document.getElementById("fz-pq-next");
    el.resultCard = document.getElementById("fz-pq-result-card");
    el.traitBars = document.getElementById("fz-pq-trait-bars");
    el.retakeBtn = document.getElementById("fz-pq-retake");
  }

  // ─── INIT ──────────────────────────────────────────────
  function init() {
    cacheElements();
    el.startBtn.addEventListener("click", startQuiz);
    el.backBtn.addEventListener("click", goBack);
    el.nextBtn.addEventListener("click", goNext);
    el.retakeBtn.addEventListener("click", resetQuiz);

    // Keyboard support — Enter to advance
    document.addEventListener("keydown", function (e) {
      if (el.quiz.style.display === "none") return;
      if (e.key === "Enter") {
        e.preventDefault();
        if (selectedOptionIndex !== null && !el.nextBtn.disabled) {
          el.nextBtn.click();
        }
      }
    });

    loadData();
    FZ.renderSubNav("quiz");
  }

  // ─── LOAD DATA ─────────────────────────────────────────
  function loadData() {
    // Load quiz data + players.json images in parallel. players.json wins
    // for every image_url — the per-game file's image_url is only kept
    // if players.json has no match for that player.
    Promise.all([
      fetch("../data/fanzone_personality.json").then(function (r) { return r.json(); }),
      p26FetchPlayersImages(),
    ])
      .then(function (results) {
        var data = results[0];
        quizData = data;
        if (quizData && quizData.results) {
          var overlaid = 0;
          quizData.results.forEach(function (p) {
            var url = p26ImageFor(p.player_name, p.nation || p.team_name);
            if (url) { p.image_url = url; overlaid++; }
          });
          try { console.log("[PersonalityQuiz] players.json overlay: " + overlaid + "/" + quizData.results.length + " results got an image"); } catch (e) {}
        }
        // Update questions per quiz from data if present
        if (data.questions_per_quiz) {
          QUESTIONS_PER_QUIZ = data.questions_per_quiz;
        }
        el.setup.style.display = "block";
      })
      .catch(function (err) {
        console.error("[PersonalityQuiz] Failed to load:", err);
        el.container.innerHTML =
          '<div class="fz-empty-state"><p class="fz-empty-state-text">Failed to load quiz. Please refresh.</p></div>';
      });
  }

  // ─── START QUIZ ────────────────────────────────────────
  function startQuiz() {
    if (!quizData) return;

    // Reset state
    traitScores = {
      aggression: 0,
      composure: 0,
      leadership: 0,
      individualism: 0,
      tactical: 0,
      flair: 0,
    };
    answers = [];
    currentQuestionIndex = 0;
    selectedOptionIndex = null;
    currentMatch = null;

    // Pick QUESTIONS_PER_QUIZ random questions
    var pool = FZ.shuffle(quizData.questions.slice());
    currentQuestions = pool.slice(0, QUESTIONS_PER_QUIZ);

    // Switch screens
    el.setup.style.display = "none";
    el.quiz.style.display = "block";
    el.result.style.display = "none";

    loadQuestion();
  }

  // ─── LOAD QUESTION ─────────────────────────────────────
  function loadQuestion() {
    var q = currentQuestions[currentQuestionIndex];
    selectedOptionIndex =
      answers[currentQuestionIndex] !== undefined
        ? answers[currentQuestionIndex]
        : null;

    // Update progress
    el.progressText.textContent =
      "Question " + (currentQuestionIndex + 1) + " of " + QUESTIONS_PER_QUIZ;
    var pct = (currentQuestionIndex / QUESTIONS_PER_QUIZ) * 100;
    el.progressFill.style.width = pct + "%";

    // Render question
    el.questionText.textContent = q.question;

    // Render options
    el.options.innerHTML = "";
    q.options.forEach(function (opt, idx) {
      var btn = document.createElement("button");
      btn.className = "fz-pq-option";
      btn.textContent = opt.text;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");

      // If returning to a previous question, highlight selected
      if (selectedOptionIndex === idx) {
        btn.classList.add("selected");
        btn.setAttribute("aria-checked", "true");
      }

      btn.addEventListener("click", function () {
        selectOption(idx);
      });

      el.options.appendChild(btn);
    });

    // Show/hide back button
    el.backBtn.style.display = currentQuestionIndex > 0 ? "block" : "none";

    // Update Next button
    updateNextButton();
  }

  // ─── SELECT OPTION ─────────────────────────────────────
  function selectOption(optIdx) {
    var q = currentQuestions[currentQuestionIndex];

    // If changing a previous answer, subtract old traits
    if (answers[currentQuestionIndex] !== undefined) {
      var oldOpt = q.options[answers[currentQuestionIndex]];
      if (oldOpt.traits) {
        Object.keys(oldOpt.traits).forEach(function (trait) {
          traitScores[trait] -= oldOpt.traits[trait];
        });
      }
    }

    // Store answer
    answers[currentQuestionIndex] = optIdx;
    selectedOptionIndex = optIdx;

    // Add new traits
    var opt = q.options[optIdx];
    if (opt.traits) {
      Object.keys(opt.traits).forEach(function (trait) {
        traitScores[trait] += opt.traits[trait];
      });
    }

    // Update visual selection
    el.options.querySelectorAll(".fz-pq-option").forEach(function (b, i) {
      b.classList.toggle("selected", i === optIdx);
      b.setAttribute("aria-checked", i === optIdx ? "true" : "false");
    });

    // Enable Next button (manual trigger — no auto-advance)
    updateNextButton();
  }

  // ─── UPDATE NEXT BUTTON ────────────────────────────────
  function updateNextButton() {
    el.nextWrapper.style.display = "flex";
    el.nextBtn.disabled = selectedOptionIndex === null;

    if (currentQuestionIndex >= QUESTIONS_PER_QUIZ - 1) {
      el.nextBtn.textContent = "See Results →";
    } else {
      el.nextBtn.textContent = "Next →";
    }
  }

  // ─── GO NEXT (manual trigger) ──────────────────────────
  function goNext() {
    if (selectedOptionIndex === null) return;

    currentQuestionIndex++;
    if (currentQuestionIndex >= QUESTIONS_PER_QUIZ) {
      showResult();
    } else {
      loadQuestion();
    }
  }

  // ─── GO BACK ───────────────────────────────────────────
  function goBack() {
    if (currentQuestionIndex > 0) {
      currentQuestionIndex--;
      selectedOptionIndex =
        answers[currentQuestionIndex] !== undefined
          ? answers[currentQuestionIndex]
          : null;
      loadQuestion();
    }
  }

  // ─── SHOW RESULT ───────────────────────────────────────
  function showResult() {
    el.quiz.style.display = "none";
    el.result.style.display = "block";
    el.progressFill.style.width = "100%";

    // Find best matching player
    currentMatch = findBestMatch();
    renderResult(currentMatch);

    // Record score
    FZ.recordGameScore("quiz", 100, "personality");
    // Campeones easter egg: get matched with a Spanish player
    // (celebrating Spain's 2026 World Cup win — Rodri, Ferran Torres, Mikel Oyarzabal)
    if (currentMatch && currentMatch.nation === "Spain") {
      FZ.discoverEasterEgg("quiz_master");
    }
    FZ.addXP(100, "Personality Quiz");
    FZ.unlockAchievement("pq_completed");

    // Check if this is a new result (different from last time)
    var lastResult = FZ.Store.get("pq_last_result");
    if (lastResult && currentMatch && lastResult !== currentMatch.player_name) {
      FZ.showToast(
        "Your personality type has changed! Previously: " + lastResult,
      );
    }
    if (currentMatch) {
      FZ.Store.set("pq_last_result", currentMatch.player_name);
    }

    // Card unlocks are handled by FZ.checkCardUnlocks() below
    // based on the user's play count and score milestones

    FZ.fireConfetti();
    FZ.checkCardUnlocks();
    FZ.renderSubNav("quiz");
    FZ.scrollToElement(el.result);
  }

  // ─── FIND BEST MATCH ───────────────────────────────────
  // Uses NORMALIZED PERCENTAGE-BASED matching to prevent scale mismatch.
  // Both user scores and player profiles are converted to percentages
  // of their total, so the RELATIVE distribution of traits determines
  // the match — not the absolute values. This prevents the same
  // "low-total" player from always winning.
  function findBestMatch() {
    if (!quizData || !quizData.results) return null;

    // Calculate user's total score
    var userTotal = 0;
    Object.keys(traitScores).forEach(function (trait) {
      userTotal += traitScores[trait] || 0;
    });
    if (userTotal === 0) return null;

    // Normalize user scores to percentages (0-100)
    var userPct = {};
    Object.keys(traitScores).forEach(function (trait) {
      userPct[trait] = ((traitScores[trait] || 0) / userTotal) * 100;
    });

    var bestPlayer = null;
    var bestDistance = Infinity;

    quizData.results.forEach(function (player) {
      var match = player.trait_match || {};

      // Calculate player's total score
      var playerTotal = 0;
      Object.keys(traitScores).forEach(function (trait) {
        playerTotal += match[trait] || 0;
      });
      if (playerTotal === 0) return; // Skip invalid profiles

      // Normalize player scores to percentages (0-100)
      var playerPct = {};
      Object.keys(traitScores).forEach(function (trait) {
        playerPct[trait] = ((match[trait] || 0) / playerTotal) * 100;
      });

      // Compute Euclidean distance on NORMALIZED percentages
      var distance = 0;
      Object.keys(traitScores).forEach(function (trait) {
        var diff = userPct[trait] - playerPct[trait];
        distance += diff * diff;
      });

      if (distance < bestDistance) {
        bestDistance = distance;
        bestPlayer = player;
      }
    });

    return bestPlayer;
  }

  // ─── RENDER RESULT ─────────────────────────────────────
  function renderResult(player) {
    if (!player) return;

    var html = "";

    // ── Player image with 3-tier fallback (hydrated async below) ──
    html += '<div class="fz-pq-result-image" id="fz-pq-result-image">';
    html += '<span class="fz-pq-placeholder">?</span>';
    html += "</div>";

    // ── Name ──
    html +=
      '<div class="fz-pq-result-name">' +
      FZ.escapeHtml(player.player_name) +
      "</div>";

    // ── Nation ──
    html +=
      '<div class="fz-pq-result-nation">' +
      FZ.escapeHtml(player.nation) +
      "</div>";

    // ── Position / Club / Age pills ──
    var metaPills = "";
    if (player.position) {
      metaPills +=
        '<span class="fz-pq-result-meta-pill">' +
        FZ.escapeHtml(player.position) +
        "</span>";
    }
    if (player.club) {
      metaPills +=
        '<span class="fz-pq-result-meta-pill">' +
        FZ.escapeHtml(player.club) +
        "</span>";
    }
    if (player.age) {
      metaPills +=
        '<span class="fz-pq-result-meta-pill">Age ' + player.age + "</span>";
    }
    if (metaPills) {
      html += '<div class="fz-pq-result-meta">' + metaPills + "</div>";
    }

    // ── Headline + Description ──
    html +=
      '<div class="fz-pq-result-headline">' +
      FZ.escapeHtml(player.headline) +
      "</div>";
    html +=
      '<div class="fz-pq-result-description">' +
      FZ.escapeHtml(player.description) +
      "</div>";

    // ── Player page + Wikipedia links ──
    var linksHtml = '<div class="fz-pq-result-links">';
    if (player.player_id) {
      linksHtml +=
        '<a class="fz-pq-result-link fz-pq-result-link--player" href="../encyclopedia/player.html?id=' +
        encodeURIComponent(player.player_id) +
        '" target="_blank" rel="noopener">👤 View Player Page</a>';
    }
    if (player.wikipedia_url) {
      linksHtml +=
        '<a class="fz-pq-result-link fz-pq-result-link--wiki" href="' +
        FZ.escapeHtml(player.wikipedia_url) +
        '" target="_blank" rel="noopener">📖 Wikipedia</a>';
    }
    linksHtml += "</div>";
    html += linksHtml;

    el.resultCard.innerHTML = html;

    // ── 3-tier image loading (bump the token so a slow lookup from a
    // previous Retake can't land late and overwrite this result) ──
    var token = ++resultToken;
    loadImage(player, token);

    // ── Trait bars ──
    renderTraitBars();
  }

  // ─── LOAD IMAGE ───────────────────────────────────────
  // Player image: player.image_url was overlaid from players.json
  // (wikipedia_image_url) at load — that is the ONLY image source.
  // No Wikipedia REST lookup. Only if neither exists do we fall to
  // the initials avatar.
  function loadImage(player, token) {
    var imgEl = document.getElementById("fz-pq-result-image");
    if (!imgEl) return;

    if (player.image_url) {
      loadPlayerImage(
        player.image_url,
        imgEl,
        token,
        player.player_name,
        function () {
          showInitialsAvatar(imgEl, player);
        },
      );
    } else {
      showInitialsAvatar(imgEl, player);
    }
  }

  // Load a single candidate image URL, with a 5s safety timeout in case
  // the request just hangs. Calls onFail() on error/timeout so callers
  // can chain a further fallback.
  function loadPlayerImage(url, container, token, playerName, onFail) {
    var img = new Image();
    // Do NOT set img.crossOrigin — games only DISPLAY the photo, never draw it to canvas.
    // With crossOrigin="anonymous", the browser requires the host to send Access-Control-Allow-Origin.
    // Wikimedia does, so 1069 photos loaded. r2.thesportsdb.com / FIFA / Bundesliga / Transfermarkt / Concacaf do not,
    // so those 179 photos fired onerror and fell back to initials even though the URL is valid.
    img.alt = playerName || "Player photo";
    var settled = false;
    var imgTimeout = setTimeout(function () {
      if (settled) return;
      settled = true;
      onFail();
    }, 5000);
    img.onload = function () {
      if (settled || token !== resultToken) return;
      settled = true;
      clearTimeout(imgTimeout);
      container.innerHTML = "";
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "cover";
      container.appendChild(img);
    };
    img.onerror = function () {
      if (settled) return;
      settled = true;
      clearTimeout(imgTimeout);
      onFail();
    };
    img.src = url;
  }

  // Tier 3: SVG initials avatar with nation flag colors (mirrors
  // whoami.js / statbattle.js's showInitialsAvatar)
  function showInitialsAvatar(container, player) {
    container.innerHTML = "";
    var initials = String(player.player_name || "?")
      .split(" ")
      .map(function (w) {
        return w.charAt(0);
      })
      .join("")
      .substring(0, 2)
      .toUpperCase();

    // Nation flag colors — FZ.NATION_COLOR_PAIRS is keyed by the exact
    // proper-case nation name (as it appears in the data) and returns a
    // [primary, secondary] pair, e.g. NATION_COLOR_PAIRS['Bosnia-Herzegovina'].
    var color1 = "#ec4899";
    var color2 = "#1a2540";
    if (typeof FZ !== "undefined" && FZ.NATION_COLOR_PAIRS) {
      var pair = FZ.NATION_COLOR_PAIRS[player.nation];
      if (pair && pair.length >= 2) {
        color1 = pair[0] || color1;
        color2 = pair[1] || color2;
      }
    }

    var svg =
      '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;">' +
      '<defs><linearGradient id="pq-avatar-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" style="stop-color:' +
      color1 +
      ';stop-opacity:0.9"/>' +
      '<stop offset="100%" style="stop-color:' +
      color2 +
      ';stop-opacity:0.8"/>' +
      "</linearGradient></defs>" +
      '<circle cx="50" cy="50" r="50" fill="url(#pq-avatar-grad)"/>' +
      '<text x="50" y="58" text-anchor="middle" font-size="34" font-weight="700" fill="white" font-family="system-ui, sans-serif">' +
      FZ.escapeHtml(initials) +
      "</text></svg>";
    container.innerHTML = svg;
  }

  // ─── RENDER TRAIT BARS ─────────────────────────────────
  function renderTraitBars() {
    var traitLabels = {
      aggression: "Aggression",
      composure: "Composure",
      leadership: "Leadership",
      individualism: "Individualism",
      tactical: "Tactical",
      flair: "Flair",
    };

    // Normalize trait scores to 0-100 for display
    var maxVal = 0;
    Object.keys(traitScores).forEach(function (t) {
      if (traitScores[t] > maxVal) maxVal = traitScores[t];
    });
    var scale = maxVal > 0 ? 100 / maxVal : 1;

    var traitHtml = "";
    Object.keys(traitScores).forEach(function (trait) {
      var val = traitScores[trait];
      traitHtml += '<div class="fz-pq-trait-bar-row">';
      traitHtml +=
        '<span class="fz-pq-trait-bar-label">' +
        (traitLabels[trait] || trait) +
        "</span>";
      traitHtml +=
        '<div class="fz-pq-trait-bar-track"><div class="fz-pq-trait-bar-fill" style="width: 0%;"></div></div>';
      traitHtml += '<span class="fz-pq-trait-bar-value">' + val + "</span>";
      traitHtml += "</div>";
    });
    el.traitBars.innerHTML = traitHtml;

    // Animate bars
    setTimeout(function () {
      el.traitBars
        .querySelectorAll(".fz-pq-trait-bar-fill")
        .forEach(function (bar, i) {
          var trait = Object.keys(traitScores)[i];
          var val = traitScores[trait];
          var pct = Math.round(val * scale);
          bar.style.width = pct + "%";
        });
    }, 100);
  }

  // ─── RESET ─────────────────────────────────────────────
  function resetQuiz() {
    el.result.style.display = "none";
    el.setup.style.display = "block";
    el.quiz.style.display = "none";
    currentMatch = null;
    resultToken++; // discard any in-flight image lookup from this attempt
  }

  // ─── BOOT ─────────────────────────────────────────────
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
