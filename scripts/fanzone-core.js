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
    themes_used: [],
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
    // FIX: backfill was dead code. Run it on every load so the current
    // theme counts even if themes_used was empty / stale. This is what
    // makes getThemesUsed() truthful on Settings + cards page without
    // requiring the user to re-pick their current theme.
    if (backfillThemesUsed(merged)) {
      try {
        Store.set("profile", merged);
      } catch (e) {}
    }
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

  // ─── THEME KEY NORMALISATION ─────────────────────────────
  // Stored themes_used values are slug-stripped: "bosnia-herzegovina" ->
  // "bosniaherzegovina", "cape-verde-islands" -> "capeverdeislands".
  // DO NOT change this to keep hyphens — existing saved progress uses
  // the stripped form. The alias map is also in stripped form so a legacy
  // display name ("Cape Verde") still counts for its canonical slug.
  var THEME_ALIASES_STRIPPED = {
    bosnia: "bosniaherzegovina",
    bosniaandherzegovina: "bosniaherzegovina",
    capeverde: "capeverdeislands",
    congo: "congodr",
    drcongo: "congodr",
    democraticrepublicofcongo: "congodr",
    korearepublic: "southkorea",
    korea: "southkorea",
    turkiye: "turkey",
    usa: "unitedstates",
    unitedstatesofamerica: "unitedstates",
    cotedivoire: "ivorycoast",
  };
  function normalizeThemeKey(v) {
    var key = String(v || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    if (!key) return "";
    return THEME_ALIASES_STRIPPED[key] || key;
  }

  // Was dead code: defined but never called anywhere. Now called from
  // getProfile() so a profile whose nation_theme is set but whose
  // themes_used is empty (pre-existing / imported profile) gets credit
  // for its current theme on the next page load, without having to
  // re-select the same theme. Returns true if it added anything.
  // Nation-card -> its required themes. Same groups as
  // fanzone_cards.json / Settings THEME_CARD_GROUPS, duplicated here
  // because backfill is synchronous and must not fetch the JSON.
  // Groups are disjoint (each of the 48 nations appears in exactly
  // one group), so inferring from a collected card can never inflate
  // a different card's progress.
  var NATION_CARD_THEMES = {
    card_v2_0007: ["algeria", "egypt", "iran", "iraq", "jordan", "morocco"],
    card_v2_0014: [
      "argentina",
      "france",
      "netherlands",
      "portugal",
      "spain",
      "uruguay",
    ],
    card_v2_0021: [
      "australia",
      "brazil",
      "mexico",
      "paraguay",
      "united-states",
    ],
    card_v2_0028: ["austria", "belgium", "czechia", "england", "germany"],
    card_v2_0035: ["bosnia-herzegovina", "croatia", "tunisia", "turkey"],
    card_v2_0042: [
      "canada",
      "new-zealand",
      "norway",
      "scotland",
      "sweden",
      "switzerland",
    ],
    card_v2_0049: [
      "cape-verde-islands",
      "colombia",
      "curacao",
      "haiti",
      "panama",
    ],
    card_v2_0056: [
      "congo-dr",
      "ecuador",
      "ghana",
      "ivory-coast",
      "senegal",
      "south-africa",
    ],
    card_v2_0063: [
      "japan",
      "qatar",
      "saudi-arabia",
      "south-korea",
      "uzbekistan",
    ],
  };
  function themesFromCollectedCards(profile) {
    var out = [];
    try {
      var cards = (profile && profile.cards) || [];
      cards.forEach(function (c) {
        var id = typeof c === "string" ? c : (c && c.id) || "";
        var themes = NATION_CARD_THEMES[id];
        if (themes)
          themes.forEach(function (t) {
            out.push(normalizeThemeKey(t));
          });
      });
    } catch (e) {}
    return out;
  }

  function backfillThemesUsed(profile) {
    try {
      if (!profile) return false;
      var used = Array.isArray(profile.themes_used)
        ? profile.themes_used.slice()
        : [];
      // Normalise any legacy entries through the alias map too, so
      // "capeverde" stored in the past counts as "capeverdeislands".
      var normUsed = used.map(normalizeThemeKey);
      var changed = JSON.stringify(normUsed) !== JSON.stringify(used);
      // 1) Current theme counts (was the only source before).
      var key = normalizeThemeKey(profile.nation_theme || "");
      if (key && normUsed.indexOf(key) === -1) {
        normUsed.push(key);
        changed = true;
      }
      // 2) FIX: owned card => its themes are counted.
      // If you own #07, you must have explored its 6 themes — even if
      // themes_used is empty because the card was unlocked before
      // themes_used existed, or via a path that never recorded them.
      // Without this, Settings showed "0/6 themes" next to "Collected",
      // which contradicts itself. This backfills on every load via
      // getProfile(), so existing users self-heal without re-picking themes.
      themesFromCollectedCards(profile).forEach(function (t) {
        if (t && normUsed.indexOf(t) === -1) {
          normUsed.push(t);
          changed = true;
        }
      });
      if (changed) {
        profile.themes_used = normUsed;
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function getThemesUsed() {
    // getProfile() already backfilled the current theme, so this is
    // always up to date — no separate backfill needed here.
    var p = getProfile();
    var used = Array.isArray(p.themes_used) ? p.themes_used : [];
    // Return normalised (aliased) keys so callers comparing against
    // rule values never miss on a legacy name.
    return used.map(normalizeThemeKey);
  }

  function recordTheme(slug) {
    if (!slug) return false;
    var key = normalizeThemeKey(slug);
    if (!key) return false;
    var p = getProfile();
    var used = Array.isArray(p.themes_used) ? p.themes_used.slice() : [];
    var normUsed = used.map(normalizeThemeKey);
    if (normUsed.indexOf(key) === -1) {
      normUsed.push(key);
      saveProfile({ ...p, themes_used: normUsed });
      return true;
    }
    return false;
  }

  function updateProfile(patch) {
    // ── FIX: instant nation-theme counting ──
    // BEFORE: updateProfile() recorded the theme (via recordTheme) but
    // never evaluated card unlocks. The only callers of
    // checkCardUnlocks() were recordGameScore() and the Player Cards
    // page init — so a theme change looked like it "only counted when
    // you opened the cards page". Recording was instant, unlocking was not.
    //
    // AFTER: if nation_theme actually changed, record it (single save,
    // no double-write) and fire checkCardUnlocks() fire-and-forget.
    // updateProfile stays synchronous — the unlock runs async and its
    // addCard() toast appears on whatever page you are on. No infinite
    // loop: checkCardUnlocks -> addCard uses saveProfile(), not
    // updateProfile(); _checkCollectionComplete's updateProfile patch
    // has no nation_theme, so it does not re-trigger.
    var themeChanged = false;
    var newThemeKey = "";
    if (patch && patch.nation_theme) {
      var before = getProfile();
      var beforeKey = normalizeThemeKey(before.nation_theme || "");
      newThemeKey = normalizeThemeKey(patch.nation_theme);
      themeChanged = !!newThemeKey && newThemeKey !== beforeKey;
    }
    const profile = getProfile();
    const updated = { ...profile, ...patch };
    // Deep merge for nested objects
    if (patch.settings) {
      updated.settings = { ...profile.settings, ...patch.settings };
    }
    // Record the new theme in the same save (was: recordTheme() did a
    // separate saveProfile, then this did a second one).
    if (themeChanged) {
      var used = Array.isArray(updated.themes_used)
        ? updated.themes_used.slice()
        : [];
      var normUsed = used.map(normalizeThemeKey);
      if (normUsed.indexOf(newThemeKey) === -1) normUsed.push(newThemeKey);
      updated.themes_used = normUsed;
    }
    saveProfile(updated);
    if (themeChanged) {
      try {
        var r = checkCardUnlocks();
        // checkCardUnlocks returns a Promise; swallow rejections so a
        // failed cards fetch can never break a theme change.
        if (r && typeof r.catch === "function") r.catch(function () {});
      } catch (e) {}
    }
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
    }

    if (isNewHigh && prev.plays > 0) {
      showToast({
        type: "info",
        title: "New High Score!",
        message: `${game}: ${safeScore}`,
      });
    }

    // P26 auto-unlock after any score so cards do not wait for the collection page
    try {
      checkCardUnlocks();
    } catch (e) {}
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
    if (_validCardIds && !_validCardIds[cardId]) return false;
    if (card && card.rarity && RARITY_LEVEL[card.rarity] > getLevel())
      return false;
    if (_validCardIds && !_validCardIds[cardId]) return false;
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
    return (profile.cards || []).filter(function (id) {
      return typeof id === "string" && CARD_ID_RE.test(id);
    });
  }

  // P26 card hygiene — stale ids from the old 1,248 set must not count, and a
  // card may not be awarded above the player's level for its rarity.
  var RARITY_LEVEL = {
    bronze: 1,
    silver: 5,
    gold: 10,
    diamond: 15,
    rainbow: 20,
  };
  var _validCardIds = null;

  function getValidCardIds() {
    return _loadCardsData().then(function (d) {
      _validCardIds = {};
      (d.cards || []).forEach(function (c) {
        _validCardIds[c.id] = 1;
      });
      return _validCardIds;
    });
  }

  function pruneCards() {
    return getValidCardIds().then(function (valid) {
      var profile = getProfile();
      var before = (profile.cards || []).length;
      profile.cards = (profile.cards || []).filter(function (id) {
        return valid[id];
      });
      if (profile.cards.length !== before) {
        saveProfile(profile);
        return {
          removed: before - profile.cards.length,
          kept: profile.cards.length,
        };
      }
      return { removed: 0, kept: profile.cards.length };
    });
  }

  function hasCard(cardId) {
    return getCards().includes(cardId);
  }

  function getCardCount() {
    return getCards().length;
  }

  // ─── CARD UNLOCK ENGINE ─────────────────────────────────
  // Fetches fanzone_cards.json, evaluates unlock_rule for each
  // uncollected card, and unlocks any that are met.
  // Returns the number of newly unlocked cards.
  // --- P26 CARD MIGRATION (v2 set) -------------------------
  // Card ids are namespaced card_v2_####. Anything outside that namespace is from
  // the retired 1,248-card set and must never count, unlock or persist.
  var CARD_ID_RE = /^card_v2_\d{4}$/;
  function migrateProfileCards() {
    var profile = getProfile();
    var before = (profile.cards || []).length;
    var seen = {};
    var kept = [];
    (profile.cards || []).forEach(function (id) {
      var s = typeof id === "string" ? id : (id && id.id) || "";
      if (CARD_ID_RE.test(s) && !seen[s]) {
        seen[s] = 1;
        kept.push(s);
      }
    });
    if (kept.length !== before) {
      profile.cards = kept;
      profile.card_schema = 2;
      saveProfile(profile);
    }
    return {
      before: before,
      after: kept.length,
      removed: before - kept.length,
    };
  }
  migrateProfileCards();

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
    try {
      return _evaluateRuleInner(rule, profile);
    } catch (e) {
      // A missing data set (achievements, cards) must never block unlocking
      return false;
    }
  }

  function _evaluateRuleInner(rule, profile) {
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

      case "composite": {
        var parts = rule.all || [];
        if (!parts.length) return false;
        for (var pi = 0; pi < parts.length; pi++) {
          if (!_evaluateRule(parts[pi], profile)) return false;
        }
        return true;
      }

      case "themes_all": {
        var want = rule.values || [];
        if (!want.length) return false;
        var have = getThemesUsed().map(normalizeThemeKey);
        for (var wi = 0; wi < want.length; wi++) {
          var key = normalizeThemeKey(want[wi]);
          if (have.indexOf(key) === -1) return false;
        }
        return true;
      }

      case "nation": {
        var want = normalizeThemeKey(rule.value || "");
        var p = profile || getProfile();
        var have = normalizeThemeKey((p && (p.nation_theme || p.nation)) || "");
        return want !== "" && want === have;
      }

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
    clean_sheet: {
      achievement: "ach_018",
      title: "Clean Sheet",
      hint: "Win a detailed simulation without conceding a goal...",
    },
    big_win: {
      achievement: null,
      title: "Statement Win",
      hint: "Win a detailed simulation by four goals or more...",
    },
    simulator_god: {
      achievement: null,
      title: "Simulator God",
      hint: "Score 5+ goals in a single Match Simulator game...",
    },

    persistent: {
      achievement: null,
      title: "Loyalist",
      hint: "Go back to the same game right after finishing it...",
    },
  };

  // Live egg catalogue — the single source of truth for every count on the
  // site. Never hardcode a total in a page again.
  function getEggCatalog() {
    return Object.keys(EASTER_EGGS);
  }

  // The one place every page reads easter egg progress from.
  function getEasterEggStats() {
    var found = (getEasterEggs() || []).length;
    var total = getEggTotal() || 14;
    if (found > total) found = total;
    return {
      found: found,
      total: total,
      remaining: Math.max(0, total - found),
      pct: total ? Math.round((found / total) * 100) : 0,
      complete: found >= total,
    };
  }

  function getEggTotal() {
    return getEggCatalog().length;
  }

  // Old profiles can hold ids that no longer exist (Night Owl, Early Bird,
  // Weekend Warrior). Drop them so the counter can never exceed reality.
  function pruneEasterEggs() {
    var profile = getProfile();
    var live = getEggCatalog();
    var cur = Array.isArray(profile.easter_eggs) ? profile.easter_eggs : [];
    var kept = [];
    for (var i = 0; i < cur.length; i++) {
      if (live.indexOf(cur[i]) !== -1 && kept.indexOf(cur[i]) === -1)
        kept.push(cur[i]);
    }
    if (kept.length !== cur.length) {
      profile.easter_eggs = kept;
      saveProfile(profile);
    }
    return kept;
  }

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

  // ─── P26 LEVEL SPINE ──────────────────────────────────
  var LEVEL_TABLE = null;
  function loadLevelTable() {
    if (LEVEL_TABLE) return Promise.resolve(LEVEL_TABLE);
    return fetch("data/fanzone_levels.json")
      .then(function (r) {
        return r.json();
      })
      .then(function (d) {
        LEVEL_TABLE = d;
        return d;
      })
      .catch(function () {
        return null;
      });
  }
  function getLevelTable() {
    return LEVEL_TABLE;
  }
  function getLevelUnlocks(level) {
    if (!LEVEL_TABLE || !LEVEL_TABLE.levels) return [];
    var row = LEVEL_TABLE.levels.filter(function (l) {
      return l.level === level;
    })[0];
    return row ? row.unlocks || [] : [];
  }
  function getNextLevelUnlock() {
    if (!LEVEL_TABLE || !LEVEL_TABLE.levels) return null;
    var lvl = getLevel();
    var next = LEVEL_TABLE.levels.filter(function (l) {
      return l.level > lvl;
    })[0];
    return next ? { level: next.level, unlocks: next.unlocks || [] } : null;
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
    if (window.FZ_PAINT) window.FZ_PAINT(nation);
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
    if (window.FZ_PAINT) window.FZ_PAINT(nation);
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
    migrateProfileCards,
    pruneCards,
    RARITY_LEVEL,
    pruneCards,
    RARITY_LEVEL,
    getCards,
    hasCard,
    getCardCount,
    getThemesUsed,
    recordTheme,
    getCardDate,
    cleanCardsArray,
    checkCardUnlocks,
    // Legend Status
    isLegend,
    getLegendDate,
    // UI Helpers
    showToast,
    fireConfetti,
    showModal,
    scrollToElement,
    loadLevelTable,
    getLevelTable,
    getLevelUnlocks,
    getNextLevelUnlock,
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
    getEggCatalog: getEggCatalog,
    getEggTotal: getEggTotal,
    getEasterEggStats: getEasterEggStats,
    pruneEasterEggs: pruneEasterEggs,
    EASTER_EGGS,
  };
})();
/* fz-nation-paint v1 */
(function () {
  var P = {
    light: {
      algeria: {
        footerLink: "#312700",
        page: "#E6F4EC",
        surface: "#D8EADF",
        raised: "#E8F0EB",
        ink: "#312700",
        muted: "#5A4800",
        accent: "#006233",
        accent2: "#D00A32",
        line: "#C4CBBD",
        fill: "#01F5A6",
        onFill: "#131313",
        soft: "#DBF1E4",
        strong: "#227645",
        heroDesc: "#3B3110",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      argentina: {
        footerLink: "#292929",
        page: "#EAF4FD",
        surface: "#DDEBF8",
        raised: "#EDF3F8",
        ink: "#292929",
        muted: "#4D4D4D",
        accent: "#2E6F9E",
        accent2: "#2C6D9C",
        line: "#C4CCD3",
        fill: "#B0DDFF",
        onFill: "#131313",
        soft: "#E7F0F9",
        strong: "#2B6D9C",
        heroDesc: "#333334",
        heroScrim: "rgba(1,0,0,0.20)",
      },
      australia: {
        footerLink: "#352700",
        page: "#FCF3C7",
        surface: "#F3E6A8",
        raised: "#F4EED5",
        ink: "#352700",
        muted: "#5F4700",
        accent: "#765E00",
        accent2: "#5C5CC1",
        line: "#D5CAA0",
        fill: "#E7DC03",
        onFill: "#131313",
        soft: "#F4ECC5",
        strong: "#7E650A",
        heroDesc: "#3F320E",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      austria: {
        footerLink: "#2D2416",
        page: "#FBE9EB",
        surface: "#F4D7DA",
        raised: "#EEE4E5",
        ink: "#2D2416",
        muted: "#514436",
        accent: "#B00020",
        accent2: "#CD0228",
        line: "#D2C2C0",
        fill: "#FFCAD1",
        onFill: "#131313",
        soft: "#F0E1E3",
        strong: "#C72730",
        heroDesc: "#382E21",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      belgium: {
        footerLink: "#2D2315",
        page: "#FBE8EA",
        surface: "#F2D2D6",
        raised: "#EBE0E1",
        ink: "#2D2315",
        muted: "#4E4132",
        accent: "#A50021",
        accent2: "#CD0228",
        line: "#D2C1BF",
        fill: "#FFCAD0",
        onFill: "#131313",
        soft: "#EDDDDF",
        strong: "#C32D36",
        heroDesc: "#382D1F",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      "bosnia-herzegovina": {
        footerLink: "#2D2300",
        page: "#E3EDFA",
        surface: "#D2E0F2",
        raised: "#E2E8EF",
        ink: "#2D2300",
        muted: "#564500",
        accent: "#002F6C",
        accent2: "#786400",
        line: "#C1C5C8",
        fill: "#BADAFF",
        onFill: "#131313",
        soft: "#DEE6F1",
        strong: "#5065AA",
        heroDesc: "#372E11",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      brazil: {
        footerLink: "#352800",
        page: "#FCF6CA",
        surface: "#F2E9A9",
        raised: "#F5F1D7",
        ink: "#352800",
        muted: "#614900",
        accent: "#786800",
        accent2: "#786800",
        line: "#D6CDA2",
        fill: "#DFDE04",
        onFill: "#131313",
        soft: "#F4EFC7",
        strong: "#786800",
        heroDesc: "#40320D",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      canada: {
        footerLink: "#2C2111",
        page: "#FBE5E7",
        surface: "#F4D0D4",
        raised: "#EBDEDF",
        ink: "#2C2111",
        muted: "#4E402F",
        accent: "#A30616",
        accent2: "#CE001E",
        line: "#D2BEBC",
        fill: "#FFCACF",
        onFill: "#131313",
        soft: "#EDDCDE",
        strong: "#C2302C",
        heroDesc: "#372B1C",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      "cape-verde-islands": {
        footerLink: "#2F2500",
        page: "#E6EFFA",
        surface: "#D6E3F5",
        raised: "#E6EBF1",
        ink: "#2F2500",
        muted: "#584600",
        accent: "#003893",
        accent2: "#CC1C25",
        line: "#C3C6C8",
        fill: "#B8DBFF",
        onFill: "#131313",
        soft: "#E1E9F3",
        strong: "#4C60C3",
        heroDesc: "#392F11",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      colombia: {
        footerLink: "#342700",
        page: "#FBF3C9",
        surface: "#F2E6A8",
        raised: "#F3EED6",
        ink: "#342700",
        muted: "#5F4700",
        accent: "#635100",
        accent2: "#7D6600",
        line: "#D4CAA1",
        fill: "#E5DC04",
        onFill: "#131313",
        soft: "#F4ECC6",
        strong: "#7B661A",
        heroDesc: "#3F310E",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      croatia: {
        footerLink: "#29211A",
        page: "#FBE4E8",
        surface: "#F3CED5",
        raised: "#EADCDF",
        ink: "#29211A",
        muted: "#4B4039",
        accent: "#C50000",
        accent2: "#CA0000",
        line: "#D1BDBE",
        fill: "#FFC9D4",
        onFill: "#131313",
        soft: "#ECDBDE",
        strong: "#CF1607",
        heroDesc: "#342B24",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      curacao: {
        footerLink: "#2D2300",
        page: "#E6ECFA",
        surface: "#D5DFF2",
        raised: "#E4E7EF",
        ink: "#2D2300",
        muted: "#564500",
        accent: "#002B7F",
        accent2: "#6F6700",
        line: "#C3C4C8",
        fill: "#C4D8FF",
        onFill: "#131313",
        soft: "#E1E5F1",
        strong: "#565FBD",
        heroDesc: "#372D11",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      czechia: {
        footerLink: "#2E220D",
        page: "#FBE7E8",
        surface: "#F2D2D5",
        raised: "#EBDFE0",
        ink: "#2E220D",
        muted: "#51412C",
        accent: "#C90114",
        accent2: "#CE0114",
        line: "#D3C0BC",
        fill: "#FFCACD",
        onFill: "#131313",
        soft: "#EDDDDE",
        strong: "#D01219",
        heroDesc: "#382C18",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      "congo-dr": {
        footerLink: "#302600",
        page: "#E4F1FF",
        surface: "#D3E6FA",
        raised: "#E6EDF5",
        ink: "#302600",
        muted: "#594700",
        accent: "#0050A8",
        accent2: "#7B6700",
        line: "#C2C8CC",
        fill: "#B6DBFF",
        onFill: "#131313",
        soft: "#E1EBF6",
        strong: "#3365C0",
        heroDesc: "#3A3011",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      ecuador: {
        footerLink: "#332600",
        page: "#FBF1C6",
        surface: "#F2E3A1",
        raised: "#F2EBD3",
        ink: "#332600",
        muted: "#5D4500",
        accent: "#6F5A00",
        accent2: "#7E6600",
        line: "#D4C89F",
        fill: "#EADB01",
        onFill: "#131313",
        soft: "#F3E9C3",
        strong: "#7C6611",
        heroDesc: "#3D300E",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      egypt: {
        footerLink: "#2B200F",
        page: "#FBE3E5",
        surface: "#F2CED2",
        raised: "#EADCDD",
        ink: "#2B200F",
        muted: "#4E3F2D",
        accent: "#BB021F",
        accent2: "#C80222",
        line: "#D2BCBA",
        fill: "#FFCACF",
        onFill: "#131313",
        soft: "#ECDADC",
        strong: "#CB202A",
        heroDesc: "#362A1A",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      england: {
        footerLink: "#2C2C2C",
        page: "#FAF7F2",
        surface: "#F0ECE3",
        raised: "#F6F5F2",
        ink: "#2C2C2C",
        muted: "#4E4E4E",
        accent: "#C8102E",
        accent2: "#CD1931",
        line: "#D1CECB",
        fill: "#FFD253",
        onFill: "#131313",
        soft: "#F9F1E2",
        strong: "#CD1931",
        heroDesc: "#363636",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      france: {
        footerLink: "#2E2400",
        page: "#E6EDFB",
        surface: "#D5E0F4",
        raised: "#E4E8F0",
        ink: "#2E2400",
        muted: "#564500",
        accent: "#1A2B6B",
        accent2: "#C71E25",
        line: "#C3C5C9",
        fill: "#C2D8FF",
        onFill: "#131313",
        soft: "#E1E6F2",
        strong: "#5D61AA",
        heroDesc: "#382E11",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      germany: {
        footerLink: "#2A2A2A",
        page: "#F7F4EC",
        surface: "#ECE7DC",
        raised: "#F2F0EB",
        ink: "#2A2A2A",
        muted: "#4C4C4C",
        accent: "#D30200",
        accent2: "#7F6500",
        line: "#CECCC5",
        fill: "#F3D803",
        onFill: "#131313",
        soft: "#F4EDD9",
        strong: "#D30100",
        heroDesc: "#353534",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      ghana: {
        footerLink: "#352900",
        page: "#FAF5E8",
        surface: "#EFE8D4",
        raised: "#F4F1E9",
        ink: "#352900",
        muted: "#5E4A00",
        accent: "#CE1126",
        accent2: "#CF1327",
        line: "#D4CCBA",
        fill: "#F4D703",
        onFill: "#131313",
        soft: "#F6EED7",
        strong: "#CF1327",
        heroDesc: "#3F330F",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      haiti: {
        footerLink: "#2D2300",
        page: "#E6ECFA",
        surface: "#D5DFF2",
        raised: "#E4E7EF",
        ink: "#2D2300",
        muted: "#564500",
        accent: "#00209F",
        accent2: "#5D50DA",
        line: "#C3C4C8",
        fill: "#C4D8FF",
        onFill: "#131313",
        soft: "#E1E5F1",
        strong: "#6053DD",
        heroDesc: "#372D11",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      iran: {
        footerLink: "#2B2B2B",
        page: "#FAF6EE",
        surface: "#EFE9DD",
        raised: "#F4F2ED",
        ink: "#2B2B2B",
        muted: "#4C4C4C",
        accent: "#0B6B2A",
        accent2: "#D30100",
        line: "#D1CEC7",
        fill: "#FED400",
        onFill: "#131313",
        soft: "#F8EFDA",
        strong: "#1F7735",
        heroDesc: "#353535",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      iraq: {
        footerLink: "#322700",
        page: "#E6F5EC",
        surface: "#D6EBDD",
        raised: "#E8F0EB",
        ink: "#322700",
        muted: "#5B4900",
        accent: "#007A3D",
        accent2: "#CF1327",
        line: "#C4CCBD",
        fill: "#08F5A1",
        onFill: "#131313",
        soft: "#DAF2E4",
        strong: "#00783C",
        heroDesc: "#3C3210",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      "ivory-coast": {
        footerLink: "#302400",
        page: "#FBEBDD",
        surface: "#F3DCC6",
        raised: "#F0E7DF",
        ink: "#302400",
        muted: "#5A4500",
        accent: "#864200",
        accent2: "#A05000",
        line: "#D3C3B1",
        fill: "#FFCE9D",
        onFill: "#131313",
        soft: "#F2E4D8",
        strong: "#9E5517",
        heroDesc: "#3A2E0F",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      japan: {
        footerLink: "#2F2500",
        page: "#E8EEFA",
        surface: "#D7E1F2",
        raised: "#E6E9F0",
        ink: "#2F2500",
        muted: "#574600",
        accent: "#1A2B6B",
        accent2: "#C71935",
        line: "#C5C6C8",
        fill: "#C2D8FF",
        onFill: "#131313",
        soft: "#E2E7F1",
        strong: "#5D61AA",
        heroDesc: "#392F11",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      jordan: {
        footerLink: "#2A2A2A",
        page: "#FAF5EC",
        surface: "#EFE7D8",
        raised: "#F3F0EB",
        ink: "#2A2A2A",
        muted: "#4C4C4C",
        accent: "#007A3D",
        accent2: "#CF1327",
        line: "#D1CDC5",
        fill: "#FFD23E",
        onFill: "#131313",
        soft: "#F7EDDB",
        strong: "#00783C",
        heroDesc: "#353534",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      mexico: {
        footerLink: "#312700",
        page: "#E6F4EC",
        surface: "#D6EADF",
        raised: "#E8F0EB",
        ink: "#312700",
        muted: "#5A4800",
        accent: "#006847",
        accent2: "#CF1327",
        line: "#C4CBBD",
        fill: "#01F5A6",
        onFill: "#131313",
        soft: "#DAF1E4",
        strong: "#1B7654",
        heroDesc: "#3B3110",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      morocco: {
        footerLink: "#2F2200",
        page: "#FBE7E6",
        surface: "#F2D2D1",
        raised: "#EBDFDF",
        ink: "#2F2200",
        muted: "#53411E",
        accent: "#920117",
        accent2: "#C2282E",
        line: "#D3C0B8",
        fill: "#FFCBC9",
        onFill: "#131313",
        soft: "#EDDDDC",
        strong: "#BD3735",
        heroDesc: "#392C10",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      netherlands: {
        footerLink: "#2C2100",
        page: "#FBE6D6",
        surface: "#F4D4BB",
        raised: "#EDE0D7",
        ink: "#2C2100",
        muted: "#554100",
        accent: "#A14000",
        accent2: "#BB2B31",
        line: "#D2BFAC",
        fill: "#FFCEA4",
        onFill: "#131313",
        soft: "#EFDED2",
        strong: "#AD4A0C",
        heroDesc: "#372B0F",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      "new-zealand": {
        footerLink: "#2A2A2A",
        page: "#F8F5F1",
        surface: "#EDE9E2",
        raised: "#F3F2EF",
        ink: "#2A2A2A",
        muted: "#4D4D4D",
        accent: "#000000",
        accent2: "#CD1931",
        line: "#CFCDC9",
        fill: "#FFD079",
        onFill: "#131313",
        soft: "#F6EEE4",
        strong: "#8D5969",
        heroDesc: "#353434",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      norway: {
        footerLink: "#2B2218",
        page: "#FBE6E9",
        surface: "#F2D2D8",
        raised: "#ECDFE1",
        ink: "#2B2218",
        muted: "#4D4137",
        accent: "#81001C",
        accent2: "#C51F37",
        line: "#D2BFBF",
        fill: "#FFCAD2",
        onFill: "#131313",
        soft: "#EEDDE0",
        strong: "#B73E43",
        heroDesc: "#362C22",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      panama: {
        footerLink: "#2D220B",
        page: "#FBE6E7",
        surface: "#F2D2D4",
        raised: "#EBDFE0",
        ink: "#2D220B",
        muted: "#50412B",
        accent: "#C00012",
        accent2: "#CE0215",
        line: "#D3BFBB",
        fill: "#FFCACD",
        onFill: "#131313",
        soft: "#EEDDDE",
        strong: "#CD1B1B",
        heroDesc: "#382C18",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      paraguay: {
        footerLink: "#2F2202",
        page: "#FBE6E6",
        surface: "#F2D1D1",
        raised: "#EBDEDE",
        ink: "#2F2202",
        muted: "#514124",
        accent: "#A10007",
        accent2: "#C81B15",
        line: "#D3BFB9",
        fill: "#FFCACB",
        onFill: "#131313",
        soft: "#EDDCDC",
        strong: "#C33020",
        heroDesc: "#392B12",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      portugal: {
        footerLink: "#322700",
        page: "#E9F4E9",
        surface: "#DAEBD9",
        raised: "#EAF1EA",
        ink: "#322700",
        muted: "#5C4A00",
        accent: "#006600",
        accent2: "#746900",
        line: "#C6CBBB",
        fill: "#06F864",
        onFill: "#131313",
        soft: "#DDF2DD",
        strong: "#217817",
        heroDesc: "#3C310F",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      qatar: {
        footerLink: "#2C2200",
        page: "#F7E6EC",
        surface: "#EFD2DC",
        raised: "#E9DFE3",
        ink: "#2C2200",
        muted: "#534200",
        accent: "#8A1538",
        accent2: "#B03C56",
        line: "#CFBFBD",
        fill: "#FFC8DD",
        onFill: "#131313",
        soft: "#ECDDE2",
        strong: "#B33F58",
        heroDesc: "#362C11",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      "saudi-arabia": {
        footerLink: "#322700",
        page: "#E6F5EC",
        surface: "#D6EADF",
        raised: "#E7F0EB",
        ink: "#322700",
        muted: "#5B4900",
        accent: "#005D2D",
        accent2: "#17773F",
        line: "#C4CCBD",
        fill: "#08F5A1",
        onFill: "#131313",
        soft: "#DAF1E3",
        strong: "#277644",
        heroDesc: "#3C3210",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      scotland: {
        footerLink: "#242424",
        page: "#E7EBF3",
        surface: "#D7DEEC",
        raised: "#E4E6EB",
        ink: "#242424",
        muted: "#474747",
        accent: "#1A2B5C",
        accent2: "#1964BF",
        line: "#C0C3C9",
        fill: "#C2D8FF",
        onFill: "#131313",
        soft: "#E1E5ED",
        strong: "#5C649C",
        heroDesc: "#2D2E2E",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      senegal: {
        footerLink: "#352900",
        page: "#FAF6E8",
        surface: "#EFE9D2",
        raised: "#F4F1E9",
        ink: "#352900",
        muted: "#5E4A00",
        accent: "#006B32",
        accent2: "#706A00",
        line: "#D4CDBA",
        fill: "#EBDA00",
        onFill: "#131313",
        soft: "#F5EFD7",
        strong: "#19773D",
        heroDesc: "#40340F",
        heroScrim: "rgba(1,0,1,0.20)",
      },
      "south-africa": {
        footerLink: "#332600",
        page: "#FCF0C8",
        surface: "#F3E2A3",
        raised: "#F2EBD3",
        ink: "#332600",
        muted: "#5D4500",
        accent: "#7E5700",
        accent2: "#8A6100",
        line: "#D5C8A0",
        fill: "#F0D904",
        onFill: "#131313",
        soft: "#F4E9C3",
        strong: "#89610D",
        heroDesc: "#3D300E",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      "south-korea": {
        footerLink: "#2B2218",
        page: "#FBE6E9",
        surface: "#F2D2D8",
        raised: "#ECDFE1",
        ink: "#2B2218",
        muted: "#4D4137",
        accent: "#85001A",
        accent2: "#C42333",
        line: "#D2BFBF",
        fill: "#FFCAD2",
        onFill: "#131313",
        soft: "#EEDDE0",
        strong: "#B83C3F",
        heroDesc: "#362C22",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      spain: {
        footerLink: "#2D220B",
        page: "#FBE6E7",
        surface: "#F2D2D4",
        raised: "#EBDFE0",
        ink: "#2D220B",
        muted: "#50412B",
        accent: "#B00018",
        accent2: "#7E6200",
        line: "#D3BFBB",
        fill: "#FFCACD",
        onFill: "#131313",
        soft: "#EEDDDE",
        strong: "#C82728",
        heroDesc: "#382C18",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      sweden: {
        footerLink: "#282828",
        page: "#E6F3FA",
        surface: "#D5E9F5",
        raised: "#E8F0F4",
        ink: "#282828",
        muted: "#4A4A4A",
        accent: "#006AA7",
        accent2: "#7F6500",
        line: "#C0CAD0",
        fill: "#9EE0FF",
        onFill: "#131313",
        soft: "#E2EEF5",
        strong: "#0B6DAA",
        heroDesc: "#323233",
        heroScrim: "rgba(1,0,0,0.20)",
      },
      switzerland: {
        footerLink: "#2E2200",
        page: "#FBE6E4",
        surface: "#F2D2CF",
        raised: "#EBDFDE",
        ink: "#2E2200",
        muted: "#534017",
        accent: "#8B0003",
        accent2: "#C81B15",
        line: "#D3BFB7",
        fill: "#FFCBC6",
        onFill: "#131313",
        soft: "#EDDDDB",
        strong: "#BC3A28",
        heroDesc: "#382C10",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      tunisia: {
        footerLink: "#2C2110",
        page: "#FBE4E6",
        surface: "#F2CED3",
        raised: "#E9DCDD",
        ink: "#2C2110",
        muted: "#4E3F2E",
        accent: "#AE000B",
        accent2: "#C9020F",
        line: "#D2BDBB",
        fill: "#FFCACF",
        onFill: "#131313",
        soft: "#ECDADC",
        strong: "#C7291E",
        heroDesc: "#362A1B",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      turkey: {
        footerLink: "#2D210A",
        page: "#FBE5E6",
        surface: "#F2D1D3",
        raised: "#EBDEDF",
        ink: "#2D210A",
        muted: "#51412B",
        accent: "#B00012",
        accent2: "#CE0012",
        line: "#D3BEBA",
        fill: "#FFCACD",
        onFill: "#131313",
        soft: "#EDDCDD",
        strong: "#C82723",
        heroDesc: "#382B17",
        heroScrim: "rgba(1,1,1,0.20)",
      },
      "united-states": {
        footerLink: "#2B2B2B",
        page: "#F8F7F2",
        surface: "#EDEBE3",
        raised: "#F4F4F1",
        ink: "#2B2B2B",
        muted: "#4E4E4E",
        accent: "#3C3B6E",
        accent2: "#C0313E",
        line: "#CFCECA",
        fill: "#E1DE02",
        onFill: "#131313",
        soft: "#F5F1DE",
        strong: "#666299",
        heroDesc: "#363635",
        heroScrim: "rgba(1,1,0,0.20)",
      },
      uruguay: {
        footerLink: "#292929",
        page: "#EAF4FA",
        surface: "#DAEAF4",
        raised: "#EBF1F4",
        ink: "#292929",
        muted: "#4C4C4C",
        accent: "#2E6F9E",
        accent2: "#4C5CD3",
        line: "#C4CCD0",
        fill: "#A1E0FF",
        onFill: "#131313",
        soft: "#E5EFF6",
        strong: "#2B6D9C",
        heroDesc: "#333334",
        heroScrim: "rgba(1,0,0,0.20)",
      },
      uzbekistan: {
        footerLink: "#342900",
        page: "#E3F7FB",
        surface: "#D2EEF5",
        raised: "#E8F4F6",
        ink: "#342900",
        muted: "#5D4A00",
        accent: "#006B80",
        accent2: "#027920",
        line: "#C3CEC9",
        fill: "#61E9FF",
        onFill: "#131313",
        soft: "#DEF3F7",
        strong: "#137287",
        heroDesc: "#3E3311",
        heroScrim: "rgba(1,0,0,0.20)",
      },
    },
    dark: {
      algeria: {
        footerLink: "#FEF0D6",
        page: "#0E2E1F",
        surface: "#163B29",
        raised: "#2B4839",
        ink: "#FEF0D6",
        muted: "#F8CA3D",
        accent: "#8FE0B0",
        accent2: "#FFABA6",
        line: "#364D3B",
        fill: "#06AB71",
        onFill: "#131313",
        soft: "#2C513E",
        strong: "#81D2A2",
        heroDesc: "#EEE3C9",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      argentina: {
        footerLink: "#FEF0D4",
        page: "#07294B",
        surface: "#0E365F",
        raised: "#2E4364",
        ink: "#FEF0D4",
        muted: "#FACC37",
        accent: "#9CCBFF",
        accent2: "#8FC6FA",
        line: "#3A4862",
        fill: "#2E98FF",
        onFill: "#131313",
        soft: "#304B72",
        strong: "#96C5F9",
        heroDesc: "#EFE2CB",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      australia: {
        footerLink: "#FCE9C5",
        page: "#051E5C",
        surface: "#0A2A73",
        raised: "#323874",
        ink: "#FCE9C5",
        muted: "#F5C31F",
        accent: "#FFD84D",
        accent2: "#C2B9FF",
        line: "#403D6F",
        fill: "#838BFF",
        onFill: "#131313",
        soft: "#393F81",
        strong: "#E2BE31",
        heroDesc: "#EEDBBE",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      austria: {
        footerLink: "#F5EBE2",
        page: "#43161B",
        surface: "#552029",
        raised: "#5E3235",
        ink: "#F5EBE2",
        muted: "#E9C4A9",
        accent: "#FFABA2",
        accent2: "#FFABA2",
        line: "#623939",
        fill: "#FF5D72",
        onFill: "#131313",
        soft: "#6D373B",
        strong: "#FFABA2",
        heroDesc: "#EADDD4",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      belgium: {
        footerLink: "#F7EDE1",
        page: "#3C1D1F",
        surface: "#4E2629",
        raised: "#563738",
        ink: "#F7EDE1",
        muted: "#E6C7A9",
        accent: "#FFABA2",
        accent2: "#FFABA2",
        line: "#5B3E3D",
        fill: "#FF5D72",
        onFill: "#131313",
        soft: "#663C3E",
        strong: "#FFABA2",
        heroDesc: "#EBDFD4",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      "bosnia-herzegovina": {
        footerLink: "#FDE2A3",
        page: "#0B1F3A",
        surface: "#142B4A",
        raised: "#2A3852",
        ink: "#FDE2A3",
        muted: "#E9BC00",
        accent: "#9CCBFF",
        accent2: "#E2BF01",
        line: "#393D4D",
        fill: "#4297FF",
        onFill: "#131313",
        soft: "#2E4062",
        strong: "#96C5F9",
        heroDesc: "#EDD49D",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      brazil: {
        footerLink: "#FBDD93",
        page: "#051F14",
        surface: "#0A2E1F",
        raised: "#233A2F",
        ink: "#FBDD93",
        muted: "#E4B800",
        accent: "#FFD84D",
        accent2: "#DCC102",
        line: "#2E3D28",
        fill: "#00AB76",
        onFill: "#131313",
        soft: "#254435",
        strong: "#E2BE31",
        heroDesc: "#EBD08A",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      canada: {
        footerLink: "#F7EFE8",
        page: "#55040F",
        surface: "#6A0A18",
        raised: "#71292A",
        ink: "#F7EFE8",
        muted: "#E9C8B3",
        accent: "#FFAC97",
        accent2: "#FFAC9E",
        line: "#743230",
        fill: "#FF5F62",
        onFill: "#131313",
        soft: "#7E2E2F",
        strong: "#FFAC97",
        heroDesc: "#EEE0D9",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      "cape-verde-islands": {
        footerLink: "#FBD037",
        page: "#020E22",
        surface: "#081A33",
        raised: "#1D2638",
        ink: "#FBD037",
        muted: "#CEA700",
        accent: "#9CCBFF",
        accent2: "#FFAC9F",
        line: "#312C2B",
        fill: "#3E97FF",
        onFill: "#131313",
        soft: "#22304A",
        strong: "#96C5F9",
        heroDesc: "#EBC338",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      colombia: {
        footerLink: "#FDF1D9",
        page: "#05265C",
        surface: "#0A3270",
        raised: "#313F73",
        ink: "#FDF1D9",
        muted: "#F8CB4F",
        accent: "#FFD84D",
        accent2: "#E5BD02",
        line: "#3F4572",
        fill: "#6F8FFF",
        onFill: "#131313",
        soft: "#374780",
        strong: "#E2BE31",
        heroDesc: "#EFE3D1",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      croatia: {
        footerLink: "#FFF5E3",
        page: "#1A2B46",
        surface: "#243B5E",
        raised: "#3B4863",
        ink: "#FFF5E3",
        muted: "#FCD777",
        accent: "#FFAC97",
        accent2: "#FFAC97",
        line: "#424B60",
        fill: "#3A97FF",
        onFill: "#131313",
        soft: "#3E5071",
        strong: "#FFAC97",
        heroDesc: "#F0E8D9",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      curacao: {
        footerLink: "#FBE2AA",
        page: "#061A4A",
        surface: "#0C255E",
        raised: "#2C3261",
        ink: "#FBE2AA",
        muted: "#E8B900",
        accent: "#9CCBFF",
        accent2: "#D2C400",
        line: "#3C385C",
        fill: "#7C8CFF",
        onFill: "#131313",
        soft: "#333A6F",
        strong: "#96C5F9",
        heroDesc: "#ECD4A5",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      czechia: {
        footerLink: "#FCE6B5",
        page: "#0B2046",
        surface: "#132D5A",
        raised: "#2F3A5F",
        ink: "#FCE6B5",
        muted: "#F0C100",
        accent: "#FFAC9B",
        accent2: "#FFAC9B",
        line: "#3C3E5A",
        fill: "#6492FF",
        onFill: "#131313",
        soft: "#34426E",
        strong: "#FFAC9B",
        heroDesc: "#EDD8AE",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      "congo-dr": {
        footerLink: "#FFF8EB",
        page: "#0A2C57",
        surface: "#123A6A",
        raised: "#334770",
        ink: "#FFF8EB",
        muted: "#FAD579",
        accent: "#6FB8FF",
        accent2: "#E2BF01",
        line: "#3E4C70",
        fill: "#5295FF",
        onFill: "#131313",
        soft: "#374E7E",
        strong: "#91C5FF",
        heroDesc: "#F0EAE1",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      ecuador: {
        footerLink: "#FBE2AB",
        page: "#071C4A",
        surface: "#0E2A63",
        raised: "#2F3764",
        ink: "#FBE2AB",
        muted: "#EFBF00",
        accent: "#FFD84D",
        accent2: "#E7BD02",
        line: "#3C3A5C",
        fill: "#778EFF",
        onFill: "#131313",
        soft: "#363F73",
        strong: "#E2BE31",
        heroDesc: "#EDD4A5",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      egypt: {
        footerLink: "#DFCFBC",
        page: "#1A0205",
        surface: "#2A060B",
        raised: "#2A1B1D",
        ink: "#DFCFBC",
        muted: "#B2A08E",
        accent: "#FFABA0",
        accent2: "#FFABA0",
        line: "#372625",
        fill: "#FF5B81",
        onFill: "#131313",
        soft: "#3D2226",
        strong: "#FFABA0",
        heroDesc: "#D1C1AF",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      england: {
        footerLink: "#EBD8C8",
        page: "#2B0A10",
        surface: "#3D1118",
        raised: "#432428",
        ink: "#EBD8C8",
        muted: "#C9AE9D",
        accent: "#FFAB9F",
        accent2: "#FFABA4",
        line: "#4A2B2D",
        fill: "#FF5B81",
        onFill: "#131313",
        soft: "#542930",
        strong: "#FFACA0",
        heroDesc: "#DECABB",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      france: {
        footerLink: "#FEE4A8",
        page: "#13222F",
        surface: "#1C3245",
        raised: "#323F4C",
        ink: "#FEE4A8",
        muted: "#F1C500",
        accent: "#9CCBFF",
        accent2: "#FFAB9E",
        line: "#3B4043",
        fill: "#019EE8",
        onFill: "#131313",
        soft: "#34475A",
        strong: "#96C5F9",
        heroDesc: "#EFD7A0",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      germany: {
        footerLink: "#E2E2E2",
        page: "#1C1C1C",
        surface: "#2A2A2A",
        raised: "#373737",
        ink: "#E2E2E2",
        muted: "#C0C0C0",
        accent: "#FFAC96",
        accent2: "#E9BC03",
        line: "#3A3A3A",
        fill: "#8989FF",
        onFill: "#131313",
        soft: "#403F49",
        strong: "#FFAC96",
        heroDesc: "#D4D4D4",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      ghana: {
        footerLink: "#FDF0D8",
        page: "#052F1D",
        surface: "#0A3D27",
        raised: "#264937",
        ink: "#FDF0D8",
        muted: "#F8CC56",
        accent: "#FFAC9D",
        accent2: "#FFABA0",
        line: "#314E3A",
        fill: "#03AB71",
        onFill: "#131313",
        soft: "#27523D",
        strong: "#FFAC9D",
        heroDesc: "#EDE3CB",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      haiti: {
        footerLink: "#FAE2B3",
        page: "#05165C",
        surface: "#0A2075",
        raised: "#312F72",
        ink: "#FAE2B3",
        muted: "#EEBB00",
        accent: "#9CCBFF",
        accent2: "#C9B6FF",
        line: "#41356C",
        fill: "#9186FF",
        onFill: "#131313",
        soft: "#3A3780",
        strong: "#96C5F9",
        heroDesc: "#ECD4AE",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      iran: {
        footerLink: "#F5EBE2",
        page: "#491016",
        surface: "#5C1820",
        raised: "#642E2F",
        ink: "#F5EBE2",
        muted: "#E8C2A8",
        accent: "#7BD494",
        accent2: "#FFAC96",
        line: "#683535",
        fill: "#FF5E6B",
        onFill: "#131313",
        soft: "#723235",
        strong: "#7BD494",
        heroDesc: "#EBDDD4",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      iraq: {
        footerLink: "#FDF0D8",
        page: "#062F1C",
        surface: "#0C3E27",
        raised: "#284A37",
        ink: "#FDF0D8",
        muted: "#F8CD60",
        accent: "#7BD494",
        accent2: "#FFABA0",
        line: "#324E39",
        fill: "#06AB6D",
        onFill: "#131313",
        soft: "#29533C",
        strong: "#7BD494",
        heroDesc: "#EDE3CB",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      "ivory-coast": {
        footerLink: "#FEF9EF",
        page: "#063517",
        surface: "#0A4620",
        raised: "#2B5235",
        ink: "#FEF9EF",
        muted: "#F9D99B",
        accent: "#FFAF73",
        accent2: "#FFAF73",
        line: "#335538",
        fill: "#04AD53",
        onFill: "#131313",
        soft: "#2C5B38",
        strong: "#FFAF73",
        heroDesc: "#EEECE1",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      japan: {
        footerLink: "#D7D7D7",
        page: "#111113",
        surface: "#1F1F23",
        raised: "#2C2C2D",
        ink: "#D7D7D7",
        muted: "#B1B1B1",
        accent: "#9CCBFF",
        accent2: "#FFABA6",
        line: "#303031",
        fill: "#738FFF",
        onFill: "#131313",
        soft: "#34353F",
        strong: "#96C5F9",
        heroDesc: "#CACACA",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      jordan: {
        footerLink: "#D9D9D9",
        page: "#141414",
        surface: "#222222",
        raised: "#2F2F2F",
        ink: "#D9D9D9",
        muted: "#B5B5B5",
        accent: "#7BD494",
        accent2: "#FFABA0",
        line: "#323232",
        fill: "#8989FF",
        onFill: "#131313",
        soft: "#383741",
        strong: "#7BD494",
        heroDesc: "#CCCCCC",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      mexico: {
        footerLink: "#FDF0D8",
        page: "#062F1E",
        surface: "#0B4029",
        raised: "#2A4C3B",
        ink: "#FDF0D8",
        muted: "#F9D16D",
        accent: "#7BD494",
        accent2: "#FFABA0",
        line: "#324E3B",
        fill: "#03AB73",
        onFill: "#131313",
        soft: "#2A5540",
        strong: "#7BD494",
        heroDesc: "#EDE4CB",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      morocco: {
        footerLink: "#FCFCFC",
        page: "#1D352D",
        surface: "#27473C",
        raised: "#3D534B",
        ink: "#FCFCFC",
        muted: "#FDE3A8",
        accent: "#FFABA1",
        accent2: "#FFABA1",
        line: "#41554E",
        fill: "#00AA86",
        onFill: "#131313",
        soft: "#3D5C51",
        strong: "#FFABA1",
        heroDesc: "#EDEFEE",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      netherlands: {
        footerLink: "#FCD877",
        page: "#06152E",
        surface: "#0C2144",
        raised: "#242E47",
        ink: "#FCD877",
        muted: "#DAB000",
        accent: "#FFAE82",
        accent2: "#FFABA2",
        line: "#35323C",
        fill: "#5594FF",
        onFill: "#131313",
        soft: "#2A3757",
        strong: "#FFAE82",
        heroDesc: "#ECCA73",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      "new-zealand": {
        footerLink: "#D6D6D6",
        page: "#101010",
        surface: "#1E1E1E",
        raised: "#2A2A2A",
        ink: "#D6D6D6",
        muted: "#B0B0B0",
        accent: "#FFABA2",
        accent2: "#FFABA4",
        line: "#2F2F2F",
        fill: "#8989FF",
        onFill: "#131313",
        soft: "#34333D",
        strong: "#FFABA2",
        heroDesc: "#C9C9C9",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      norway: {
        footerLink: "#FDE4A9",
        page: "#152035",
        surface: "#1F2D47",
        raised: "#323A4F",
        ink: "#FDE4A9",
        muted: "#ECC000",
        accent: "#FFABA7",
        accent2: "#FFABA7",
        line: "#3D3E49",
        fill: "#4696FF",
        onFill: "#131313",
        soft: "#36425F",
        strong: "#FFABA7",
        heroDesc: "#EED6A1",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      panama: {
        footerLink: "#FCFCFC",
        page: "#05355C",
        surface: "#0B4472",
        raised: "#345177",
        ink: "#FCFCFC",
        muted: "#FDE4B1",
        accent: "#FFAC9C",
        accent2: "#FFAC9C",
        line: "#3C5477",
        fill: "#0A9AFE",
        onFill: "#131313",
        soft: "#355883",
        strong: "#FFAC9C",
        heroDesc: "#EDEFF2",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      paraguay: {
        footerLink: "#FAD881",
        page: "#041537",
        surface: "#0A2350",
        raised: "#283052",
        ink: "#FAD881",
        muted: "#E0B400",
        accent: "#FFAC99",
        accent2: "#FFAC99",
        line: "#373245",
        fill: "#6E90FF",
        onFill: "#131313",
        soft: "#2F3961",
        strong: "#FFAC99",
        heroDesc: "#EBCB7D",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      portugal: {
        footerLink: "#FDF0D5",
        page: "#0A2E20",
        surface: "#123D2B",
        raised: "#2A493B",
        ink: "#FDF0D5",
        muted: "#F9CD51",
        accent: "#7BD494",
        accent2: "#D6C301",
        line: "#344D3C",
        fill: "#04AB79",
        onFill: "#131313",
        soft: "#2B5241",
        strong: "#7BD494",
        heroDesc: "#EDE3C9",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      qatar: {
        footerLink: "#F7F1F0",
        page: "#510F25",
        surface: "#631632",
        raised: "#6A2E3E",
        ink: "#F7F1F0",
        muted: "#E6CAC8",
        accent: "#FFA9B4",
        accent2: "#FFA9B4",
        line: "#6F3744",
        fill: "#FF598B",
        onFill: "#131313",
        soft: "#783245",
        strong: "#FFA9B4",
        heroDesc: "#EDE3E2",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      "saudi-arabia": {
        footerLink: "#FDECCD",
        page: "#072C19",
        surface: "#0D3D24",
        raised: "#294936",
        ink: "#FDECCD",
        muted: "#F8CC5B",
        accent: "#7BD494",
        accent2: "#7BD494",
        line: "#314B35",
        fill: "#02AC67",
        onFill: "#131313",
        soft: "#2A523B",
        strong: "#7BD494",
        heroDesc: "#ECE0C1",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      scotland: {
        footerLink: "#FDDE94",
        page: "#101B33",
        surface: "#1A2A4A",
        raised: "#2F374F",
        ink: "#FDDE94",
        muted: "#E8BC00",
        accent: "#9CCBFF",
        accent2: "#ABBFFF",
        line: "#3A3944",
        fill: "#5A93FF",
        onFill: "#131313",
        soft: "#353F5F",
        strong: "#96C5F9",
        heroDesc: "#EDD18E",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      senegal: {
        footerLink: "#FDF0D8",
        page: "#062F15",
        surface: "#0C421F",
        raised: "#2B4E34",
        ink: "#FDF0D8",
        muted: "#F8D382",
        accent: "#7BD494",
        accent2: "#CFC503",
        line: "#314E33",
        fill: "#03AD55",
        onFill: "#131313",
        soft: "#2C5737",
        strong: "#7BD494",
        heroDesc: "#ECE3CB",
        heroScrim: "rgba(1,0,1,0.26)",
      },
      "south-africa": {
        footerLink: "#FDD86A",
        page: "#0B1914",
        surface: "#142A20",
        raised: "#293530",
        ink: "#FDD86A",
        muted: "#DEB602",
        accent: "#FCB40C",
        accent2: "#FBB415",
        line: "#333623",
        fill: "#05AA83",
        onFill: "#131313",
        soft: "#2B4038",
        strong: "#FCB40B",
        heroDesc: "#EDCB65",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      "south-korea": {
        footerLink: "#EEEEEE",
        page: "#25252D",
        surface: "#33333D",
        raised: "#414148",
        ink: "#EEEEEE",
        muted: "#CFCFCF",
        accent: "#FFABA4",
        accent2: "#FFABA4",
        line: "#44444B",
        fill: "#788DFF",
        onFill: "#131313",
        soft: "#474859",
        strong: "#FFABA4",
        heroDesc: "#E0E0E1",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      spain: {
        footerLink: "#E6E6E6",
        page: "#231F1F",
        surface: "#332D2D",
        raised: "#3F3B3B",
        ink: "#E6E6E6",
        muted: "#C7C7C7",
        accent: "#FFAC99",
        accent2: "#ECBB01",
        line: "#413E3E",
        fill: "#FF5D71",
        onFill: "#131313",
        soft: "#524040",
        strong: "#FFAC99",
        heroDesc: "#D9D8D8",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      sweden: {
        footerLink: "#FEF1D7",
        page: "#062A4A",
        surface: "#0C3A63",
        raised: "#314766",
        ink: "#FEF1D7",
        muted: "#FBD366",
        accent: "#7CC7FF",
        accent2: "#EABC03",
        line: "#3A4962",
        fill: "#089AFF",
        onFill: "#131313",
        soft: "#324F74",
        strong: "#7FC8FF",
        heroDesc: "#EFE3CE",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      switzerland: {
        footerLink: "#F2E3D0",
        page: "#3D100C",
        surface: "#4F1813",
        raised: "#572B27",
        ink: "#F2E3D0",
        muted: "#E6B887",
        accent: "#FFAC99",
        accent2: "#FFAC99",
        line: "#5D322B",
        fill: "#FF5F58",
        onFill: "#131313",
        soft: "#66302B",
        strong: "#FFAC99",
        heroDesc: "#E7D5C2",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      tunisia: {
        footerLink: "#F3E7DC",
        page: "#4A070D",
        surface: "#5C0C15",
        raised: "#632626",
        ink: "#F3E7DC",
        muted: "#E5BB9D",
        accent: "#FFAC9A",
        accent2: "#FFAC9A",
        line: "#6A302D",
        fill: "#FF5E62",
        onFill: "#131313",
        soft: "#712C2C",
        strong: "#FFAC9A",
        heroDesc: "#E9D9CE",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      turkey: {
        footerLink: "#FAF6F2",
        page: "#5C050A",
        surface: "#700A12",
        raised: "#772A26",
        ink: "#FAF6F2",
        muted: "#ECCDB9",
        accent: "#FFAC9B",
        accent2: "#FFAC9B",
        line: "#7C352E",
        fill: "#FF6057",
        onFill: "#131313",
        soft: "#832F2A",
        strong: "#FFAC9B",
        heroDesc: "#F2E7E2",
        heroScrim: "rgba(1,1,1,0.26)",
      },
      "united-states": {
        footerLink: "#FDE4AD",
        page: "#151F3D",
        surface: "#1F2C52",
        raised: "#333957",
        ink: "#FDE4AD",
        muted: "#EFC100",
        accent: "#9CCBFF",
        accent2: "#FFABA7",
        line: "#3F3D51",
        fill: "#6991FF",
        onFill: "#131313",
        soft: "#394166",
        strong: "#96C5F9",
        heroDesc: "#EED7A6",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      uruguay: {
        footerLink: "#FCFCFC",
        page: "#0B3F56",
        surface: "#12516E",
        raised: "#395E74",
        ink: "#FCFCFC",
        muted: "#F1F1F1",
        accent: "#8FD0FF",
        accent2: "#BFB9FF",
        line: "#3D5D72",
        fill: "#00A1D9",
        onFill: "#131313",
        soft: "#39647E",
        strong: "#87C8F7",
        heroDesc: "#EDF0F1",
        heroScrim: "rgba(1,0,0,0.26)",
      },
      uzbekistan: {
        footerLink: "#FCCF00",
        page: "#030E19",
        surface: "#0A1B2A",
        raised: "#1F2730",
        ink: "#FCCF00",
        muted: "#CCA702",
        accent: "#6FD8EA",
        accent2: "#53DB5D",
        line: "#312C1F",
        fill: "#099DF1",
        onFill: "#131313",
        soft: "#243140",
        strong: "#66D0E2",
        heroDesc: "#EBC20E",
        heroScrim: "rgba(1,0,0,0.26)",
      },
    },
  };
  var EXC = {
    "bosnia-and-herzegovina": "bosnia-herzegovina",
    bosnia: "bosnia-herzegovina",
    "cape-verde": "cape-verde-islands",
    "dr-congo": "congo-dr",
    congo: "congo-dr",
    "korea-republic": "south-korea",
    korea: "south-korea",
    turkiye: "turkey",
    usa: "united-states",
    "cote-d-ivoire": "ivory-coast",
    curacao: "curacao",
  };
  function norm(v) {
    var s = String(v || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return EXC[s] || s;
  }
  var KEYS = [
    ["page", "--fz-page"],
    ["surface", "--fz-surface"],
    ["raised", "--fz-raised"],
    ["ink", "--fz-ink"],
    ["muted", "--fz-muted"],
    ["accent", "--fz-accent"],
    ["accent2", "--fz-accent-2"],
    ["line", "--fz-line"],
    ["fill", "--fz-accent-fill"],
    ["onFill", "--fz-on-fill"],
    ["soft", "--fz-soft"],
    ["strong", "--fz-strong"],
  ];
  window.FZ_PAINT = function (v) {
    try {
      var slug = norm(v),
        h = document.documentElement,
        b = document.body;
      var theme = h.getAttribute("data-theme") === "dark" ? "dark" : "light";
      var m = P[theme] && P[theme][slug];
      if (!slug || !m) {
        h.removeAttribute("data-fz-nation");
        return;
      }
      h.setAttribute("data-fz-nation", slug);
      h.setAttribute("data-fz-mode", theme);
      if (
        b &&
        b.classList &&
        !b.classList.contains("fz-page") &&
        !b.classList.contains("fz-hub")
      )
        b.classList.add("fz-page");
      var st = h.style;
      KEYS.forEach(function (k) {
        if (m[k[0]]) st.setProperty(k[1], m[k[0]]);
      });
      if (b) {
        b.style.setProperty("background-color", m.page, "important");
        b.style.setProperty("color", m.ink, "important");
      }
    } catch (e) {}
  };
  window.addEventListener("fz:theme", function () {
    try {
      var pr = JSON.parse(localStorage.getItem("fz_profile") || "{}");
      if (pr.nation_theme) window.FZ_PAINT(pr.nation_theme);
    } catch (e) {}
  });
})();
/* fz-nation-paint end */
