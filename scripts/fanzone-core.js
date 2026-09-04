/* ============================================================
   FANZONE-CORE.JS — Shared JS module for all Fan Zone pages
   Loaded on EVERY fanzone page (hub + games + features)
   ============================================================ */

(function () {
  "use strict";

  // ─── CONSTANTS ──────────────────────────────────────────
  const STORAGE_PREFIX = "fz_";
  // Level scaling: each level requires 10% more XP than the previous.
  // Level 1->2 needs 100 XP, 2->3 needs 110, 3->4 needs 121, etc.
  // This creates a natural difficulty curve without plateauing.
  const XP_BASE = 50; // Base XP for level 1->2 (halved — was 100, leveling felt too slow)
  const XP_RATE = 0.1; // 10% increase per level (midpoint of 5-15%)

  // XP needed to advance from level N to N+1
  function xpForLevelUp(level) {
    return Math.round(XP_BASE * Math.pow(1 + XP_RATE, level - 1));
  }

  // Total XP accumulated at the start of a given level
  function totalXPForLevel(level) {
    if (level <= 1) return 0;
    return Math.round(
      (XP_BASE * (Math.pow(1 + XP_RATE, level - 1) - 1)) / XP_RATE,
    );
  }

  // Calculate current level from total XP (inverse of totalXPForLevel)
  function levelFromXP(totalXP) {
    if (totalXP <= 0) return 1;
    var n =
      Math.floor(
        Math.log((totalXP * XP_RATE) / XP_BASE + 1) / Math.log(1 + XP_RATE),
      ) + 1;
    return Math.max(1, n);
  }

  const LEVEL_TITLES = [
    { min: 1, max: 5, title: "Substitute" },
    { min: 6, max: 10, title: "Starter" },
    { min: 11, max: 20, title: "Regular" },
    { min: 21, max: 35, title: "Key Player" },
    { min: 36, max: 50, title: "Star" },
    { min: 51, max: 75, title: "Legend" },
    { min: 76, max: 999, title: "Icon" },
  ];

  const DEFAULT_PROFILE = {
    display_name: "Guest",
    nation_theme: null,
    anonymous_id: null,
    xp: 0,
    level: 1,
    achievements: [],
    cards: [],
    game_scores: {},
    legend_status: false,
    legend_date: null,
    card_dates: {},
    easter_eggs: [],
    visited_pages: [],
    trivia_stats: { fast_answers: 0, best_game_correct: 0 },
    settings: {
      sound: true,
      animations: true,
      theme: "dark",
    },
  };

  // ─── STORAGE LAYER ──────────────────────────────────────
  const Store = {
    _key(k) {
      return STORAGE_PREFIX + k;
    },

    get(key, defaultValue) {
      try {
        const raw = localStorage.getItem(this._key(key));
        if (raw === null) return defaultValue ?? null;
        return JSON.parse(raw);
      } catch (e) {
        console.warn("[FZ] Store.get failed for", key, e);
        return defaultValue ?? null;
      }
    },

    set(key, value) {
      try {
        localStorage.setItem(this._key(key), JSON.stringify(value));
        return true;
      } catch (e) {
        console.warn("[FZ] Store.set failed for", key, e);
        return false;
      }
    },

    remove(key) {
      try {
        localStorage.removeItem(this._key(key));
      } catch (e) {
        console.warn("[FZ] Store.remove failed for", key, e);
      }
    },

    clearAll() {
      try {
        const keys = Object.keys(localStorage);
        keys.forEach((k) => {
          if (k.startsWith(STORAGE_PREFIX)) localStorage.removeItem(k);
        });
      } catch (e) {
        console.warn("[FZ] Store.clearAll failed", e);
      }
    },
  };

  // ─── PROFILE MANAGEMENT ─────────────────────────────────
  function getProfile() {
    const stored = Store.get("profile", null);
    if (!stored) {
      const fresh = { ...DEFAULT_PROFILE };
      fresh.anonymous_id = generateUUID();
      Store.set("profile", fresh);
      return fresh;
    }
    // Merge with defaults to handle new fields from updates
    const merged = { ...DEFAULT_PROFILE, ...stored };
    // Always recompute level live from stored XP against the current curve.
    // Keeps everyone correct instantly if the XP curve ever changes (e.g.
    // this update, which halved XP_BASE) — no stale/mismatched level.
    merged.level = levelFromXP(merged.xp || 0);
    // Self-heal any corrupted game_scores entries. A historical bug could
    // leave total_xp/high/plays as a garbled string (e.g. numeric fields
    // string-concatenated with a mode name instead of added), which then
    // permanently breaks display since `total_xp + score` string-concats
    // forever once total_xp is non-numeric. Runs on every profile load so
    // it repairs itself the next time any Fan Zone page opens, with no
    // need to replay the affected game.
    merged.game_scores = sanitizeGameScores(merged.game_scores);
    return merged;
  }

  function sanitizeGameScores(scores) {
    const clean = {};
    Object.keys(scores || {}).forEach((key) => {
      const s = scores[key] || {};
      clean[key] = {
        high: Number(s.high) || 0,
        plays: Number(s.plays) || 0,
        total_xp: Number(s.total_xp) || 0,
        last_played: s.last_played || null,
      };
    });
    return clean;
  }

  function saveProfile(profile) {
    Store.set("profile", profile);
  }

  function updateProfile(patch) {
    const profile = getProfile();
    const updated = { ...profile, ...patch };
    // Deep merge for nested objects
    if (patch.settings) {
      updated.settings = { ...profile.settings, ...patch.settings };
    }
    saveProfile(updated);
    return updated;
  }

  // ─── ANONYMOUS ID ────────────────────────────────────────
  function generateUUID() {
    if (crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getAnonymousId() {
    const profile = getProfile();
    if (!profile.anonymous_id) {
      const id = generateUUID();
      updateProfile({ anonymous_id: id });
      return id;
    }
    return profile.anonymous_id;
  }

  // ─── XP & LEVELING ───────────────────────────────────────
  function addXP(amount, reason) {
    if (amount <= 0) return;
    const profile = getProfile();
    const oldLevel = profile.level || 1;
    const newXP = (profile.xp || 0) + amount;
    const newLevel = levelFromXP(newXP);

    updateProfile({ xp: newXP, level: newLevel });

    if (newLevel > oldLevel) {
      showToast({
        type: "xp",
        title: `Level ${newLevel}!`,
        message: getLevelTitle(newLevel),
      });
      fireConfetti();
    }

    showToast({
      type: "xp",
      title: `+${amount} XP`,
      message: reason || "",
    });
  }

  function getLevel() {
    const profile = getProfile();
    return profile.level || 1;
  }

  function getLevelTitle(level) {
    const entry = LEVEL_TITLES.find((t) => level >= t.min && level <= t.max);
    return entry ? entry.title : "Substitute";
  }

  function getLevelProgress() {
    const profile = getProfile();
    const xp = profile.xp || 0;
    const level = profile.level || 1;
    const currentLevelXP = totalXPForLevel(level);
    const nextLevelXP = totalXPForLevel(level + 1);
    const intoLevel = xp - currentLevelXP;
    const needed = nextLevelXP - currentLevelXP;
    const pct = Math.min(100, (intoLevel / needed) * 100);
    return { current_xp: intoLevel, next_level_xp: needed, pct, total_xp: xp };
  }

  // ─── ACHIEVEMENTS ────────────────────────────────────────
  function unlockAchievement(id) {
    const profile = getProfile();
    if (profile.achievements.includes(id)) return false;

    profile.achievements.push(id);
    saveProfile(profile);

    var achDef = null;
    if (_achievementsCache && _achievementsCache.length > 0) {
      for (var i = 0; i < _achievementsCache.length; i++) {
        if (_achievementsCache[i].id === id) {
          achDef = _achievementsCache[i];
          break;
        }
      }
    }
    showToast({
      type: "achievement",
      title: "Achievement Unlocked!",
      message: achDef ? achDef.title : id.replace(/_/g, " "),
    });

    addXP(
      achDef && achDef.xp_reward ? achDef.xp_reward : 50,
      `Achievement: ${achDef ? achDef.title : id}`,
    );
    return true;
  }

  function getAchievements() {
    const profile = getProfile();
    return profile.achievements || [];
  }

  function hasAchievement(id) {
    return getAchievements().includes(id);
  }

  // ─── DATE HELPER ──────────────────────────────────────────
  function todayStr() {
    return new Date().toISOString().split("T")[0];
  }

  // ─── GAME SCORES ─────────────────────────────────────────
  function recordGameScore(game, score, mode) {
    const profile = getProfile();
    const key = game + (mode ? "_" + mode : "");
    const scores = profile.game_scores || {};
    const rawPrev = scores[key] || { high: 0, plays: 0, total_xp: 0 };
    // Defensive coercion: getProfile() already sanitizes on load, but
    // guard here too so a bad numeric `score` argument can never
    // re-corrupt total_xp via string concatenation.
    const prev = {
      high: Number(rawPrev.high) || 0,
      plays: Number(rawPrev.plays) || 0,
      total_xp: Number(rawPrev.total_xp) || 0,
    };
    const safeScore = Number(score) || 0;

    const isNewHigh = safeScore > prev.high;
    const updated = {
      high: Math.max(prev.high, safeScore),
      plays: prev.plays + 1,
      total_xp: prev.total_xp + safeScore,
      last_played: todayStr(),
    };

    scores[key] = updated;
    updateProfile({ game_scores: scores });

    // Loyalist easter egg: play the same game twice in a row
    var lastGame = localStorage.getItem("fz_last_played_game");
    if (lastGame === game) {
      discoverEasterEgg("persistent");
    }
    localStorage.setItem("fz_last_played_game", game);

    // Night Owl easter egg: finish a game between midnight and 2 AM
    var hour = new Date().getHours();
    if (hour >= 0 && hour < 2) {
      discoverEasterEgg("night_owl");
    }

    if (isNewHigh && prev.plays > 0) {
      showToast({
        type: "info",
        title: "New High Score!",
        message: `${game}: ${safeScore}`,
      });
    }

    return { isNewHigh, ...updated };
  }

  function getGameScore(game, mode) {
    const profile = getProfile();
    const key = game + (mode ? "_" + mode : "");
    return (profile.game_scores || {})[key] || null;
  }

  function getAllGameScores() {
    const profile = getProfile();
    return profile.game_scores || {};
  }

  function getTotalGamesPlayed() {
    const scores = getAllGameScores();
    return Object.values(scores).reduce((sum, s) => sum + (s.plays || 0), 0);
  }

  function getTotalHighScore() {
    const scores = getAllGameScores();
    return Object.values(scores).reduce((sum, s) => sum + (s.high || 0), 0);
  }

  function getGameDiversity() {
    // Count distinct GAMES (not game+mode score keys), so playing
    // Trivia in 3 modes still counts as 1 game tried.
    var scores = getAllGameScores();
    var games = {};
    Object.keys(scores).forEach(function (k) {
      var base = k.split("_")[0];
      if ((scores[k].plays || 0) > 0) games[base] = true;
    });
    return Object.keys(games).length;
  }

  // JSON "game" fields vs the keys scores are actually stored under
  var GAME_KEY_ALIASES = { guesscore: "guessscore", personality: "quiz" };
  function normalizeGameKey(game) {
    return GAME_KEY_ALIASES[game] || game;
  }

  // Fewest plays across the 6 scored games (for the Hall of Fame achievement)
  var SCORED_GAMES = [
    "trivia",
    "whoami",
    "statbattle",
    "guessscore",
    "simulator",
    "quiz",
  ];
  function getMinGamePlays() {
    var min = Infinity;
    SCORED_GAMES.forEach(function (g) {
      var plays = getGameTotalPlays(g);
      if (plays < min) min = plays;
    });
    return min === Infinity ? 0 : min;
  }

  // ─── AGGREGATE GAME HELPERS ─────────────────────────────
  // These check across ALL modes of a game, not just one key.
  // Fixes: score rules checking 'trivia' when scores are stored as 'trivia_classic'

  function getGameHighScore(game) {
    var scores = getAllGameScores();
    var max = 0;
    Object.keys(scores).forEach(function (key) {
      if (key === game || key.indexOf(game + "_") === 0) {
        var high = scores[key].high || 0;
        if (high > max) max = high;
      }
    });
    return max;
  }

  function getGameTotalPlays(game) {
    var scores = getAllGameScores();
    var total = 0;
    Object.keys(scores).forEach(function (key) {
      if (key === game || key.indexOf(game + "_") === 0) {
        total += scores[key].plays || 0;
      }
    });
    return total;
  }

  // ─── PLAYER CARDS ────────────────────────────────────────
  function addCard(cardId, card) {
    var profile = getProfile();
    if (profile.cards.includes(cardId)) return false;
    profile.cards.push(cardId);
    // Track unlock date for the card modal
    if (!profile.card_dates) profile.card_dates = {};
    profile.card_dates[cardId] = todayStr();
    saveProfile(profile);
    // Prefer human-readable card info over the raw ID
    var message = cardId;
    if (card) {
      if (card.flavor_text) {
        message = '"' + card.flavor_text + '" (' + card.rarity + ")";
      } else {
        message = (card.rarity || "card") + " #" + (card.card_number || "");
      }
    }
    showToast({
      type: "card",
      title: "New Card Unlocked!",
      message: message,
    });
    return true;
  }

  function getCardDate(cardId) {
    var profile = getProfile();
    return (profile.card_dates || {})[cardId] || null;
  }

  function cleanCardsArray() {
    // Remove old invalid entries (objects pushed by the personality quiz before the fix)
    var profile = getProfile();
    var cleaned = (profile.cards || []).filter(function (c) {
      return typeof c === "string" && c.indexOf("card_") === 0;
    });
    if (cleaned.length !== (profile.cards || []).length) {
      profile.cards = cleaned;
      saveProfile(profile);
    }
    return cleaned;
  }

  function getCards() {
    var profile = getProfile();
    return profile.cards || [];
  }

  function hasCard(cardId) {
    return getCards().includes(cardId);
  }

  function getCardCount() {
    // Count only valid card IDs (strings starting with 'card_')
    return getCards().filter(function (c) {
      return typeof c === "string" && c.startsWith("card_");
    }).length;
  }

  // ─── CARD UNLOCK ENGINE ─────────────────────────────────
  // Fetches fanzone_cards.json, evaluates unlock_rule for each
  // uncollected card, and unlocks any that are met.
  // Returns the number of newly unlocked cards.
  var _cardsCache = null;
  var _cardsFetching = false;

  function _loadCardsData() {
    if (_cardsCache) return Promise.resolve(_cardsCache);
    if (_cardsFetching)
      return new Promise(function (resolve) {
        // Wait for the in-flight fetch
        var interval = setInterval(function () {
          if (_cardsCache) {
            clearInterval(interval);
            resolve(_cardsCache);
          }
        }, 50);
      });

    _cardsFetching = true;
    var basePath = "";
    // Detect if we're in a subdirectory (fanzone/ pages)
    if (window.location.pathname.includes("/fanzone/")) {
      basePath = "../";
    }

    return fetch(basePath + "data/fanzone_cards.json")
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        _cardsCache = data;
        _cardsFetching = false;
        return data;
      })
      .catch(function (err) {
        console.error("[FZ] Failed to load cards data:", err);
        _cardsFetching = false;
        return null;
      });
  }

  function _evaluateRule(rule, profile) {
    if (!rule || !rule.type) return false;

    switch (rule.type) {
      case "total_plays":
        return getTotalGamesPlayed() >= rule.threshold;

      case "game_plays":
        // Use getGameTotalPlays to sum across ALL modes
        // Fixes: getGameScore('whoami') returned null when plays were stored as 'whoami_classic'
        return getGameTotalPlays(rule.game) >= rule.threshold;

      case "score":
        // Use getGameHighScore to check across ALL modes
        // Fixes: getGameScore('trivia') returned null when score was stored as 'trivia_classic'
        return getGameHighScore(rule.game) >= rule.threshold;

      case "level":
        return getLevel() >= rule.threshold;

      case "game_diversity":
        return getGameDiversity() >= rule.threshold;

      case "card_count":
        return getCardCount() >= rule.threshold;

      case "card_count_rarity":
        // Count cards of a specific rarity
        if (!_cardsCache) return false;
        var count = 0;
        var collected = getCards();
        _cardsCache.cards.forEach(function (c) {
          if (c.rarity === rule.rarity && collected.includes(c.id)) count++;
        });
        return count >= rule.threshold;

      case "achievement_count":
        return getLiveAchievementCount() >= rule.threshold;

      case "xp":
        return (profile.xp || 0) >= rule.threshold;

      default:
        return false;
    }
  }

  function checkCardUnlocks() {
    return _loadCardsData().then(function (data) {
      if (!data || !data.cards) return 0;

      var profile = getProfile();
      var collected = getCards();
      var newlyUnlocked = 0;

      data.cards.forEach(function (card) {
        // Skip already collected
        if (collected.includes(card.id)) return;

        // Evaluate the unlock rule
        var rule = card.unlock_rule;
        if (!rule) return;

        if (_evaluateRule(rule, profile)) {
          var result = addCard(card.id, card);
          if (result) newlyUnlocked++;
        }
      });

      // Check for collection completion
      if (newlyUnlocked > 0) {
        _checkCollectionComplete(data);
      }

      return newlyUnlocked;
    });
  }

  // ─── LEGEND STATUS (all cards collected) ───────────────
  function _checkCollectionComplete(data) {
    var profile = getProfile();
    if (profile.legend_status) return; // Already a legend

    var collected = getCards();
    var validCollected = collected.filter(function (c) {
      return typeof c === "string" && c.startsWith("card_");
    });

    if (data.total_cards && validCollected.length >= data.total_cards) {
      // AWARD LEGEND STATUS
      updateProfile({
        legend_status: true,
        legend_date: todayStr(),
      });
      unlockAchievement("cards_legend");
      fireConfetti();
      fireConfetti();
      fireConfetti();
      showToast({
        type: "achievement",
        title: "PITCH26 LEGEND!",
        message: "You collected ALL " + data.total_cards + " cards!",
      });
    }
  }

  function isLegend() {
    var profile = getProfile();
    return !!profile.legend_status;
  }

  function getLegendDate() {
    var profile = getProfile();
    return profile.legend_date || null;
  }

  // ─── DAILY CHALLENGE ─────────────────────────────────────
  function getDailyChallenge() {
    const today = todayStr();
    const dc = Store.get("daily_challenge", null);
    if (!dc || dc.date !== today) {
      const games = [
        "trivia",
        "simulator",
        "whoami",
        "statbattle",
        "guessscore",
        "quiz",
      ];
      const game = games[Math.floor(Math.random() * games.length)];
      const target = 500 + Math.floor(Math.random() * 500);
      const newDC = { date: today, game, target, completed: false, score: 0 };
      Store.set("daily_challenge", newDC);
      return newDC;
    }
    return dc;
  }

  function completeDailyChallenge(gameOrScore, maybeScore) {
    // Handle both calling conventions:
    //   completeDailyChallenge(score)  — original signature
    //   completeDailyChallenge('whoami', totalScore)  — how games actually call it
    // Fixes: score was being set to 'whoami' (a string) instead of the actual numeric score
    var game = typeof gameOrScore === "string" ? gameOrScore : null;
    var score = typeof gameOrScore === "number" ? gameOrScore : maybeScore || 0;

    var dc = getDailyChallenge();
    if (dc.completed) return false;
    dc.completed = true;
    if (game) dc.game = game;
    dc.score = score;
    Store.set("daily_challenge", dc);
    addXP(200, "Daily Challenge Complete!");

    return true;
  }

  // ─── TOAST SYSTEM ───────────────────────────────────────
  let toastContainer = null;

  function ensureToastContainer() {
    if (toastContainer && document.body.contains(toastContainer))
      return toastContainer;
    toastContainer = document.createElement("div");
    toastContainer.className = "fz-toast-container";
    document.body.appendChild(toastContainer);
    return toastContainer;
  }

  function showToast(opts) {
    const { type = "info", title = "", message = "" } = opts;
    const container = ensureToastContainer();
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `fz-toast fz-toast--${type}`;

    const iconMap = {
      xp: "\u2B50",
      achievement: "\uD83C\uDFC6",
      info: "\u2139\uFE0F",
      error: "\u26A0\uFE0F",
      card: "\uD83D\uDCD2",
    };

    toast.innerHTML = `
      <div class="fz-toast-icon">${iconMap[type] || "\u2139\uFE0F"}</div>
      <div class="fz-toast-text">
        <strong>${escapeHtml(title)}</strong>
        ${message ? `<span>${escapeHtml(message)}</span>` : ""}
      </div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("removing");
      setTimeout(() => toast.remove(), 300);
    }, 3500);

    while (container.children.length > 6) {
      container.firstChild.remove();
    }
  }

  // ─── CONFETTI ────────────────────────────────────────────
  function fireConfetti() {
    const profile = getProfile();
    if (profile.settings && profile.settings.animations === false) return;

    const colors = [
      "#f2b705",
      "#ef4360",
      "#2bcf9c",
      "#4cc9f0",
      "#a855f7",
      "#fb923c",
      "#fbbf24",
    ];
    for (let i = 0; i < 30; i++) {
      const piece = document.createElement("div");
      piece.style.cssText = `
        position: fixed;
        top: 0;
        left: ${Math.random() * 100}vw;
        width: 8px;
        height: 8px;
        background: ${colors[Math.floor(Math.random() * colors.length)]};
        pointer-events: none;
        z-index: 10000;
        animation: fz-confetti ${1 + Math.random()}s ease-out forwards;
        animation-delay: ${Math.random() * 0.5}s;
      `;
      document.body.appendChild(piece);
      setTimeout(() => piece.remove(), 2500);
    }
  }

  // ─── MODAL HELPER ────────────────────────────────────────
  function showModal(content) {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "fz-modal-overlay";

      const modal = document.createElement("div");
      modal.className = "fz-modal";

      const closeBtn = document.createElement("button");
      closeBtn.className = "fz-modal-close";
      closeBtn.innerHTML = "&times;";
      closeBtn.setAttribute("aria-label", "Close");

      modal.appendChild(closeBtn);
      if (typeof content === "string") {
        modal.innerHTML += content;
      } else if (content instanceof HTMLElement) {
        modal.appendChild(content);
      }

      overlay.appendChild(modal);
      document.body.appendChild(overlay);

      function close(result) {
        overlay.remove();
        resolve(result);
      }

      closeBtn.addEventListener("click", () => close(null));
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) close(null);
      });
      document.addEventListener("keydown", function escHandler(e) {
        if (e.key === "Escape") {
          document.removeEventListener("keydown", escHandler);
          close(null);
        }
      });
    });
  }

  // ─── EASTER EGG SYSTEM ──────────────────────────────────
  // 15 hidden easter eggs discoverable across the Fan Zone.
  // Stored in profile.easter_eggs as an array of egg IDs.
  // Each discovery fires a toast + unlocks the corresponding
  // achievement via unlockAchievement.

  var EASTER_EGGS = {
    night_owl: {
      achievement: "ach_018",
      title: "Night Owl",
      hint: "Something happens when you play very late at night...",
    },
    konami: {
      achievement: null, // counts toward Secret Scout (ach_035) like the other eggs
      title: "The Konami Code",
      hint: "The classic gamer code — arrows on a keyboard, swipes + two taps on a touch screen...",
    },
    triple_tap: {
      achievement: null, // contributes to Secret Scout (ach_035)
      title: "So Curious",
      hint: "One egg on the Easter Eggs page is worth tapping three times...",
    },
    triple_seven: {
      achievement: null,
      title: "Curious Mind",
      hint: "Sometimes a little help is all you need. Try asking for a hint...",
    },
    speed_demon: {
      achievement: null,
      title: "Speed Demon",
      hint: "Answer a trivia question in under 2 seconds...",
    },
    comeback_king: {
      achievement: null,
      title: "Comeback King",
      hint: "Get 2 wrong, then build a 5+ correct streak in Stat Battle...",
    },
    perfectionist: {
      achievement: null,
      title: "Perfectionist",
      hint: "Every puzzle right, every clue at your disposal...",
    },
    globetrotter: {
      achievement: null,
      title: "Globetrotter",
      hint: "Visit every single Fan Zone game page...",
    },
    chain_master: {
      achievement: null,
      title: "Mode Master",
      hint: "Every way of playing one prediction game. All of them...",
    },
    card_fever: {
      achievement: null,
      title: "Card Browser",
      hint: "Take a good look at ten different players. One sitting...",
    },
    quiz_master: {
      achievement: null,
      title: "Campeones",
      hint: "The quiz matches you with a player. The new world champions are in there...",
    },
    simulator_god: {
      achievement: null,
      title: "Simulator God",
      hint: "Score 5+ goals in a single Match Simulator game...",
    },
    early_bird: {
      achievement: null,
      title: "Early Bird",
      hint: "Play a game between 5 AM and 7 AM...",
    },
    weekend_warrior: {
      achievement: null,
      title: "Weekend Warrior",
      hint: "Play on a Saturday or Sunday...",
    },
    persistent: {
      achievement: null,
      title: "Loyalist",
      hint: "Go back to the same game right after finishing it...",
    },
  };

  function getEasterEggs() {
    var profile = getProfile();
    return profile.easter_eggs || [];
  }

  function discoverEasterEgg(eggId) {
    if (!EASTER_EGGS[eggId]) return false;
    var profile = getProfile();
    var eggs = profile.easter_eggs || [];
    if (eggs.indexOf(eggId) !== -1) return false;

    eggs.push(eggId);
    profile.easter_eggs = eggs;
    saveProfile(profile);

    var egg = EASTER_EGGS[eggId];
    showToast({
      type: "achievement",
      title: "Easter Egg Found!",
      message: egg.title,
    });

    // Unlock linked achievement if any
    if (egg.achievement) {
      unlockAchievement(egg.achievement);
    }

    // Check Secret Scout (10 eggs) and Golden Boot Secrets (all eggs)
    var count = eggs.length;
    if (count >= 10) {
      unlockAchievement("ach_035");
    }
    if (count >= Object.keys(EASTER_EGGS).length) {
      unlockAchievement("ach_045");
    }

    return true;
  }

  // Konami code listener: ↑↑↓↓←→←→ B A
  // Keyboard (desktop) AND swipe/tap gestures (mobile — no keyboard needed).
  function initKonamiCode() {
    var konamiSeq = [
      "ArrowUp",
      "ArrowUp",
      "ArrowDown",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ArrowLeft",
      "ArrowRight",
      "b",
      "a",
    ];
    var konamiPos = 0;

    // token: an arrow direction, a single key char, or 'tap'
    function advanceKonami(token) {
      var expected = konamiSeq[konamiPos];
      // Compare case-insensitively: keyboard events arrive as e.g. 'ArrowUp'
      // or 'b'/'B', touch gestures as 'ArrowUp'/'tap'
      var tokenLc = String(token).toLowerCase();
      var matches;
      if (expected === "b" || expected === "a") {
        matches = token === "tap" || tokenLc === expected;
      } else {
        matches = tokenLc === expected.toLowerCase();
      }
      if (matches) {
        konamiPos++;
        if (konamiPos === konamiSeq.length) {
          discoverEasterEgg("konami");
          konamiPos = 0;
        }
      } else {
        // A wrong move restarts — unless it's the start of a fresh sequence
        konamiPos = token === konamiSeq[0] ? 1 : 0;
      }
    }

    document.addEventListener("keydown", function (e) {
      var key = e.key;
      if (key === undefined) return;
      if (key.indexOf("Arrow") === 0 || key.length === 1) {
        advanceKonami(key.toLowerCase());
      } else {
        konamiPos = 0;
      }
    });

    // Mobile equivalent: swipe ↑ ↑ ↓ ↓ ← → ← → then tap anywhere twice (B, A).
    // Passive listeners — normal scrolling and taps are never blocked.
    if (typeof document.addEventListener !== "function") return;
    var touchStart = null;

    document.addEventListener(
      "touchstart",
      function (e) {
        if (e.touches.length === 1) {
          var t = e.touches[0];
          touchStart = { x: t.clientX, y: t.clientY };
        } else {
          // Pinch / multi-touch cancels the sequence
          touchStart = null;
          konamiPos = 0;
        }
      },
      { passive: true },
    );

    document.addEventListener(
      "touchend",
      function (e) {
        if (!touchStart) return;
        var t = e.changedTouches[0];
        var dx = t.clientX - touchStart.x;
        var dy = t.clientY - touchStart.y;
        touchStart = null;

        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 24) {
          advanceKonami("tap"); // a tap stands in for B / A
          return;
        }
        if (Math.abs(dx) > Math.abs(dy)) {
          advanceKonami(dx > 0 ? "ArrowRight" : "ArrowLeft");
        } else {
          advanceKonami(dy > 0 ? "ArrowDown" : "ArrowUp");
        }
      },
      { passive: true },
    );
  }

  // Early Bird check — playing between 5-7 AM
  function checkEarlyBird() {
    var hour = new Date().getHours();
    if (hour >= 5 && hour < 7) {
      discoverEasterEgg("early_bird");
    }
  }

  // Weekend Warrior check — playing on Saturday or Sunday
  function checkWeekendWarrior() {
    var day = new Date().getDay();
    if (day === 0 || day === 6) {
      discoverEasterEgg("weekend_warrior");
    }
  }

  // Globetrotter — track which Fan Zone pages have been visited
  function checkGlobetrotter() {
    var profile = getProfile();
    var visited = profile.visited_pages || [];
    var current = window.location.pathname
      .split("/")
      .pop()
      .replace(".html", "");
    if (visited.indexOf(current) === -1) {
      visited.push(current);
      profile.visited_pages = visited;
      saveProfile(profile);
    }
    // All game pages: trivia, simulator, whoami, statbattle, guess-score, quiz, player-cards
    var allGames = [
      "trivia",
      "simulator",
      "whoami",
      "statbattle",
      "guess-score",
      "quiz",
      "player-cards",
    ];
    var allVisited = allGames.every(function (g) {
      return visited.indexOf(g) !== -1;
    });
    if (allVisited) {
      discoverEasterEgg("globetrotter");
    }
  }

  // Initialize easter egg listeners on every page load
  function initEasterEggs() {
    warmAchievementsCache();
    initKonamiCode();
    checkGlobetrotter();
    // Night Owl and Early Bird are checked in recordGameScore / page init
    checkEarlyBird();
    checkWeekendWarrior();
  }

  // Auto-init on DOMContentLoaded
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initEasterEggs);
  } else {
    initEasterEggs();
  }

  // ─── BACKEND API (optional, gracefully degrades) ────────
  const BACKEND_BASE = null;

  async function apiCall(functionName, payload) {
    if (!BACKEND_BASE) {
      console.info(
        "[FZ] Backend not configured, using local fallback for",
        functionName,
      );
      return null;
    }
    try {
      const resp = await fetch(`${BACKEND_BASE}/${functionName}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload || {}),
      });
      return await resp.json();
    } catch (e) {
      console.error("[FZ] API call failed:", e);
      return null;
    }
  }

  // ─── DATA LOADER ────────────────────────────────────────
  async function loadData(filename) {
    try {
      var base = window.location.pathname.includes("/fanzone/") ? "../" : "";
      const resp = await fetch(base + "data/" + filename);
      return await resp.json();
    } catch (e) {
      console.error("[FZ] Failed to load", filename, e);
      return null;
    }
  }

  // ─── HELPERS ────────────────────────────────────────────
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  function formatNumber(n) {
    n = Number(n) || 0;
    return n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n);
  }

  // ─── NATION COLORS ──────────────────────────────────────
  const NATION_COLORS = {
    Argentina: "#75AADB",
    Brazil: "#FEDF00",
    France: "#0055A4",
    Spain: "#AA151B",
    England: "#CE1124",
    Germany: "#FFCC00",
    Portugal: "#006600",
    Netherlands: "#FF6600",
    Belgium: "#FDDA24",
    Croatia: "#FF0000",
    Morocco: "#C1272D",
    Mexico: "#006847",
    Japan: "#0033A0",
    "United States": "#BF0A30",
    Uruguay: "#5B8DB8",
    Colombia: "#FCD116",
    Senegal: "#00853F",
    Iran: "#239F40",
    Tunisia: "#E70013",
    Australia: "#012169",
    "Saudi Arabia": "#006C35",
    Qatar: "#8A1538",
    Ecuador: "#FFD700",
    Switzerland: "#DA291C",
    Serbia: "#0C4076",
    Poland: "#DC143C",
    "South Korea": "#003478",
    Ghana: "#FCD116",
    Cameroon: "#007A5E",
    Canada: "#FF0000",
    "Costa Rica": "#002B7F",
    Wales: "#D30731",
    Egypt: "#C8102E",
    Algeria: "#006233",
    Norway: "#EF2B2D",
    Sweden: "#006AA7",
    Scotland: "#0065BF",
    Turkey: "#E30A17",
    Czechia: "#11457E",
    Austria: "#ED2939",
    Hungary: "#CD2A3E",
    Romania: "#002B7F",
    "Ivory Coast": "#FF8200",
    Nigeria: "#008751",
    Peru: "#D91023",
    Chile: "#0039A6",
    Paraguay: "#D52B1E",
    "New Zealand": "#000000",
    Haiti: "#0033A0",
    Panama: "#005EB8",
    "Bosnia-Herzegovina": "#0000FF",
    Iceland: "#0048E0",
    Italy: "#0066CC",
    Russia: "#0033A0",
    "China PR": "#DE2910",
    India: "#FF9933",
    Curaçao: "#002B7F",
    Uzbekistan: "#0099D5",
    "Congo DR": "#007FFF",
    Jordan: "#000000",
    "South Africa": "#007A4D",
    Iraq: "#CE1126",
    "Cape Verde Islands": "#0033A0",
  };

  // ─── NATION COLOR PAIRS (primary + secondary from flags) ──
  const NATION_COLOR_PAIRS = {
    Argentina: ["#75AADB", "#FFFFFF"],
    Brazil: ["#FEDF00", "#009C3B"],
    France: ["#0055A4", "#EF4120"],
    Spain: ["#AA151B", "#F1BF00"],
    England: ["#CE1124", "#FFFFFF"],
    Germany: ["#FFCC00", "#000000"],
    Portugal: ["#006600", "#FF0000"],
    Netherlands: ["#FF6600", "#FFFFFF"],
    Belgium: ["#FDDA24", "#EF3340"],
    Croatia: ["#FF0000", "#FFFFFF"],
    Morocco: ["#C1272D", "#006233"],
    Mexico: ["#006847", "#CE1126"],
    Japan: ["#0033A0", "#BC002D"],
    "United States": ["#BF0A30", "#002868"],
    Uruguay: ["#5B8DB8", "#FFFFFF"],
    Colombia: ["#FCD116", "#003893"],
    Senegal: ["#00853F", "#FCD116"],
    Iran: ["#239F40", "#DA0000"],
    Tunisia: ["#E70013", "#FFFFFF"],
    Australia: ["#012169", "#E4002B"],
    "Saudi Arabia": ["#006C35", "#FFFFFF"],
    Qatar: ["#8A1538", "#FFFFFF"],
    Ecuador: ["#FFD700", "#0033A0"],
    Switzerland: ["#DA291C", "#FFFFFF"],
    Serbia: ["#0C4076", "#C6363C"],
    Poland: ["#DC143C", "#FFFFFF"],
    "South Korea": ["#003478", "#CD2E3D"],
    Ghana: ["#FCD116", "#006B3F"],
    Cameroon: ["#007A5E", "#CE1126"],
    Canada: ["#FF0000", "#FFFFFF"],
    "Costa Rica": ["#002B7F", "#CE1126"],
    Wales: ["#D30731", "#00B140"],
    Egypt: ["#C8102E", "#FFFFFF"],
    Algeria: ["#006233", "#FFFFFF"],
    Norway: ["#EF2B2D", "#002868"],
    Sweden: ["#006AA7", "#FECC02"],
    Scotland: ["#0065BF", "#FFFFFF"],
    Turkey: ["#E30A17", "#FFFFFF"],
    Czechia: ["#11457E", "#D7141A"],
    Austria: ["#ED2939", "#FFFFFF"],
    Hungary: ["#CD2A3E", "#FFFFFF"],
    Romania: ["#002B7F", "#FCD116"],
    "Ivory Coast": ["#FF8200", "#009A44"],
    Nigeria: ["#008751", "#FFFFFF"],
    Peru: ["#D91023", "#FFFFFF"],
    Chile: ["#0039A6", "#FFFFFF"],
    Paraguay: ["#D52B1E", "#0038A8"],
    "New Zealand": ["#000000", "#FFFFFF"],
    Haiti: ["#0033A0", "#ED0000"],
    Panama: ["#005EB8", "#D21034"],
    "Bosnia-Herzegovina": ["#0000FF", "#FFFFFF"],
    Iceland: ["#0048E0", "#FF0000"],
    Italy: ["#0066CC", "#FFFFFF"],
    Russia: ["#0033A0", "#DA291C"],
    "China PR": ["#DE2910", "#FFDE00"],
    India: ["#FF9933", "#138808"],
    Curaçao: ["#002B7F", "#FFB300"],
    Uzbekistan: ["#0099D5", "#FFFFFF"],
    "Congo DR": ["#007FFF", "#CE1021"],
    Jordan: ["#000000", "#FFFFFF"],
    "South Africa": ["#007A4D", "#000000"],
    Iraq: ["#CE1126", "#000000"],
    "Cape Verde Islands": ["#0033A0", "#FFFFFF"],
  };

  function applyTheme(theme) {
    document.body.classList.remove("fz-theme-dark", "fz-theme-light");
    document.body.classList.add("fz-theme-" + (theme || "dark"));
  }

  function applyAnimations(enabled) {
    document.body.classList.toggle("fz-no-anim", !enabled);
  }

  // -------------------------------------------------------
  // Accurate achievement stats (unlocked/total) shared across
  // pages. Mirrors the evaluation logic in fanzone-achievements.js
  // so the hub badge and the Trophy Room page always agree, and
  // the total always reflects the live achievements dataset
  // (currently 57) instead of a stale hardcoded number.
  // -------------------------------------------------------
  var ACHIEVEMENT_LEGACY_MAP = {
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

  function evaluateAchievementCondition(ach) {
    if (!ach.condition) return false;
    var cond = ach.condition;
    var profile = getProfile();

    switch (cond.type) {
      case "games_played":
        if (ach.game === "global") return getTotalGamesPlayed() >= cond.target;
        return getGameTotalPlays(normalizeGameKey(ach.game)) >= cond.target;

      case "specific":
        if (ach.game === "global") {
          // ach_049/ach_050 use explicit stats — diversity alone maxes at 6
          if (cond.stat === "total_games")
            return getTotalGamesPlayed() >= cond.target;
          if (cond.stat === "min_game_plays")
            return getMinGamePlays() >= cond.target;
          return getGameDiversity() >= cond.target;
        }
        if (ach.game === "whoami")
          return getGameTotalPlays("whoami") >= cond.target;
        if (ach.game === "statbattle") {
          var sb = profile.game_scores || {};
          var wins = 0;
          Object.keys(sb).forEach(function (k) {
            if (k.indexOf("statbattle") === 0) wins += sb[k].wins || 0;
          });
          if (wins === 0) return getGameTotalPlays("statbattle") >= cond.target;
          return wins >= cond.target;
        }
        if (ach.game === "guesscore") {
          var gs = profile.game_scores || {};
          var perfect = 0;
          Object.keys(gs).forEach(function (k) {
            if (k.indexOf("guessscore") === 0) perfect += gs[k].perfects || 0;
          });
          if (perfect === 0)
            return getGameTotalPlays("guessscore") >= cond.target;
          return perfect >= cond.target;
        }
        if (ach.game === "simulator")
          return getGameTotalPlays("simulator") >= cond.target;
        if (ach.game === "personality")
          return getGameTotalPlays("quiz") >= cond.target;
        if (ach.game === "trivia") {
          var tstats = profile.trivia_stats || {};
          if (cond.stat === "fast_answers")
            return (tstats.fast_answers || 0) >= cond.target;
          if (cond.stat === "best_game_correct")
            return (tstats.best_game_correct || 0) >= cond.target;
          return getGameTotalPlays("trivia") >= cond.target;
        }
        return false;

      case "game_score":
        return getGameHighScore(normalizeGameKey(ach.game)) >= cond.target;

      case "collection":
        return getCardCount() >= cond.target;

      case "easter_egg":
        // Same live evaluation as the achievements page
        var eggsFound = getProfile().easter_eggs || [];
        if (ach.id === "ach_018") return eggsFound.indexOf("night_owl") !== -1;
        if (ach.id === "ach_035") return eggsFound.length >= 10;
        if (ach.id === "ach_045") return eggsFound.length >= 15;
        return false;

      case "all_achievements":
        return checkAllAchievementsUnlocked();

      default:
        return false;
    }
  }

  function isAchievementUnlockedCore(ach, unlockedIds) {
    if (unlockedIds.indexOf(ach.id) !== -1) return true;
    var legacyId = ACHIEVEMENT_LEGACY_MAP[ach.id];
    if (legacyId && unlockedIds.indexOf(legacyId) !== -1) return true;
    return evaluateAchievementCondition(ach);
  }

  var _achievementsCache = null;
  function checkAllAchievementsUnlocked() {
    if (!_achievementsCache || _achievementsCache.length === 0) return false;
    var unlockedIds = getAchievements();
    var nonPlatinum = _achievementsCache.filter(function (a) {
      return a.tier !== "platinum";
    });
    return nonPlatinum.every(function (a) {
      return isAchievementUnlockedCore(a, unlockedIds);
    });
  }

  function warmAchievementsCache() {
    if (_achievementsCache && _achievementsCache.length > 0) {
      return Promise.resolve(_achievementsCache);
    }
    return loadData("fanzone_achievements.json").then(function (data) {
      _achievementsCache = (data && data.achievements) || [];
      return _achievementsCache;
    });
  }

  // Live achievement count: stored IDs + rule-evaluated achievements,
  // identical to how the achievements page counts them.
  function getLiveAchievementCount() {
    var unlockedIds = getAchievements();
    if (!_achievementsCache || _achievementsCache.length === 0) {
      return unlockedIds.length;
    }
    var count = 0;
    _achievementsCache.forEach(function (a) {
      if (isAchievementUnlockedCore(a, unlockedIds)) count++;
    });
    return count;
  }

  async function getAchievementStats() {
    try {
      var data = await loadData("fanzone_achievements.json");
      if (!data || !data.achievements) {
        return { unlocked: 0, total: 0 };
      }
      _achievementsCache = data.achievements;
      var unlockedIds = getAchievements();
      var unlocked = 0;
      data.achievements.forEach(function (ach) {
        if (isAchievementUnlockedCore(ach, unlockedIds)) unlocked++;
      });
      return { unlocked: unlocked, total: data.achievements.length };
    } catch (e) {
      console.error("[FZ] Failed to compute achievement stats", e);
      return { unlocked: 0, total: 0 };
    }
  }

  function getAchievementProgress() {
    var all = [
      "first_game",
      "trivia_master",
      "simulator_pro",
      "wai_perfect_classic",
      "wai_perfect_expert",
      "wai_first_try",
      "wai_high_scorer",
      "sb_streak_5",
      "sb_streak_10",
      "sb_first_win",
      "gts_perfect",
      "gts_exact_score",
      "gts_high_scorer",
      "pq_completed",
      "level_10",
      "level_25",
      "level_50",
      "cards_starter",
      "cards_halfway",
      "cards_collector",
      "cards_legend",
      "all_games",
      "perfect_day",
    ];
    var unlocked = getAchievements();
    return { unlocked: unlocked.length, total: all.length, ids: all };
  }

  // ─── SUB-NAV RENDERING ──────────────────────────────────
  function renderSubNav(gameId) {
    var subnav = document.querySelector(".fz-subnav");
    if (!subnav) return;

    var scoreEl = subnav.querySelector(".fz-subnav-score");
    if (scoreEl) {
      var score = getGameScore(gameId);
      if (score && score.high) {
        scoreEl.textContent = "Best: " + score.high;
      } else {
        scoreEl.textContent = "";
      }
    }

    var levelEl = subnav.querySelector(".fz-subnav-level");
    if (levelEl) {
      var level = getLevel();
      var title = getLevelTitle(level);
      var numEl = levelEl.querySelector(".lvl-num");
      var titleEl = levelEl.querySelector(".lvl-title");
      if (numEl) numEl.textContent = level;
      if (titleEl) titleEl.textContent = title;
    }
  }

  function navigateTo(path) {
    window.location.href = path;
  }

  function getBreadcrumb() {
    const path = window.location.pathname;
    const crumbs = [{ label: "Fan Zone", url: "../fanzone.html" }];
    const filename = path.split("/").pop().replace(".html", "");
    const gameNames = {
      trivia: "Trivia Challenge",
      simulator: "Match Simulator",
      whoami: "Who Am I?",
      statbattle: "Stat Battle",
      guessscore: "Guess the Score",
      quiz: "Personality Quiz",
      "player-cards": "Player Cards",
      stats: "My Stats",
      achievements: "Achievements",
      "easter-eggs": "Easter Eggs",
      settings: "Settings",
    };
    if (gameNames[filename]) {
      crumbs.push({ label: gameNames[filename], url: null });
    }
    return crumbs;
  }

  function scrollToElement(element) {
    if (element && element.scrollIntoView) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function scrollResultsIntoView() {
    var results = document.querySelector(
      ".fz-results-container, #fz-results, .results-section",
    );
    if (results) results.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ─── NATION THEME (GLOBAL) ──────────────────────────────────
  // Applies the user's chosen nation theme across all Fan Zone pages.
  // Called on every page load (fanzone-core.js is loaded site-wide)
  // and overrides each page's inline --page-accent with the nation pair.
  function hexToRgba(hex, alpha) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }

  function applyNationTheme() {
    var profile = getProfile();
    var nation = profile.nation_theme;
    if (!nation) return; // No theme set — let page default stand

    var pair =
      NATION_COLOR_PAIRS[nation] ||
      NATION_COLOR_PAIRS[nation.replace(/\s/g, " ")];
    if (!pair || pair.length < 2) return;

    var primary = pair[0];
    var secondary = pair[1];

    // CRITICAL: Set on document.body, NOT document.documentElement.
    // Each Fan Zone page defines --page-accent as an inline style on <body>.
    // CSS custom properties inherit from the nearest ancestor, so <body>'s
    // inline value would override anything set on <html>. By setting on
    // document.body.style directly, we modify the inline style itself,
    // replacing the page's default with the nation theme.
    var body = document.body;
    if (!body) return;
    body.style.setProperty("--page-accent", primary);
    body.style.setProperty("--page-accent-2", secondary);
    body.style.setProperty("--page-accent-soft", hexToRgba(primary, 0.25));
  }

  // Run on every Fan Zone page load — overrides the inline <body> accent
  // with the user's chosen nation theme. Must wait for DOMContentLoaded
  // so document.body exists.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyNationTheme);
  } else {
    applyNationTheme();
  }

  // ─── EXPORT GLOBAL API ───────────────────────────────────
  window.FZ = {
    // Storage
    Store,
    // Profile
    getProfile,
    saveProfile,
    updateProfile,
    // Identity
    getAnonymousId,
    generateUUID,
    // XP & Levels
    addXP,
    getLevel,
    getLevelTitle,
    getLevelProgress,
    // Achievements
    unlockAchievement,
    getAchievements,
    hasAchievement,
    // Game Scores
    recordGameScore,
    getGameScore,
    getAllGameScores,
    getTotalGamesPlayed,
    getTotalHighScore,
    getGameDiversity,
    getGameHighScore,
    getGameTotalPlays,
    normalizeGameKey,
    getMinGamePlays,
    // Cards
    addCard,
    getCards,
    hasCard,
    getCardCount,
    getCardDate,
    cleanCardsArray,
    checkCardUnlocks,
    // Legend Status
    isLegend,
    getLegendDate,
    // Daily Challenge
    getDailyChallenge,
    completeDailyChallenge,
    // UI Helpers
    showToast,
    fireConfetti,
    showModal,
    scrollToElement,
    scrollResultsIntoView,
    // Data
    loadData,
    // Backend (optional)
    apiCall,
    // Utils
    escapeHtml,
    shuffle,
    pickRandom,
    clamp,
    formatNumber,
    // Constants (level-scaling helpers, useful for other pages)
    xpForLevelUp,
    totalXPForLevel,
    levelFromXP,
    // Phase 0 additions
    NATION_COLORS,
    NATION_COLOR_PAIRS,
    applyNationTheme,
    applyTheme,
    applyAnimations,
    getAchievementProgress,
    getAchievementStats,
    getLiveAchievementCount,
    renderSubNav,
    navigateTo,
    getBreadcrumb,
    // Easter Eggs
    getEasterEggs,
    discoverEasterEgg,
    EASTER_EGGS,
  };
})();
