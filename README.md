# Pitch26 — The 2026 World Cup Retrospective Archive

A complete retrospective archive of the 2026 FIFA World Cup: 48 nations,
1,248 players, 104 matches, a deep encyclopedia, a full results archive
with match-detail breakdowns, and a Fan Zone with 9 games — built solo in
vanilla HTML, CSS, and JavaScript. No frameworks. No build step. No backend.

## What's inside

| Area | Highlights |
| --- | --- |
| **Results** | All 104 matches with detail modals: stats, xG, momentum, lineups, ratings, quotes, head-to-head |
| **Encyclopedia** | Player, squad, and nation pages; Hall of Fame; All-Time XI; 1,248 player profiles |
| **Fan Zone** | 9 games (Trivia, Quiz, Who Am I?, Stat Battle, Guess the Score, Match Simulator, Player Cards, Personality Quiz, + more), 15 easter eggs, achievements, progression |
| **Data** | 14 JSON files (~16MB) of structured tournament data, fetched client-side and cached in `appState` |

## Tech

- **HTML5 / CSS3 / JavaScript (ES6+)** — hand-written, zero dependencies
- **JSON data layer** — the entire tournament lives in `data/`
- **Inline SVG** — every icon and badge
- **localStorage-first persistence** for game progress

## Structure

```
├── index.html            # home / release notice board
├── results.html          # 104-match archive
├── encyclopedia.html     # nations + Hall of Fame + All-Time XI
├── fanzone.html          # game hub
├── about.html            # the build story
├── 404.html              # styled, root-detection 404
├── .nojekyll             # serve files raw on GitHub Pages
├── scripts/              # 22 scripts (site-config.js is the deploy config)
├── styles/               # 22 stylesheets
├── data/                 # 14 JSON data files
├── assets/               # images + favicons
├── encyclopedia/         # player.html, squad.html
└── fanzone/              # the 9 game pages
```

## Hosting (GitHub Pages)

The site is fully relative-path — it works at a domain root **or** under
any project-site prefix (`username.github.io/<repo-name>/`):

1. **Repo layout:** the *contents of this folder* must be the repo root
   (or a `/docs` folder with Pages pointed at it). GitHub Pages only
   publishes from the repo root or `/docs`.
2. **Repo name:** when you create the repo, you can optionally set its
   prefix in `scripts/site-config.js` (`siteBase: "/<repo-name>/"`).
   It is **not required** — the 404 page and runtime resolve the root
   automatically — but it is the single source of truth if any absolute
   URL is ever needed.
3. That's it. `.nojekyll` is already in place; all internal links are
   relative.

## Credits

Built by [Tadiwa Chopamba](https://www.linkedin.com/in/tadiwanashe-chopamba-9b80b5289/) —
one developer, three months, ~590,000 lines. Data is illustrative and
being refined; see the Data & Accuracy section on the About page.
