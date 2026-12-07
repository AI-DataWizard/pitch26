/* ============================================================
   FANZONE-WHOAMI.JS — "Who Am I?" progressive-clue game engine
   Task 3.3.2 — Loads: data/fanzone_whoami.json (1248 puzzles)
   Visual identity: Purple accent (#a855f7), mystery aesthetic
   Features:
   - Autocomplete on guess input (2+ chars triggers dropdown)
   - Puzzle rotation draws from the "popular" pool (~400 most
     recognizable players, flagged via popularity_score in the data) so
     players get famous names they can actually reason about; the full
     1248-puzzle set remains in the data for autocomplete/guessing
   - Clue 1 carries position + style + nation; clue 2 is birth era/age
   - Missing image_url/wikipedia_url falls back to the SVG initials
     avatar (all image URLs pre-verified at build time) so no player
     is hidden
   - Player page + Wikipedia links on reveal
   ============================================================ */

(function () {
  "use strict";

  // ─── STATE ─────────────────────────────────────────────
  var puzzleData = null;
  var selectedMode = "classic";
  var currentPuzzles = [];
  var currentPuzzleIndex = 0;
  var cluesRevealed = 0;
  var totalScore = 0;
  var correctCount = 0;
  var answered = false;
  var puzzleResults = [];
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


  // Autocomplete state
  var autoCompleteItems = [];
  var autoCompleteIndex = -1;

  // ─── MODE CONFIG ───────────────────────────────────────
  var MODE_CONFIG = {
    classic: { puzzles: 5, maxClues: 5, label: "Classic" },
    expert: { puzzles: 10, maxClues: 3, label: "Expert" },
    endurance: { puzzles: 20, maxClues: 4, label: "Endurance" },
    // P26 daily mode removed — time-gated modes are out of scope for V2
  };

  // ─── DOM ────────────────────────────────────────────────
  var el = {};
  function cacheElements() {
    el.container = document.getElementById("game-container");
    el.setup = document.getElementById("fz-wai-setup");
    el.game = document.getElementById("fz-wai-game");
    el.results = document.getElementById("fz-wai-results");
    el.dailyLocked = document.getElementById("fz-wai-daily-locked");
    el.modeGrid = document.getElementById("fz-wai-mode-grid");
    el.startBtn = document.getElementById("fz-wai-start");
    el.progressText = document.getElementById("fz-wai-progress-text");
    el.progressDots = document.getElementById("fz-wai-progress-dots");
    el.card = document.getElementById("fz-wai-card");
    el.silhouette = document.getElementById("fz-wai-silhouette");
    el.nameEl = document.getElementById("fz-wai-name");
    el.clues = document.getElementById("fz-wai-clues");
    el.guessInput = document.getElementById("fz-wai-guess");
    el.autoCompleteList = document.getElementById("fz-wai-autocomplete-list");
    el.nextClueBtn = document.getElementById("fz-wai-next-clue");
    el.submitBtn = document.getElementById("fz-wai-submit");
    el.feedback = document.getElementById("fz-wai-feedback");
    el.nextWrapper = document.getElementById("fz-wai-next-wrapper");
    el.nextBtn = document.getElementById("fz-wai-next");
    el.finalScore = document.getElementById("fz-wai-final-score");
    el.breakdown = document.getElementById("fz-wai-breakdown");
    el.againBtn = document.getElementById("fz-wai-again");
  }

  // ─── INIT ──────────────────────────────────────────────
  function init() {
    cacheElements();

    // Mode selection
    el.modeGrid.addEventListener("click", function (e) {
      var btn = e.target.closest(".fz-wai-mode-btn");
      if (!btn) return;
      selectedMode = btn.dataset.mode;
      el.modeGrid.querySelectorAll(".fz-wai-mode-btn").forEach(function (b) {
        b.classList.toggle("selected", b === btn);
      });
    });

    // Start button
    el.startBtn.addEventListener("click", startGame);

    // Submit guess
    el.submitBtn.addEventListener("click", submitGuess);
    el.guessInput.addEventListener("keypress", function (e) {
      if (e.key === "Enter") {
        if (
          el.autoCompleteList.classList.contains("active") &&
          autoCompleteIndex >= 0
        ) {
          // If autocomplete is open and an item is selected, select it instead
          selectAutoComplete();
        } else {
          submitGuess();
        }
      }
    });

    // Autocomplete input handler
    el.guessInput.addEventListener("input", handleAutoComplete);

    // Autocomplete keyboard navigation
    el.guessInput.addEventListener("keydown", function (e) {
      if (!el.autoCompleteList.classList.contains("active")) return;
      var items = el.autoCompleteList.querySelectorAll(
        ".fz-wai-autocomplete-item",
      );
      if (items.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        autoCompleteIndex = Math.min(autoCompleteIndex + 1, items.length - 1);
        updateAutoCompleteSelection(items);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        autoCompleteIndex = Math.max(autoCompleteIndex - 1, 0);
        updateAutoCompleteSelection(items);
      } else if (e.key === "Escape") {
        hideAutoComplete();
      }
    });

    // Click outside to close autocomplete
    document.addEventListener("click", function (e) {
      if (
        !el.guessInput.contains(e.target) &&
        !el.autoCompleteList.contains(e.target)
      ) {
        hideAutoComplete();
      }
    });

    // Next clue
    el.nextClueBtn.addEventListener("click", revealNextClue);

    // Next puzzle
    el.nextBtn.addEventListener("click", nextPuzzle);

    // Play again
    el.againBtn.addEventListener("click", resetGame);

    // Load data
    loadPuzzleData();

    // Render sub-nav score
    FZ.renderSubNav("whoami");
  }

  // ─── AUTOCOMPLETE ──────────────────────────────────────
  function handleAutoComplete() {
    var query = normalizeString(el.guessInput.value.trim());

    if (query.length < 2) {
      hideAutoComplete();
      return;
    }

    // Search EVERY puzzle player, never a subset. Prefix hits rank first,
    // then surname / token hits, so "rodri", "de bruyne" and "van dijk" all land.
    var eligiblePuzzles = getEligiblePuzzles();
    var prefix = [], token = [], loose = [];
    var qTokens = query.split(/\s+/).filter(Boolean);

    for (var i = 0; i < eligiblePuzzles.length; i++) {
      var p = eligiblePuzzles[i];
      var nameLower = normalizeString(p.player_name);
      var parts = nameLower.split(/\s+/);
      if (nameLower.startsWith(query)) prefix.push(p);
      else if (qTokens.length && qTokens.every(function (t) { return nameLower.indexOf(t) !== -1; })) token.push(p);
      else if (parts.some(function (w) { return w.startsWith(query); })) token.push(p);
      else if (nameLower.indexOf(query) !== -1) loose.push(p);
    }
    var matches = prefix.concat(token, loose).slice(0, 10);

    if (matches.length === 0) {
      hideAutoComplete();
      return;
    }

    // Render autocomplete items
    autoCompleteItems = matches;
    autoCompleteIndex = -1;
    el.autoCompleteList.innerHTML = "";

    matches.forEach(function (p) {
      var item = document.createElement("div");
      item.className = "fz-wai-autocomplete-item";
      item.innerHTML = getAutoCompleteItemHTML(p);
      item.addEventListener("click", function () {
        el.guessInput.value = p.player_name;
        hideAutoComplete();
        el.guessInput.focus();
      });
      el.autoCompleteList.appendChild(item);
    });

    el.autoCompleteList.classList.add("active");
  }

  function getAutoCompleteItemHTML(puzzle) {
    var html = "";
    // Add flag if available
    if (puzzle.nation) {
      // Use flagcdn for the nation
      var flagCode = nationToCode(puzzle.nation);
      if (flagCode) {
        html +=
          '<span class="fz-wai-autocomplete-item-flag">' +
          '<img src="https://flagcdn.com/w40/' +
          flagCode +
          '.png" alt="' +
          FZ.escapeHtml(puzzle.nation) +
          '" loading="lazy" /></span>';
      }
    }
    html += FZ.escapeHtml(puzzle.player_name);
    if (puzzle.position) {
      html +=
        ' <span style="font-size:0.7rem;color:var(--ink-muted);">(' +
        FZ.escapeHtml(puzzle.position) +
        ")</span>";
    }
    return html;
  }

  function nationToCode(nation) {
    // Map common nation names to ISO 2-letter codes for flagcdn
    var map = {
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
      "United States": "us",
      Colombia: "co",
      Japan: "jp",
      "South Korea": "kr",
      Morocco: "ma",
      Senegal: "sn",
      Switzerland: "ch",
      Australia: "au",
      Ghana: "gh",
      Egypt: "eg",
      Tunisia: "tn",
      Turkey: "tr",
      "Saudi Arabia": "sa",
      Iran: "ir",
      Canada: "ca",
      Ecuador: "ec",
      Paraguay: "py",
      Algeria: "dz",
      "Ivory Coast": "ci",
      Austria: "at",
      Sweden: "se",
      Norway: "no",
      Scotland: "gb-sct",
      Czechia: "cz",
      "DR Congo": "cd",
      "Cape Verde": "cv",
      Qatar: "qa",
      Jordan: "jo",
      Iraq: "iq",
      Uzbekistan: "uz",
      Bosnia: "ba",
      Panama: "pa",
      Haiti: "ht",
      "New Zealand": "nz",
      "Costa Rica": "cr",
      Denmark: "dk",
      Poland: "pl",
      Chile: "cl",
      Serbia: "rs",
      Jamaica: "jm",
      Ukraine: "ua",
      Cameroon: "cm",
      Bolivia: "bo",
      Wales: "gb-wls",
      Nigeria: "ng",
      Peru: "pe",
      Curacao: "cw",
      Serbia: "rs",
      "Congo DR": "cd",
    };
    return map[nation] || null;
  }

  function updateAutoCompleteSelection(items) {
    items.forEach(function (item, i) {
      item.classList.toggle("selected", i === autoCompleteIndex);
    });
    // Scroll selected item into view
    if (autoCompleteIndex >= 0 && items[autoCompleteIndex]) {
      items[autoCompleteIndex].scrollIntoView({ block: "nearest" });
    }
  }

  function selectAutoComplete() {
    if (autoCompleteIndex >= 0 && autoCompleteItems[autoCompleteIndex]) {
      el.guessInput.value = autoCompleteItems[autoCompleteIndex].player_name;
    }
    hideAutoComplete();
    el.guessInput.focus();
  }

  function hideAutoComplete() {
    el.autoCompleteList.classList.remove("active");
    autoCompleteIndex = -1;
  }

  // ─── ALL PUZZLES (photo fallback chain handles missing image_url/wiki) ───
  var eligiblePuzzleCache = null;
  function getEligiblePuzzles() {
    if (eligiblePuzzleCache) return eligiblePuzzleCache;
    if (!puzzleData || !puzzleData.puzzles) return [];
    // No filtering: the photo fallback (pre-verified image_url ->
    // SVG initials avatar) means every puzzle is playable and
    // searchable, regardless of missing image_url/wiki.
    // Used for the autocomplete guess list.
    eligiblePuzzleCache = puzzleData.puzzles.slice();
    return eligiblePuzzleCache;
  }

  // ─── PUZZLE ROTATION POOL (popular players only) ────────
  // The full 1248-player set contains many players a casual fan has
  // never heard of (third-division keepers, uncapped squad members…),
  // which made first-try guesses impossible even with good clues.
  // The data now flags each puzzle with popularity_score (built from
  // tournament rating, goal involvement, major-league presence and
  // career honours); the game rotates through the flagged "popular"
  // pool so the answer is someone the player can plausibly know.
  // Falls back to the full pool if the data file predates the flag.
  var puzzlePoolCache = null;
  function getPuzzlePool() {
    if (puzzlePoolCache) return puzzlePoolCache;
    var all = getEligiblePuzzles();
    var popular = all.filter(function (p) {
      return p.popular === true;
    });
    puzzlePoolCache = popular.length >= 10 ? popular : all;
    return puzzlePoolCache;
  }

  // ─── SCROLL HELPERS ────────────────────────────────────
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

  // ─── LOAD DATA ─────────────────────────────────────────
  function loadPuzzleData() {
    // Load puzzles + players.json images in parallel. players.json wins
    // for every image_url — the per-game file's image_url is only kept
    // if players.json has no match for that player.
    Promise.all([
      fetch("../data/fanzone_whoami.json").then(function (r) { return r.json(); }),
      p26FetchPlayersImages(),
    ])
      .then(function (results) {
        puzzleData = results[0];
        if (puzzleData && puzzleData.puzzles) {
          var overlaid = 0;
          puzzleData.puzzles.forEach(function (p) {
            var url = p26ImageFor(p.player_name, p.nation);
            if (url) { p.image_url = url; overlaid++; }
          });
          try { console.log("[WhoAmI] players.json overlay: " + overlaid + "/" + puzzleData.puzzles.length + " puzzles got an image"); } catch (e) {}
        }
        var eligible = getEligiblePuzzles();
        if (el.setup) el.setup.style.display = "block";
        var emptyState = el.container
          ? el.container.querySelector(".fz-empty-state")
          : null;
        if (emptyState) emptyState.style.display = "none";
      })
      .catch(function (err) {
        console.error("[WhoAmI] Failed to load data:", err);
        el.container.innerHTML =
          '<div class="fz-empty-state"><p class="fz-empty-state-text">Failed to load puzzles. Please refresh.</p></div>';
      });
  }

  // ─── START GAME ────────────────────────────────────────
  function startGame() {
    if (!puzzleData || !puzzleData.puzzles) return;

    var config = MODE_CONFIG[selectedMode];

    // Daily mode: check if already played
    if (selectedMode === "daily") {
      var dailyKey =
        "wai_daily_" + new Date().toDateString().replace(/ /g, "_");
      if (FZ.Store.get(dailyKey)) {
        el.setup.style.display = "none";
        el.dailyLocked.style.display = "block";
        return;
      }
    }

    // Pick puzzles from the popular rotation pool
    var eligible = getPuzzlePool();
    if (eligible.length === 0) {
      console.error("[WhoAmI] No puzzles available");
      return;
    }
    // P26 ladder order — easiest tier first, shuffled inside each tier
    var pool = FZ.shuffle(eligible.slice().filter(function (p) { return (p.tier || 3) === 1; }))
      .concat(FZ.shuffle(eligible.slice().filter(function (p) { return (p.tier || 3) === 2; })))
      .concat(FZ.shuffle(eligible.slice().filter(function (p) { return (p.tier || 3) === 3; })))
      .concat(FZ.shuffle(eligible.slice().filter(function (p) { return (p.tier || 3) === 4; })))
      .concat(FZ.shuffle(eligible.slice().filter(function (p) { return (p.tier || 3) === 5; })));
    currentPuzzles = pool.slice(0, Math.min(config.puzzles, eligible.length));
    currentPuzzleIndex = 0;
    totalScore = 0;
    correctCount = 0;
    puzzleResults = [];

    // Setup UI
    el.setup.style.display = "none";
    el.game.style.display = "block";
    el.results.style.display = "none";
    el.dailyLocked.style.display = "none";

    // Progress dots
    renderProgressDots();

    loadPuzzle();

    // Start the run at the top of the game section, below the sticky chrome
    scrollWithOffset(el.game);
  }

  // ─── LOAD PUZZLE ───────────────────────────────────────
  function loadPuzzle() {
    var puzzle = currentPuzzles[currentPuzzleIndex];
    var config = MODE_CONFIG[selectedMode];
    cluesRevealed = 0;
    answered = false;

    // Update progress
    el.progressText.textContent =
      "Puzzle " + (currentPuzzleIndex + 1) + " of " + currentPuzzles.length;

    // Reset card
    el.card.classList.remove("revealed");
    el.silhouette.classList.remove("revealed");
    el.silhouette.innerHTML = '<span class="fz-wai-placeholder">?</span>';
    el.nameEl.textContent = "??? ???";
    el.nameEl.classList.add("hidden");

    // Reset clues
    el.clues.innerHTML = "";

    // Reset input
    el.guessInput.value = "";
    el.guessInput.disabled = false;
    el.guessInput.focus();

    // Reset autocomplete
    hideAutoComplete();

    // Reset buttons
    el.nextClueBtn.disabled = false;
    el.nextClueBtn.textContent = "Reveal First Clue";
    el.submitBtn.disabled = false;

    // Reset feedback
    el.feedback.className = "fz-wai-feedback";
    el.feedback.innerHTML = "";
    el.nextWrapper.style.display = "none";

    // Reveal first clue automatically
    revealNextClue();
  }

  // ─── REVEAL NEXT CLUE ──────────────────────────────────
  function revealNextClue() {
    var puzzle = currentPuzzles[currentPuzzleIndex];
    var config = MODE_CONFIG[selectedMode];

    if (
      cluesRevealed >= puzzle.clues.length ||
      cluesRevealed >= config.maxClues
    ) {
      el.nextClueBtn.disabled = true;
      return;
    }

    var clue = puzzle.clues[cluesRevealed];
    var clueEl = document.createElement("div");
    clueEl.className = "fz-wai-clue";
    clueEl.innerHTML =
      '<span class="fz-wai-clue-number">' +
      (cluesRevealed + 1) +
      "</span>" +
      '<span class="fz-wai-clue-text">' +
      FZ.escapeHtml(clue.text) +
      "</span>";
    el.clues.appendChild(clueEl);

    cluesRevealed++;

    // Update button text
    if (
      cluesRevealed >= puzzle.clues.length ||
      cluesRevealed >= config.maxClues
    ) {
      el.nextClueBtn.disabled = true;
      el.nextClueBtn.textContent = "No more clues";
    } else {
      el.nextClueBtn.textContent =
        "Next Clue (" + cluesRevealed + "/" + config.maxClues + " used)";
    }
  }

  // ─── SUBMIT GUESS ──────────────────────────────────────
  function submitGuess() {
    if (answered) return;

    var puzzle = currentPuzzles[currentPuzzleIndex];
    var guess = el.guessInput.value.trim().toLowerCase();
    var answer = puzzle.player_name.toLowerCase();

    // Fuzzy match: normalize accented chars and check if guess contains answer or vice versa
    var normalizedGuess = normalizeString(guess);
    var normalizedAnswer = normalizeString(answer);

    var isCorrect =
      normalizedGuess === normalizedAnswer ||
      (normalizedAnswer.includes(normalizedGuess) &&
        normalizedGuess.length >= 4) ||
      (normalizedGuess.includes(normalizedAnswer) &&
        normalizedAnswer.length >= 4);

    // If no guess entered, count as skip/give up
    if (guess === "") {
      isCorrect = false;
    }

    answered = true;

    // Hide autocomplete
    hideAutoComplete();

    // Disable inputs
    el.guessInput.disabled = true;
    el.nextClueBtn.disabled = true;
    el.submitBtn.disabled = true;

    // Reveal the player
    revealPlayer(puzzle, isCorrect);

    // Calculate score
    var points = 0;
    if (isCorrect) {
      var config = MODE_CONFIG[selectedMode];
      // Base points: 100 minus 15 per clue used (minimum 25)
      points = Math.max(25, 100 - cluesRevealed * 15);
      // Expert mode bonus
      if (selectedMode === "expert") points = Math.round(points * 1.5);
      totalScore += points;
      correctCount++;
    }

    puzzleResults.push({
      puzzle: puzzle,
      correct: isCorrect,
      cluesUsed: cluesRevealed,
      maxClues: MODE_CONFIG[selectedMode].maxClues,
      points: points,
    });

    // Show feedback
    showFeedback(isCorrect, puzzle, points);

    // Show next button
    el.nextWrapper.style.display = "block";
    if (currentPuzzleIndex >= currentPuzzles.length - 1) {
      el.nextBtn.textContent = "See Results";
    } else {
      el.nextBtn.textContent = "Next Puzzle →";
    }

    // Update progress dots
    updateProgressDots(currentPuzzleIndex, isCorrect);
  }

  // ─── REVEAL PLAYER ─────────────────────────────────────
  // Image source: puzzle.image_url was overlaid from players.json
  // (wikipedia_image_url) at load — that is the ONLY image source.
  // If it is still empty (no match), go straight to the avatar:
  //   1. puzzle.image_url, if present
  //   2. SVG initials avatar with nation colors (always works)
  function revealPlayer(puzzle, isCorrect) {
    el.card.classList.add("revealed");
    el.silhouette.classList.add("revealed");
    el.nameEl.textContent = puzzle.player_name;
    el.nameEl.classList.remove("hidden");

    // Clear any previous content
    el.silhouette.innerHTML = "";

    // puzzle.image_url already overlaid from players.json at load.
    // If still empty, fall straight to the initials avatar.
    if (puzzle.image_url) {
      loadPlayerImage(puzzle.image_url, function () {
        showInitialsAvatar(puzzle);
      });
    } else {
      showInitialsAvatar(puzzle);
    }
  }

  // Load a single candidate image URL into the silhouette element,
  // with a 5s safety timeout in case the request just hangs. Calls
  // onFail() on error/timeout rather than assuming it's the last
  // tier, so callers can chain a further fallback.
  function loadPlayerImage(url, onFail) {
    var img = new Image();
    // Do NOT set img.crossOrigin — games only DISPLAY the photo, never draw it to canvas.
    // With crossOrigin="anonymous", the browser requires the host to send Access-Control-Allow-Origin.
    // Wikimedia does, so 1069 photos loaded. r2.thesportsdb.com / FIFA / Bundesliga / Transfermarkt / Concacaf do not,
    // so those 179 photos fired onerror and fell back to initials even though the URL is valid.
    var settled = false;
    var imgTimeout = setTimeout(function () {
      if (settled) return;
      settled = true;
      onFail();
    }, 5000);
    img.onload = function () {
      if (settled) return;
      settled = true;
      clearTimeout(imgTimeout);
      el.silhouette.innerHTML = "";
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "cover";
      img.style.borderRadius = "50%";
      el.silhouette.appendChild(img);
    };
    img.onerror = function () {
      if (settled) return;
      settled = true;
      clearTimeout(imgTimeout);
      onFail();
    };
    img.src = url;
  }

  // Generate an SVG initials avatar with nation flag colors
  function showInitialsAvatar(puzzle) {
    el.silhouette.innerHTML = "";
    var initials = puzzle.player_name
      .split(" ")
      .map(function (w) {
        return w.charAt(0);
      })
      .join("")
      .substring(0, 2)
      .toUpperCase();

    // Nation colors from the FZ nation colors map (flag-based)
    var color1 = "#2bcf9c";
    var color2 = "#1a2540";
    if (typeof FZ !== "undefined" && FZ.NATION_COLORS) {
      var nationName = (puzzle.nation || "").toLowerCase();
      // Try multiple slug formats
      var slugHyphen = nationName.replace(/\s+/g, "-");
      var slugUnderscore = nationName.replace(/\s+/g, "_");
      // Special mappings for abbreviated keys
      var specialMap = {
        "united states": "usa",
        "south korea": "south-korea",
        curaçao: "curacao",
        "cape verde islands": "cape-verde-islands",
        "bosnia-herzegovina": "bosnia-herzegovina",
        "congo dr": "congo-dr",
      };
      var key = specialMap[nationName] || slugHyphen || slugUnderscore;
      var colors =
        FZ.NATION_COLORS[key] ||
        FZ.NATION_COLORS[slugUnderscore] ||
        FZ.NATION_COLORS[nationName];
      if (colors) {
        color1 = colors.primary || color1;
        color2 = colors.secondary || color2;
      }
    }

    var svg =
      '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;border-radius:50%;">' +
      '<defs><linearGradient id="avatar-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" style="stop-color:' +
      color1 +
      ';stop-opacity:0.9"/>' +
      '<stop offset="100%" style="stop-color:' +
      color2 +
      ';stop-opacity:0.8"/>' +
      "</linearGradient></defs>" +
      '<circle cx="50" cy="50" r="50" fill="url(#avatar-grad)"/>' +
      '<text x="50" y="58" text-anchor="middle" font-size="34" font-weight="700" fill="white" font-family="system-ui, sans-serif">' +
      FZ.escapeHtml(initials) +
      "</text></svg>";

    el.silhouette.innerHTML = svg;
  }

  // ─── SHOW FEEDBACK ─────────────────────────────────────
  function showFeedback(isCorrect, puzzle, points) {
    el.feedback.className =
      "fz-wai-feedback " + (isCorrect ? "correct" : "wrong");
    var html =
      '<div class="fz-wai-feedback-title">' +
      (isCorrect ? "✅ Correct!" : "❌ Not quite!") +
      "</div>";
    html +=
      '<div class="fz-wai-feedback-detail">Answer: ' +
      FZ.escapeHtml(puzzle.player_name) +
      "</div>";
    var maxCluesForMode = MODE_CONFIG[selectedMode].maxClues;
    html +=
      '<div class="fz-wai-feedback-detail">Clues used: ' +
      cluesRevealed +
      "/" +
      maxCluesForMode +
      "</div>";
    if (isCorrect && points > 0) {
      html +=
        '<div class="fz-wai-feedback-points">+' + points + " points</div>";
    }

    // Add player page and Wikipedia links
    html += '<div class="fz-wai-reveal-links">';
    if (puzzle.player_id) {
      html +=
        '<a class="fz-wai-reveal-link fz-wai-reveal-link--player" href="../encyclopedia/player.html?id=' +
        encodeURIComponent(puzzle.player_id) +
        '" target="_blank" rel="noopener">👤 View Player Page</a>';
    }
    if (puzzle.wikipedia_url) {
      html +=
        '<a class="fz-wai-reveal-link fz-wai-reveal-link--wiki" href="' +
        FZ.escapeHtml(puzzle.wikipedia_url) +
        '" target="_blank" rel="noopener">📖 Wikipedia</a>';
    }
    html += "</div>";

    el.feedback.innerHTML = html;
  }

  // ─── NEXT PUZZLE ───────────────────────────────────────
  function nextPuzzle() {
    currentPuzzleIndex++;
    if (currentPuzzleIndex >= currentPuzzles.length) {
      showResults();
    } else {
      loadPuzzle();
      // Jump back to the top of the game (below the sticky chrome) so the
      // next puzzle starts in view instead of the user sitting at the
      // bottom of the previous answer's reveal.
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
    puzzleResults.forEach(function (r, i) {
      var icon = r.correct ? "✅" : "❌";
      var clueStr = r.cluesUsed + "/" + r.maxClues + " clues";
      html += '<div class="fz-wai-results-row">';
      html +=
        "<span>" +
        icon +
        " " +
        FZ.escapeHtml(r.puzzle.player_name) +
        " (" +
        clueStr +
        ")</span>";
      html += "<span>" + (r.points > 0 ? "+" + r.points : "0") + "</span>";
      html += "</div>";
    });
    html += '<div class="fz-wai-results-row">';
    html +=
      "<span>Total Score (" +
      correctCount +
      "/" +
      puzzleResults.length +
      " correct)</span>";
    html += "<span>" + totalScore + "</span>";
    html += "</div>";
    el.breakdown.innerHTML = html;

    // Record score
    FZ.recordGameScore("whoami", totalScore, selectedMode);
    FZ.addXP(totalScore, "Who Am I? " + selectedMode);

    // Daily challenge completion
    if (selectedMode === "daily") {
      var dailyKey =
        "wai_daily_" + new Date().toDateString().replace(/ /g, "_");
      FZ.Store.set(dailyKey, {
        score: totalScore,
        date: new Date().toISOString(),
      });
      FZ.completeDailyChallenge("whoami", totalScore);
    }

    // Achievements
    checkAchievements();

    // Confetti for high scores
    if (correctCount === puzzleResults.length) {
      FZ.fireConfetti();
    }

    // Re-render sub-nav
    FZ.renderSubNav("whoami");

    // Scroll to results
    scrollWithOffset(el.results);
  }

  // ─── CHECK ACHIEVEMENTS ────────────────────────────────
  function checkAchievements() {
    var allCorrect = correctCount === puzzleResults.length;
    var perfectFirstTry = puzzleResults.every(function (r) {
      return r.correct && r.cluesUsed === 1;
    });

    if (allCorrect && selectedMode === "classic") {
      FZ.unlockAchievement("wai_perfect_classic");
      // Perfectionist easter egg: perfect game in Classic mode (all 5 puzzles
      // correct, with up to 5 clues each — every clue at your disposal)
      FZ.discoverEasterEgg("perfectionist");
    }
    if (allCorrect && selectedMode === "expert") {
      FZ.unlockAchievement("wai_perfect_expert");
    }
    if (perfectFirstTry) {
      FZ.unlockAchievement("wai_first_try");
    }
    if (totalScore >= 500) {
      FZ.unlockAchievement("wai_high_scorer");
      FZ.checkCardUnlocks();
    }
  }

  // ─── RESET GAME ────────────────────────────────────────
  function resetGame() {
    el.results.style.display = "none";
    el.setup.style.display = "block";
    el.game.style.display = "none";
  }

  // ─── PROGRESS DOTS ─────────────────────────────────────
  function renderProgressDots() {
    el.progressDots.innerHTML = "";
    for (var i = 0; i < currentPuzzles.length; i++) {
      var dot = document.createElement("span");
      dot.className = "fz-wai-progress-dot";
      if (i === 0) dot.classList.add("active");
      el.progressDots.appendChild(dot);
    }
  }

  function updateProgressDots(index, isCorrect) {
    var dots = el.progressDots.querySelectorAll(".fz-wai-progress-dot");
    // Only touch the dot for the puzzle that was just answered — earlier
    // dots already carry their own correct/wrong state from their turn
    // and must not be overwritten by this result.
    if (dots[index]) {
      dots[index].classList.remove("active");
      dots[index].classList.add(isCorrect ? "correct" : "wrong");
    }
    if (dots[index + 1]) {
      dots[index + 1].classList.add("active");
    }
  }

  // ─── HELPERS ──────────────────────────────────────────
  function normalizeString(str) {
    return str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Remove accents
      .replace(/[^a-z0-9 ]/g, "")
      .trim();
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
