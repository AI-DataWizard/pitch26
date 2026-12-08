/* ============================================================
   FANZONE-CARDS.JS — Player Cards collection gallery
   64 cards × 48 nations × 5 rarity tiers
   Features: dual nation-colored cards, click modals with
   progress tracking, advanced filter & sort system, Legend reward
   ============================================================ */

(function () {
  "use strict";

  // ─── STATE ─────────────────────────────────────────────
  var cardsData = null;
  var statsData = null;
  var playerLookup = {};
  var collectedSet = {};
  var allNations = [];
  var visibleCount = 0;
  var PAGE_SIZE = 64;

  // Filter state
  var filters = {
    rarity: "all",
    nation: "all",
    position: "all",
    unlockType: "all",
    unlockGame: "all",
    search: "",
    sort: "number",
  };

  // ─── DOM ────────────────────────────────────────────────
  var el = {};
  function cacheElements() {
    el.grid = document.getElementById("fz-cards-grid");
    el.collectedCount = document.getElementById("fz-cards-collected");
    el.totalCount = document.getElementById("fz-cards-total");
    el.progressPct = document.getElementById("fz-cards-progress");
    el.rarityFilters = document.getElementById("fz-cards-filters");
    el.searchInput = document.getElementById("fz-cards-search");
    el.sortSelect = document.getElementById("fz-cards-sort");
    el.filterToggle = document.getElementById("fz-cards-filter-toggle");
    el.advancedFilters = document.getElementById("fz-cards-advanced-filters");
    el.nationSelect = document.getElementById("fz-cards-filter-nation");
    el.positionGroup = document.getElementById("fz-cards-filter-position");
    el.unlockTypeSelect = document.getElementById(
      "fz-cards-filter-unlock-type",
    );
    el.unlockGameSelect = document.getElementById(
      "fz-cards-filter-unlock-game",
    );
    el.resetBtn = document.getElementById("fz-cards-filter-reset");
    el.resultCount = document.getElementById("fz-cards-filter-result-count");
    el.legendBanner = document.getElementById("fz-cards-legend-banner");
    el.loadMoreBtn = document.getElementById("fz-cards-load-more");
  }

  // ─── NATION COLOR HELPERS ──────────────────────────────
  function getNationColors(nation) {
    var pairs = FZ.NATION_COLOR_PAIRS || {};
    var fallback = FZ.NATION_COLORS || {};
    if (pairs[nation]) return pairs[nation];
    if (fallback[nation]) return [fallback[nation], fallback[nation]];
    return ["#666666", "#333333"];
  }

  // ─── PLAYER PHOTO RESOLUTION ────────────────────────────
  //   1. player.image_url (pre-verified at build time in the 2026-09
  //      data audit; a missing URL means no English Wikipedia page)
  //   2. Initials placeholder (onerror or no URL)
  function getInitials(name) {
    if (!name) return "";
    return name
      .split(" ")
      .map(function (n) {
        return n[0];
      })
      .join("")
      .substring(0, 2)
      .toUpperCase();
  }

  function hydrateCardPhoto(wrap, player, playerName) {
    if (!wrap) return;
    var initials = getInitials(playerName);
    var showInitials = function () {
      wrap.innerHTML =
        '<span class="fz-card-placeholder">' + initials + "</span>";
    };
    var imgUrl = (player && player.image_url) || "";
    if (imgUrl) {
      var img = document.createElement("img");
      img.src = imgUrl;
      img.alt = playerName;
      img.loading = "lazy";
      img.onerror = showInitials;
      wrap.innerHTML = "";
      wrap.appendChild(img);
    } else {
      showInitials();
    }
  }

  // ─── INIT ──────────────────────────────────────────────
  function init() {
    cacheElements();
    FZ.cleanCardsArray();

    // ── Rarity quick filters ──
    if (el.rarityFilters) {
      el.rarityFilters.addEventListener("click", function (e) {
        var btn = e.target.closest(".fz-cards-filter-btn");
        if (!btn) return;
        filters.rarity = btn.dataset.rarity;
        el.rarityFilters
          .querySelectorAll(".fz-cards-filter-btn")
          .forEach(function (b) {
            b.classList.toggle("selected", b === btn);
          });
        visibleCount = 0;
        renderGrid();
      });
    }

    // ── Search ──
    if (el.searchInput) {
      el.searchInput.addEventListener("input", function () {
        filters.search = el.searchInput.value.trim().toLowerCase();
        visibleCount = 0;
        renderGrid();
      });
    }

    // ── Sort dropdown ──
    if (el.sortSelect) {
      el.sortSelect.addEventListener("change", function () {
        filters.sort = el.sortSelect.value;
        visibleCount = 0;
        renderGrid();
      });
    }

    // ── Advanced filter toggle ──
    if (el.filterToggle) {
      el.filterToggle.addEventListener("click", function () {
        var isOpen = el.advancedFilters.style.display !== "none";
        el.advancedFilters.style.display = isOpen ? "none" : "block";
        el.filterToggle.classList.toggle("active", !isOpen);
        el.filterToggle.setAttribute("aria-expanded", String(!isOpen));
      });
    }

    // ── Position filter buttons ──
    if (el.positionGroup) {
      el.positionGroup.addEventListener("click", function (e) {
        var btn = e.target.closest(".fz-cards-mini-btn");
        if (!btn) return;
        filters.position = btn.dataset.position;
        el.positionGroup
          .querySelectorAll(".fz-cards-mini-btn")
          .forEach(function (b) {
            b.classList.toggle("selected", b === btn);
          });
        visibleCount = 0;
        renderGrid();
      });
    }

    // ── Nation / Unlock type / Unlock game selects ──
    [el.nationSelect, el.unlockTypeSelect, el.unlockGameSelect].forEach(
      function (sel) {
        if (!sel) return;
        sel.addEventListener("change", function () {
          if (sel === el.nationSelect) filters.nation = sel.value;
          if (sel === el.unlockTypeSelect) filters.unlockType = sel.value;
          if (sel === el.unlockGameSelect) filters.unlockGame = sel.value;
          visibleCount = 0;
          renderGrid();
        });
      },
    );

    // ── Reset all filters ──
    if (el.resetBtn) {
      el.resetBtn.addEventListener("click", resetFilters);
    }

    // Build collected set
    FZ.getCards().forEach(function (c) {
      if (typeof c === "string") collectedSet[c] = true;
    });

    // Check for newly unlocked cards on page load
    FZ.checkCardUnlocks().then(function (count) {
      if (count > 0) {
        FZ.getCards().forEach(function (c) {
          if (typeof c === "string") collectedSet[c] = true;
        });
        renderGrid();
        updateStats();
        renderLegendBanner();
      }
    });

    // Load data files
    Promise.all([
      fetch("../data/fanzone_cards.json").then(function (r) {
        return r.json();
      }),
      fetch("../data/fanzone_stats.json").then(function (r) {
        return r.json();
      }),
    ])
      .then(function (results) {
        cardsData = results[0];
        statsData = results[1];

        // Build player lookup + nation list
        if (statsData && statsData.players) {
          statsData.players.forEach(function (p) {
            playerLookup[p.player_id] = {
              name: p.name,
              nation: p.nation,
              position: p.position,
              stats: p.stats || {},
            };
            if (allNations.indexOf(p.nation) === -1) allNations.push(p.nation);
          });
          allNations.sort();
          populateNationDropdown();
        }

        // Also load players.json for images + wiki URLs
        fetch("../data/players.json")
          .then(function (r) {
            return r.json();
          })
          .then(function (pdata) {
            pdata.players.forEach(function (squad) {
              if (Array.isArray(squad)) {
                squad.forEach(function (p) {
                  if (playerLookup[p.id]) {
                    playerLookup[p.id].image_url = p.wikipedia_image_url || "";
                    playerLookup[p.id].wiki_url = p.wikipedia_url || "";
                  } else {
                    playerLookup[p.id] = {
                      name: p.name,
                      nation: p.team_name,
                      position: p.position,
                      image_url: p.wikipedia_image_url || "",
                      wiki_url: p.wikipedia_url || "",
                      stats: {},
                    };
                  }
                });
              }
            });
            renderGrid();
            updateStats();
            renderLegendBanner();
          })
          .catch(function () {
            renderGrid();
            updateStats();
            renderLegendBanner();
          });
      })
      .catch(function (err) {
        console.error("[Cards] Failed to load:", err);
        el.grid.innerHTML =
          '<div class="fz-empty-state"><p class="fz-empty-state-text">Failed to load cards. Please refresh.</p></div>';
      });

    FZ.renderSubNav("cards");
  }

  // ─── POPULATE NATION DROPDOWN ───────────────────────────
  function populateNationDropdown() {
    if (!el.nationSelect) return;
    // Keep the "All Nations" option, add each nation
    allNations.forEach(function (n) {
      var opt = document.createElement("option");
      opt.value = n;
      opt.textContent = n;
      el.nationSelect.appendChild(opt);
    });
  }

  // ─── RESET ALL FILTERS ──────────────────────────────────
  function resetFilters() {
    filters = {
      rarity: "all",
      nation: "all",
      position: "all",
      unlockType: "all",
      unlockGame: "all",
      search: "",
      sort: "number",
    };

    // Reset UI
    if (el.rarityFilters) {
      el.rarityFilters
        .querySelectorAll(".fz-cards-filter-btn")
        .forEach(function (b) {
          b.classList.toggle("selected", b.dataset.rarity === "all");
        });
    }
    if (el.searchInput) el.searchInput.value = "";
    if (el.sortSelect) el.sortSelect.value = "number";
    if (el.nationSelect) el.nationSelect.value = "all";
    if (el.unlockTypeSelect) el.unlockTypeSelect.value = "all";
    if (el.unlockGameSelect) el.unlockGameSelect.value = "all";
    if (el.positionGroup) {
      el.positionGroup
        .querySelectorAll(".fz-cards-mini-btn")
        .forEach(function (b) {
          b.classList.toggle("selected", b.dataset.position === "all");
        });
    }

    visibleCount = 0;
    renderGrid();
  }

  // ─── APPLY FILTERS ─────────────────────────────────────
  var _gameFilterBuilt = false;
  function populateGameFilter() {
    if (_gameFilterBuilt || !el.unlockGameSelect) return;
    if (!cardsData || !cardsData.cards) return;
    var games = {};
    cardsData.cards.forEach(function (c) {
      cardParts(c).forEach(function (p) {
        if (p && p.game) games[p.game] = true;
      });
    });
    var names = Object.keys(games).sort();
    if (!names.length) return;
    var html = '<option value="all">All Games</option>';
    names.forEach(function (g) {
      html += '<option value="' + g + '">' + _gameLabel(g) + "</option>";
    });
    el.unlockGameSelect.innerHTML = html;
    _gameFilterBuilt = true;
  }

  function getFilteredCards() {
    if (!cardsData || !cardsData.cards) return [];
    populateGameFilter();

    var filtered = cardsData.cards.filter(function (card) {
      // Rarity / collection status filter
      if (filters.rarity === "locked") {
        if (collectedSet[card.id]) return false;
      } else if (filters.rarity === "collected") {
        if (!collectedSet[card.id]) return false;
      } else if (filters.rarity !== "all") {
        if (card.rarity !== filters.rarity) return false;
      }

      // Nation filter
      if (filters.nation !== "all") {
        var player = playerLookup[card.player_id] || {};
        if ((player.nation || "") !== filters.nation) return false;
      }

      // Position filter
      if (filters.position !== "all") {
        var p = playerLookup[card.player_id] || {};
        if ((p.position || "") !== filters.position) return false;
      }

      // Unlock type filter — composite rules, so test the parts
      if (!cardMatchesType(card, filters.unlockType)) return false;

      // Unlock game filter — same, keyed to each part's game
      if (!cardMatchesGame(card, filters.unlockGame)) return false;

      // Search
      if (filters.search) {
        var pl = playerLookup[card.player_id] || {};
        var playerName = (pl.name || "").toLowerCase();
        var flavor = (card.flavor_text || "").toLowerCase();
        var condition = getDisplayCondition(card).toLowerCase();
        if (
          !playerName.includes(filters.search) &&
          !flavor.includes(filters.search) &&
          !condition.includes(filters.search)
        ) {
          return false;
        }
      }

      return true;
    });

    // Apply sorting
    return sortCards(filtered);
  }

  // ─── SORT CARDS ────────────────────────────────────────
  function sortCards(cards) {
    var sorted = cards.slice();
    var rarityOrder = { bronze: 0, silver: 1, gold: 2, diamond: 3, rainbow: 4 };

    switch (filters.sort) {
      case "number":
        sorted.sort(function (a, b) {
          return parseInt(a.card_number) - parseInt(b.card_number);
        });
        break;

      case "rarity_asc":
        sorted.sort(function (a, b) {
          return (rarityOrder[a.rarity] || 0) - (rarityOrder[b.rarity] || 0);
        });
        break;

      case "rarity_desc":
        sorted.sort(function (a, b) {
          return (rarityOrder[b.rarity] || 0) - (rarityOrder[a.rarity] || 0);
        });
        break;

      case "name_asc":
        sorted.sort(function (a, b) {
          var aName = (playerLookup[a.player_id] || {}).name || "";
          var bName = (playerLookup[b.player_id] || {}).name || "";
          return aName.localeCompare(bName);
        });
        break;

      case "name_desc":
        sorted.sort(function (a, b) {
          var aName = (playerLookup[a.player_id] || {}).name || "";
          var bName = (playerLookup[b.player_id] || {}).name || "";
          return bName.localeCompare(aName);
        });
        break;

      case "nation":
        sorted.sort(function (a, b) {
          var aNation = (playerLookup[a.player_id] || {}).nation || "";
          var bNation = (playerLookup[b.player_id] || {}).nation || "";
          if (aNation === bNation) {
            var aName = (playerLookup[a.player_id] || {}).name || "";
            var bName = (playerLookup[b.player_id] || {}).name || "";
            return aName.localeCompare(bName);
          }
          return aNation.localeCompare(bNation);
        });
        break;

      case "collected_first":
        sorted.sort(function (a, b) {
          var aC = collectedSet[a.id] ? 0 : 1;
          var bC = collectedSet[b.id] ? 0 : 1;
          if (aC !== bC) return aC - bC;
          return parseInt(a.card_number) - parseInt(b.card_number);
        });
        break;

      case "locked_first":
        sorted.sort(function (a, b) {
          var aL = collectedSet[a.id] ? 1 : 0;
          var bL = collectedSet[b.id] ? 1 : 0;
          if (aL !== bL) return aL - bL;
          return parseInt(a.card_number) - parseInt(b.card_number);
        });
        break;
    }

    return sorted;
  }

  // ─── RENDER GRID ───────────────────────────────────────
  function renderGrid(append) {
    if (!cardsData || !cardsData.cards) return;

    var filtered = getFilteredCards();
    if (!append) visibleCount = PAGE_SIZE;
    var toShow = filtered.slice(0, visibleCount);

    // Update result count
    if (el.resultCount) {
      el.resultCount.textContent =
        filtered.length +
        " card" +
        (filtered.length !== 1 ? "s" : "") +
        " found";
    }

    el.grid.innerHTML = "";

    toShow.forEach(function (card) {
      var isCollected = !!collectedSet[card.id];
      var player = playerLookup[card.player_id] || {};
      var playerName = player.name || "Unknown Player";
      var nation = player.nation || "";
      var colors = getNationColors(nation);
      var primary = colors[0];
      var secondary = colors[1];

      var cardEl = document.createElement("div");
      cardEl.className =
        "fz-card-item rarity-" + card.rarity + (isCollected ? "" : " locked");
      cardEl.style.setProperty("--nation-color", primary);
      cardEl.style.setProperty("--nation-color-2", secondary);
      cardEl.setAttribute("data-card-id", card.id);
      cardEl.setAttribute("role", "button");
      cardEl.setAttribute("tabindex", "0");

      var html = "";

      // Dual nation color strip — gradient from primary to secondary
      html +=
        '<div class="fz-card-nation-strip" style="background: linear-gradient(90deg, ' +
        primary +
        ", " +
        secondary +
        ')"></div>';

      // Card number badge
      html += '<span class="fz-card-number">' + card.card_number + "</span>";

      // Rarity badge
      html +=
        '<span class="fz-card-rarity-badge ' +
        card.rarity +
        '">' +
        card.rarity +
        "</span>";

      // Image area — rendered as an empty wrapper keyed by card id
      // (not player name — names aren't guaranteed unique across the
      // 1,248-card set), filled in by hydrateCardPhoto() once this
      // markup actually lands in the DOM. The fetch can't resolve
      // before the string is built, so it can't be spliced in here.
      html += '<div class="fz-card-image">';
      if (isCollected) {
        html +=
          '<div class="fz-card-photo-wrap" data-card-photo-id="' +
          card.id +
          '"></div>';
      } else {
        html += '<span class="fz-card-placeholder">?</span>';
      }
      html += "</div>";

      // Lock overlay
      if (!isCollected) {
        html += '<div class="fz-card-lock-overlay">';
        html += '<span class="fz-card-lock-icon">🔒</span>';
        html +=
          '<span class="fz-card-lock-hint">' +
          FZ.escapeHtml(getDisplayCondition(card)) +
          "</span>";
        // Nation cards: live "3 / 6 themes" under the hint, so the
        // requirement is visible without opening the modal.
        var _tp = getThemesProgress(card);
        if (_tp) {
          html +=
            '<span class="fz-card-lock-progress">' +
            _tp.current +
            " / " +
            _tp.target +
            " themes" +
            (_tp.remaining.length
              ? " · " +
                _tp.remaining.length +
                " left: " +
                FZ.escapeHtml(
                  _tp.remaining.map(themeDisplayName).slice(0, 2).join(", ") +
                    (_tp.remaining.length > 2 ? "…" : ""),
                )
              : " · done!") +
            "</span>";
        }
        html += "</div>";
      }

      // Info
      html += '<div class="fz-card-info">';
      html +=
        '<div class="fz-card-name">' +
        FZ.escapeHtml(isCollected ? playerName : "Locked") +
        "</div>";
      if (isCollected) {
        html +=
          '<div class="fz-card-flavor">' +
          FZ.escapeHtml(card.flavor_text || "") +
          "</div>";
      } else if (nation) {
        html +=
          '<div class="fz-card-flavor">' + FZ.escapeHtml(nation) + "</div>";
      }
      html += "</div>";

      cardEl.innerHTML = html;

      // Click handler
      cardEl.addEventListener("click", function () {
        openCardModal(card, player);
      });
      cardEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openCardModal(card, player);
        }
      });

      el.grid.appendChild(cardEl);

      if (isCollected) {
        var photoWrap = cardEl.querySelector(
          '[data-card-photo-id="' + card.id + '"]',
        );
        if (photoWrap) hydrateCardPhoto(photoWrap, player, playerName);
      }
    });

    // Load more button
    if (el.loadMoreBtn) {
      if (filtered.length > visibleCount) {
        el.loadMoreBtn.style.display = "block";
        el.loadMoreBtn.textContent =
          "Load More (" + (filtered.length - visibleCount) + " more)";
      } else {
        el.loadMoreBtn.style.display = "none";
      }
    }

    if (toShow.length === 0) {
      el.grid.innerHTML =
        '<div class="fz-empty-state"><p class="fz-empty-state-text">No cards match your filters. Try adjusting or resetting your filters.</p></div>';
    }
  }

  // ─── CARD MODAL ────────────────────────────────────────
  // Card Browser easter egg: view 10 different cards in one session
  var sessionViewedCards = [];

  function openCardModal(card, player) {
    if (card && card.id && sessionViewedCards.indexOf(card.id) === -1) {
      sessionViewedCards.push(card.id);
      if (sessionViewedCards.length >= 10) {
        FZ.discoverEasterEgg("card_fever");
      }
    }
    if (collectedSet[card.id]) {
      showUnlockedCardModal(card, player);
    } else {
      showLockedCardModal(card, player);
    }
  }

  // ─── LOCKED CARD MODAL ─────────────────────────────────
  function showLockedCardModal(card, player) {
    var nation = (player && player.nation) || "Unknown";
    var colors = getNationColors(nation);
    var primary = colors[0];
    var secondary = colors[1];
    var _themeProg = getThemesProgress(card);
    var progress = getRuleProgress(card.unlock_rule);
    var floor = RARITY_LEVEL[card.rarity] || 1;
    var _levelGated = floor > FZ.getLevel();
    // FIX: composite rules used to collapse to a 0–1 fraction ("0.5 / 1"),
    // which told a theme-card player nothing. Show the real theme count.
    if (_themeProg) {
      progress = {
        current: _themeProg.current,
        target: _themeProg.target,
        levelGated: _levelGated ? floor : undefined,
      };
    } else if (_levelGated) {
      progress = { current: 0, target: 1, levelGated: floor };
    }
    var pct = Math.min(
      100,
      Math.round((progress.current / progress.target) * 100),
    );
    // If both a level gate AND missing themes block the card, say both.
    var hint;
    if (_themeProg && _levelGated && _themeProg.current < _themeProg.target) {
      hint =
        "Reach level " +
        floor +
        " to unlock. Also: " +
        getRuleHint(_themeProg.part, {
          current: _themeProg.current,
          target: _themeProg.target,
        });
    } else if (progress.levelGated) {
      hint = "Reach level " + progress.levelGated + " to unlock";
    } else {
      hint = getRuleHint(card.unlock_rule, progress);
    }

    var html = "";
    html += '<div class="fz-card-modal-locked">';

    // Card preview (blurred)
    html +=
      '<div class="fz-card-modal-preview rarity-' +
      card.rarity +
      ' locked" style="--nation-color: ' +
      primary +
      "; --nation-color-2: " +
      secondary +
      '">';
    html +=
      '<div class="fz-card-nation-strip" style="background: linear-gradient(90deg, ' +
      primary +
      ", " +
      secondary +
      ')"></div>';
    html += '<span class="fz-card-number">' + card.card_number + "</span>";
    html +=
      '<span class="fz-card-rarity-badge ' +
      card.rarity +
      '">' +
      card.rarity +
      "</span>";
    html +=
      '<div class="fz-card-image"><span class="fz-card-placeholder">?</span></div>';
    html +=
      '<div class="fz-card-lock-overlay"><span class="fz-card-lock-icon">🔒</span></div>';
    html +=
      '<div class="fz-card-info"><div class="fz-card-name">Locked</div></div>';
    html += "</div>";

    // Content
    html += '<div class="fz-card-modal-body">';
    html +=
      '<div class="fz-card-modal-nation-badge" style="background: linear-gradient(135deg, ' +
      primary +
      ", " +
      secondary +
      ')">' +
      FZ.escapeHtml(nation) +
      "</div>";
    html +=
      '<h3 class="fz-card-modal-title">Locked Card #' +
      card.card_number +
      "</h3>";
    html +=
      '<p class="fz-card-modal-rarity-label">' +
      card.rarity.toUpperCase() +
      " RARITY</p>";

    // Unlock condition — full rule label, never the stale single-nation string
    html += '<div class="fz-card-modal-unlock-condition">';
    html += '<span class="fz-card-modal-unlock-icon">🎯</span>';
    html += "<span>" + FZ.escapeHtml(getDisplayCondition(card)) + "</span>";
    html += "</div>";
    // Nation cards: per-theme checklist, display-only (no Apply buttons)
    html += renderThemeChecklist(card);

    // Progress bar
    html += '<div class="fz-card-modal-progress-section">';
    html += '<div class="fz-card-modal-progress-header">';
    html += '<span class="fz-card-modal-progress-label">Your Progress</span>';
    html +=
      '<span class="fz-card-modal-progress-value">' +
      progress.current +
      " / " +
      progress.target +
      "</span>";
    html += "</div>";
    html += '<div class="fz-card-modal-progress-bar">';
    html +=
      '<div class="fz-card-modal-progress-fill" style="width: ' +
      pct +
      "%; background: linear-gradient(90deg, " +
      primary +
      ", " +
      secondary +
      ')"></div>';
    html += "</div>";
    html += '<span class="fz-card-modal-progress-pct">' + pct + "%</span>";
    html += "</div>";

    // Hint
    html += '<div class="fz-card-modal-hint">' + hint + "</div>";

    html += "</div>";
    html += "</div>";

    // Cards page is display-only for themes: no in-card theme switching.
    // The checklist below links to Settings, where the Nation Theme picker lives.
    // (Removed: Apply buttons here called FZ.updateProfile + FZ_APPLY_NATION +
    // re-rendered the modal via showLockedCardModal -> showModal, which stacked
    // a NEW overlay on top of the old one every click. Closing then felt like
    // going back through pages, because you had to close each stacked modal.)
    showModal(html);
  }

  // ─── UNLOCKED CARD MODAL ───────────────────────────────
  function showUnlockedCardModal(card, player) {
    var nation = (player && player.nation) || "Unknown";
    var colors = getNationColors(nation);
    var primary = colors[0];
    var secondary = colors[1];
    var position = (player && player.position) || "";
    var playerName = (player && player.name) || "Unknown Player";
    var stats = (player && player.stats) || {};
    var wikiUrl = (player && player.wiki_url) || "";
    var unlockDate = FZ.getCardDate(card.id) || "";

    // Nation collection progress
    var nationCollected = 0;
    var nationTotal = 0;
    if (cardsData && cardsData.cards) {
      cardsData.cards.forEach(function (c) {
        var p = playerLookup[c.player_id];
        if (p && p.nation === nation) {
          nationTotal++;
          if (collectedSet[c.id]) nationCollected++;
        }
      });
    }

    var html = "";
    html += '<div class="fz-card-modal-unlocked">';

    // Card display
    html +=
      '<div class="fz-card-modal-preview rarity-' +
      card.rarity +
      '" style="--nation-color: ' +
      primary +
      "; --nation-color-2: " +
      secondary +
      '">';
    html +=
      '<div class="fz-card-nation-strip" style="background: linear-gradient(90deg, ' +
      primary +
      ", " +
      secondary +
      ')"></div>';
    html += '<span class="fz-card-number">' + card.card_number + "</span>";
    html +=
      '<span class="fz-card-rarity-badge ' +
      card.rarity +
      '">' +
      card.rarity +
      "</span>";
    html += '<div class="fz-card-image">';
    html +=
      '<div class="fz-card-photo-wrap" data-card-photo-id="modal-' +
      card.id +
      '"></div>';
    html += "</div>";
    html += '<div class="fz-card-info">';
    html += '<div class="fz-card-name">' + FZ.escapeHtml(playerName) + "</div>";
    html +=
      '<div class="fz-card-flavor">' +
      FZ.escapeHtml(card.flavor_text || "") +
      "</div>";
    html += "</div>";
    html += "</div>";

    // Content
    html += '<div class="fz-card-modal-body">';

    // Name + badges
    html +=
      '<h3 class="fz-card-modal-title">' + FZ.escapeHtml(playerName) + "</h3>";
    html += '<div class="fz-card-modal-badges">';
    html +=
      '<span class="fz-card-modal-badge" style="border-color: ' +
      primary +
      "; color: " +
      primary +
      '">' +
      FZ.escapeHtml(nation) +
      "</span>";
    if (position)
      html +=
        '<span class="fz-card-modal-badge">' +
        FZ.escapeHtml(position) +
        "</span>";
    html +=
      '<span class="fz-card-modal-badge rarity-' +
      card.rarity +
      '">' +
      card.rarity.toUpperCase() +
      "</span>";
    html += "</div>";

    // Flavor text
    if (card.flavor_text) {
      html +=
        '<p class="fz-card-modal-flavor" style="border-left-color: ' +
        primary +
        '">"' +
        FZ.escapeHtml(card.flavor_text) +
        '"</p>';
    }

    // Stats grid
    var hasStats =
      stats &&
      (stats.appearances || stats.goals || stats.assists || stats.minutes);
    if (hasStats) {
      html += '<div class="fz-card-modal-stats">';
      if (stats.appearances !== undefined) {
        html +=
          '<div class="fz-card-modal-stat"><span class="fz-card-modal-stat-value">' +
          (stats.appearances || 0) +
          '</span><span class="fz-card-modal-stat-label">Apps</span></div>';
      }
      if (stats.goals !== undefined) {
        html +=
          '<div class="fz-card-modal-stat"><span class="fz-card-modal-stat-value">' +
          (stats.goals || 0) +
          '</span><span class="fz-card-modal-stat-label">Goals</span></div>';
      }
      if (stats.assists !== undefined) {
        html +=
          '<div class="fz-card-modal-stat"><span class="fz-card-modal-stat-value">' +
          (stats.assists || 0) +
          '</span><span class="fz-card-modal-stat-label">Assists</span></div>';
      }
      if (stats.minutes !== undefined) {
        html +=
          '<div class="fz-card-modal-stat"><span class="fz-card-modal-stat-value">' +
          FZ.formatNumber(stats.minutes || 0) +
          '</span><span class="fz-card-modal-stat-label">Minutes</span></div>';
      }
      html += "</div>";
    }

    // Unlock info
    html += '<div class="fz-card-modal-unlock-info">';
    html += '<div class="fz-card-modal-unlock-row">';
    html += '<span class="fz-card-modal-unlock-icon">✅</span>';
    html +=
      "<span>Unlocked: " + FZ.escapeHtml(getDisplayCondition(card)) + "</span>";
    html += "</div>";
    if (unlockDate) {
      html += '<div class="fz-card-modal-unlock-row">';
      html += '<span class="fz-card-modal-unlock-icon">📅</span>';
      html += "<span>Date: " + FZ.escapeHtml(unlockDate) + "</span>";
      html += "</div>";
    }
    html += "</div>";

    // Nation collection progress
    if (nationTotal > 0) {
      html += '<div class="fz-card-modal-nation-progress">';
      html +=
        '<span style="color: ' +
        primary +
        '">' +
        FZ.escapeHtml(nation) +
        " Collection</span>";
      html +=
        "<span>" + nationCollected + " / " + nationTotal + " cards</span>";
      html += "</div>";
    }

    // Links — player page + Wikipedia
    html += '<div class="fz-card-modal-links">';
    html +=
      '<a href="../encyclopedia/player.html?id=' +
      encodeURIComponent(card.player_id) +
      '" target="_blank" rel="noopener noreferrer" class="fz-card-modal-link fz-card-modal-link--player">View Player Page →</a>';
    if (wikiUrl) {
      html +=
        '<a href="' +
        FZ.escapeHtml(wikiUrl) +
        '" target="_blank" rel="noopener noreferrer" class="fz-card-modal-link fz-card-modal-link--wiki">Wikipedia →</a>';
    }
    html += "</div>";

    html += "</div>";
    html += "</div>";

    var modalEl = showModal(html);
    if (modalEl) {
      var photoWrap = modalEl.querySelector(
        '[data-card-photo-id="modal-' + card.id + '"]',
      );
      if (photoWrap) hydrateCardPhoto(photoWrap, player, playerName);
    }
  }

  // ─── MODAL HELPER ──────────────────────────────────────
  function showModal(content) {
    // Defensive: never stack modals. If a previous card modal is still in the DOM
    // (e.g. a re-render fired before the old one closed), remove it first so
    // one X click always exits — no back-through-pages feeling.
    document.querySelectorAll(".fz-card-modal-overlay").forEach(function (o) {
      o.remove();
    });
    var overlay = document.createElement("div");
    overlay.className = "fz-card-modal-overlay";

    var modal = document.createElement("div");
    modal.className = "fz-card-modal";
    modal.innerHTML = content;

    // Close button (always visible, works on all devices)
    var closeBtn = document.createElement("button");
    closeBtn.className = "fz-card-modal-close";
    closeBtn.setAttribute("aria-label", "Close card");
    closeBtn.innerHTML = "&times;";
    modal.appendChild(closeBtn);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // Prevent body scroll when modal is open
    document.body.style.overflow = "hidden";

    requestAnimationFrame(function () {
      overlay.classList.add("fz-card-modal-visible");
    });

    function close() {
      overlay.classList.remove("fz-card-modal-visible");
      document.body.style.overflow = "";
      setTimeout(function () {
        overlay.remove();
      }, 250);
    }

    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) close();
    });
    document.addEventListener("keydown", function escHandler(e) {
      if (e.key === "Escape") {
        document.removeEventListener("keydown", escHandler);
        close();
      }
    });

    return modal;
  }

  // ─── RARITY LEVEL FLOORS ───────────────────────────────
  var RARITY_LEVEL = {
    bronze: 1,
    silver: 5,
    gold: 10,
    diamond: 15,
    rainbow: 20,
  };

  // ─── DISPLAY CONDITION + THEME HELPERS (FIX: nation cards) ──
  // The JSON used to carry two different strings for the same card:
  // unlock_condition = "Set your nation to Algeria" (single theme)
  // unlock_rule.label = "Switch to all 6 themes: ..." (the real rule).
  // The grid + modals rendered unlock_condition, so the real rule was
  // invisible. Single source of truth is now the rule label.
  function getDisplayCondition(card) {
    if (!card) return "";
    if (card.unlock_rule && card.unlock_rule.label)
      return card.unlock_rule.label;
    if (card.requirement) return card.requirement;
    if (card.condition) return card.condition;
    return card.unlock_condition || "";
  }

  // Slug -> display name. Prefers the live FZ_NATIONS data when present,
  // so a rename there never leaves a stale label here.
  function themeDisplayName(slug) {
    var s = String(slug || "");
    var nations = (typeof window !== "undefined" && window.FZ_NATIONS) || [];
    for (var i = 0; i < nations.length; i++) {
      if (nations[i] && nations[i].slug === s) return nations[i].name;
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
    if (ALIAS[s]) return ALIAS[s];
    return s.replace(/-/g, " ").replace(/\b\w/g, function (ch) {
      return ch.toUpperCase();
    });
  }

  function normalizeThemeSlug(v) {
    return String(v || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  // Find the themes_all part of a card, whether it is the whole rule
  // or one part of a composite (themes + level).
  function getThemesPart(card) {
    var r = card && card.unlock_rule;
    if (!r) return null;
    if (r.type === "themes_all") return r;
    if (Array.isArray(r.all)) {
      for (var i = 0; i < r.all.length; i++) {
        if (r.all[i] && r.all[i].type === "themes_all") return r.all[i];
      }
    }
    return null;
  }

  // Done / remaining themes for a nation card, from FZ.getThemesUsed().
  function getThemesProgress(card) {
    var part = getThemesPart(card);
    if (!part) return null;
    var used = (FZ.getThemesUsed ? FZ.getThemesUsed() : []).map(
      normalizeThemeSlug,
    );
    var values = part.values || [];
    var done = [],
      remaining = [];
    values.forEach(function (v) {
      if (used.indexOf(normalizeThemeSlug(v)) !== -1) done.push(v);
      else remaining.push(v);
    });
    return {
      current: done.length,
      target: values.length,
      done: done,
      remaining: remaining,
      part: part,
    };
  }

  // Checklist HTML for a nation card: display-only, every required theme ticked or not.
  // No theme switching here — the cards page only shows what is still needed.
  // Theme changes live in Settings -> Nation Theme picker (settings.html).
  function renderThemeChecklist(card) {
    var tp = getThemesProgress(card);
    if (!tp) return "";
    var html = '<div class="fz-card-modal-theme-checklist">';
    html +=
      '<div class="fz-card-modal-theme-checklist-title">Themes tried — ' +
      tp.current +
      " / " +
      tp.target +
      "</div>";
    (tp.part.values || []).forEach(function (slug) {
      var isDone = tp.done.indexOf(slug) !== -1;
      html +=
        '<div class="fz-card-modal-theme-item' + (isDone ? " done" : "") + '">';
      html +=
        '<span class="fz-card-modal-theme-check">' +
        (isDone ? "✓" : "○") +
        "</span>";
      html +=
        '<span class="fz-card-modal-theme-name">' +
        FZ.escapeHtml(themeDisplayName(slug)) +
        "</span>";
      if (isDone) {
        html += '<span class="fz-card-modal-theme-state">Done</span>';
      } else {
        html +=
          '<span class="fz-card-modal-theme-state fz-card-modal-theme-state--todo">To do</span>';
      }
      html += "</div>";
    });
    html +=
      '<p class="fz-card-modal-theme-note">Change your theme in <a href="settings.html" class="fz-card-modal-theme-settings-link">Settings &rarr; Nation Theme</a>. Each theme counts instantly. Come back here to collect the card.</p>';
    html += "</div>";
    return html;
  }

  // ─── RULE PROGRESS CALCULATOR ──────────────────────────
  // A card's rule is composite; the filterable facts live in its parts.
  function cardParts(card) {
    var r = card && card.unlock_rule;
    if (!r) return [];
    if (Array.isArray(r.all) && r.all.length) return r.all;
    return [r];
  }

  function cardMatchesType(card, type) {
    if (type === "all") return true;
    return cardParts(card).some(function (p) {
      return p && p.type === type;
    });
  }

  function cardMatchesGame(card, game) {
    if (game === "all") return true;
    return cardParts(card).some(function (p) {
      return p && p.game === game;
    });
  }

  function getRuleProgress(rule) {
    if (!rule || !rule.type) return { current: 0, target: 1 };
    var profile = FZ.getProfile();
    var current = 0;
    var target = rule.threshold || 1;

    switch (rule.type) {
      case "total_plays":
        current = FZ.getTotalGamesPlayed();
        break;
      case "game_plays":
        current = FZ.getGameTotalPlays(rule.game);
        break;
      case "score":
        current = FZ.getGameHighScore(rule.game);
        break;
      case "themes_all":
        var used = (FZ.getThemesUsed ? FZ.getThemesUsed() : []).map(
          function (x) {
            return String(x)
              .toLowerCase()
              .replace(/[^a-z0-9]/g, "");
          },
        );
        target = (rule.values || []).length || 1;
        current = (rule.values || []).filter(function (v) {
          return (
            used.indexOf(
              String(v)
                .toLowerCase()
                .replace(/[^a-z0-9]/g, ""),
            ) !== -1
          );
        }).length;
        break;

      case "level":
        current = FZ.getLevel();
        break;
      case "game_diversity":
        current = FZ.getGameDiversity();
        break;
      case "card_count":
        current = FZ.getCardCount();
        break;
      case "card_count_rarity":
        if (cardsData && cardsData.cards) {
          cardsData.cards.forEach(function (c) {
            if (c.rarity === rule.rarity && collectedSet[c.id]) current++;
          });
        }
        break;
      case "achievement_count":
        current = FZ.getLiveAchievementCount();
        break;
      case "composite":
        // P26 composite rules — every card carries its own AND-combination of primitives
        (function () {
          var parts = rule.all || [];
          if (!parts.length) {
            current = 0;
            return;
          }
          var worst = 1;
          parts.forEach(function (part) {
            var pr = getRuleProgress(part);
            var frac = pr.target > 0 ? Math.min(1, pr.current / pr.target) : 1;
            if (frac < worst) worst = frac;
          });
          current = Math.floor(worst * 1000) / 1000;
          target = 1;
        })();
        break;
      case "nation":
        current = (FZ.getProfile().nation || "default") === rule.value ? 1 : 0;
        target = 1;
        break;
      case "xp":
        current = profile.xp || 0;
        break;
      default:
        current = 0;
    }
    return { current: current, target: target };
  }

  // ─── RULE HINT GENERATOR ───────────────────────────────
  function getRuleHint(rule, progress) {
    if (!rule) return "Play games to unlock this card!";
    var remaining = progress.target - progress.current;
    var gameName = _gameLabel(rule.game);

    switch (rule.type) {
      case "total_plays":
        if (remaining <= 0) return "Almost there! Play one more game.";
        return (
          "Play " +
          remaining +
          " more game" +
          (remaining > 1 ? "s" : "") +
          " to unlock this card."
        );

      case "game_plays":
        if (remaining <= 0)
          return "Almost there! Play " + gameName + " one more time.";
        return (
          "Play " +
          gameName +
          " " +
          remaining +
          " more time" +
          (remaining > 1 ? "s" : "") +
          " to unlock this card."
        );

      case "score":
        if (remaining <= 0)
          return "So close! Score a little higher in " + gameName + ".";
        return (
          "Score " +
          remaining +
          " more points in " +
          gameName +
          " to unlock this card."
        );

      case "level":
        if (remaining <= 0)
          return "Almost there! Earn a bit more XP to level up.";
        return (
          "Reach level " +
          rule.threshold +
          " (you are at " +
          progress.current +
          "). Play games to earn XP."
        );

      case "game_diversity":
        if (remaining <= 0) return "Almost there! Try one more different game.";
        return (
          "Try " +
          remaining +
          " more different game" +
          (remaining > 1 ? "s" : "") +
          " to unlock this card."
        );

      case "card_count":
        if (remaining <= 0) return "Almost there! Unlock a few more cards.";
        return (
          "Collect " +
          remaining +
          " more card" +
          (remaining > 1 ? "s" : "") +
          " to unlock this one."
        );

      case "card_count_rarity":
        return (
          "Collect " +
          remaining +
          " more " +
          rule.rarity +
          " card" +
          (remaining > 1 ? "s" : "") +
          "."
        );

      case "achievement_count":
        if (remaining <= 0) return "Almost there! One more achievement to go.";
        return (
          "Unlock " +
          remaining +
          " more achievement" +
          (remaining > 1 ? "s" : "") +
          " by hitting milestones in games."
        );

      case "xp":
        if (remaining <= 0) return "Almost there! Earn a little more XP.";
        return (
          "Earn " +
          remaining +
          " more XP by playing games and unlocking achievements."
        );

      case "themes_all": {
        // FIX: this case was missing, so every nation card fell through
        // to "Play games to unlock this card!" — the exact invisibility
        // the player reported.
        var _used = (FZ.getThemesUsed ? FZ.getThemesUsed() : []).map(
          normalizeThemeSlug,
        );
        var _vals = rule.values || [];
        var _left = _vals.filter(function (v) {
          return _used.indexOf(normalizeThemeSlug(v)) === -1;
        });
        if (_left.length === 0)
          return "All themes done! Reload the Player Cards page to collect this card.";
        return (
          "Switch to " +
          _left.length +
          " more theme" +
          (_left.length > 1 ? "s" : "") +
          " in Settings → Nation Theme: " +
          _left.map(themeDisplayName).join(", ") +
          "."
        );
      }

      case "composite": {
        // FIX: composite was also missing, so "themes + level" cards
        // showed the generic hint. Spell out each unfinished part.
        var _parts = rule.all || [];
        var _bits = [];
        _parts.forEach(function (part) {
          var pr = getRuleProgress(part);
          if (pr.current < pr.target) _bits.push(getRuleHint(part, pr));
        });
        if (!_bits.length)
          return "All conditions met! Reload the Player Cards page to collect this card.";
        return _bits.join(" ");
      }

      default:
        return "Play games to unlock this card!";
    }
  }

  function _gameLabel(game) {
    var labels = {
      trivia: "Trivia Challenge",
      whoami: "Who Am I?",
      statbattle: "Stat Battle",
      guessscore: "Guess the Score",
      simulator: "Match Simulator",
      quiz: "Personality Quiz",
    };
    return labels[game] || game;
  }

  // ─── UPDATE STATS ──────────────────────────────────────
  function updateStats() {
    if (!cardsData) return;
    var total = cardsData.total_cards || cardsData.cards.length;
    var collected = FZ.getCardCount();

    if (el.collectedCount) el.collectedCount.textContent = collected;
    if (el.totalCount) el.totalCount.textContent = total;
    if (el.progressPct)
      el.progressPct.textContent = Math.round((collected / total) * 100) + "%";

    var rarityCounts = {
      bronze: 0,
      silver: 0,
      gold: 0,
      diamond: 0,
      rainbow: 0,
    };
    cardsData.cards.forEach(function (c) {
      if (collectedSet[c.id])
        rarityCounts[c.rarity] = (rarityCounts[c.rarity] || 0) + 1;
    });

    Object.keys(rarityCounts).forEach(function (r) {
      var countEl = document.getElementById("fz-cards-count-" + r);
      if (countEl) {
        var rTotal = (cardsData.rarities || {})[r] || 0;
        countEl.textContent = rarityCounts[r] + "/" + rTotal;
      }
    });

    // Card milestones scale with the live set (64), not the retired 1,248 curve.
    var _milestones = [
      { n: Math.max(1, Math.round(total * 0.08)), id: "cards_starter" },
      { n: Math.round(total * 0.35), id: "cards_halfway" },
      { n: total, id: "cards_collector" },
    ];
    _milestones.forEach(function (m) {
      if (collected >= m.n) FZ.unlockAchievement(m.id);
    });
  }

  // ─── RENDER LEGEND BANNER ──────────────────────────────
  function renderLegendBanner() {
    if (!el.legendBanner) return;

    if (FZ.isLegend()) {
      var profile = FZ.getProfile();
      var name = profile.display_name || "Champion";
      var date = FZ.getLegendDate() || "";
      var total = (cardsData && cardsData.total_cards) || 64;

      el.legendBanner.style.display = "block";
      el.legendBanner.className = "fz-cards-legend-banner";
      var html = "";
      html += '<span class="fz-cards-legend-icon">🏆</span>';
      html += "<h2>Pitch26 Legend</h2>";
      html +=
        '<div class="fz-cards-legend-name">' + FZ.escapeHtml(name) + "</div>";
      html +=
        '<div class="fz-cards-legend-date">All ' +
        total +
        " cards collected on " +
        FZ.escapeHtml(date) +
        "</div>";
      html +=
        '<button class="fz-cards-legend-cert-btn" id="fz-cards-legend-cert">Download Certificate</button>';
      el.legendBanner.innerHTML = html;

      var certBtn = document.getElementById("fz-cards-legend-cert");
      if (certBtn) certBtn.addEventListener("click", generateCertificate);
    } else {
      var collected = FZ.getCardCount();
      var total = (cardsData && cardsData.total_cards) || 64;
      var remaining = total - collected;
      var pct = Math.round((collected / total) * 100);

      el.legendBanner.style.display = "block";
      el.legendBanner.className = "fz-cards-legend-teaser";
      var t = '<div class="fz-cards-legend-teaser-inner">';
      t += '<span class="fz-cards-legend-teaser-icon">🏆</span>';
      t += '<div class="fz-cards-legend-teaser-text">';
      t += "<strong>Pitch26 Legend Reward (" + pct + "% complete)</strong>";
      t +=
        "<span>Collect all " +
        total +
        " cards to unlock the Legend Certificate and exclusive profile badge. " +
        remaining +
        " to go!</span>";
      t += "</div>";
      t += '<div class="fz-cards-legend-teaser-progress-bar">';
      t +=
        '<div class="fz-cards-legend-teaser-progress-fill" style="width: ' +
        pct +
        '%"></div>';
      t += "</div>";
      t += "</div>";
      el.legendBanner.innerHTML = t;
    }
  }

  // ─── GENERATE CERTIFICATE ──────────────────────────────
  function generateCertificate() {
    var profile = FZ.getProfile();
    var name = profile.display_name || "Champion";
    var date = FZ.getLegendDate() || new Date().toISOString().split("T")[0];
    var total = (cardsData && cardsData.total_cards) || 64;

    var canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 850;
    var ctx = canvas.getContext("2d");

    var bgGrad = ctx.createLinearGradient(0, 0, 1200, 850);
    bgGrad.addColorStop(0, "#0a0a0a");
    bgGrad.addColorStop(0.5, "#1a1a2e");
    bgGrad.addColorStop(1, "#0a0a0a");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 850);
    ctx.strokeStyle = "#f2b705";
    ctx.lineWidth = 8;
    ctx.strokeRect(30, 30, 1140, 790);
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 50, 1100, 750);
    ctx.font = "80px serif";
    ctx.textAlign = "center";
    ctx.fillText("🏆", 600, 180);
    ctx.fillStyle = "#f2b705";
    ctx.font = "bold 52px Georgia, serif";
    ctx.fillText("PITCH26 LEGEND", 600, 280);
    ctx.fillStyle = "#ffffff";
    ctx.font = "24px Georgia, serif";
    ctx.fillText("Certificate of Complete Card Collection", 600, 325);
    ctx.fillStyle = "#f2b705";
    ctx.font = "bold 40px Georgia, serif";
    ctx.fillText(name, 600, 420);
    ctx.fillStyle = "#cccccc";
    ctx.font = "20px Georgia, serif";
    ctx.fillText(
      "has successfully collected all " + total + " player cards",
      600,
      470,
    );
    ctx.fillText("across all 48 World Cup 2026 nations", 600, 500);
    ctx.fillStyle = "#888888";
    ctx.font = "18px Georgia, serif";
    ctx.fillText("Achieved on " + date, 600, 580);
    ctx.strokeStyle = "#f2b705";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(400, 620);
    ctx.lineTo(800, 620);
    ctx.stroke();
    ctx.fillStyle = "#666666";
    ctx.font = "14px Georgia, serif";
    ctx.fillText("PITCH26 — The 2026 World Cup Encyclopedia", 600, 660);
    ctx.fillText(
      "An unofficial fan platform. Not affiliated with FIFA.",
      600,
      685,
    );

    var link = document.createElement("a");
    link.download = "pitch26-legend-certificate.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  // ─── BOOT ─────────────────────────────────────────────
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
