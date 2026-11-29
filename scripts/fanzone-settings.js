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

  // ─── THEME-CARD PROGRESS (FIX: nation cards were invisible here) ──
  // The 9 nation cards, grouped exactly as fanzone_cards.json defines them.
  // Settings does not load the cards JSON, so the groups live here as the
  // single source for the Settings progress panel. If you change the
  // groups in the JSON, change them here too.
  // id = the real card id in fanzone_cards.json — needed to check
  // whether the user already OWNS the card (see renderThemeCardProgress).
  var THEME_CARD_GROUPS = [
    {
      id: "card_v2_0007",
      card: "07/64",
      player: "Vinicius Jr.",
      level: 1,
      themes: ["algeria", "egypt", "iran", "iraq", "jordan", "morocco"],
    },
    {
      id: "card_v2_0014",
      card: "14/64",
      player: "Patrik Schick",
      level: 5,
      themes: [
        "argentina",
        "france",
        "netherlands",
        "portugal",
        "spain",
        "uruguay",
      ],
    },
    {
      id: "card_v2_0021",
      card: "21/64",
      player: "Jean-Ricner Bellegarde",
      level: 5,
      themes: ["australia", "brazil", "mexico", "paraguay", "united-states"],
    },
    {
      id: "card_v2_0028",
      card: "28/64",
      player: "Achraf Hakimi",
      level: 10,
      themes: ["austria", "belgium", "czechia", "england", "germany"],
    },
    {
      id: "card_v2_0035",
      card: "35/64",
      player: "Akram Afif",
      level: 10,
      themes: ["bosnia-herzegovina", "croatia", "tunisia", "turkey"],
    },
    {
      id: "card_v2_0042",
      card: "42/64",
      player: "Isak Hien",
      level: 15,
      themes: [
        "canada",
        "new-zealand",
        "norway",
        "scotland",
        "sweden",
        "switzerland",
      ],
    },
    {
      id: "card_v2_0049",
      card: "49/64",
      player: "Enzo Fernández",
      level: 15,
      themes: ["cape-verde-islands", "colombia", "curacao", "haiti", "panama"],
    },
    {
      id: "card_v2_0056",
      card: "56/64",
      player: "Frenkie de Jong",
      level: 20,
      themes: [
        "congo-dr",
        "ecuador",
        "ghana",
        "ivory-coast",
        "senegal",
        "south-africa",
      ],
    },
    {
      id: "card_v2_0063",
      card: "63/64",
      player: "Raúl Jiménez",
      level: 20,
      themes: ["japan", "qatar", "saudi-arabia", "south-korea", "uzbekistan"],
    },
  ];

  function themeDisplayNameSettings(slug) {
    var nations = window.FZ_NATIONS || [];
    for (var i = 0; i < nations.length; i++) {
      if (nations[i] && nations[i].slug === slug) return nations[i].name;
    }
    var ALIAS = {
      "bosnia-herzegovina": "Bosnia & Herzegovina",
      "cape-verde-islands": "Cape Verde",
      "congo-dr": "DR Congo",
      "ivory-coast": "Ivory Coast",
      "south-africa": "South Africa",
      "south-korea": "South Korea",
      "saudi-arabia": "Saudi Arabia",
      "united-states": "United States",
      "new-zealand": "New Zealand",
      czechia: "Czechia",
      curacao: "Curaçao",
    };
    if (ALIAS[slug]) return ALIAS[slug];
    return String(slug || "")
      .replace(/-/g, " ")
      .replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
  }

  // Renders "Card 07/64 Vinicius Jr. — 3/6 themes" + remaining list + a
  // one-click "Apply next theme" button, directly under the theme picker.
  // This is the fix for "I changed the theme and had no idea it counted".
  function renderThemeCardProgress() {
    var host = document.getElementById("fz-set-theme-card-progress");
    var select = document.getElementById("fz-set-nation-theme");
    if (!select) return;
    if (!host) {
      host = document.createElement("div");
      host.id = "fz-set-theme-card-progress";
      host.className = "fz-set-theme-card-progress";
      // Insert right after the theme preview block, or after the select.
      var preview = document.getElementById("fz-set-theme-preview");
      if (preview && preview.parentNode)
        preview.parentNode.insertBefore(host, preview.nextSibling);
      else select.parentNode.insertBefore(host, select.nextSibling);
    }
    var usedRaw =
      (typeof FZ.getThemesUsed === "function" ? FZ.getThemesUsed() : []) || [];
    var used = usedRaw.map(function (x) {
      return String(x)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
    });
    var norm = function (s) {
      return String(s)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
    };
    var level = FZ.getLevel();
    // FIX: sync with actual progress. BEFORE, "complete" only meant
    // themes+level were met — it never checked whether the card was
    // already in profile.cards. So an existing user who had already
    // collected #07 / #14 / #21 (via Player Cards) still saw
    // "Done — open Player Cards to collect it", which reads as if the
    // card is still uncollected. New users never noticed because they
    // hit "complete" before "collected" and the two states looked the same.
    // Use FZ.hasCard() when available, fall back to profile.cards.
    var owned = [];
    try {
      if (typeof FZ.hasCard === "function") {
        owned = THEME_CARD_GROUPS.filter(function (g) {
          return FZ.hasCard(g.id);
        }).map(function (g) {
          return g.id;
        });
      } else if (typeof FZ.getCards === "function") {
        owned = FZ.getCards() || [];
      } else if (typeof FZ.getProfile === "function") {
        owned = FZ.getProfile().cards || [];
      }
    } catch (e) {
      owned = [];
    }
    var html = '<h4 class="fz-set-theme-card-title">🎴 Nation-theme cards</h4>';
    html +=
      '<p class="fz-set-theme-card-sub">Changing the theme counts instantly. Each card needs its whole group, plus its level.</p>';
    var anyIncomplete = false;
    THEME_CARD_GROUPS.forEach(function (g) {
      var collected = owned.indexOf(g.id) !== -1;
      // FIX: owned => themes counted. If you own the card, its whole
      // group counts as explored, even if themes_used is missing those
      // entries (legacy unlock). Without this, a collected card could
      // render as "2/6 themes" next to "Collected" — contradictory.
      // Core v2 backfills themes_used from owned cards on load, so
      // this is belt-and-braces for anyone still on the old core.
      var done, left;
      if (collected) {
        done = g.themes.slice();
        left = [];
      } else {
        done = g.themes.filter(function (t) {
          return used.indexOf(norm(t)) !== -1;
        });
        left = g.themes.filter(function (t) {
          return used.indexOf(norm(t)) === -1;
        });
      }
      var levelOk = level >= g.level;
      var complete = left.length === 0 && levelOk;
      // Collected outranks complete: a collected card is never "to collect".
      if (!complete && !collected) anyIncomplete = true;
      html +=
        '<div class="fz-set-theme-card-row' +
        (collected ? " collected" : complete ? " complete" : "") +
        '">';
      html +=
        '<div class="fz-set-theme-card-head"><strong>#' +
        g.card +
        " " +
        g.player +
        "</strong>";
      html +=
        "<span>" +
        done.length +
        " / " +
        g.themes.length +
        " themes" +
        (levelOk ? "" : " · needs level " + g.level) +
        "</span></div>";
      if (collected) {
        html +=
          '<div class="fz-set-theme-card-left">✅ Collected — you own this card.</div>';
      } else if (complete) {
        html +=
          '<div class="fz-set-theme-card-left">✅ Done — open Player Cards to collect it.</div>';
      } else if (left.length) {
        html +=
          '<div class="fz-set-theme-card-left">Still to try: ' +
          left.map(themeDisplayNameSettings).join(", ") +
          "</div>";
        // One-click next theme: the antidote to cycling 48 nations by hand.
        html +=
          '<button type="button" class="fz-set-theme-next-btn" data-theme-slug="' +
          left[0] +
          '">Apply next: ' +
          themeDisplayNameSettings(left[0]) +
          " →</button>";
      } else {
        html +=
          '<div class="fz-set-theme-card-left">Themes done — reach level ' +
          g.level +
          " to unlock.</div>";
      }
      html += "</div>";
    });
    if (!anyIncomplete)
      html +=
        '<p class="fz-set-theme-card-sub">All theme groups tried. Collect any remaining cards on the Player Cards page.</p>';
    host.innerHTML = html;
    host.querySelectorAll(".fz-set-theme-next-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var slug = btn.getAttribute("data-theme-slug");
        var sel = document.getElementById("fz-set-nation-theme");
        if (sel) {
          sel.value = slug;
          sel.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    });
  }

  // ─── NATION THEME ─────────────────────────────────────────
  function loadNationTheme() {
    var select = document.getElementById("fz-set-nation-theme");
    if (!select) return;

    /* Only the 48 nations that qualified. The old list came from NATION_COLOR_PAIRS, a
       legacy 11-nation map with invented names and colours, which is why the dropdown did
       not match the themes the Fan Zone actually renders. */
    /* Hard allowlist. The dropdown must never depend on a generated data file being fresh:
       a stale copy used to leak nations that did not qualify (Russia, Nigeria, Italy). These
       48 slugs are the qualified field, and anything not in this list is dropped on the way
       in, whatever window.FZ_NATIONS happens to contain. */
    var QUALIFIED = [
      "algeria",
      "argentina",
      "australia",
      "austria",
      "belgium",
      "bosnia-herzegovina",
      "brazil",
      "canada",
      "cape-verde-islands",
      "colombia",
      "croatia",
      "curacao",
      "czechia",
      "congo-dr",
      "ecuador",
      "egypt",
      "england",
      "france",
      "germany",
      "ghana",
      "haiti",
      "iran",
      "iraq",
      "ivory-coast",
      "japan",
      "jordan",
      "mexico",
      "morocco",
      "netherlands",
      "new-zealand",
      "norway",
      "panama",
      "paraguay",
      "portugal",
      "qatar",
      "saudi-arabia",
      "scotland",
      "senegal",
      "south-africa",
      "south-korea",
      "spain",
      "sweden",
      "switzerland",
      "tunisia",
      "turkey",
      "united-states",
      "uruguay",
      "uzbekistan",
    ];
    /* A data file may key nations by slug (current) or by display name (legacy copies).
       Matching on slug alone emptied the dropdown on a stale file, so every entry is
       normalised to a slug first, with the awkward names aliased. */
    function slugOf(n) {
      if (n.slug) return n.slug;
      var raw = String(n.name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      var s = raw.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      var ALIAS = {
        "bosnia-and-herzegovina": "bosnia-herzegovina",
        bosnia: "bosnia-herzegovina",
        "cape-verde": "cape-verde-islands",
        congo: "congo-dr",
        "dr-congo": "congo-dr",
        "democratic-republic-of-congo": "congo-dr",
        "korea-republic": "south-korea",
        korea: "south-korea",
        turkiye: "turkey",
        usa: "united-states",
        "united-states-of-america": "united-states",
        "cote-d-ivoire": "ivory-coast",
        curacao: "curacao",
      };
      return ALIAS[s] || s;
    }
    var nations = (window.FZ_NATIONS || [])
      .map(function (n) {
        if (!n) return null;
        return n.slug ? n : Object.assign({}, n, { slug: slugOf(n) });
      })
      .filter(function (n) {
        return n && QUALIFIED.indexOf(n.slug) >= 0;
      })
      .sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name));
      });

    select.innerHTML = '<option value="">None (Default)</option>';
    nations.forEach(function (n) {
      var opt = document.createElement("option");
      opt.value = n.slug;
      opt.textContent = n.name + " · " + n.tla;
      select.appendChild(opt);
    });

    var profile = FZ.getProfile();
    var current = profile.nation_theme || "";
    // accept a legacy display name as well as a slug
    if (
      current &&
      !nations.some(function (n) {
        return n.slug === current;
      })
    ) {
      var byName = nations.filter(function (n) {
        return n.name.toLowerCase() === String(current).toLowerCase();
      })[0];
      current = byName ? byName.slug : "";
    }
    select.value = current;
    updateThemePreview(current);
    renderThemeCardProgress();
  }

  function updateThemePreview(nationName) {
    var labelNation = document.getElementById("fz-set-theme-nation");
    var wrap = document.querySelector(".fz-set-theme-preview-colors");
    var nations = window.FZ_NATIONS || [];
    var n = nations.filter(function (x) {
      return x.slug === nationName;
    })[0];

    // a third swatch for the kit's third colour, added once
    if (wrap && !document.getElementById("fz-set-theme-swatch-t")) {
      var item = document.createElement("div");
      item.className = "fz-set-theme-color-item";
      item.innerHTML =
        '<span class="fz-set-theme-swatch" id="fz-set-theme-swatch-t"></span>' +
        '<span class="fz-set-theme-color-label" id="fz-set-theme-label-t"></span>';
      wrap.appendChild(item);
    }

    var rows = [
      ["p", "Shirt", n ? n.kit.shirt : "#8A9BB8"],
      ["s", "Trim", n ? n.kit.trim : "#00D4FF"],
      ["t", "Third", n ? n.kit.third : "#141A2B"],
    ];

    rows.forEach(function (row) {
      var sw = document.getElementById("fz-set-theme-swatch-" + row[0]);
      var lb = document.getElementById("fz-set-theme-label-" + row[0]);
      if (sw) {
        sw.style.background = row[2];
        sw.style.boxShadow = "0 0 12px " + row[2] + "66";
      }
      if (lb)
        lb.textContent = row[1] + " \u00b7 " + String(row[2]).toUpperCase();
    });

    if (labelNation) {
      labelNation.textContent = n ? n.name + " \u00b7 " + n.tla : "Default";
      labelNation.title = n ? n.note : "";
    }
    /* The option detail is the theme itself: its designed light paper, its night anchor, its
       own type pairing and the crest and weave it wears. fz-nations-data.js carries all four,
       so the copy can never describe a theme that no longer renders. */
    var detailOf = function (x) {
      if (!x) return "";
      if (x.detail) return x.detail;
      var bits = [];
      if (x.paper && x.night)
        bits.push(
          "light " +
            x.paper.toUpperCase() +
            " \u00b7 night " +
            x.night.toUpperCase(),
        );
      if (x.fonts) bits.push(x.fonts.display + " / " + x.fonts.body);
      if (x.frame) bits.push(x.frame + " crest \u00b7 " + x.weave + " weave");
      return bits.join(" \u00b7 ");
    };
    var preview = document.getElementById("fz-set-theme-preview");
    if (preview) preview.setAttribute("data-note", n ? n.note : "");

    /* The note says what the theme is made of (kit colours, type, motif), so the options
       carry accurate detail instead of a name and two swatches. */
    var note = document.getElementById("fz-set-theme-note");
    if (!note && preview) {
      note = document.createElement("p");
      note.id = "fz-set-theme-note";
      note.style.margin = "6px 0 0";
      note.style.fontSize = "12px";
      note.style.lineHeight = "1.45";
      note.style.opacity = "0.8";
      note.style.color = "var(--fz-ink, currentColor)";
      preview.appendChild(note);
    }
    if (note) {
      note.textContent = n
        ? n.note + " \u00b7 " + detailOf(n)
        : "The site's own palette, no nation applied.";
    }
  }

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
    // Daily Challenge was removed from the site, so there is no daily
    // count to show here. Do NOT re-add a dc / daily_challenge read here
    // (via FZ.Store or FZ.getDailyChallenge) — that would resurrect a
    // removed feature and keep reading the stale fz_daily_challenge key.
    // If the settings HTML still has a #fz-granular-daily row, delete
    // that row from the HTML — this JS no longer touches it.

    // Easter eggs — stored in profile.easter_eggs, pruned to the live
    // catalogue (14 eggs) by FZ.getEasterEggs() in fanzone-core.js.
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
      var validSlugs = (window.FZ_NATIONS || []).map(function (n) {
        return n.slug;
      });
      if (validSlugs.length && validSlugs.indexOf(profile.nation_theme) < 0) {
        issues.push(
          "\u26A0 Nation theme '" +
            profile.nation_theme +
            "' is not one of the 48 qualified nations",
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
        // Drop deleted egg ids (night_owl, early_bird, ...) from imports
        // so an old export can't resurrect them.
        if (typeof FZ.getEggCatalog === "function") {
          var liveEggs = FZ.getEggCatalog();
          merged.easter_eggs = merged.easter_eggs.filter(function (id) {
            return liveEggs.indexOf(id) !== -1;
          });
        }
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
    // No "daily" case: Daily Challenge was removed from the site, so
    // there is nothing to clear. A button with data-reset="daily" would
    // fall through to `default: return` below. Delete that button
    // from the settings HTML.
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
        // FIX: capture state BEFORE the update, so the toast can tell
        // "new theme" apart from "reused theme". BEFORE, the handler
        // always said "counted toward nation-theme cards" even when
        // re-picking a theme already in themes_used.
        var prevTheme = "";
        var prevUsed = [];
        try {
          if (typeof FZ.getProfile === "function")
            prevTheme = FZ.getProfile().nation_theme || "";
          if (typeof FZ.getThemesUsed === "function")
            prevUsed = FZ.getThemesUsed() || [];
        } catch (e) {}
        var normT = function (s) {
          return String(s)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");
        };
        var isNewTheme =
          !!nation && prevUsed.map(normT).indexOf(normT(nation)) === -1;
        var themeChanged = normT(nation || "") !== normT(prevTheme || "");
        FZ.updateProfile({ nation_theme: nation || null });
        /* Re-skin in place. The skins are attribute-keyed, so flipping data-fz-nation
           repaints every token, and the boot settle re-letters the atoms CSS cannot
           reach. Without this the page kept the old theme until a reload. */
        if (window.FZ_APPLY_NATION) window.FZ_APPLY_NATION(nation);
        updateThemePreview(nation);
        renderThemeCardProgress();
        // FIX: toast now reflects what actually happened.
        // - No nation -> "Theme reset to default"
        // - Same value re-picked -> "already set", NOT "counted"
        // - Switched to a theme already in themes_used -> "already counted"
        // - Switched to a brand-new theme -> "counted toward nation-theme cards"
        // BEFORE, every change said "counted", even reusing Algeria for
        // the 10th time. Card-unlock toasts come from addCard() in core,
        // so this handler no longer invents a second "X cards unlocked"
        // toast from checkCardUnlocks() — that double-toast + double-check
        // was also why the count was unreliable (core already unlocked
        // in updateProfile, so this second check usually returned 0).
        if (!nation) {
          showToast("Theme reset to default", "success");
        } else if (!themeChanged) {
          showToast("Theme already set to " + nation, "success");
        } else if (isNewTheme) {
          showToast(
            "Theme set to " + nation + " — counted toward nation-theme cards",
            "success",
          );
        } else {
          // Reused theme: plain confirmation only, no "already counted" suffix.
          showToast("Theme set to " + nation, "success");
        }
        // Keep one fire-and-forget unlock check for anyone still on the
        // pre-fix core (which did not unlock inside updateProfile). On
        // the fixed core this is a harmless no-op: cards are already
        // collected, so it returns 0 and shows no toast.
        if (typeof FZ.checkCardUnlocks === "function") {
          try {
            var r = FZ.checkCardUnlocks();
            if (r && typeof r.catch === "function") r.catch(function () {});
          } catch (e) {}
        }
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
