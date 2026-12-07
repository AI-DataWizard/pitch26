/* ============================================================
   FANZONE-STATBATTLE.JS — Head-to-head stat comparison game
   Visual identity: Cyan accent (#4cc9f0), competitive arena feel
   Data: data/fanzone_statbattle.json (1248 players, 20 stat categories)

   FIXES APPLIED:
   1. Fixed FZ.shuffle — return value was discarded, so eligible array
      was never shuffled. Players were always picked from the start
      of the data (same nation, alphabetically sorted).
   2. Added usedPairs/usedCategories tracking to prevent repeats.
   3. Removed keyboard auto-advance (Enter/Space) — manual Next only.
   4. Dynamic Next button text: "Next Round →" → "See Results →"
      on the final round.
   5. Speed mode auto-advance uses a visible countdown indicator.
   6. Player photos come from players.json (READ-ONLY) — its
      wikipedia_image_url is overlaid onto every player at load and is
      the single image source. No Wikipedia REST lookup. Only if
      players.json has no match do we fall to the SVG initials avatar.
   7. Round-token guard: in Speed mode the round advances every 2s,
      so a slow image load from a previous round can never overwrite
      the current round's images.
   8. scrollWithOffset pattern (from trivia.js) — start/next round
      scroll below the sticky chrome instead of pinning under it.
   ============================================================ */

