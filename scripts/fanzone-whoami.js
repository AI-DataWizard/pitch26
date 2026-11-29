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

  // ─── SEARCH: transliteration + aliases ─────────────────────
  // Sole issue #1 (Ødegaard): normalizeString() used NFD + strip
  // combining marks, then deleted anything not [a-z0-9 ]. NFD does NOT
  // decompose Ø, Đ, Ł, Þ, ß, Æ, Œ, Ð — so they were DELETED, not
  // transliterated. "Martin Ødegaard" became "martin degaard".
  // Typing the correct "odegaard" then matched nothing, while typing
  // the wrong "degaard" matched. Same class of bug deleted hyphens
  // without a space ("Aït-Nouri" -> "aitnouri"), so typing the name
  // with a space failed submitGuess too.
  var TRANSLIT_MAP = {
    Ø: "O",
    ø: "o",
    Đ: "D",
    đ: "d",
    Ł: "L",
    ł: "l",
    Þ: "Th",
    þ: "th",
    ß: "ss",
    Æ: "Ae",
    æ: "ae",
    Œ: "Oe",
    œ: "oe",
    Ð: "D",
    ð: "d",
  };
  // Fan spellings that are NOT a substring of the data name, so
  // substring search alone can never find them. Keyed by the
  // NORMALIZED data name (after the fixed normalizeString below).
  // Everything else (nicknames in parentheses, "Vozinha", "Diney",
  // "Kaku", "Gatito") is already a substring of the full name, so it
  // needs no entry here — adding it would be redundant.
  var PLAYER_ALIASES = {
    // ONLY fan spellings that are NOT a substring of the data name.
    // Everything else (nicknames in parentheses, "Vozinha", "Diney",
    // "Kaku", "Gatito", "neymar", "saka", "mbappe", "modric") is
    // already a substring, so substring search finds it with no entry.
    // Keys are the NORMALIZED data names — verified against
    // fanzone_whoami.json. In particular the data stores Son as
    // "Son Heung-min" (surname first), so the key is "son heung min",
    // not "heung min son". Dead entries were removed: Trent
    // Alexander-Arnold and Phil Foden are NOT in the 1248-player
    // dataset at all, so an alias for them could never match.
    "kevin de bruyne": ["kdb"],
    "virgil van dijk": ["vvd"],
    "son heung min": ["sonny", "heung min son"],
    "vinicius jr": ["vini jr"],
    "bukayo saka": ["starboy"],
    pedri: ["pedri gonzalez"],
    gavi: ["pablo gavi"],
  };
  function getPlayerAliases(puzzle) {
    if (!puzzle || !puzzle.player_name) return [];
    var key = normalizeString(puzzle.player_name);
    return PLAYER_ALIASES[key] || [];
  }
  // Full searchable text for club / nation fallback: name + aliases +
  // club + nation, all normalized. Name matches rank first (buckets
  // below); club/nation only fills leftover slots so "arsenal" does
  // not crowd out "odegaard".
  function getPlayerSearchText(puzzle) {
    var parts = [puzzle.player_name || ""];
    getPlayerAliases(puzzle).forEach(function (a) {
      parts.push(a);
    });
    if (puzzle.club) parts.push(puzzle.club);
    if (puzzle.nation) parts.push(puzzle.nation);
    return normalizeString(parts.join(" "));
  }
  // Contrast helper for the View Player Page button — same luminance
  // math as the FZATOMS settle in whoami.html, which force-sets
  // .fz-btn colours but never touches .fz-wai-reveal-link.
  function p26ParseColor(color) {
    if (!color) return null;
    color = String(color).trim();
    var hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      var h = hex[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    var rgb = color.match(
      /^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i,
    );
    if (rgb)
      return [
        parseFloat(rgb[1]) / 255,
        parseFloat(rgb[2]) / 255,
        parseFloat(rgb[3]) / 255,
      ];
    return null;
  }
  function p26ContrastText(bgColor) {
    var rgb = p26ParseColor(bgColor) || [168 / 255, 85 / 255, 247 / 255]; // fallback: #a855f7
    var lum = function (c) {
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    var L = 0.2126 * lum(rgb[0]) + 0.7152 * lum(rgb[1]) + 0.0722 * lum(rgb[2]);
    var vsWhite = (Math.max(L, 1) + 0.05) / (Math.min(L, 1) + 0.05);
    var vsDark = (Math.max(L, 0.006) + 0.05) / (Math.min(L, 0.006) + 0.05);
    return vsWhite >= vsDark ? "#FFFDF7" : "#12141A";
  }
  function p26ApplyRevealContrast() {
    var link =
      el.feedback && el.feedback.querySelector(".fz-wai-reveal-link--player");
    if (!link) return;
    var accent = "";
    try {
      accent = getComputedStyle(document.body)
        .getPropertyValue("--page-accent")
        .trim();
    } catch (e) {}
    if (!accent) accent = "#a855f7";
    link.style.background = accent;
    link.style.color = p26ContrastText(accent);
    link.setAttribute(
      "data-contrast",
      p26ContrastText(accent) === "#12141A" ? "dark" : "light",
    );
  }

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
    var rawQuery = el.guessInput.value.trim();
    var query = normalizeString(rawQuery);

    if (query.length < 2) {
      hideAutoComplete();
      return;
    }

    // Search EVERY puzzle player, never a subset. Buckets, in order:
    //   1. prefix — name starts with the query ("odegaard" is NOT a
    //      prefix of "martin odegaard", so it falls to bucket 2)
    //   2. token — EVERY query token appears in the name or an alias
    //      ("martin odegaard", "ait nouri", "wan bissaka", "kdb",
    //      "vvd", "sonny"). This is the bucket that fixes Ødegaard,
    //      hyphenated names, and initialisms.
    //   3. loose — whole query is a substring of the name
    //      ("vozinha", "diney", "mbappe", "odegaard" alone)
    //   4. extra — EVERY query token appears in name+alias+club+nation
    //      ("arsenal", "norway", "arsenal odegaard"). Club/nation only
    //      fills leftover slots, so it never crowds out name hits.
    // Within each bucket, sort by popularity_score desc so the famous
    // "Emiliano Martínez" surfaces before the obscure "Cristian
    // Martínez", instead of raw data order (Algeria first).
    var eligiblePuzzles = getEligiblePuzzles();
    var prefix = [],
      token = [],
      loose = [],
      extra = [];
    var qTokens = query.split(/\s+/).filter(Boolean);

    for (var i = 0; i < eligiblePuzzles.length; i++) {
      var p = eligiblePuzzles[i];
      var nameNorm = normalizeString(p.player_name);
      var aliasNorm = getPlayerAliases(p).map(normalizeString).join(" ");
      var searchNorm = getPlayerSearchText(p);
      if (nameNorm.indexOf(query) === 0) prefix.push(p);
      else if (
        qTokens.length &&
        qTokens.every(function (t) {
          return nameNorm.indexOf(t) !== -1 || aliasNorm.indexOf(t) !== -1;
        })
      )
        token.push(p);
      else if (nameNorm.indexOf(query) !== -1) loose.push(p);
      else if (
        qTokens.length &&
        qTokens.every(function (t) {
          return searchNorm.indexOf(t) !== -1;
        })
      )
        extra.push(p);
    }
    var byPopularity = function (a, b) {
      var pa = (a.popularity_score || 0) - (b.popularity_score || 0);
      if (pa !== 0) return -pa;
      return String(a.player_name).localeCompare(String(b.player_name));
    };
    prefix.sort(byPopularity);
    token.sort(byPopularity);
    loose.sort(byPopularity);
    extra.sort(byPopularity);
    var matches = prefix.concat(token, loose, extra).slice(0, 10);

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
    // Flag: nationToCode() is now normalized, so all 48 data nations
    // resolve (see that function). onerror hides a broken flag instead
    // of showing a broken-image icon.
    if (puzzle.nation) {
      var flagCode = nationToCode(puzzle.nation);
      if (flagCode) {
        html +=
          '<span class="fz-wai-autocomplete-item-flag">' +
          '<img src="https://flagcdn.com/w40/' +
          flagCode +
          '.png" alt="' +
          FZ.escapeHtml(puzzle.nation) +
          '" loading="lazy" onerror="this.style.display=\'none\'" /></span>';
      }
    }
    html += FZ.escapeHtml(puzzle.player_name);
    // Disambiguator: duplicates ("Ederson" x2, "Danilo" x2) were
    // identical rows before — same name, same position label. Show
    // club + nation so the user can pick the right one.
    var meta = [];
    if (puzzle.position) meta.push(puzzle.position);
    if (puzzle.club) meta.push(puzzle.club);
    if (puzzle.nation) meta.push(puzzle.nation);
    if (meta.length) {
      html +=
        ' <span class="fz-wai-autocomplete-item-meta">' +
        FZ.escapeHtml(meta.join(" · ")) +
        "</span>";
    }
    return html;
  }

  function nationToCode(nation) {
    // Sole issue #2 (missing flags): the old map did EXACT string
    // matching against a hand-written list that did not match the
    // data. Data nations vs old map keys:
    //   "Bosnia-Herzegovina" vs "Bosnia" -> no flag (26 puzzles)
    //   "Cape Verde Islands" vs "Cape Verde" -> no flag (26 puzzles)
    //   "Curaçao" vs "Curacao" (accent) -> no flag (26 puzzles)
    //   "South Africa" -> not in the map at all -> no flag (26 puzzles)
    // = 104 / 1248 puzzles (8.3%) with no flag. Fix: normalize the
    // input the same way as player names (transliterate, strip
    // diacritics, hyphens->spaces) and look up a normalized key, with
    // aliases for the common variants. Also removes the duplicate
    // "Serbia" key that was in the old map twice.
    if (!nation) return null;
    var key = normalizeString(nation);
    var map = {
      algeria: "dz",
      argentina: "ar",
      australia: "au",
      austria: "at",
      belgium: "be",
      "bosnia herzegovina": "ba",
      bosnia: "ba",
      brazil: "br",
      canada: "ca",
      "cape verde islands": "cv",
      "cape verde": "cv",
      colombia: "co",
      "congo dr": "cd",
      "dr congo": "cd",
      congo: "cd",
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
      "ivory coast": "ci",
      "cote d ivoire": "ci",
      japan: "jp",
      jordan: "jo",
      mexico: "mx",
      morocco: "ma",
      netherlands: "nl",
      "new zealand": "nz",
      norway: "no",
      panama: "pa",
      paraguay: "py",
      portugal: "pt",
      qatar: "qa",
      "saudi arabia": "sa",
      scotland: "gb-sct",
      senegal: "sn",
      "south africa": "za",
      "south korea": "kr",
      "korea republic": "kr",
      korea: "kr",
      spain: "es",
      sweden: "se",
      switzerland: "ch",
      tunisia: "tn",
      turkey: "tr",
      turkiye: "tr",
      "united states": "us",
      usa: "us",
      uruguay: "uy",
      uzbekistan: "uz",
      wales: "gb-wls",
      nigeria: "ng",
      peru: "pe",
      chile: "cl",
      serbia: "rs",
      jamaica: "jm",
      ukraine: "ua",
      cameroon: "cm",
      bolivia: "bo",
      denmark: "dk",
      poland: "pl",
    };
    return map[key] || null;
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
    fetch("../data/fanzone_whoami.json")
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        puzzleData = data;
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
    var pool = FZ.shuffle(
      eligible.slice().filter(function (p) {
        return (p.tier || 3) === 1;
      }),
    )
      .concat(
        FZ.shuffle(
          eligible.slice().filter(function (p) {
            return (p.tier || 3) === 2;
          }),
        ),
      )
      .concat(
        FZ.shuffle(
          eligible.slice().filter(function (p) {
            return (p.tier || 3) === 3;
          }),
        ),
      )
      .concat(
        FZ.shuffle(
          eligible.slice().filter(function (p) {
            return (p.tier || 3) === 4;
          }),
        ),
      )
      .concat(
        FZ.shuffle(
          eligible.slice().filter(function (p) {
            return (p.tier || 3) === 5;
          }),
        ),
      );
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

    // Alias match: "kdb" -> Kevin De Bruyne, "vvd" -> Virgil van
    // Dijk, "sonny" -> Son Heung-min. Substring logic alone can never
    // match these because the alias is not in the full name.
    var aliasMatch = getPlayerAliases(puzzle).some(function (alias) {
      var aliasNorm = normalizeString(alias);
      return (
        normalizedGuess === aliasNorm ||
        normalizedGuess === aliasNorm.split(" ").pop()
      );
    });
    // Token match: every word in the guess appears in the answer,
    // even if not contiguous. Fixes middle-name answers: the data
    // stores "Riyad Karim Mahrez", fans type "Riyad Mahrez" — the
    // old includes() check required the contiguous "riyad mahrez"
    // and marked it WRONG. Same for "Luca Zidane" vs
    // "Luca Zinedine Zidane Fernandez", or "Kevin Bruyne" (dropping
    // "de") vs "Kevin De Bruyne".
    var guessTokens = normalizedGuess.split(/\s+/).filter(Boolean);
    var tokenMatch =
      guessTokens.length >= 2 &&
      guessTokens.every(function (t) {
        return normalizedAnswer.indexOf(t) !== -1;
      });
    var isCorrect =
      aliasMatch ||
      tokenMatch ||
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
  // Image fallback: puzzle.image_url values are pre-verified at
  // build time (2026-09 data audit) — a null means the player has no
  // English Wikipedia page, so we go straight to the avatar:
  //   1. puzzle.image_url, if present
  //   2. SVG initials avatar with nation colors (always works)
  function revealPlayer(puzzle, isCorrect) {
    el.card.classList.add("revealed");
    el.silhouette.classList.add("revealed");
    el.nameEl.textContent = puzzle.player_name;
    el.nameEl.classList.remove("hidden");

    // Clear any previous content
    el.silhouette.innerHTML = "";

    // puzzle.image_url values are pre-verified at build time (2026-09
    // data audit): a null image_url means no English Wikipedia page —
    // straight to the initials avatar, no runtime API calls.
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
    img.crossOrigin = "anonymous";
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
    // View Player Page button: pick white vs dark text from the
    // ACTUAL --page-accent at reveal time (see p26ContrastText).
    // Without this the button kept white text on whatever accent the
    // theme resolved to — amber / light nation colours wash white
    // out (~1.9:1), so the label drowned in its own background.
    p26ApplyRevealContrast();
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
    if (!str) return "";
    // 1. Transliterate BEFORE NFD: Ø->o, Đ->d, Ł->l, Þ->th, ß->ss,
    // Æ->ae, Œ->oe, Ð->d. NFD cannot decompose these, so the old code
    // deleted them ("Ødegaard" -> "degaard").
    var out = String(str).replace(/[ØøĐđŁłÞþßÆæŒœÐð]/g, function (ch) {
      return TRANSLIT_MAP[ch] || ch;
    });
    // 2. Strip remaining diacritics (é->e, ï->i, ç->c, ñ->n, …).
    out = out
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    // 3. Hyphens / apostrophes become SPACES, not nothing, so
    // "Aït-Nouri" -> "ait nouri" and "Wan-Bissaka" -> "wan bissaka".
    // Typing with a space, a hyphen, or neither now matches.
    out = out.replace(/[-'’‘]/g, " ");
    // 4. Parentheses / quotes become spaces so nicknames stay as
    // separate tokens: "(Vozinha)" -> " vozinha ".
    out = out.replace(/[()\"“”]/g, " ");
    out = out.replace(/[^a-z0-9 ]/g, "");
    return out.replace(/\s+/g, " ").trim();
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
  document
    .querySelectorAll('[data-mode="daily"], [data-fz-mode="daily"]')
    .forEach(function (b) {
      (b.closest(".fz-mode-card, .mode-card, li, button") || b).remove();
    });
});
