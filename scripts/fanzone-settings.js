/* ============================================================
   FANZONE-SETTINGS.JS
   Profile management, nation theme (dual-color), data export/import,
   and debug/diagnostic tools for troubleshooting Fan Zone.
   ============================================================ */

(function () {
  "use strict";

  var pendingReset = null;

  // Color name lookup for common national team colors.
  // Falls back to HSV-based naming for any hex not in the curated list.
  var COLOR_NAMES = {
    "#FFFFFF": "White",
    "#000000": "Black",
    "#FF0000": "Red",
    "#FFCC00": "Gold",
    "#FEDF00": "Gold",
    "#FFD700": "Gold",
    "#F1BF00": "Gold",
    "#FDDA24": "Gold",
    "#FCD116": "Gold",
    "#FECC02": "Gold",
    "#FFDE00": "Gold",
    "#FFB300": "Amber",
    "#FF6600": "Orange",
    "#FF8200": "Orange",
    "#FF9933": "Orange",
    "#0055A4": "Blue",
    "#0033A0": "Blue",
    "#003893": "Blue",
    "#0038A8": "Blue",
    "#0039A6": "Blue",
    "#0048E0": "Blue",
    "#005EB8": "Blue",
    "#0065BF": "Blue",
    "#0066CC": "Blue",
    "#006AA7": "Blue",
    "#002868": "Navy",
    "#012169": "Navy",
    "#002B7F": "Navy",
    "#003478": "Navy",
    "#0C4076": "Navy",
    "#11457E": "Navy",
    "#0000FF": "Blue",
    "#007FFF": "Blue",
    "#75AADB": "Sky Blue",
    "#5B8DB8": "Sky Blue",
    "#0099D5": "Sky Blue",
    "#009C3B": "Green",
    "#006600": "Green",
    "#006C35": "Green",
    "#00853F": "Green",
    "#009A44": "Green",
    "#00B140": "Green",
    "#138808": "Green",
    "#239F40": "Green",
    "#006847": "Emerald",
    "#006233": "Forest Green",
    "#006B3F": "Forest Green",
    "#007A4D": "Teal Green",
    "#007A5E": "Teal Green",
    "#008751": "Teal Green",
    "#AA151B": "Red",
    "#CE1124": "Red",
    "#CE1126": "Red",
    "#C1272D": "Red",
    "#BC002D": "Red",
    "#BF0A30": "Red",
    "#C8102E": "Red",
    "#DC143C": "Crimson",
    "#D30731": "Crimson",
    "#8A1538": "Dark Red",
    "#DA291C": "Red",
    "#EF4120": "Red-Orange",
    "#EF3340": "Red-Orange",
    "#EF2B2D": "Red",
    "#E4002B": "Red",
    "#DE2910": "Red",
    "#E70013": "Red",
  };

  function colorName(hex) {
    if (!hex) return "Unknown";
    var key = hex.toUpperCase();
    if (COLOR_NAMES[key]) return COLOR_NAMES[key];

    // Fallback: basic HSV-based naming
    var r = parseInt(hex.slice(1, 3), 16) / 255;
    var g = parseInt(hex.slice(3, 5), 16) / 255;
    var b = parseInt(hex.slice(5, 7), 16) / 255;

    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var d = max - min;
    var h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    var s = max === 0 ? 0 : d / max;
    var v = max;

    if (s < 0.12) return v > 0.85 ? "White" : v > 0.4 ? "Grey" : "Black";
    if (h < 15 || h >= 345) return v < 0.4 ? "Dark Red" : "Red";
    if (h < 35) return "Orange-Red";
    if (h < 50) return "Orange";
    if (h < 65) return v > 0.8 ? "Gold" : "Amber";
    if (h < 90) return "Yellow-Green";
    if (h < 160) return v < 0.35 ? "Dark Green" : "Green";
    if (h < 195) return "Teal";
    if (h < 230) return v < 0.3 ? "Navy" : "Blue";
    if (h < 270) return "Indigo";
    if (h < 300) return "Purple";
    return "Pink";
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
    loadProfile();
    loadNationTheme();
    loadDebug();
    bindEvents();
  }

  // ─── SUB-NAV ────────────────────────────────────────────
  function updateSubNav() {
    var levelEl = document.querySelector(".fz-subnav-level .lvl-num");
    var titleEl = document.querySelector(".fz-subnav-level .lvl-title");
    if (levelEl) levelEl.textContent = FZ.getLevel();
    if (titleEl) titleEl.textContent = FZ.getLevelTitle(FZ.getLevel());
  }

  // ─── PROFILE ─────────────────────────────────────────────
  function loadProfile() {
    var profile = FZ.getProfile();

    // Display name
    var nameInput = document.getElementById("fz-set-display-name");
    if (nameInput) nameInput.value = profile.display_name || "Guest";

    // Avatar initial
    var avatar = document.getElementById("fz-set-avatar");
    if (avatar) {
      var initial = (profile.display_name || "G").charAt(0).toUpperCase();
      avatar.textContent = initial;
    }

    // Anonymous ID
    var idEl = document.getElementById("fz-set-anon-id");
    if (idEl && profile.anonymous_id) {
      var shortId = profile.anonymous_id.substring(0, 8);
      idEl.textContent = "ID: " + shortId + "\u2026";
    }

    // Stats
    setText("fz-set-level", FZ.getLevel());
    setText(
      "fz-set-xp",
      FZ.formatNumber ? FZ.formatNumber(profile.xp || 0) : profile.xp || 0,
    );
    setText("fz-set-games", FZ.getTotalGamesPlayed());
    // Live count from the achievements registry (consistent with the
    // hub and stats pages) rather than the stored profile array, whose
    // length can drift from the real JSON-driven achievement list.
    if (typeof FZ.getAchievementStats === "function") {
      FZ.getAchievementStats().then(function (stats) {
        setText("fz-set-ach", stats.unlocked);
      });
    } else {
      setText("fz-set-ach", (FZ.getAchievements() || []).length);
    }
    setText("fz-set-cards", FZ.getCardCount());

    // Level bar
    var prog = FZ.getLevelProgress();
    var fill = document.getElementById("fz-set-level-fill");
    var text = document.getElementById("fz-set-level-text");
    if (fill) fill.style.width = Math.round(prog.pct) + "%";
    if (text) {
      text.textContent = prog.current_xp + " / " + prog.next_level_xp + " XP";
    }
  }

  // ─── NATION THEME ─────────────────────────────────────────
  function loadNationTheme() {
    var select = document.getElementById("fz-set-nation-theme");
    if (!select) return;

    // Populate nation options from NATION_COLOR_PAIRS (has both colors)
    var pairs = FZ.NATION_COLOR_PAIRS || {};
    var nations = Object.keys(pairs).sort();

    nations.forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      opt.style.background = "#0b0f1e";
      opt.style.color = "#eef1fb";
      select.appendChild(opt);
    });

    // Set current selection from profile
    var profile = FZ.getProfile();
    var current = profile.nation_theme || "";
    select.value = current;

    updateThemePreview(current);
  }

  function updateThemePreview(nationName) {
    var swatchP = document.getElementById("fz-set-theme-swatch-p");
    var swatchS = document.getElementById("fz-set-theme-swatch-s");
    var labelP = document.getElementById("fz-set-theme-label-p");
    var labelS = document.getElementById("fz-set-theme-label-s");
    var labelNation = document.getElementById("fz-set-theme-nation");
    var pairs = FZ.NATION_COLOR_PAIRS || {};

    if (nationName && pairs[nationName]) {
      var pair = pairs[nationName];
      var primary = pair[0];
      var secondary = pair[1];
      var nameP = colorName(primary);
      var nameS = colorName(secondary);

      if (swatchP) {
        swatchP.style.background = primary;
        swatchP.style.boxShadow = "0 0 12px " + primary + "99";
      }
      if (swatchS) {
        swatchS.style.background = secondary;
        swatchS.style.boxShadow = "0 0 12px " + secondary + "99";
      }
      if (labelP)
        labelP.textContent = nameP + "  \u00b7  " + primary.toUpperCase();
      if (labelS)
        labelS.textContent = nameS + "  \u00b7  " + secondary.toUpperCase();
      if (labelNation) labelNation.textContent = nationName;

      // Apply globally via the core function (sets --page-accent, --page-accent-2, --page-accent-soft)
      if (typeof FZ.applyNationTheme === "function") {
        FZ.applyNationTheme();
      }
    } else {
      if (swatchP) {
        swatchP.style.background = "#8a9bb8";
        swatchP.style.boxShadow = "0 0 10px rgba(138, 155, 184, 0.3)";
      }
      if (swatchS) {
        swatchS.style.background = "rgba(0, 212, 255, 0.5)";
        swatchS.style.boxShadow = "0 0 10px rgba(0, 212, 255, 0.2)";
      }
      if (labelP) labelP.textContent = "Default  \u00b7  #8A9BB8";
      if (labelS) labelS.textContent = "Electric Blue  \u00b7  #00D4FF";
      if (labelNation) labelNation.textContent = "Default";

      // Reset CSS vars — on body, not documentElement (same reason as applyNationTheme)
      var body = document.body;
      if (body) {
        body.style.setProperty("--page-accent", "#8a9bb8");
        body.style.setProperty("--page-accent-2", "#00d4ff");
        body.style.setProperty(
          "--page-accent-soft",
          "rgba(138, 155, 184, 0.15)",
        );
      }
    }
  }

  // ─── DEBUG ────────────────────────────────────────────────
  function loadDebug() {
    renderStorageGrid();
    renderRawJSON();
    updateGranularCounts();
  }

  function renderStorageGrid() {
    var grid = document.getElementById("fz-set-storage-grid");
    if (!grid) return;

    var html = "";
    var prefix = "fz_";

    try {
      var keys = Object.keys(localStorage).filter(function (k) {
        return k.startsWith(prefix);
      });

      if (keys.length === 0) {
        html =
          '<p class="fz-set-storage-empty" style="color:var(--ink-muted);font-size:13px;">No Fan Zone data in localStorage.</p>';
      }

      keys.forEach(function (k) {
        var raw = localStorage.getItem(k);
        var size = raw ? raw.length : 0;
        var sizeStr =
          size < 1024 ? size + " B" : (size / 1024).toFixed(1) + " KB";
        var cleanKey = k.replace(prefix, "");
        html +=
          '<div class="fz-set-storage-item">' +
          '<span class="fz-set-storage-key">' +
          FZ.escapeHtml(cleanKey) +
          "</span>" +
          '<span class="fz-set-storage-size">' +
          sizeStr +
          "</span>" +
          "</div>";
      });
    } catch (e) {
      html =
        '<p style="color:#ff8866;font-size:13px;">Error reading localStorage: ' +
        FZ.escapeHtml(e.message) +
        "</p>";
    }

    grid.innerHTML = html;
  }

  function renderRawJSON() {
    var pre = document.getElementById("fz-set-raw-json");
    if (!pre) return;

    var profile = FZ.getProfile();

    // Clean up for display: truncate card arrays for readability
    var display = JSON.parse(JSON.stringify(profile));
    if (display.cards && display.cards.length > 10) {
      display.cards = display.cards.slice(0, 10);
      display.cards.push("... (" + (profile.cards.length - 10) + " more)");
    }
    if (display.achievements && display.achievements.length > 10) {
      display.achievements = display.achievements.slice(0, 10);
      display.achievements.push(
        "... (" + (profile.achievements.length - 10) + " more)",
      );
    }

    try {
      pre.textContent = JSON.stringify(display, null, 2);
    } catch (e) {
      pre.textContent = "Error serializing: " + e.message;
    }
  }

  function updateGranularCounts() {
    var profile = FZ.getProfile();

    // Live count from the achievements registry (consistent with the
    // profile stat tile above and the hub/stats pages).
    if (typeof FZ.getAchievementStats === "function") {
      FZ.getAchievementStats().then(function (stats) {
        setText("fz-granular-ach", stats.unlocked);
      });
    } else {
      setText("fz-granular-ach", (profile.achievements || []).length);
    }

    // Show total plays across all games+modes — more meaningful than the
    // raw number of storage keys ("trivia_classic" etc. mean nothing to
    // a user deciding whether to wipe).
    setText("fz-granular-scores", FZ.getTotalGamesPlayed());

    setText("fz-granular-cards", (profile.cards || []).length);

    setText("fz-granular-xp", FZ.getLevel());

    // FIX: daily challenge state lives in the fz_daily_challenge Store
    // key, NOT in profile.daily_challenge — the old code read the wrong
    // place, so the badge always showed 0. Only count today's challenge.
    var dc = FZ.Store.get("daily_challenge", null);
    var today = new Date().toISOString().split("T")[0];
    setText(
      "fz-granular-daily",
      dc && dc.date === today && dc.completed ? "1" : "0",
    );

    // Easter eggs (15-egg system) — stored in profile.easter_eggs.
    setText("fz-granular-eggs", (FZ.getEasterEggs() || []).length);
  }

  // ─── VALIDATION ──────────────────────────────────────────
  function validateProfile() {
    var profile = FZ.getProfile();
    var issues = [];

    // Required fields
    var required = [
      "display_name",
      "anonymous_id",
      "xp",
      "level",
      "achievements",
      "cards",
      "game_scores",
      "settings",
      "easter_eggs",
    ];

    required.forEach(function (field) {
      if (profile[field] === undefined || profile[field] === null) {
        issues.push("\u2716 Missing field: " + field);
      }
    });

    // Type checks
    if (typeof profile.xp !== "number" || profile.xp < 0) {
      issues.push(
        "\u2716 XP is not a valid non-negative number (got: " +
          profile.xp +
          ")",
      );
    }
    if (typeof profile.level !== "number" || profile.level < 1) {
      issues.push(
        "\u2716 Level is not a valid number \u2265 1 (got: " +
          profile.level +
          ")",
      );
    }
    if (!Array.isArray(profile.achievements)) {
      issues.push("\u2716 Achievements is not an array");
    }
    if (!Array.isArray(profile.cards)) {
      issues.push("\u2716 Cards is not an array");
    }
    if (typeof profile.game_scores !== "object") {
      issues.push("\u2716 Game scores is not an object");
    }
    if (typeof profile.settings !== "object") {
      issues.push("\u2716 Settings is not an object");
    }
    if (!Array.isArray(profile.easter_eggs)) {
      issues.push("\u2716 Easter eggs is not an array");
    }

    // Level/XP consistency check using scaling
    if (typeof FZ.levelFromXP === "function") {
      var expectedLevel = FZ.levelFromXP(profile.xp || 0);
      if (expectedLevel !== profile.level) {
        issues.push(
          "\u26A0 Level mismatch: stored level is " +
            profile.level +
            " but XP " +
            profile.xp +
            " calculates level " +
            expectedLevel +
            " (will auto-correct on next XP gain)",
        );
      }
    }

    // Card ID format check
    if (Array.isArray(profile.cards)) {
      var badCards = profile.cards.filter(function (c) {
        return typeof c !== "string" || !c.startsWith("card_");
      });
      if (badCards.length > 0) {
        issues.push(
          "\u26A0 " +
            badCards.length +
            " card(s) have invalid ID format (not starting with 'card_')",
        );
      }
    }

    // Nation theme check
    if (profile.nation_theme !== null && profile.nation_theme !== "") {
      var pairs = FZ.NATION_COLOR_PAIRS || {};
      if (!pairs[profile.nation_theme]) {
        issues.push(
          "\u26A0 Nation theme '" +
            profile.nation_theme +
            "' is not in the NATION_COLOR_PAIRS map",
        );
      }
    }

    // Display
    var resultsEl = document.getElementById("fz-set-validate-results");
    if (!resultsEl) return;

    if (issues.length === 0) {
      resultsEl.hidden = false;
      resultsEl.className = "fz-set-validate-results valid";
      resultsEl.textContent =
        "\u2714 Profile is valid. All required fields present and correctly typed.";
    } else {
      resultsEl.hidden = false;
      resultsEl.className = "fz-set-validate-results invalid";
      resultsEl.innerHTML = issues.map(FZ.escapeHtml).join("<br>");
    }
  }

  // ─── DATA EXPORT ──────────────────────────────────────────
  function exportData() {
    var profile = FZ.getProfile();
    var dataStr = JSON.stringify(profile, null, 2);
    var blob = new Blob([dataStr], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download =
      "pitch26-fanzone-profile-" +
      new Date().toISOString().split("T")[0] +
      ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Profile exported successfully", "success");
  }

  // ─── DATA IMPORT ──────────────────────────────────────────
  function importData(file) {
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var data = JSON.parse(e.target.result);

        // Basic validation
        if (typeof data !== "object" || data === null) {
          throw new Error("File is not a valid JSON object");
        }
        if (
          typeof data.xp === "undefined" ||
          typeof data.level === "undefined"
        ) {
          throw new Error(
            "File does not look like a Pitch26 profile (missing xp/level)",
          );
        }

        // Merge with defaults to ensure all fields exist
        var merged = Object.assign({}, FZ.getProfile(), data);
        merged.settings = data.settings || FZ.getProfile().settings || {};
        merged.achievements = Array.isArray(data.achievements)
          ? data.achievements
          : [];
        merged.cards = Array.isArray(data.cards) ? data.cards : [];
        merged.game_scores = data.game_scores || {};
        merged.nation_theme = data.nation_theme || null;
        // Defensive coercion for array fields that downstream code
        // (getEasterEggs / visited-page tracking) assumes are arrays.
        merged.easter_eggs = Array.isArray(data.easter_eggs)
          ? data.easter_eggs
          : merged.easter_eggs || [];
        merged.visited_pages = Array.isArray(data.visited_pages)
          ? data.visited_pages
          : merged.visited_pages || [];
        merged.card_dates =
          data.card_dates && typeof data.card_dates === "object"
            ? data.card_dates
            : {};

        // Recalculate level from XP using scaling
        if (typeof FZ.levelFromXP === "function") {
          merged.level = FZ.levelFromXP(merged.xp || 0);
        }

        FZ.saveProfile(merged);
        showToast("Profile imported successfully", "success");

        // Reload UI
        loadProfile();
        loadNationTheme();
        loadDebug();
        updateSubNav();
      } catch (err) {
        showToast("Import failed: " + err.message, "error");
      }
    };
    reader.readAsText(file);
  }

  // ─── RESETS ───────────────────────────────────────────────
  function showResetModal(title, desc, action) {
    pendingReset = action;
    var overlay = document.getElementById("fz-set-modal-overlay");
    var titleEl = document.getElementById("fz-set-modal-title");
    var descEl = document.getElementById("fz-set-modal-desc");

    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;
    if (overlay) overlay.hidden = false;
  }

  function closeResetModal() {
    var overlay = document.getElementById("fz-set-modal-overlay");
    if (overlay) overlay.hidden = true;
    pendingReset = null;
  }

  function confirmReset() {
    if (pendingReset) pendingReset();
    closeResetModal();
  }

  function resetAllData() {
    FZ.Store.clearAll();
    showToast("All Fan Zone data has been reset", "success");
    setTimeout(function () {
      window.location.reload();
    }, 800);
  }

  function granularReset(type) {
    // FIX: the daily challenge lives in its own Store key
    // (fz_daily_challenge), not in the profile — resetting
    // profile.daily_challenge did nothing. Handle it separately.
    if (type === "daily") {
      FZ.Store.remove("daily_challenge");
      showToast("Daily challenge cleared", "success");
      loadProfile();
      loadDebug();
      updateSubNav();
      return;
    }

    var profile = FZ.getProfile();
    var msg = "";

    switch (type) {
      case "achievements":
        profile.achievements = [];
        msg = "Achievements cleared";
        break;
      case "scores":
        profile.game_scores = {};
        msg = "Game scores cleared";
        break;
      case "cards":
        profile.cards = [];
        profile.card_dates = {};
        msg = "Cards cleared";
        break;
      case "xp":
        profile.xp = 0;
        profile.level = 1;
        msg = "XP and level reset to 0";
        break;
      case "eggs":
        profile.easter_eggs = [];
        msg = "Easter eggs cleared";
        break;
      default:
        return;
    }

    FZ.saveProfile(profile);
    showToast(msg, "success");
    loadProfile();
    loadDebug();
    updateSubNav();
  }

  // ─── TOAST ───────────────────────────────────────────────
  function showToast(msg, type) {
    if (typeof FZ.showToast === "function") {
      FZ.showToast({ type: type || "info", title: msg, message: "" });
      return;
    }

    var container = document.getElementById("fz-toast-container");
    if (!container) return;

    var toast = document.createElement("div");
    toast.className = "fz-toast fz-toast-" + (type || "info");
    toast.textContent = msg;
    container.appendChild(toast);

    setTimeout(function () {
      toast.classList.add("fz-toast-out");
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, 2500);
  }

  // ─── COPY JSON ───────────────────────────────────────────
  function copyJSON() {
    var pre = document.getElementById("fz-set-raw-json");
    if (!pre) return;

    var profile = FZ.getProfile();
    var text = JSON.stringify(profile, null, 2);

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          showToast("Profile JSON copied to clipboard", "success");
        })
        .catch(function () {
          showToast("Copy failed", "error");
        });
    } else {
      var textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        showToast("Profile JSON copied to clipboard", "success");
      } catch (e) {
        showToast("Copy failed", "error");
      }
      document.body.removeChild(textarea);
    }
  }

  // ─── EVENT BINDING ────────────────────────────────────────
  function bindEvents() {
    // Name save
    var nameSave = document.getElementById("fz-set-name-save");
    var nameInput = document.getElementById("fz-set-display-name");
    if (nameSave && nameInput) {
      var saveName = function () {
        var name = nameInput.value.trim() || "Guest";
        FZ.updateProfile({ display_name: name });
        var avatar = document.getElementById("fz-set-avatar");
        if (avatar) avatar.textContent = name.charAt(0).toUpperCase();
        showToast("Display name saved", "success");
      };
      nameSave.addEventListener("click", saveName);
      nameInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") saveName();
      });
    }

    // Nation theme
    var nationSelect = document.getElementById("fz-set-nation-theme");
    if (nationSelect) {
      nationSelect.addEventListener("change", function () {
        var nation = this.value;
        FZ.updateProfile({ nation_theme: nation || null });
        updateThemePreview(nation);
        showToast(
          nation ? "Theme set to " + nation : "Theme reset to default",
          "success",
        );
      });
    }

    // Export
    var exportBtn = document.getElementById("fz-set-export");
    if (exportBtn) exportBtn.addEventListener("click", exportData);

    // Import
    var importFile = document.getElementById("fz-set-import-file");
    if (importFile) {
      importFile.addEventListener("change", function () {
        if (this.files && this.files[0]) importData(this.files[0]);
        this.value = "";
      });
    }

    // Full reset
    var resetBtn = document.getElementById("fz-set-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        showResetModal(
          "Reset All Data",
          "This will permanently erase all your Fan Zone progress including XP, achievements, cards, and game scores. This action cannot be undone.",
          resetAllData,
        );
      });
    }

    // Validate
    var validateBtn = document.getElementById("fz-set-validate");
    if (validateBtn) validateBtn.addEventListener("click", validateProfile);

    // Copy JSON
    var copyBtn = document.getElementById("fz-set-copy-json");
    if (copyBtn) copyBtn.addEventListener("click", copyJSON);

    // Granular resets
    document.querySelectorAll(".fz-set-granular-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var type = this.getAttribute("data-reset");
        var labels = {
          achievements: {
            title: "Clear Achievements",
            noun: "your achievements",
          },
          scores: {
            title: "Clear Game Scores",
            noun: "your game scores and play counts",
          },
          cards: { title: "Clear Cards", noun: "your unlocked player cards" },
          xp: {
            title: "Reset XP & Level",
            noun: "your XP and level back to zero",
          },
          daily: {
            title: "Clear Daily Challenge",
            noun: "today's daily challenge",
          },
          eggs: {
            title: "Clear Easter Eggs",
            noun: "your discovered easter eggs",
          },
        };
        var label = labels[type] || {
          title: "Confirm Reset",
          noun: "this data",
        };
        showResetModal(
          label.title,
          "This will " +
            (type === "xp" ? "reset " : "clear ") +
            label.noun +
            ". All other data will be preserved. This action cannot be undone.",
          function () {
            granularReset(type);
          },
        );
      });
    });

    // Modal buttons
    var cancelBtn = document.getElementById("fz-set-modal-cancel");
    if (cancelBtn) cancelBtn.addEventListener("click", closeResetModal);

    var confirmBtn = document.getElementById("fz-set-modal-confirm");
    if (confirmBtn) confirmBtn.addEventListener("click", confirmReset);

    // Click outside modal to close
    var overlay = document.getElementById("fz-set-modal-overlay");
    if (overlay) {
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) closeResetModal();
      });
    }

    // Escape to close modal
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeResetModal();
    });
  }

  // ─── HELPERS ──────────────────────────────────────────────
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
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