(function () {
  "use strict";

  // ─── STATE ─────────────────────────────────────────────
  var battleData = null;
  var categories = [];
  var playerPool = [];
  var selectedMode = "classic";
  var currentRound = 0;
  var totalRounds = 0;
  var score = 0;
  var streak = 0;
  var maxStreak = 0;
  var correctCount = 0;
  var wrongCount = 0;
  var hadComeback = false; // easter egg: comeback after 2+ wrong
  var answered = false;
  var roundHistory = [];
  var timerInterval = null;
  var timeLeft = 0;
  var currentPair = null;
  var currentCategory = null;

  // Increments every displayRound — async image hydration checks this
  // before writing, so a slow tier-2 lookup from a stale round can't
  // clobber the current round's images (Speed mode advances every 2s).
  var imageRoundToken = 0;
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


  // Deduplication tracking
  var usedPairs = {};
  var usedCategories = [];
  var recentCategories = [];

  // ─── MODE CONFIG ───────────────────────────────────────
  var MODE_CONFIG = {
    classic: { rounds: 10, label: "Classic", timed: false },
    survival: { rounds: 999, label: "Survival", timed: false, oneLife: true },
    speed: { rounds: 999, label: "Speed", timed: true, duration: 60 },
    endurance: { rounds: 25, label: "Endurance", timed: false },
  };

  // ─── DOM ────────────────────────────────────────────────
  var el = {};
  function cacheElements() {
    el.container = document.getElementById("game-container");
    el.setup = document.getElementById("fz-sb-setup");
    el.game = document.getElementById("fz-sb-game");
    el.results = document.getElementById("fz-sb-results");
    el.modeGrid = document.getElementById("fz-sb-mode-grid");
    el.startBtn = document.getElementById("fz-sb-start");
    el.round = document.getElementById("fz-sb-round");
    el.score = document.getElementById("fz-sb-score");
    el.streak = document.getElementById("fz-sb-streak");
    el.timer = document.getElementById("fz-sb-timer");
    el.categoryText = document.getElementById("fz-sb-category-text");
    el.cardA = document.getElementById("fz-sb-card-a");
    el.cardB = document.getElementById("fz-sb-card-b");
    el.imgA = document.getElementById("fz-sb-img-a");
    el.imgB = document.getElementById("fz-sb-img-b");
    el.nameA = document.getElementById("fz-sb-name-a");
    el.nameB = document.getElementById("fz-sb-name-b");
    el.metaA = document.getElementById("fz-sb-meta-a");
    el.metaB = document.getElementById("fz-sb-meta-b");
    el.statA = document.getElementById("fz-sb-stat-a");
    el.statB = document.getElementById("fz-sb-stat-b");
    el.pickA = document.getElementById("fz-sb-pick-a");
    el.pickB = document.getElementById("fz-sb-pick-b");
    el.result = document.getElementById("fz-sb-result");
    el.resultText = document.getElementById("fz-sb-result-text");
    el.nextBtn = document.getElementById("fz-sb-next");
    el.resultsTitle = document.getElementById("fz-sb-results-title");
    el.resultsScore = document.getElementById("fz-sb-results-score");
    el.resultsDetail = document.getElementById("fz-sb-results-detail");
    el.resultsBreakdown = document.getElementById("fz-sb-results-breakdown");
    el.playAgain = document.getElementById("fz-sb-play-again");
  }

  // ─── HELPERS ────────────────────────────────────────────
  function formatStat(value, format) {
    if (value === null || value === undefined) return "—";
    switch (format) {
      case "int":
        return Math.round(value).toLocaleString();
      case "decimal":
        return value.toFixed(2);
      case "currency":
        if (value >= 1000000) return "€" + (value / 1000000).toFixed(1) + "M";
        if (value >= 1000) return "€" + (value / 1000).toFixed(0) + "K";
        return "€" + value.toLocaleString();
      default:
        return String(value);
    }
  }

  function getFlagCode(nation) {
    var codes = {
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
      "Cape Verde Islands": "cv",
      "Congo DR": "cd",
      Curaçao: "cw",
      Czechia: "cz",
      Haiti: "ht",
      Iraq: "iq",
      "Ivory Coast": "ci",
      Jordan: "jo",
      Panama: "pa",
      Uzbekistan: "uz",
    };
    return codes[nation] || "";
  }

  // ─── PLAYER IMAGES ────────────────────────────────────
  // Player image: player.image_url was overlaid from players.json
  // (wikipedia_image_url) at load — that is the ONLY image source.
  // No Wikipedia REST lookup. Only if neither exists do we fall to
  // the initials avatar.
  //   1. player.image_url, if present
  //   2. SVG initials avatar with nation flag colors (always works)
  function hydratePlayerImage(container, player, token) {
    if (!container || !player) return;
    // Immediate neutral placeholder while the image resolves
    container.innerHTML = '<span class="fz-sb-card-placeholder">?</span>';

    var fail = function () {
      if (token !== imageRoundToken) return; // stale round — discard
      showInitialsAvatar(container, player);
    };

    if (player.image_url) {
      loadPlayerImage(player.image_url, container, token, player.name, fail);
    } else {
      fail();
    }
  }

  // Load a single candidate image URL into the card's image container,
  // with a 5s safety timeout in case the request just hangs. Calls
  // onFail() on error/timeout so callers can chain a further fallback.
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
      if (settled || token !== imageRoundToken) return;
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

  // Tier 3: SVG initials avatar with nation flag colors (same as whoami)
  function showInitialsAvatar(container, player) {
    container.innerHTML = "";
    var initials = String(player.name || "?")
      .split(" ")
      .map(function (w) {
        return w.charAt(0);
      })
      .join("")
      .substring(0, 2)
      .toUpperCase();

    // Nation colors from the FZ nation colors map (flag-based)
    var color1 = "#4cc9f0";
    var color2 = "#1a2540";
    if (typeof FZ !== "undefined" && FZ.NATION_COLORS) {
      var nationName = (player.nation || "").toLowerCase();
      var slugHyphen = nationName.replace(/\s+/g, "-");
      var slugUnderscore = nationName.replace(/\s+/g, "_");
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
      '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;">' +
      '<defs><linearGradient id="sb-avatar-grad-' +
      (container.id || "x") +
      '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" style="stop-color:' +
      color1 +
      ';stop-opacity:0.9"/>' +
      '<stop offset="100%" style="stop-color:' +
      color2 +
      ';stop-opacity:0.8"/>' +
      "</linearGradient></defs>" +
      '<circle cx="50" cy="50" r="50" fill="url(#sb-avatar-grad-' +
      (container.id || "x") +
      ')"/>' +
      '<text x="50" y="58" text-anchor="middle" font-size="34" font-weight="700" fill="white" font-family="system-ui, sans-serif">' +
      FZ.escapeHtml(initials) +
      "</text></svg>";
    container.innerHTML = svg;
  }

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

  function pairKey(p1, p2) {
    var a = p1.name < p2.name ? p1.name : p2.name;
    var b = p1.name < p2.name ? p2.name : p1.name;
    return a + "|" + b;
  }

  function isLastRound() {
    var config = MODE_CONFIG[selectedMode];
    if (config.timed) return false; // Speed mode has no fixed end
    if (config.rounds >= 999) return false; // Survival has no fixed end
    return currentRound >= totalRounds;
  }

  // ─── PAIR GENERATION (FIXED) ────────────────────────────
  function generatePair() {
    // Build a shuffled list of categories, preferring unused ones
    var availableCats = categories.filter(function (c) {
      return recentCategories.indexOf(c.key) === -1;
    });
    // If all categories are recently used, reset and use all
    if (availableCats.length === 0) {
      recentCategories = [];
      availableCats = categories.slice();
    }
    // Shuffle categories so we don't always try the same order
    availableCats = FZ.shuffle(availableCats);

    // Try each category until we find a good pair
    for (var ci = 0; ci < availableCats.length; ci++) {
      var category = availableCats[ci];
      var key = category.key;

      // Find all players who have this stat
      var eligible = [];
      for (var i = 0; i < playerPool.length; i++) {
        if (playerPool[i].stats.hasOwnProperty(key)) {
          eligible.push(playerPool[i]);
        }
      }
      if (eligible.length < 2) continue;

      // FIX: Capture the shuffled array — FZ.shuffle returns a new array
      eligible = FZ.shuffle(eligible);

      // Try to find two players with different values AND different nations
      // AND a pair we haven't used yet
      var p1 = null,
        p2 = null;
      for (var j = 0; j < eligible.length && !p2; j++) {
        var candidate1 = eligible[j];
        for (var k = j + 1; k < eligible.length; k++) {
          var candidate2 = eligible[k];
          // Must have different stat values
          if (candidate1.stats[key] === candidate2.stats[key]) continue;
          // Prefer different nations (not a hard requirement, but strongly preferred)
          var sameNation = candidate1.nation === candidate2.nation;
          // Check if pair was already used
          var pk = pairKey(candidate1, candidate2);
          var alreadyUsed = usedPairs[pk];

          if (!alreadyUsed && !sameNation) {
            p1 = candidate1;
            p2 = candidate2;
            break;
          }
        }
      }

      // Fallback: if no cross-nation unused pair found, try same-nation unused pair
      if (!p2) {
        for (var j2 = 0; j2 < eligible.length && !p2; j2++) {
          var c1 = eligible[j2];
          for (var k2 = j2 + 1; k2 < eligible.length; k2++) {
            var c2 = eligible[k2];
            if (c1.stats[key] === c2.stats[key]) continue;
            var pk2 = pairKey(c1, c2);
            if (!usedPairs[pk2]) {
              p1 = c1;
              p2 = c2;
              break;
            }
          }
        }
      }

      // Last resort: just find any two with different values
      if (!p2) {
        for (var j3 = 0; j3 < eligible.length && !p2; j3++) {
          var d1 = eligible[j3];
          for (var k3 = j3 + 1; k3 < eligible.length; k3++) {
            var d2 = eligible[k3];
            if (d1.stats[key] !== d2.stats[key]) {
              p1 = d1;
              p2 = d2;
              break;
            }
          }
        }
      }

      if (p1 && p2) {
        // Randomize A/B order
        if (Math.random() > 0.5) {
          var temp = p1;
          p1 = p2;
          p2 = temp;
        }

        // Record this pair and category as used
        usedPairs[pairKey(p1, p2)] = true;
        recentCategories.push(key);
        // Keep recent list to last 8 categories
        if (recentCategories.length > 8) recentCategories.shift();

        // Determine winner
        var higher = category.higher_better;
        var p1Val = p1.stats[key];
        var p2Val = p2.stats[key];
        var winner;
        if (p1Val === p2Val) {
          winner = "tie";
        } else if (higher) {
          winner = p1Val > p2Val ? "a" : "b";
        } else {
          winner = p1Val < p2Val ? "a" : "b";
        }

        return { playerA: p1, playerB: p2, category: category, winner: winner };
      }
    }

    // Extreme fallback: just pick any two random players
    var randCat = categories[Math.floor(Math.random() * categories.length)];
    var pool = FZ.shuffle(playerPool.slice());
    return {
      playerA: pool[0],
      playerB: pool[1],
      category: randCat,
      winner:
        pool[0].stats[randCat.key] > pool[1].stats[randCat.key] ? "a" : "b",
    };
  }

  // ─── LOAD DATA ──────────────────────────────────────────
  function loadData(callback) {
    // Load battle data + players.json images in parallel. players.json wins
    // for every image_url — the per-game file's image_url is only kept
    // if players.json has no match for that player.
    Promise.all([
      fetch("../data/fanzone_statbattle.json").then(function (r) { return r.json(); }),
      p26FetchPlayersImages(),
    ])
      .then(function (results) {
        var data = results[0];
        battleData = data;
        categories = data.meta.categories;
        playerPool = data.players;
        if (playerPool) {
          var overlaid = 0;
          playerPool.forEach(function (p) {
            var url = p26ImageFor(p.name, p.nation || p.team_name);
            if (url) { p.image_url = url; overlaid++; }
          });
          try { console.log("[StatBattle] players.json overlay: " + overlaid + "/" + playerPool.length + " players got an image"); } catch (e) {}
        }
        callback();
      })
      .catch(function (err) {
        console.error("[StatBattle] Failed to load data:", err);
        el.container.innerHTML =
          '<div class="fz-empty-state"><p class="fz-empty-state-text">Failed to load. Please refresh.</p></div>';
      });
  }

  // ─── GAME FLOW ──────────────────────────────────────────
  function startGame() {
    var config = MODE_CONFIG[selectedMode];
    currentRound = 0;
    totalRounds = config.rounds;
    score = 0;
    streak = 0;
    maxStreak = 0;
    correctCount = 0;
    wrongCount = 0;
    hadComeback = false;
    roundHistory = [];
    answered = false;
    usedPairs = {};
    recentCategories = [];

    el.setup.style.display = "none";
    el.results.style.display = "none";
    el.game.style.display = "block";

    // Start the run at the top of the game section, below the sticky chrome
    scrollWithOffset(el.game);

    if (config.timed) {
      el.timer.style.display = "inline-block";
      timeLeft = config.duration;
      el.timer.textContent = timeLeft + "s";
      el.timer.classList.remove("fz-sb-timer--low");
      timerInterval = setInterval(function () {
        timeLeft--;
        el.timer.textContent = timeLeft + "s";
        if (timeLeft <= 10) el.timer.classList.add("fz-sb-timer--low");
        if (timeLeft <= 0) {
          clearInterval(timerInterval);
          endGame();
        }
      }, 1000);
    } else {
      el.timer.style.display = "none";
    }

    nextRound();
  }

  function nextRound() {
    if (selectedMode === "survival" && roundHistory.length > 0) {
      var last = roundHistory[roundHistory.length - 1];
      if (!last.correct) {
        endGame();
        return;
      }
    }

    currentRound++;
    var config = MODE_CONFIG[selectedMode];

    // Check if game is over
    if (!config.timed && currentRound > totalRounds) {
      endGame();
      return;
    }

    answered = false;
    el.result.style.display = "none";
    el.cardA.classList.remove(
      "fz-sb-card--correct",
      "fz-sb-card--wrong",
      "fz-sb-card--picked",
    );
    el.cardB.classList.remove(
      "fz-sb-card--correct",
      "fz-sb-card--wrong",
      "fz-sb-card--picked",
    );

    // Generate pair
    currentPair = generatePair();
    currentCategory = currentPair.category;

    // Update UI
    if (config.timed) {
      el.round.textContent = "Round " + (roundHistory.length + 1);
    } else if (config.rounds < 999) {
      el.round.textContent = "Round " + currentRound + " of " + totalRounds;
    } else {
      el.round.textContent = "Round " + currentRound;
    }
    el.score.textContent = "Score: " + score;
    updateStreakDisplay();

    // Category
    var higherText = currentCategory.higher_better ? "higher" : "lower";
    el.categoryText.textContent =
      "Who has the " + higherText + " " + currentCategory.label + "?";

    // Player A — async 3-tier image hydration (bump the token so any
    // in-flight lookups from the previous round get discarded)
    var token = ++imageRoundToken;
    hydratePlayerImage(el.imgA, currentPair.playerA, token);
    el.nameA.textContent = currentPair.playerA.name;
    var flagA = getFlagCode(currentPair.playerA.nation);
    el.metaA.innerHTML =
      (flagA
        ? '<img src="https://flagcdn.com/w20/' +
          flagA +
          '.png" alt="" class="fz-sb-flag"> '
        : "") +
      FZ.escapeHtml(currentPair.playerA.nation) +
      " · " +
      FZ.escapeHtml(currentPair.playerA.position);

    // Player B — same token as Player A (same round)
    hydratePlayerImage(el.imgB, currentPair.playerB, token);
    el.nameB.textContent = currentPair.playerB.name;
    var flagB = getFlagCode(currentPair.playerB.nation);
    el.metaB.innerHTML =
      (flagB
        ? '<img src="https://flagcdn.com/w20/' +
          flagB +
          '.png" alt="" class="fz-sb-flag"> '
        : "") +
      FZ.escapeHtml(currentPair.playerB.nation) +
      " · " +
      FZ.escapeHtml(currentPair.playerB.position);

    // Hide stats
    el.statA.querySelector(".fz-sb-stat-value").textContent = "?";
    el.statA
      .querySelector(".fz-sb-stat-value")
      .classList.add("fz-sb-stat-hidden");
    el.statB.querySelector(".fz-sb-stat-value").textContent = "?";
    el.statB
      .querySelector(".fz-sb-stat-value")
      .classList.add("fz-sb-stat-hidden");

    // Reset Next button text
    if (el.nextBtn) {
      if (config.timed) {
        // Speed mode: hide the manual Next button (auto-advance)
        el.nextBtn.style.display = "none";
      } else {
        el.nextBtn.style.display = "";
        if (isLastRound()) {
          el.nextBtn.textContent = "See Results →";
        } else {
          el.nextBtn.textContent = "Next Round →";
        }
      }
    }

    // Jump back to the top of the game (below the sticky chrome) so the
    // next round starts in view instead of the user sitting at the
    // bottom of the previous round's result text.
    scrollWithOffset(el.game);
  }

  function updateStreakDisplay() {
    if (streak >= 2) {
      el.streak.textContent = "🔥 " + streak + " streak";
      el.streak.classList.add("fz-sb-streak--active");
    } else {
      el.streak.textContent = "";
      el.streak.classList.remove("fz-sb-streak--active");
    }
  }

  function handlePick(side) {
    if (answered) return;
    answered = true;

    var pair = currentPair;
    var cat = currentCategory;
    var correct = side === pair.winner || pair.winner === "tie";

    // Reveal stats
    var valA = formatStat(pair.playerA.stats[cat.key], cat.format);
    var valB = formatStat(pair.playerB.stats[cat.key], cat.format);
    el.statA.querySelector(".fz-sb-stat-value").textContent = valA;
    el.statA
      .querySelector(".fz-sb-stat-value")
      .classList.remove("fz-sb-stat-hidden");
    el.statB.querySelector(".fz-sb-stat-value").textContent = valB;
    el.statB
      .querySelector(".fz-sb-stat-value")
      .classList.remove("fz-sb-stat-hidden");

    // Mark cards
    var pickedCard = side === "a" ? el.cardA : el.cardB;
    pickedCard.classList.add("fz-sb-card--picked");

    if (pair.winner === "tie") {
      el.cardA.classList.add("fz-sb-card--correct");
      el.cardB.classList.add("fz-sb-card--correct");
    } else {
      var winnerCard = pair.winner === "a" ? el.cardA : el.cardB;
      var loserCard = pair.winner === "a" ? el.cardB : el.cardA;
      winnerCard.classList.add("fz-sb-card--correct");
      if (!correct) loserCard.classList.add("fz-sb-card--wrong");
    }

    // Scoring
    var points = 0;
    if (correct) {
      points = 10;
      streak++;
      if (streak >= 3) points += 5; // streak bonus
      if (streak >= 5) points += 5;
      if (streak >= 10) points += 10;
      score += points;
      correctCount++;
      if (streak > maxStreak) maxStreak = streak;
      FZ.addXP(points, "Stat Battle correct answer");
    } else {
      streak = 0;
      wrongCount++;
    }
    // Comeback King: 2+ wrong answers then a 5+ streak
    if (correct && streak >= 5 && wrongCount >= 2) {
      hadComeback = true;
    }

    // Show result
    el.result.style.display = "flex";
    if (pair.winner === "tie") {
      el.resultText.textContent = "It's a tie! Both players awarded.";
      el.resultText.className = "fz-sb-result-text fz-sb-result--correct";
    } else if (correct) {
      el.resultText.textContent = "✅ Correct! +" + points + " pts";
      el.resultText.className = "fz-sb-result-text fz-sb-result--correct";
    } else {
      var winnerName =
        pair.winner === "a" ? pair.playerA.name : pair.playerB.name;
      el.resultText.textContent =
        "❌ Wrong! " +
        winnerName +
        " had the " +
        (cat.higher_better ? "higher" : "lower") +
        " " +
        cat.label;
      el.resultText.className = "fz-sb-result-text fz-sb-result--wrong";
    }

    // Record round
    roundHistory.push({
      round: currentRound,
      playerA: pair.playerA.name,
      playerB: pair.playerB.name,
      category: cat.label,
      valA: valA,
      valB: valB,
      picked: side,
      winner: pair.winner,
      correct: correct,
      points: points,
    });

    el.score.textContent = "Score: " + score;
    updateStreakDisplay();

    // Update Next button text for the final round
    var config = MODE_CONFIG[selectedMode];
    if (el.nextBtn && !config.timed) {
      el.nextBtn.style.display = "";
      if (isLastRound()) {
        el.nextBtn.textContent = "See Results →";
      } else {
        el.nextBtn.textContent = "Next Round →";
      }
    }

    // Auto-advance ONLY for speed mode
    if (config.timed) {
      el.nextBtn.style.display = "none";
      var countdown = 2;
      el.resultText.textContent += " (Next in " + countdown + "s)";
      var cdInterval = setInterval(function () {
        countdown--;
        if (countdown > 0) {
          el.resultText.textContent = el.resultText.textContent.replace(
            /\(Next in \d+s\)/,
            "(Next in " + countdown + "s)",
          );
        } else {
          clearInterval(cdInterval);
          if (timeLeft > 0) nextRound();
        }
      }, 1000);
    }
  }

  function endGame() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    el.game.style.display = "none";
    el.results.style.display = "block";

    // Bring the results panel into view below the sticky chrome —
    // previously there was no scroll here at all, so the results could
    // render off-screen while the viewport stayed at the last round.
    scrollWithOffset(el.results);

    var config = MODE_CONFIG[selectedMode];
    var totalAnswered = roundHistory.length;
    var accuracy =
      totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

    el.resultsTitle.textContent = config.label + " Complete!";
    el.resultsScore.textContent = score;

    el.resultsDetail.innerHTML =
      '<div class="fz-sb-results-stat"><span class="fz-sb-results-stat-label">Correct</span>' +
      '<span class="fz-sb-results-stat-value">' +
      correctCount +
      "/" +
      totalAnswered +
      "</span></div>" +
      '<div class="fz-sb-results-stat"><span class="fz-sb-results-stat-label">Accuracy</span>' +
      '<span class="fz-sb-results-stat-value">' +
      accuracy +
      "%</span></div>" +
      '<div class="fz-sb-results-stat"><span class="fz-sb-results-stat-label">Best Streak</span>' +
      '<span class="fz-sb-results-stat-value">' +
      maxStreak +
      "</span></div>";

    // Breakdown
    var breakdownHTML =
      '<div class="fz-sb-breakdown-title">Round Breakdown</div>';
    breakdownHTML += '<div class="fz-sb-breakdown-list">';
    for (var i = 0; i < roundHistory.length; i++) {
      var r = roundHistory[i];
      var icon = r.correct ? "✅" : "❌";
      breakdownHTML +=
        '<div class="fz-sb-breakdown-row' +
        (r.correct ? "" : " fz-sb-breakdown-row--wrong") +
        '">' +
        '<span class="fz-sb-breakdown-icon">' +
        icon +
        "</span>" +
        '<span class="fz-sb-breakdown-match">' +
        FZ.escapeHtml(r.playerA) +
        " vs " +
        FZ.escapeHtml(r.playerB) +
        "</span>" +
        '<span class="fz-sb-breakdown-cat">' +
        FZ.escapeHtml(r.category) +
        "</span>" +
        '<span class="fz-sb-breakdown-pts">' +
        (r.points > 0 ? "+" + r.points : "0") +
        "</span>" +
        "</div>";
    }
    breakdownHTML += "</div>";
    el.resultsBreakdown.innerHTML = breakdownHTML;

    // Save score
    var result = FZ.recordGameScore("statbattle", score, selectedMode);
    // Comeback King easter egg: got 2+ wrong, then built a 5+ streak
    if (hadComeback) {
      FZ.discoverEasterEgg("comeback_king");
    }

    if (result.isNewHigh) {
      FZ.showToast({
        type: "info",
        title: "New High Score!",
        message: "Stat Battle " + config.label + ": " + score,
      });
    }
    FZ.renderSubNav("Stat Battle", score);
    FZ.checkCardUnlocks();
  }

  function resetToSetup() {
    el.game.style.display = "none";
    el.results.style.display = "none";
    el.setup.style.display = "block";
    FZ.renderSubNav("Stat Battle");
  }

  // ─── INIT ───────────────────────────────────────────────
  function init() {
    cacheElements();

    // Mode selection
    el.modeGrid.addEventListener("click", function (e) {
      var btn = e.target.closest(".fz-sb-mode-btn");
      if (!btn) return;
      el.modeGrid.querySelectorAll(".fz-sb-mode-btn").forEach(function (b) {
        b.classList.remove("selected");
      });
      btn.classList.add("selected");
      selectedMode = btn.dataset.mode;
    });

    // Start button
    el.startBtn.addEventListener("click", function () {
      startGame();
    });

    // Card picks
    el.cardA.addEventListener("click", function () {
      handlePick("a");
    });
    el.cardB.addEventListener("click", function () {
      handlePick("b");
    });

    // Next button — manual advance only (per user's standing instruction)
    el.nextBtn.addEventListener("click", function () {
      var config = MODE_CONFIG[selectedMode];
      if (!config.timed) {
        nextRound();
      }
    });

    // Play again
    el.playAgain.addEventListener("click", function () {
      resetToSetup();
    });

    // Keyboard support — A/B for picking, NO auto-advance on Enter/Space
    document.addEventListener("keydown", function (e) {
      if (el.game.style.display === "none") return;
      if (answered) return; // Don't allow keyboard input after answering
      if (e.key === "a" || e.key === "A" || e.key === "1") handlePick("a");
      if (e.key === "b" || e.key === "B" || e.key === "2") handlePick("b");
    });

    // Load data
    loadData(function () {
      FZ.renderSubNav("Stat Battle");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
