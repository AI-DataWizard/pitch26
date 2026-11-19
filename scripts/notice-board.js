/* ============================================================
   PITCH26 — RELEASE NOTICE BOARD + MODAL
   ------------------------------------------------------------
   Two surfaces, one data source (data/release_notes.js):

   1. An inline, dismissible board below the hero. Dismissal
      persists per visitor (localStorage, keyed by board
      version — bump the version in the data file to re-show
      it to everyone).
   2. A floating "What's New" button that ALWAYS opens the full
      notes in a modal, regardless of whether the board was
      dismissed. Opening the modal also marks the notes seen
      (clears the FAB badge + dismisses the inline board, since
      the visitor has now read everything in it).
   ============================================================ */

(function () {
  "use strict";

  var STORAGE_KEY = "pitch26_notice_dismissed";

  function getSeenVersion() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function markSeen(version) {
    try {
      localStorage.setItem(STORAGE_KEY, version);
    } catch (e) {
      /* private mode — ignore */
    }
    updateBadge();
  }

  function toneClass(tone) {
    switch (tone) {
      case "green":
        return "notice-tag--green";
      case "sky":
        return "notice-tag--sky";
      case "red":
        return "notice-tag--red";
      default:
        return "notice-tag--amber";
    }
  }

  function buildNotesListHtml(notes) {
    return notes
      .map(function (n) {
        return (
          '<li class="notice-item">' +
          '<span class="notice-item-date">' +
          n.date +
          "</span>" +
          '<div class="notice-item-body">' +
          '<span class="notice-tag ' +
          toneClass(n.tone) +
          '">' +
          n.tag +
          "</span>" +
          '<h3 class="notice-item-title">' +
          n.title +
          "</h3>" +
          '<p class="notice-item-text">' +
          n.text +
          "</p>" +
          "</div>" +
          "</li>"
        );
      })
      .join("");
  }

  /* ---------------- Body scroll lock ---------------- */

  var scrollLockY = 0;

  function lockScroll() {
    scrollLockY = window.scrollY || window.pageYOffset || 0;
    document.body.classList.add("notice-scroll-lock");
    document.body.style.top = "-" + scrollLockY + "px";
  }

  function unlockScroll() {
    document.body.classList.remove("notice-scroll-lock");
    document.body.style.top = "";
    window.scrollTo(0, scrollLockY);
  }

  /* ---------------- Inline dismissible board ---------------- */

  function dismissBoard(version) {
    markSeen(version);
    var board = document.getElementById("release-notice-board");
    if (board) {
      board.classList.add("notice-board--leaving");
      setTimeout(function () {
        board.remove();
      }, 280);
    }
  }

  function renderInlineBoard(data) {
    var mount = document.getElementById("release-notice-mount");
    if (!mount) return;
    if (getSeenVersion() === data.version) return;

    var board = document.createElement("section");
    board.id = "release-notice-board";
    board.className = "notice-board";
    board.setAttribute("aria-labelledby", "notice-board-title");
    board.innerHTML =
      '<div class="container notice-board-inner">' +
      '<div class="notice-board-head">' +
      "<div>" +
      '<p class="notice-board-eyebrow">Release Notes</p>' +
      '<h2 id="notice-board-title" class="notice-board-title">' +
      "What’s new in Pitch26 v" + (data.version || "2") + " — Phase A" +
      "</h2>" +
      (data.intro
        ? '<p class="notice-board-intro">' + data.intro + "</p>"
        : "") +
      "</div>" +
      '<button type="button" id="notice-dismiss" class="notice-dismiss" ' +
      'aria-label="Dismiss release notice board">' +
      '<span class="notice-dismiss-text">Got it</span>' +
      '<span class="notice-dismiss-x" aria-hidden="true">&times;</span>' +
      "</button>" +
      "</div>" +
      '<ol class="notice-list">' +
      buildNotesListHtml(data.notes) +
      "</ol>" +
      '<p class="notice-footnote">Look for the <strong>What&rsquo;s New</strong> ' +
      "button any time you want to re-read these notes.</p>" +
      "</div>";

    mount.appendChild(board);

    var btn = document.getElementById("notice-dismiss");
    if (btn) {
      btn.addEventListener("click", function () {
        dismissBoard(data.version);
      });
    }
  }

  /* ---------------- Modal ---------------- */

  var modalOpen = false;
  var lastFocused = null;

  function ensureModalMount() {
    var mount = document.getElementById("release-notes-modal-mount");
    if (!mount) {
      mount = document.createElement("div");
      mount.id = "release-notes-modal-mount";
      document.body.appendChild(mount);
    }
    return mount;
  }

  function setFabInert(inert) {
    var fab = document.getElementById("notice-fab-btn");
    if (fab) fab.setAttribute("tabindex", inert ? "-1" : "0");
  }

  function closeModal() {
    var overlay = document.getElementById("release-notes-modal");
    if (!overlay) return;
    overlay.classList.remove("notice-modal--open");
    overlay.classList.add("notice-modal--leaving");
    document.removeEventListener("keydown", handleModalKeydown);
    unlockScroll();
    setFabInert(false);
    modalOpen = false;
    setTimeout(function () {
      overlay.remove();
    }, 220);
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  function handleModalKeydown(e) {
    if (e.key === "Escape" || e.keyCode === 27) closeModal();
  }

  function isCloseTarget(el) {
    while (el && el.nodeType === 1) {
      if (el.getAttribute && el.getAttribute("data-close") === "1") return true;
      el = el.parentElement;
    }
    return false;
  }

  function openModal(data) {
    if (modalOpen) return;
    modalOpen = true;
    lastFocused = document.activeElement;
    setFabInert(true);

    var mount = ensureModalMount();
    var overlay = document.createElement("div");
    overlay.id = "release-notes-modal";
    overlay.className = "notice-modal";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "notice-modal-title");
    overlay.innerHTML =
      '<div class="notice-modal-backdrop" data-close="1"></div>' +
      '<div class="notice-modal-panel" tabindex="-1">' +
      '<button type="button" class="notice-modal-close" data-close="1" ' +
      'aria-label="Close release notes">' +
      '<span aria-hidden="true">&times;</span>' +
      "</button>" +
      '<div class="notice-modal-header">' +
      '<p class="notice-board-eyebrow">Release Notes</p>' +
      '<h2 id="notice-modal-title" class="notice-board-title">' +
      "What&rsquo;s New On Pitch26" +
      "</h2>" +
      (data.intro
        ? '<p class="notice-board-intro">' + data.intro + "</p>"
        : "") +
      "</div>" +
      '<div class="notice-modal-body">' +
      '<ol class="notice-list">' +
      buildNotesListHtml(data.notes) +
      "</ol>" +
      "</div>" +
      "</div>";

    mount.appendChild(overlay);

    overlay.addEventListener("click", function (e) {
      if (isCloseTarget(e.target)) closeModal();
    });
    document.addEventListener("keydown", handleModalKeydown);

    lockScroll();
    markSeen(data.version);

    // Force a layout pass, then add the "open" class so the CSS
    // transition actually animates in (rather than snapping to
    // its final state instantly).
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        overlay.classList.add("notice-modal--open");
      });
    });

    var panel = overlay.querySelector(".notice-modal-panel");
    if (panel && panel.focus) panel.focus();
  }

  /* ---------------- Floating "What's New" trigger ---------------- */

  function updateBadge() {
    var dot = document.getElementById("notice-fab-dot");
    if (!dot) return;
    var data = window.PITCH26_RELEASE_NOTES;
    var unseen = data && getSeenVersion() !== data.version;
    dot.hidden = !unseen;
  }

  function wireFabButton(data) {
    var btn = document.getElementById("notice-fab-btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      openModal(data);
    });
    updateBadge();
  }

  /* ---------------- Dock the FAB above the footer ----------------
     Fixed-position buttons don't know the page has a footer — as
     you scroll to the bottom, a fixed "bottom: 24px" button just
     keeps sitting 24px above the viewport edge and ends up
     stacked right on top of the footer content (the social icons,
     in this case). This nudges the FAB up by exactly however much
     the footer has crept into view, so it comes to rest just above
     the footer instead of on top of it, then returns to its normal
     spot once you scroll back up. */

  var fabDockTicking = false;

  function updateFabDock() {
    var fab = document.getElementById("notice-fab-btn");
    var footer = document.querySelector(".footer");
    if (!fab || !footer) return;

    fab.style.bottom = ""; // reset so measurements reflect the CSS default
    var fabRect = fab.getBoundingClientRect();
    var footerRect = footer.getBoundingClientRect();
    var gap = 16;
    var overlap = fabRect.bottom + gap - footerRect.top;

    if (overlap > 0) {
      var baseBottom = parseFloat(window.getComputedStyle(fab).bottom) || 0;
      fab.style.bottom = baseBottom + overlap + "px";
    }
  }

  function onScrollOrResize() {
    if (fabDockTicking) return;
    fabDockTicking = true;
    requestAnimationFrame(function () {
      updateFabDock();
      fabDockTicking = false;
    });
  }

  function wireFabDock() {
    var fab = document.getElementById("notice-fab-btn");
    if (!fab || !document.querySelector(".footer")) return;
    updateFabDock();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
  }

  /* ---------------- Boot ---------------- */

  function render() {
    var data = window.PITCH26_RELEASE_NOTES;
    if (!data || !data.notes || !data.notes.length) return;

    renderInlineBoard(data);
    wireFabButton(data);
    wireFabDock();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
})();
