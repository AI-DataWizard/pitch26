/* ============================================================
   PITCH26 — RELEASE NOTES DATA
   ------------------------------------------------------------
   To publish a new update: add a note object to `notes` below
   (newest first). If you want ALL visitors (even those who
   dismissed the board) to see it again, bump `version` to a
   higher string, e.g. "1.1".
   ============================================================ */

window.PITCH26_RELEASE_NOTES = {
  version: "2.3",
  updated: "2026-12-07",
  intro:
    "The archive is finished. Player images, identities, clubs and 2026 tournament numbers have been rebuilt and checked against official sources, the player page is a single static card, and every match timeline now reads in the right order. The gaps are documented, not hidden.",
  notes: [
    /* PHASE-C:start — verification release notes. Rewritten in place on every run. */
    {
      date: "2026-12-07",
      tag: "PLAYER IMAGES",
      tone: "green",
      title: "Every Face, Sourced or Honest",
      text: "Player photos were audited for duplicates and placeholders, then resolved in a fixed order: Wikipedia, Wikidata, Wikimedia Commons, TheSportsDB. Where nothing verified, the page shows a labelled silhouette instead of another player's face.",
    },
    {
      date: "2026-12-07",
      tag: "PLAYER IDENTITY",
      tone: "amber",
      title: "Right Player, Right Birthday",
      text: "Every player's Wikipedia link is now checked against their birth date rather than their name, so a nickname like Alex Grimaldo is kept and a wrong person is caught. 22 links were repaired and 165 confirmed. Nico O'Reilly reads born 21 March 2005 and links to his own page, not Myles Lewis-Skelly's.",
    },
    {
      date: "2026-12-07",
      tag: "PLAYER STATS",
      tone: "sky",
      title: "2026 Numbers, Rebuilt",
      text: "Appearances, minutes, goals, assists and cards come from FIFA's official feed. Positions are normalised to short codes and clubs are corrected from Transfermarkt. Match minutes now parse stoppage time properly, so 90'+1' counts as 91 rather than 901.",
    },
    {
      date: "2026-12-07",
      tag: "PLAYER PAGE",
      tone: "red",
      title: "One Card, No Flip",
      text: "The flip card is gone. The player card is a single static face with its border intact, showing only 2026 World Cup numbers, and the bottom stats strip has been removed. Fewer moving parts and less to get wrong.",
    },
    {
      date: "2026-12-07",
      tag: "RESULTS",
      tone: "amber",
      title: "Timelines That Read Correctly",
      text: "Events are ordered by real match time including stoppage time, so 90'+2' no longer sorts before 84'. Yellow, red and second-yellow cards carry their own icons, penalty shootouts close with a final tally, and the timeline is ready to show penalty misses the moment a source supplies them.",
    },
    {
      date: "2026-12-07",
      tag: "LIGHT MODE",
      tone: "sky",
      title: "Readable In Both Modes",
      text: "The player card and the tournament stats grid were light text on light surfaces in light mode. Both are dark charcoal now, measured at 14.6 to 1 contrast. Themes still differ only in colour, never in size or spacing.",
    },
    {
      date: "2026-12-07",
      tag: "THE FINE PRINT",
      tone: "red",
      title: "Complete, Not Perfect",
      text: "Player data and results data are not 100% verified. Three identities remain unresolved, club data is Transfermarkt-backed for 554 of 1,248 players, and per-match assists and player ratings are not published by any free source. Where data does not exist the site shows a dash, never a made-up number.",
    },
    /* PHASE-C:end */
    /* PHASE-B:start — Fan Zone refinement release notes. Rewritten in place on every run. */
    {
      date: "2026-11-29",
      tag: "PLAYER CARDS",
      tone: "amber",
      title: "64 Cards, Every One Earnable",
      text: "The collection was 1,248 cards, most of them gated behind numbers nobody could reach. It is now 64 cards with unique conditions that each state their own unit and threshold, unlock the moment the game ends, and count only cards that still exist. Progress shows the real target, and 100% actually unlocks.",
    },
    {
      date: "2026-11-29",
      tag: "NATION THEMES",
      tone: "green",
      title: "Nine Cards, All 48 Nations",
      text: "Theme cards no longer ask for one nation and ignore the rest. Nine cards now require whole theme sets, and between them the nine sets cover all 48 nations exactly once. Switch through Algeria, Egypt, Iran, Iraq, Jordan and Morocco and one card is yours; finish the sets and you have seen every identity in the archive.",
    },
    {
      date: "2026-11-29",
      tag: "EASTER EGGS",
      tone: "red",
      title: "14 Secrets, One Truth",
      text: "The catalogue is now the only source of truth. It holds 14 eggs, retired secrets are pruned from your profile so they can never inflate a count, and the hub, the achievements page and the eggs page all read the same live figure. The total-egg achievement targets 14 and completes the moment the last secret is found. The achievements page also gained a progress bar.",
    },
    {
      date: "2026-11-29",
      tag: "WHO AM I",
      tone: "sky",
      title: "Every Player, Searchable",
      text: "The guess filter now covers every player record instead of a subset, ranks prefix matches ahead of loose substrings, and returns ten suggestions. Rodri and the Spanish squad are findable, and typing a surname no longer buries the right answer under eight near-misses.",
    },
    {
      date: "2026-11-29",
      tag: "SIMULATOR",
      tone: "amber",
      title: "Ratings That Respond",
      text: "Player ratings no longer sit at a flat 6.0. They start from real tournament data and move with the match: a goal lifts, a booking costs, a red card hurts, and conceding drags a keeper down. Cards and key events name the responsible player in the timeline and the ratings table, and the results list shows every round in bracket order.",
    },
    {
      date: "2026-11-29",
      tag: "FAN ZONE",
      tone: "green",
      title: "Filters That Match the Rules",
      text: "The player-card filters were reading fields that no longer exist, so every option returned nothing. They now read the actual unlock conditions, so you can browse by nation theme, by level, by game and by achievement, and the achievements page reflects the same rules.",
    },
    /* PHASE-B:end */
    /* PHASE-A:start — the Phase A release notes. Rewritten in place on every run. */
    {
      date: "2026-11-19",
      tag: "NATION THEMES",
      tone: "amber",
      title: "48 Nations. 48 Identities.",
      text: "Every Fan Zone theme is now built from that nation's real kit. The home shirt sets the colour, the second kit sets the trim, and the flag, crest and type follow it. Scotland is navy and white, DR Congo electric blue, Brazil canary and green. Pick a nation in Settings and the whole site repaints instantly, in light or dark, with no reload.",
    },
    {
      date: "2026-11-19",
      tag: "LIGHT MODE",
      tone: "sky",
      title: "Light Mode, Every Page",
      text: "Light mode now runs the full length of the site: the home page, results, the encyclopedia, the About page and all twelve Fan Zone pages. The surfaces that used to stay dark in light mode have turned too, including the match simulator scoreboard and its match-details modal, the player card and achievement modals, the stat battle round breakdown, player pages, the nav and the footer.",
    },
    {
      date: "2026-11-19",
      tag: "LEANER PAGES",
      tone: "green",
      title: "A Leaner Index and Encyclopedia",
      text: "Key Moments, The Fan Zone and By The Numbers have left the home page, and the A-Z Index and Did You Know? have left the encyclopedia. Both pages now open faster and get straight to the football, with the sections you actually used kept where they were.",
    },
    {
      date: "2026-11-19",
      tag: "FAN ZONE",
      tone: "red",
      title: "Fan Zone, Finished",
      text: "Switching between light and dark repaints instantly, including back to Default. The secondary nav sits flush under the header on every screen size, its links carry no stray panels or rule lines, and the menu button on player pages stacks, follows the button colour and turns into a cross. Level badges and filter chips are readable in both modes.",
    },
    /* PHASE-A:end */
    {
      date: "2026-09-04",
      tag: "LAUNCH DAY",
      tone: "amber",
      title: "The Archive Is Open",
      text: "Six weeks. Three host nations. 48 teams. Pitch26 v1.0 is live — every match, every squad, every storyline from the 2026 World Cup, in one place. This is day one, and it only gets deeper from here.",
    },
    {
      date: "2026-09-04",
      tag: "FAN ZONE",
      tone: "green",
      title: "9 Games. 57 Achievements. 15 Secrets.",
      text: "Think you know your football? Prove it in the Personality Quiz, Guess the Score, Stat Battle and six more. Chase every achievement, collect all 1,248 player cards, and hunt for 15 easter eggs hidden across the site.",
    },
    {
      date: "2026-09-04",
      tag: "RESULTS",
      tone: "sky",
      title: "Every Match, Cracked Wide Open",
      text: "Click into any of the 104 matches for the full breakdown — lineups, player ratings, expected goals, momentum swings, post-match quotes and head-to-head history. This is the closest you'll get to reliving it.",
    },
    {
      date: "2026-09-04",
      tag: "ENCYCLOPEDIA",
      tone: "red",
      title: "1,248 Players, Fully Catalogued",
      text: "Every one of the 48 nations gets a full squad breakdown, an All-Time XI, and individual player profiles with club history and honours. Somewhere in there is your favourite player's whole tournament.",
    },
    {
      date: "2026-09-04",
      tag: "THE FINE PRINT",
      tone: "amber",
      title: "Soft Launch, Straight Talk",
      text: "I'd rather ship early and be honest than wait forever. Some of the deeper player stats and match numbers are illustrative for now — the tournament structure, results and squads are solid, and every layer of detail gets sharper in the updates ahead.",
    },
  ],
};
