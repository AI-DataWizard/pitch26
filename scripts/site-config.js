/* ─────────────────────────────────────────────────────────────
   PITCH26 SITE CONFIG — the single source of truth for where the
   site is deployed. Loaded by every page BEFORE main.js.

   ▸ siteBase — the URL path prefix the site lives under:
       ""             domain root  (e.g. https://pitch26.com)
       "/RepoName/"   GitHub Pages project site
                      (username.github.io/RepoName/)

   When you create the GitHub repo, put its name here — that is the
   ONLY change needed. Every runtime consumer (the 404 page,
   future share links) reads from this file.

   If siteBase is left "", P26.resolveSiteRoot() auto-detects the
   root at runtime by probing upward for 404.html, so the site
   works under ANY repo name even before this file is edited.
   ───────────────────────────────────────────────────────────── */
window.P26_CONFIG = {
  siteBase: "/pitch26/",
  productionDomain: "https://pitch26.com",
};

window.P26 = {
  /* Configured base path, synchronously (may be ""). */
  siteBase: function () {
    return (window.P26_CONFIG && window.P26_CONFIG.siteBase) || "";
  },

  /* Absolute URL for a site-relative path using the configured base.
     e.g. P26.url("fanzone/trivia.html") → "/RepoName/fanzone/trivia.html" */
  url: function (path) {
    var base = this.siteBase() || "/";
    return base.replace(/\/+$/, "/") + String(path || "").replace(/^\/+/, "");
  },

  /* Async root detection. Probes each ancestor directory for
     404.html — only the true site root serves it with a 200.
     Calls done(siteRoot); siteRoot is "" for a domain root.
     Order is shallowest-first, so a project prefix wins correctly. */
  resolveSiteRoot: function (done) {
    var cfgBase = this.siteBase();
    if (cfgBase) {
      done(cfgBase);
      return;
    }
    var segs = location.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
    var candidates = [""];
    for (var i = 0; i < segs.length; i++) {
      candidates.push("/" + segs.slice(0, i + 1).join("/") + "/");
    }
    var tryNext = function (k) {
      if (k >= candidates.length) {
        done("/");
        return;
      }
      fetch(candidates[k] + "404.html", { method: "HEAD" })
        .then(function (r) {
          if (r.ok) done(candidates[k]);
          else tryNext(k + 1);
        })
        .catch(function () {
          tryNext(k + 1);
        });
    };
    tryNext(0);
  },
};
