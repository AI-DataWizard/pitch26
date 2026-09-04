/* ============================================================
   FANZONE-EASTER-EGGS.JS — Easter Egg discovery page
   Shows locked eggs (name + hint) and unlocked eggs (full details)
   ============================================================ */

(function () {
  "use strict";

  // Easter egg metadata — must match EASTER_EGGS in fanzone-core.js
  // but includes richer descriptions for the discovery page.
  var EGG_META = [
    {
      id: "night_owl",
      title: "Night Owl",
      icon: "🦉",
      hint: "The witching hour holds secrets. Try playing very late at night.",
      detail:
        "Play and finish any Fan Zone game between midnight and 2 AM local time. The egg triggers automatically when your game result is recorded.",
      where: "Any Fan Zone game",
    },
    {
      id: "konami",
      title: "The Konami Code",
      icon: "🎮",
      hint: "A classic gamer's ritual. Up up, down down, left right, left right… B A. No keyboard? Swipe it.",
      detail:
        "Enter the legendary Konami Code — ↑ ↑ ↓ ↓ ← → ← → B A — on any Fan Zone page. On a phone or tablet, swipe ↑ ↑ ↓ ↓ ← → ← → then tap anywhere twice. The egg fires instantly when the full sequence is entered.",
      where: "Any Fan Zone page",
    },
    {
      id: "triple_tap",
      title: "So Curious",
      icon: "👆",
      hint: "One of the eggs on this very page rewards your curiosity. Tap around.",
      detail:
        "Click any single egg card on this page three times in a row. The egg fires on the third consecutive tap of the same card.",
      where: "Easter Eggs page",
    },
    {
      id: "triple_seven",
      title: "Curious Mind",
      icon: "💭",
      hint: "Sometimes a little help is all you need. Don't be afraid to ask.",
      detail:
        "Use the hint button during a Guess the Score game (available in Expert and Daily modes). The egg fires the moment you request your first hint.",
      where: "Guess the Score — Expert or Daily mode",
    },
    {
      id: "speed_demon",
      title: "Speed Demon",
      icon: "⚡",
      hint: "Answer faster than the blink of an eye in a trivia round.",
      detail:
        "Answer any trivia question in under 2 seconds from when it appears. The egg triggers at the end of the trivia game when your answer times are checked.",
      where: "Trivia Challenge",
    },
    {
      id: "comeback_king",
      title: "Comeback King",
      icon: "👑",
      hint: "Fail twice, then prove you can rally. A true champion bounces back.",
      detail:
        "In Stat Battle, get at least 2 questions wrong, then build a correct-answer streak of 5 or more in the same game. The egg triggers at the end of the game when the streak is confirmed.",
      where: "Stat Battle",
    },
    {
      id: "perfectionist",
      title: "Perfectionist",
      icon: "💎",
      hint: "Not a single mistake. Solve all puzzles correctly. Classic level.",
      detail:
        "Complete a Who Am I game in Classic mode with all 5 puzzles solved correctly. You can use up to 5 clues per puzzle. The egg triggers on the results screen when every puzzle is marked correct.",
      where: "Who Am I? — Classic mode",
    },
    {
      id: "globetrotter",
      title: "Globetrotter",
      icon: "🌍",
      hint: "Visit every corner of the Fan Zone. Every game has its own page.",
      detail:
        "Visit all 7 Fan Zone game pages: Trivia, Match Simulator, Who Am I, Stat Battle, Guess the Score, Personality Quiz, and Player Cards. The egg triggers automatically when the last unvisited page is loaded.",
      where: "All 7 game pages",
    },
    {
      id: "chain_master",
      title: "Mode Master",
      icon: "🔗",
      hint: "Every way of playing one prediction game. All of them.",
      detail:
        "Complete a Guess the Score game in all 3 modes — Classic, Expert, and Daily. Finishing today's daily challenge also counts even if it was played earlier. The egg triggers at the end of the game that completes the set.",
      where: "Guess the Score — all 3 modes",
    },
    {
      id: "card_fever",
      title: "Card Browser",
      icon: "🃏",
      hint: "Take a good look at ten different players. One sitting.",
      detail:
        "Open 10 different player cards on the Player Cards page in a single session. The egg triggers when the 10th distinct card is opened.",
      where: "Player Cards",
    },
    {
      id: "quiz_master",
      title: "Campeones",
      icon: "🧠",
      hint: "The quiz matches you with a player. The newly-crowned world champions are in there.",
      detail:
        "Complete the Personality Quiz and get matched with a Spanish player — Rodri, Ferran Torres, or Mikel Oyarzabal — celebrating Spain's 2026 World Cup win. The egg triggers the moment your result is revealed.",
      where: "Personality Quiz",
    },
    {
      id: "simulator_god",
      title: "Simulator God",
      icon: "⚽",
      hint: "A goal fest. Five or more goals in a single simulated match.",
      detail:
        "Score 5 or more total goals (both teams combined) in a single Match Simulator game. The egg triggers after the simulation completes.",
      where: "Match Simulator",
    },
    {
      id: "early_bird",
      title: "Early Bird",
      icon: "🐦",
      hint: "The early bird catches the worm. Rise and shine before most do.",
      detail:
        "Load any Fan Zone page between 5 AM and 7 AM local time. The egg triggers automatically on page load during those hours.",
      where: "Any Fan Zone page",
    },
    {
      id: "weekend_warrior",
      title: "Weekend Warrior",
      icon: "📅",
      hint: "Weekends are for football. Play on a Saturday or Sunday.",
      detail:
        "Load any Fan Zone page on a Saturday or Sunday. The egg triggers automatically on page load during weekend days.",
      where: "Any Fan Zone page",
    },
    {
      id: "persistent",
      title: "Loyalist",
      icon: "💪",
      hint: "Go back to the same game right after finishing it.",
      detail:
        "Finish any game, then play that same game again immediately after. The egg triggers at the end of the second consecutive play of the same game.",
      where: "Any Fan Zone game",
    },
  ];

  // Linked achievement metadata
  var LINKED_ACHIEVEMENTS = [
    {
      id: "ach_018",
      title: "Night Owl",
      icon: "🌟",
      description: "Play a game between midnight and 2 AM",
      tier: "bronze",
      eggId: "night_owl",
    },
    {
      id: "ach_035",
      title: "Secret Scout",
      icon: "🔍",
      description: "Discover 10 hidden easter eggs",
      tier: "silver",
      eggId: null, // triggered by count, not single egg
    },
    {
      id: "ach_045",
      title: "Golden Boot Secrets",
      icon: "🏆",
      description: "Unlock all hidden easter eggs",
      tier: "gold",
      eggId: null, // triggered by count, not single egg
    },
  ];

  var TIER_COLORS = {
    bronze: "#cd7f32",
    silver: "#c0c0c0",
    gold: "#ffd700",
  };

  var container, linkedGrid, progressFill, progressText;

  document.addEventListener("DOMContentLoaded", function () {
    init();
  });

  function init() {
    FZ.renderSubNav("Easter Eggs");

    container = document.getElementById("feature-container");
    linkedGrid = document.getElementById("fz-egg-linked-grid");
    progressFill = document.getElementById("fz-egg-progress-fill");
    progressText = document.getElementById("fz-egg-progress-text");

    renderEggs();
    renderLinkedAchievements();
    updateProgress();
  }

  function renderEggs() {
    var discovered = FZ.getEasterEggs() || [];
    var html = '<div class="fz-egg-grid">';

    EGG_META.forEach(function (egg, i) {
      var isUnlocked = discovered.indexOf(egg.id) !== -1;
      var stateClass = isUnlocked
        ? "fz-egg-card--unlocked"
        : "fz-egg-card--locked";
      var statusBadge = isUnlocked
        ? '<span class="fz-egg-status fz-egg-status--unlocked">✓ Discovered</span>'
        : '<span class="fz-egg-status fz-egg-status--locked">🔒 Locked</span>';

      var body = isUnlocked
        ? '<p class="fz-egg-detail">' +
          FZ.escapeHtml(egg.detail) +
          "</p>" +
          '<p class="fz-egg-howto">📍 Found in: ' +
          FZ.escapeHtml(egg.where) +
          "</p>"
        : '<p class="fz-egg-hint">' + FZ.escapeHtml(egg.hint) + "</p>";

      html +=
        '<div class="fz-egg-card ' +
        stateClass +
        '">' +
        '<span class="fz-egg-number">#' +
        (i + 1) +
        "</span>" +
        '<div class="fz-egg-icon">' +
        egg.icon +
        "</div>" +
        statusBadge +
        '<h3 class="fz-egg-title">' +
        FZ.escapeHtml(egg.title) +
        "</h3>" +
        body +
        "</div>";
    });

    html += "</div>";
    container.innerHTML = html;

    // So Curious easter egg: tap the same egg card 3 times
    var lastTapped = null;
    var taps = 0;
    container.querySelectorAll(".fz-egg-card").forEach(function (card) {
      card.addEventListener("click", function () {
        if (card === lastTapped) {
          taps++;
          if (taps >= 3) {
            FZ.discoverEasterEgg("triple_tap");
            taps = 0;
            lastTapped = null;
            renderEggs();
            renderLinkedAchievements();
            updateProgress();
          }
        } else {
          lastTapped = card;
          taps = 1;
        }
      });
    });
  }

  function renderLinkedAchievements() {
    var discovered = FZ.getEasterEggs() || [];
    var eggCount = discovered.length;
    var achievements = FZ.getAchievements() || [];

    var html = "";

    LINKED_ACHIEVEMENTS.forEach(function (ach) {
      var isUnlocked;
      if (ach.id === "ach_018") {
        isUnlocked =
          discovered.indexOf(ach.eggId) !== -1 ||
          achievements.indexOf(ach.id) !== -1;
      } else if (ach.id === "ach_035") {
        isUnlocked = eggCount >= 10 || achievements.indexOf(ach.id) !== -1;
      } else if (ach.id === "ach_045") {
        isUnlocked = eggCount >= 15 || achievements.indexOf(ach.id) !== -1;
      }

      var stateClass = isUnlocked ? "fz-egg-linked-card--unlocked" : "";
      var tierColor = TIER_COLORS[ach.tier] || "#888";
      var progressText = "";

      if (ach.id === "ach_035" && !isUnlocked) {
        progressText =
          '<span class="fz-egg-linked-desc" style="margin-top:4px;">Progress: ' +
          Math.min(eggCount, 10) +
          " / 10 eggs</span>";
      } else if (ach.id === "ach_045" && !isUnlocked) {
        progressText =
          '<span class="fz-egg-linked-desc" style="margin-top:4px;">Progress: ' +
          Math.min(eggCount, 15) +
          " / 15 eggs</span>";
      }

      html +=
        '<div class="fz-egg-linked-card ' +
        stateClass +
        '">' +
        '<div class="fz-egg-linked-icon">' +
        (isUnlocked ? ach.icon : "🔒") +
        "</div>" +
        '<div class="fz-egg-linked-body">' +
        '<h4 class="fz-egg-linked-title">' +
        (isUnlocked ? FZ.escapeHtml(ach.title) : "???") +
        "</h4>" +
        '<p class="fz-egg-linked-desc">' +
        FZ.escapeHtml(ach.description) +
        "</p>" +
        progressText +
        '<span class="fz-egg-linked-tier" style="color: ' +
        tierColor +
        "; background: " +
        tierColor +
        '20;">' +
        ach.tier +
        "</span>" +
        "</div>" +
        "</div>";
    });

    linkedGrid.innerHTML = html;
  }

  function updateProgress() {
    var discovered = FZ.getEasterEggs() || [];
    var count = discovered.length;
    var total = EGG_META.length;
    var pct = Math.round((count / total) * 100);

    if (progressFill) {
      progressFill.style.width = pct + "%";
    }
    if (progressText) {
      progressText.textContent =
        count +
        " / " +
        total +
        " discovered" +
        (count === total ? " — All found! 🎉" : "");
    }

    // Update subnav level
    var subnav = document.querySelector(".fz-subnav-level");
    if (subnav) {
      var level = FZ.getLevel();
      var title = FZ.getLevelTitle(level);
      var numEl = subnav.querySelector(".lvl-num");
      var titleEl = subnav.querySelector(".lvl-title");
      if (numEl) numEl.textContent = level;
      if (titleEl) titleEl.textContent = title;
    }
  }
})();
