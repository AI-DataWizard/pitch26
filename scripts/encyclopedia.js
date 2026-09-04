/* ============================================
   PITCH26 — ENCYCLOPEDIA JAVASCRIPT
   Version 2.1 | July 2026 — Retrospective Edition
   Combines: nations-index.js (directory) + nation.js (detail)
   Architecture: Dual-mode — detects ?slug= to switch
   Updated: Matches enriched JSON schema (no `years` field,
            `team_id` included, v2 enrichment fields)
   ============================================ */

/* ============================================
   BOOT — detect mode and initialize
   ============================================ */
document.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const nationSlug = urlParams.get("slug");

  if (nationSlug) {
    // ── MODE B: Nation Detail ──
    showDetailMode();
    if (typeof window.initAppState === "function") {
      await window.initAppState();
    }
    loadNationDetail(nationSlug);
  } else {
    // ── MODE A: Nation Directory ──
    showDirectoryMode();
    if (typeof window.initAppState === "function") {
      await window.initAppState();
    }
    renderNationsGrid();
    initNationsFilter();
    initNationsSort();

    // Extra directory sections
    renderConfederationExplorer();
    initConfederationPills();
    renderGroupsAtAGlance();
    renderAZIndex();
    renderTriviaWall();
    initTriviaWall();
    renderTournamentDashboard();
    renderHallOfChampions();
    renderStorylines();
    renderStarPower();
    renderHostSpotlight();
  }

  initNavHeightSync();
  initMobileNav();
  initStickySectionNav();
  initDirectorySubnav();
});

/* ============================================
   MODE SWITCHERS
   ============================================ */
function showDirectoryMode() {
  const dir = document.getElementById("encyclopedia-directory");
  const detail = document.getElementById("encyclopedia-detail");
  if (dir) dir.style.display = "";
  if (detail) detail.style.display = "none";
}

function showDetailMode() {
  const dir = document.getElementById("encyclopedia-directory");
  const detail = document.getElementById("encyclopedia-detail");
  if (dir) dir.style.display = "none";
  if (detail) detail.style.display = "";
}

/* ============================================
   FLAG URL HELPER
   ----------------------------------------------
   PITCH26_FLAG_CODE_MAP below is embedded directly in this file
   (code -> country name, trimmed from flagcdn's full territory
   list down to nations relevant to a football encyclopedia — no
   US state subdivisions, no uninhabited/administrative
   territories). It mirrors flags.js's own FLAG_CODE_MAP data, but
   lives here as a self-contained copy so flag resolution works
   correctly on EVERY page this file runs on, including the
   directory/index page, regardless of whether flags.js happens to
   be loaded on that particular page.

   (Previously this depended on window.getFlagCode() from flags.js
   at runtime with only a 10-country local fallback. On any page
   where flags.js wasn't loaded before encyclopedia.js — e.g. the
   index page's own script order — every flag but those 10 fell
   through to a crude first-two-letters heuristic, which is why
   the index page's flag grid broke. This file no longer depends
   on flags.js being present at all.)

   Why a full map matters beyond a nation's own flag_svg field:
   several places in this file render a flag for a country that
   never came from `flag_svg` — e.g. the OPPONENT flag in each
   Tournament 2026 match card, and the OPPONENT flag in each
   Rivalries card (see updateTournament2026 / updateRivalries
   below). Both resolve purely through getFlagUrl(name), so a
   thin map broke exactly those two sections first.

   Resolution order:
     1. PITCH26_FLAG_NAME_ALIASES — a short table for the handful
        of Pitch26 team-name spellings that don't exactly match
        flagcdn's own naming (e.g. "Ivory Coast" vs. flagcdn's
        "Côte d'Ivoire (Ivory Coast)")
     2. PITCH26_FLAG_CODE_MAP, inverted to name -> code
     3. window.getFlagCode(), IF flags.js also happens to be
        loaded on this page — a harmless bonus lookup for any
        territory this file's trimmed map deliberately left out
     4. A best-effort heuristic, so we never construct a totally
        empty src — the onerror="...un.png" handlers already on
        every flag <img> in this file catch anything this step
        gets wrong
   ============================================ */
const PITCH26_FLAG_CODE_MAP = {
  ad: ["Andorra"],
  ae: ["United Arab Emirates"],
  af: ["Afghanistan"],
  ag: ["Antigua and Barbuda"],
  ai: ["Anguilla"],
  al: ["Albania"],
  am: ["Armenia"],
  ao: ["Angola"],
  ar: ["Argentina"],
  as: ["American Samoa"],
  at: ["Austria"],
  au: ["Australia"],
  aw: ["Aruba"],
  az: ["Azerbaijan"],
  ba: ["Bosnia and Herzegovina", "Bosnia-Herzegovina"],
  bb: ["Barbados"],
  bd: ["Bangladesh"],
  be: ["Belgium"],
  bf: ["Burkina Faso"],
  bg: ["Bulgaria"],
  bh: ["Bahrain"],
  bi: ["Burundi"],
  bj: ["Benin"],
  bl: ["Saint Barthélemy"],
  bm: ["Bermuda"],
  bn: ["Brunei"],
  bo: ["Bolivia"],
  br: ["Brazil"],
  bs: ["Bahamas"],
  bt: ["Bhutan"],
  bw: ["Botswana"],
  by: ["Belarus"],
  bz: ["Belize"],
  ca: ["Canada"],
  cd: ["DR Congo", "Congo DR"],
  cf: ["Central African Republic"],
  cg: ["Republic of the Congo"],
  ch: ["Switzerland"],
  ci: ["Côte d'Ivoire", "Ivory Coast"],
  ck: ["Cook Islands"],
  cl: ["Chile"],
  cm: ["Cameroon"],
  cn: ["China"],
  co: ["Colombia"],
  cr: ["Costa Rica"],
  cu: ["Cuba"],
  cv: ["Cape Verde", "Cabo Verde", "Cape Verde Islands"],
  cw: ["Curaçao"],
  cy: ["Cyprus"],
  cz: ["Czechia"],
  de: ["Germany"],
  dj: ["Djibouti"],
  dk: ["Denmark"],
  dm: ["Dominica"],
  do: ["Dominican Republic"],
  dz: ["Algeria"],
  ec: ["Ecuador"],
  ee: ["Estonia"],
  eg: ["Egypt"],
  eh: ["Western Sahara"],
  er: ["Eritrea"],
  es: ["Spain"],
  et: ["Ethiopia"],
  fi: ["Finland"],
  fj: ["Fiji"],
  fm: ["Micronesia"],
  fo: ["Faroe Islands"],
  fr: ["France"],
  ga: ["Gabon"],
  gb: ["United Kingdom"],
  "gb-eng": ["England"],
  "gb-nir": ["Northern Ireland"],
  "gb-sct": ["Scotland"],
  "gb-wls": ["Wales"],
  gd: ["Grenada"],
  ge: ["Georgia"],
  gf: ["French Guiana"],
  gg: ["Guernsey"],
  gh: ["Ghana"],
  gi: ["Gibraltar"],
  gl: ["Greenland"],
  gm: ["Gambia"],
  gn: ["Guinea"],
  gp: ["Guadeloupe"],
  gq: ["Equatorial Guinea"],
  gr: ["Greece"],
  gt: ["Guatemala"],
  gu: ["Guam"],
  gw: ["Guinea-Bissau"],
  gy: ["Guyana"],
  hk: ["Hong Kong"],
  hn: ["Honduras"],
  hr: ["Croatia"],
  ht: ["Haiti"],
  hu: ["Hungary"],
  id: ["Indonesia"],
  ie: ["Ireland"],
  il: ["Israel"],
  im: ["Isle of Man"],
  in: ["India"],
  iq: ["Iraq"],
  ir: ["Iran"],
  is: ["Iceland"],
  it: ["Italy"],
  je: ["Jersey"],
  jm: ["Jamaica"],
  jo: ["Jordan"],
  jp: ["Japan"],
  ke: ["Kenya"],
  kg: ["Kyrgyzstan"],
  kh: ["Cambodia"],
  ki: ["Kiribati"],
  km: ["Comoros"],
  kn: ["Saint Kitts and Nevis"],
  kp: ["North Korea"],
  kr: ["South Korea"],
  kw: ["Kuwait"],
  ky: ["Cayman Islands"],
  kz: ["Kazakhstan"],
  la: ["Laos"],
  lb: ["Lebanon"],
  lc: ["Saint Lucia"],
  li: ["Liechtenstein"],
  lk: ["Sri Lanka"],
  lr: ["Liberia"],
  ls: ["Lesotho"],
  lt: ["Lithuania"],
  lu: ["Luxembourg"],
  lv: ["Latvia"],
  ly: ["Libya"],
  ma: ["Morocco"],
  mc: ["Monaco"],
  md: ["Moldova"],
  me: ["Montenegro"],
  mf: ["Saint Martin"],
  mg: ["Madagascar"],
  mh: ["Marshall Islands"],
  mk: ["North Macedonia"],
  ml: ["Mali"],
  mm: ["Myanmar"],
  mn: ["Mongolia"],
  mo: ["Macau"],
  mp: ["Northern Mariana Islands"],
  mq: ["Martinique"],
  mr: ["Mauritania"],
  ms: ["Montserrat"],
  mt: ["Malta"],
  mu: ["Mauritius"],
  mv: ["Maldives"],
  mw: ["Malawi"],
  mx: ["Mexico"],
  my: ["Malaysia"],
  mz: ["Mozambique"],
  na: ["Namibia"],
  nc: ["New Caledonia"],
  ne: ["Niger"],
  ng: ["Nigeria"],
  ni: ["Nicaragua"],
  nl: ["Netherlands"],
  no: ["Norway"],
  np: ["Nepal"],
  nr: ["Nauru"],
  nu: ["Niue"],
  nz: ["New Zealand"],
  om: ["Oman"],
  pa: ["Panama"],
  pe: ["Peru"],
  pf: ["French Polynesia"],
  pg: ["Papua New Guinea"],
  ph: ["Philippines"],
  pk: ["Pakistan"],
  pl: ["Poland"],
  pm: ["Saint Pierre and Miquelon"],
  pr: ["Puerto Rico"],
  ps: ["Palestine"],
  pt: ["Portugal"],
  pw: ["Palau"],
  py: ["Paraguay"],
  qa: ["Qatar"],
  re: ["Réunion"],
  ro: ["Romania"],
  rs: ["Serbia"],
  ru: ["Russia"],
  rw: ["Rwanda"],
  sa: ["Saudi Arabia"],
  sb: ["Solomon Islands"],
  sc: ["Seychelles"],
  sd: ["Sudan"],
  se: ["Sweden"],
  sg: ["Singapore"],
  si: ["Slovenia"],
  sk: ["Slovakia"],
  sl: ["Sierra Leone"],
  sm: ["San Marino"],
  sn: ["Senegal"],
  so: ["Somalia"],
  sr: ["Suriname"],
  ss: ["South Sudan"],
  st: ["São Tomé and Príncipe"],
  sv: ["El Salvador"],
  sx: ["Sint Maarten"],
  sy: ["Syria"],
  sz: ["Eswatini (Swaziland)"],
  tc: ["Turks and Caicos Islands"],
  td: ["Chad"],
  tg: ["Togo"],
  th: ["Thailand"],
  tj: ["Tajikistan"],
  tk: ["Tokelau"],
  tl: ["Timor-Leste"],
  tm: ["Turkmenistan"],
  tn: ["Tunisia"],
  to: ["Tonga"],
  tr: ["Turkey"],
  tt: ["Trinidad and Tobago"],
  tv: ["Tuvalu"],
  tw: ["Taiwan"],
  tz: ["Tanzania"],
  ua: ["Ukraine"],
  ug: ["Uganda"],
  us: ["United States"],
  uy: ["Uruguay"],
  uz: ["Uzbekistan"],
  vc: ["Saint Vincent and the Grenadines"],
  ve: ["Venezuela"],
  vg: ["British Virgin Islands"],
  vi: ["United States Virgin Islands"],
  vn: ["Vietnam"],
  vu: ["Vanuatu"],
  wf: ["Wallis and Futuna"],
  ws: ["Samoa"],
  xk: ["Kosovo"],
  ye: ["Yemen"],
  yt: ["Mayotte"],
  za: ["South Africa"],
  zm: ["Zambia"],
  zw: ["Zimbabwe"],
};

// Inverted once at load time: lowercase country name -> flagcdn code.
const PITCH26_FLAG_NAME_TO_CODE = Object.entries(PITCH26_FLAG_CODE_MAP).reduce(
  (acc, [code, names]) => {
    names.forEach((name) => {
      acc[name.toLowerCase()] = code;
    });
    return acc;
  },
  {},
);

// Bridges Pitch26 team-name spellings that don't exactly match the
// map above. Keep this short — it's for genuine mismatches only.
const PITCH26_FLAG_NAME_ALIASES = {
  "ivory coast": "ci",
  türkiye: "tr",
  turkiye: "tr",
  "bosnia-herzegovina": "ba",
  bosnia: "ba",
  "cape verde islands": "cv",
  "congo dr": "cd",
  "republic of ireland": "ie",
  usa: "us",
  "u.s.a.": "us",
  "korea republic": "kr",
  "czech republic": "cz",
  holland: "nl",
  congo: "cg",
  "st kitts and nevis": "kn",
  "st lucia": "lc",
  "st vincent and the grenadines": "vc",
  england: "gb-eng",
  scotland: "gb-sct",
  wales: "gb-wls",
  // Alternate spellings found in nation_archive_merged.json match data
  "ir iran": "ir",
  curacao: "cw",
  "dr congo": "cd",
  "cape verde": "cv",
  "cabo verde": "cv",
};

// v3.5 FIX: FLAG_NAME_MAP was built from arrays-as-keys (broken).
// PITCH26_FLAG_NAME_TO_CODE (inverted above) already maps each individual
// name variant to its code — use it directly.
const FLAG_NAME_MAP = PITCH26_FLAG_NAME_TO_CODE;

function getFlagCode(countryName) {
  if (!countryName) return null;
  const lower = countryName.trim().toLowerCase();

  // 1. Check aliases first (e.g. "Türkiye" → "tr", "Holland" → "nl")
  if (PITCH26_FLAG_NAME_ALIASES[lower]) return PITCH26_FLAG_NAME_ALIASES[lower];

  // 2. Check the full inverted map (handles all name variants per code)
  if (PITCH26_FLAG_NAME_TO_CODE[lower]) return PITCH26_FLAG_NAME_TO_CODE[lower];

  // 3. Try window.getFlagCode if flags.js is loaded (bonus lookup).
  //    CRITICAL: getFlagCode is a global function declaration, so it
  //    IS window.getFlagCode. Without this guard, any country name
  //    not found in steps 1-2 would call itself recursively →
  //    "Maximum call stack size exceeded" (hit on Belgium & Germany
  //    pages where opponent names in match cards weren't in the map).
  if (
    typeof window.getFlagCode === "function" &&
    window.getFlagCode !== getFlagCode
  ) {
    const code = window.getFlagCode(countryName);
    if (code) return code;
  }

  // 4. Best-effort heuristic — onerror handlers catch misses
  return lower.replace(/[\s']/g, "-").substring(0, 2);
}

/**
 * Returns the full flagcdn.com PNG URL for a given country name.
 * Width defaults to 160 but any supported flagcdn width can be passed:
 * 20 | 40 | 80 | 160 | 320 | 640 | 1280 | 2560
 *
 * @param {string} countryName - e.g. "Brazil"
 * @param {number} [width=160]
 * @returns {string|null} - e.g. "https://flagcdn.com/w160/br.png"
 *
 * @example
 * getFlagUrl("Brazil");        // → "https://flagcdn.com/w160/br.png"
 * getFlagUrl("Brazil", 40);   // → "https://flagcdn.com/w40/br.png"
 */
function getFlagUrl(countryName, width = 1280) {
  const code = getFlagCode(countryName);

  return `https://flagcdn.com/w${width}/${code}.png`;
}
/* ============================================
   FORMAT CURRENCY
   ============================================ */
function formatCurrency(value) {
  if (!value || value === 0) return "N/A";
  if (value >= 1e9) return `€${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `€${(value / 1e6).toFixed(0)}M`;
  return `€${(value / 1e3).toFixed(0)}K`;
}

/* ============================================
   UTILITY: setText
   ============================================ */
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

/* ============================================
   UTILITY: getInitials
   ============================================ */
function getInitials(name) {
  if (!name) return "";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

const WC48_NATIONS = [
  // Group A
  {
    name: "Mexico",
    confederation: "CONCACAF",
    group: "A",
    facts: [
      "Mexico is one of only two countries to have hosted the World Cup twice, in 1970 and 1986, before co-hosting a third time in 2026.",
      "Mexico has qualified for every World Cup since 1994, one of the longest active streaks in CONCACAF.",
      "Mexico City sits atop the ruins of Tenochtitlan, the former capital of the Aztec Empire.",
      "Mexico is the world's largest producer of silver.",
    ],
  },
  {
    name: "South Africa",
    confederation: "CAF",
    group: "A",
    facts: [
      "South Africa became the first African nation to host a World Cup, in 2010.",
      "The vuvuzela horn, heard throughout every stadium in 2010, became one of that tournament's defining symbols.",
      "South Africa has three capital cities — Pretoria, Cape Town, and Bloemfontein.",
      "The country is home to Table Mountain, one of the oldest mountains in the world.",
    ],
  },
  {
    name: "South Korea",
    confederation: "AFC",
    group: "A",
    facts: [
      "South Korea co-hosted the 2002 World Cup with Japan and reached the semifinals, still the best finish by an Asian nation.",
      "Ahn Jung-hwan's golden-goal winner eliminated Italy in the 2002 Round of 16.",
      "South Korea is one of the most densely populated countries in the world.",
      "Seoul's subway system is among the busiest and most extensive in the world.",
    ],
  },
  {
    name: "Czechia",
    confederation: "UEFA",
    group: "A",
    facts: [
      "As Czechoslovakia, the nation reached the World Cup final twice, in 1934 and 1962.",
      "Czechoslovakia beat Brazil in the 1938 group stage in one of the most physical matches in World Cup history.",
      "Prague's Charles Bridge dates back to the 14th century.",
      "Czechia has one of the highest densities of castles of any country in the world.",
    ],
  },

  // Group B
  {
    name: "Canada",
    confederation: "CONCACAF",
    group: "B",
    facts: [
      "Canada is a co-host of the 2026 World Cup, its first appearance in the tournament since 1986.",
      "Canada's men's team topped its region in 2026 qualifying behind a new generation of attacking talent.",
      "Canada has the longest coastline of any country in the world.",
      "Ice hockey, not soccer, is Canada's official national winter sport.",
    ],
  },
  {
    name: "Bosnia and Herzegovina",
    confederation: "UEFA",
    group: "B",
    facts: [
      "Bosnia and Herzegovina qualified for their first-ever World Cup in 2014, led by star striker Edin Džeko.",
      "That 2014 qualification was widely seen as a unifying moment for a country still rebuilding after the 1990s war.",
      "Sarajevo hosted the 1984 Winter Olympics.",
      "The country is home to Mostar's Stari Most, a 16th-century Ottoman bridge rebuilt after its destruction in the 1990s.",
    ],
  },
  {
    name: "Qatar",
    confederation: "AFC",
    group: "B",
    facts: [
      "Qatar became the first Asian nation to host a World Cup, in 2022, and also the first host eliminated in the group stage.",
      "The 2022 tournament was the first World Cup held in the Middle East and the first played in November–December.",
      "Qatar is one of the wealthiest countries in the world by GDP per capita, driven largely by natural gas exports.",
      "Doha's Museum of Islamic Art was designed by the architect I. M. Pei.",
    ],
  },
  {
    name: "Switzerland",
    confederation: "UEFA",
    group: "B",
    facts: [
      "Switzerland has reached the Round of 16 in three of the last four World Cups it has played in.",
      "Switzerland hosted the 1954 World Cup, one of the first to reach a wide international broadcast audience.",
      "Switzerland has four official national languages: German, French, Italian, and Romansh.",
      "The country is home to CERN, the world's largest particle physics laboratory.",
    ],
  },

  // Group C
  {
    name: "Brazil",
    confederation: "CONMEBOL",
    group: "C",
    facts: [
      "Brazil is the only nation to have played in every World Cup and holds the record with five titles.",
      "Pelé remains the only player to win three World Cups, in 1958, 1962, and 1970.",
      "Brazil is home to roughly 60% of the Amazon rainforest.",
      "Portuguese, not Spanish, is Brazil's official language, unique among South American nations.",
    ],
  },
  {
    name: "Morocco",
    confederation: "CAF",
    group: "C",
    facts: [
      "Morocco became the first African and Arab nation to reach a World Cup semifinal, at Qatar 2022.",
      "Morocco didn't concede a single goal from open play in 2022 until the semifinal.",
      "Marrakech's medina, famous the world over, is a UNESCO World Heritage Site.",
      "Morocco is separated from Spain by just 8 miles at the Strait of Gibraltar.",
    ],
  },
  {
    name: "Haiti",
    confederation: "CONCACAF",
    group: "C",
    facts: [
      "Haiti's only previous World Cup appearance came in 1974, featuring the legendary Emmanuel Sanon.",
      "Haiti's return to the World Cup ends a wait of more than five decades since that 1974 debut.",
      "Haiti was the first country in the Americas to abolish slavery and gain independence from colonial rule, in 1804.",
      "Haiti shares the island of Hispaniola with the Dominican Republic.",
    ],
  },
  {
    name: "Scotland",
    confederation: "UEFA",
    group: "C",
    facts: [
      "Scotland have appeared at multiple World Cups but famously never advanced past the group stage.",
      "Scotland beat the reigning World Cup runners-up Netherlands 3-2 at Argentina 1978, capped by Archie Gemmill's iconic solo goal.",
      "Scotland is home to more than 30,000 lochs, including Loch Ness.",
      "The bagpipe and tartan kilt are enduring national symbols of Scotland.",
    ],
  },

  // Group D
  {
    name: "United States",
    confederation: "CONCACAF",
    group: "D",
    facts: [
      "As co-hosts, the USMNT qualify automatically for a World Cup on home soil for the first time since 1994.",
      "The US reached the semifinals of the very first World Cup in 1930.",
      "The United States is the third-largest country in the world by both population and land area.",
      "American football, basketball, and baseball remain more widely followed domestically than soccer, even as the sport's popularity grows.",
    ],
  },
  {
    name: "Paraguay",
    confederation: "CONMEBOL",
    group: "D",
    facts: [
      "Paraguay reached the quarterfinals in 2010, their best-ever World Cup finish, losing narrowly to eventual finalists Spain.",
      "Goalkeeper Justo Villar was central to that historic 2010 run.",
      "Paraguay is one of only two landlocked countries in South America.",
      "Guaraní, an indigenous language, is an official language of Paraguay alongside Spanish.",
    ],
  },
  {
    name: "Australia",
    confederation: "AFC",
    group: "D",
    facts: [
      "The Socceroos reached the Round of 16 in 2022, their best result since joining the Asian confederation in 2006.",
      "Australia beat Denmark in the 2022 group stage to reach the knockout rounds for just the second time.",
      "Australia is both a country and a continent, the only nation with that distinction.",
      "More than 80% of Australia's plant and animal species exist nowhere else on Earth.",
    ],
  },
  {
    name: "Türkiye",
    confederation: "UEFA",
    group: "D",
    facts: [
      "Türkiye finished third at the 2002 World Cup, inspired by Hakan Şükür's record-fast goal in the third-place match.",
      "That 2002 tournament remains Türkiye's only World Cup appearance since 1954.",
      "Istanbul is the only major city in the world that spans two continents, Europe and Asia.",
      "Türkiye is home to Göbekli Tepe, considered one of the oldest known temple complexes ever discovered.",
    ],
  },

  // Group E
  {
    name: "Germany",
    confederation: "UEFA",
    group: "E",
    facts: [
      "Germany have reached eight World Cup finals, more than any other nation, winning four of them.",
      "Germany's 7-1 semifinal win over host Brazil in 2014 remains one of the most stunning results in World Cup history.",
      "Germany is home to more than 1,500 varieties of beer.",
      "Stretches of the German Autobahn are famous for having no general speed limit.",
    ],
  },
  {
    name: "Curaçao",
    confederation: "CONCACAF",
    group: "E",
    facts: [
      "Curaçao, with a population under 150,000, is among the smallest nations ever to qualify for a World Cup.",
      "Curaçao's qualification for 2026 gave it the smallest population of any nation to ever reach the tournament.",
      "Curaçao is a constituent country of the Kingdom of the Netherlands, located in the Caribbean.",
      "The island's capital, Willemstad, is famous for its brightly painted colonial buildings and is a UNESCO World Heritage Site.",
    ],
  },
  {
    name: "Ivory Coast",
    confederation: "CAF",
    group: "E",
    facts: [
      "Ivory Coast won the Africa Cup of Nations on home soil in 2024, a huge confidence boost heading into 2026 qualifying.",
      "The country's 'Golden Generation,' led by Didier Drogba, reached three straight World Cups from 2006 to 2014.",
      "Ivory Coast is the world's largest producer of cocoa beans.",
      "Yamoussoukro, the country's political capital, is home to the Basilica of Our Lady of Peace, one of the largest churches on Earth.",
    ],
  },
  {
    name: "Ecuador",
    confederation: "CONMEBOL",
    group: "E",
    facts: [
      "Ecuador has reached the Round of 16 twice, in 2006 and 2014, despite playing many qualifiers at high altitude in Quito.",
      "Ecuador beat host Qatar 2-0 in the opening match of the 2022 World Cup.",
      "Ecuador is named after the equator, which runs directly through the country.",
      "The Galápagos Islands, part of Ecuador, inspired Charles Darwin's theory of evolution.",
    ],
  },

  // Group F
  {
    name: "Netherlands",
    confederation: "UEFA",
    group: "F",
    facts: [
      "The Netherlands have reached three World Cup finals — 1974, 1978, and 2010 — without ever winning the trophy.",
      "Johan Cruyff's 'Total Football' style in the 1970s reshaped how the sport is played worldwide.",
      "About a quarter of the Netherlands sits below sea level.",
      "The country is the world's second-largest exporter of agricultural products despite its small size.",
    ],
  },
  {
    name: "Japan",
    confederation: "AFC",
    group: "F",
    facts: [
      "Japan has topped its group in each of the last two World Cups, beating both Germany and Spain along the way.",
      "Japanese fans are widely praised for cleaning up stadiums after matches at every World Cup they attend.",
      "Japan has more than 6,800 islands.",
      "Japan is home to the world's oldest continuously operating company, founded in the year 578.",
    ],
  },
  {
    name: "Sweden",
    confederation: "UEFA",
    group: "F",
    facts: [
      "Sweden hosted and reached the final of the 1958 World Cup, losing to a young Pelé's Brazil.",
      "Sweden reached the semifinals as recently as 1994, finishing third.",
      "Sweden is credited as the birthplace of IKEA and the concept of flat-pack furniture.",
      "The country has more than 95,000 lakes.",
    ],
  },
  {
    name: "Tunisia",
    confederation: "CAF",
    group: "F",
    facts: [
      "Tunisia beat reigning champions France in the 2022 group stage, one of the great shocks of that tournament.",
      "Tunisia became the first African nation to win a World Cup match, beating Mexico at Argentina 1978.",
      "Tunisia is home to Carthage, one of the great cities of the ancient world.",
      "Much of Star Wars' desert planet Tatooine was filmed in southern Tunisia.",
    ],
  },

  // Group G
  {
    name: "Belgium",
    confederation: "UEFA",
    group: "G",
    facts: [
      "Belgium's 'Golden Generation' reached the semifinals in 2018, their best-ever World Cup finish.",
      "Belgium topped the FIFA world rankings for an extended stretch between 2018 and 2022.",
      "Belgium produces more than 220,000 tonnes of chocolate a year.",
      "Brussels is home to the headquarters of both the European Union and NATO.",
    ],
  },
  {
    name: "Egypt",
    confederation: "CAF",
    group: "G",
    facts: [
      "Egypt was the first African nation to ever qualify for a World Cup, back in 1934.",
      "Mohamed Salah has been one of African football's most decorated stars across a golden generation of Egyptian talent.",
      "The Great Pyramid of Giza is the only surviving wonder of the ancient world.",
      "The Nile, among the longest rivers on Earth, has sustained civilization in Egypt for millennia.",
    ],
  },
  {
    name: "Iran",
    confederation: "AFC",
    group: "G",
    facts: [
      "Iran famously beat the United States 2-1 at France 1998, a result still remembered as the 'Match of Peace.'",
      "Iran reached the World Cup for a sixth time in program history in qualifying for 2026.",
      "Iran is home to one of the oldest continuous civilizations in the world, ancient Persia.",
      "Isfahan's Naqsh-e Jahan Square is one of the largest public squares on Earth.",
    ],
  },
  {
    name: "New Zealand",
    confederation: "OFC",
    group: "G",
    facts: [
      "The All Whites remain unbeaten in their last World Cup group-stage campaign, having drawn all three matches at South Africa 2010.",
      "New Zealand is the only side ever to leave a World Cup unbeaten without advancing past the group stage.",
      "New Zealand was the first country in the world to grant women the right to vote nationally, in 1893.",
      "The country has more sheep than people.",
    ],
  },

  // Group H
  {
    name: "Spain",
    confederation: "UEFA",
    group: "H",
    facts: [
      "Spain's 2010 title came on the back of a tiki-taka style that also delivered back-to-back European Championships.",
      "Spain won the 2010 final 1-0 in extra time against the Netherlands on a goal by Andrés Iniesta.",
      "Spain has one of the highest counts of UNESCO World Heritage Sites of any country.",
      "The Spanish tradition of the siesta reflects the country's historically hot midday climate.",
    ],
  },
  {
    name: "Cape Verde",
    confederation: "CAF",
    group: "H",
    facts: [
      "Cape Verde, an island nation of under 600,000 people, reached their first-ever World Cup after topping their CAF qualifying group.",
      "Cape Verde's qualification made it one of the smallest nations by population ever to reach the tournament.",
      "Cape Verde is an archipelago of ten volcanic islands off the coast of West Africa.",
      "The nation's morna music genre, popularized by singer Cesária Évora, is recognized by UNESCO.",
    ],
  },
  {
    name: "Saudi Arabia",
    confederation: "AFC",
    group: "H",
    facts: [
      "Saudi Arabia stunned eventual champions Argentina 2-1 in the opening group game of the 2022 World Cup.",
      "The upset win over Argentina in 2022 prompted a public holiday to be declared back home.",
      "Saudi Arabia is home to Mecca and Medina, Islam's two holiest cities.",
      "The country is one of the world's largest exporters of crude oil.",
    ],
  },
  {
    name: "Uruguay",
    confederation: "CONMEBOL",
    group: "H",
    facts: [
      "Uruguay hosted and won the very first World Cup in 1930, and remain two-time champions overall.",
      "Uruguay's 'Maracanazo' upset of host Brazil in the deciding match of the 1950 World Cup is one of football's most famous results.",
      "With a population of around 3.4 million, Uruguay has punched far above its weight producing world-class footballers.",
      "Montevideo's Estadio Centenario, built for the 1930 World Cup, is recognized by FIFA as a historic football landmark.",
    ],
  },

  // Group I
  {
    name: "France",
    confederation: "UEFA",
    group: "I",
    facts: [
      "France have reached three finals since 1998, winning in 1998 and 2018 and losing on penalties in 2022.",
      "Kylian Mbappé scored a hat-trick in the 2022 final, only the second player ever to do so in a World Cup final.",
      "France is the most visited country in the world by international tourists.",
      "The Louvre in Paris is the world's most-visited art museum.",
    ],
  },
  {
    name: "Senegal",
    confederation: "CAF",
    group: "I",
    facts: [
      "Senegal stunned defending champions France in the opening match of their debut World Cup in 2002 and reached the quarterfinals.",
      "Senegal won the Africa Cup of Nations for the first time in 2021, months before reaching the 2022 World Cup knockout stage.",
      "Senegal's capital Dakar is the westernmost city in mainland Africa.",
      "The country is named after the Senegal River, which forms much of its northern border.",
    ],
  },
  {
    name: "Iraq",
    confederation: "AFC",
    group: "I",
    facts: [
      "Iraq reached the 2026 World Cup after a long wait, having last appeared at the tournament in 1986.",
      "Iraq won the 2007 AFC Asian Cup, one of the great underdog stories in the competition's history amid a turbulent period at home.",
      "Iraq is often called the 'cradle of civilization,' home to ancient Mesopotamia.",
      "The Tigris and Euphrates rivers, central to early human history, both run through Iraq.",
    ],
  },
  {
    name: "Norway",
    confederation: "UEFA",
    group: "I",
    facts: [
      "Norway reached the Round of 16 at USA 1994 and France 1998, memorable for a famous win over Brazil in the latter.",
      "Norway's return to the 2026 World Cup ends a wait of more than two decades for the men's team.",
      "Norway has more than 1,000 fjords carved by ancient glaciers.",
      "The country regularly ranks among the happiest and highest quality-of-life nations in the world.",
    ],
  },

  // Group J
  {
    name: "Argentina",
    confederation: "CONMEBOL",
    group: "J",
    facts: [
      "Argentina are the reigning champions, having won a thrilling penalty shootout final against France in Qatar in 2022.",
      "Lionel Messi lifted the trophy in 2022, completing the one achievement that had eluded his legendary career.",
      "Argentina is home to Aconcagua, the tallest mountain outside Asia.",
      "Tango, the dance and music style, originated in Buenos Aires.",
    ],
  },
  {
    name: "Algeria",
    confederation: "CAF",
    group: "J",
    facts: [
      "Algeria beat West Germany at Spain 1982 in what's still called the 'Miracle of Gijón' upset.",
      "Algeria reached the Round of 16 in 2014, its best-ever World Cup finish, narrowly losing to eventual champions Germany.",
      "Algeria is the largest country in Africa by land area.",
      "Most of Algeria's territory lies within the Sahara Desert.",
    ],
  },
  {
    name: "Austria",
    confederation: "UEFA",
    group: "J",
    facts: [
      "Austria's 'Wunderteam' of the 1930s finished fourth at the 1934 World Cup, one of the great sides of the era.",
      "Austria's 2026 qualification ends a more than decade-long absence from the tournament.",
      "Vienna has repeatedly ranked among the world's most livable cities.",
      "Austria is the birthplace of composers Mozart and Haydn.",
    ],
  },
  {
    name: "Jordan",
    confederation: "AFC",
    group: "J",
    facts: [
      "Jordan reached a first-ever World Cup after a memorable run to the 2023 Asian Cup final.",
      "Jordan's qualification for 2026 was celebrated as the biggest moment in the country's football history.",
      "Jordan is home to Petra, the ancient city carved directly into rose-colored rock.",
      "The Dead Sea, on Jordan's border, is the lowest point on Earth's land surface.",
    ],
  },

  // Group K
  {
    name: "Portugal",
    confederation: "UEFA",
    group: "K",
    facts: [
      "Portugal's golden generation, led by Eusébio, finished third at the 1966 World Cup, their best finish before the modern era.",
      "Cristiano Ronaldo has appeared at five World Cups, tying the record for a men's outfield player.",
      "Portugal is one of the oldest nation-states in Europe, with borders largely unchanged since the 13th century.",
      "The country is the world's leading producer of cork.",
    ],
  },
  {
    name: "DR Congo",
    confederation: "CAF",
    group: "K",
    facts: [
      "DR Congo (as Zaire) were the first sub-Saharan African nation to reach a World Cup, back in 1974.",
      "DR Congo's return to the World Cup in 2026 comes more than five decades after that historic 1974 debut.",
      "The Congo River is the second-longest river in Africa and the deepest river in the world.",
      "DR Congo is home to the Congo Basin, the second-largest rainforest on Earth after the Amazon.",
    ],
  },
  {
    name: "Uzbekistan",
    confederation: "AFC",
    group: "K",
    facts: [
      "Uzbekistan reached their first-ever World Cup after finishing among the top Asian qualifiers, a landmark for Central Asian football.",
      "The achievement made Uzbekistan the first former Soviet Central Asian republic to reach a men's World Cup.",
      "Uzbekistan is one of only two doubly landlocked countries in the world, meaning it's surrounded entirely by other landlocked countries.",
      "The Silk Road cities of Samarkand and Bukhara, famed for their architecture, are both in Uzbekistan.",
    ],
  },
  {
    name: "Colombia",
    confederation: "CONMEBOL",
    group: "K",
    facts: [
      "Colombia's James Rodríguez won the Golden Boot at the 2014 World Cup with six goals, including a stunning volley against Uruguay.",
      "Colombia reached the quarterfinals in 2014, its best-ever World Cup finish.",
      "Colombia is the world's second-most biodiverse country despite covering less than 1% of the planet's land.",
      "The country is the world's largest producer of emeralds.",
    ],
  },

  // Group L
  {
    name: "England",
    confederation: "UEFA",
    group: "L",
    facts: [
      "England are the second-oldest football association in the world and the only nation to win the tournament as hosts, in 1966.",
      "England reached the semifinals in both 1990 and 2018, though a second World Cup title has eluded them since '66.",
      "The sport's modern rules were first codified in England in 1863.",
      "London is the only city to have hosted the modern Olympic Games three times.",
    ],
  },
  {
    name: "Croatia",
    confederation: "UEFA",
    group: "L",
    facts: [
      "With a population of under four million, Croatia's run to the 2018 final remains one of the great David-vs-Goliath stories in the tournament's history.",
      "Croatia has finished third at the World Cup twice — at its debut tournament in 1998 and again in 2022.",
      "Croatia is credited as the birthplace of the necktie, derived from a scarf once worn by Croatian soldiers.",
      "The Plitvice Lakes, a UNESCO site, are among Europe's most photographed natural wonders.",
    ],
  },
  {
    name: "Ghana",
    confederation: "CAF",
    group: "L",
    facts: [
      "Ghana came within a controversial handball of a semifinal berth in 2010, still Africa's best-ever World Cup showing.",
      "Ghana became just the third African nation to reach a World Cup quarterfinal, doing so in 2010.",
      "Ghana was the first sub-Saharan African country to gain independence from colonial rule, in 1957.",
      "The country is one of the world's largest producers of cocoa.",
    ],
  },
  {
    name: "Panama",
    confederation: "CONCACAF",
    group: "L",
    facts: [
      "Panama qualified for their first-ever World Cup in 2018 and celebrated their opening goal as if they'd won the whole tournament.",
      "Panama's return for 2026 is only the nation's second appearance in World Cup history.",
      "The Panama Canal, one of the great engineering feats of the 20th century, connects the Atlantic and Pacific oceans.",
      "Panama uses both the US dollar and its own currency, the balboa, interchangeably.",
    ],
  },
];

/* ============================================
   CONFEDERATION EXPLORER (directory extra 1)
   ============================================ */

function slugify(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/* ════════════════════════════════════════════════
   MODE A — NATION DIRECTORY
   ════════════════════════════════════════════════ */

/* ============================================
   RENDER NATIONS GRID
   ============================================ */
function renderNationsGrid(filter = "", sortKey = "rank") {
  const grid = document.getElementById("nations-grid");
  if (!grid) return;

  if (!window.appState || !window.appState.nations.length) {
    grid.innerHTML = `<p class="nations-empty">Unable to load nations data. Please refresh the page.</p>`;
    return;
  }

  const q = filter.trim().toLowerCase();
  let nations = q
    ? window.appState.nations.filter(
        (n) =>
          n.team_name.toLowerCase().includes(q) ||
          (n.group || "").toLowerCase() === q ||
          (n.tla || "").toLowerCase().includes(q),
      )
    : [...window.appState.nations];

  if (sortKey === "alpha") {
    nations.sort((a, b) => a.team_name.localeCompare(b.team_name));
  } else if (sortKey === "group") {
    nations.sort(
      (a, b) =>
        (a.group || "ZZ").localeCompare(b.group || "ZZ") ||
        a.team_name.localeCompare(b.team_name),
    );
  } else if (sortKey === "value") {
    nations.sort(
      (a, b) => (b.squad_value_total_eur || 0) - (a.squad_value_total_eur || 0),
    );
  } else {
    nations.sort((a, b) => (a.fifa_rank || 99) - (b.fifa_rank || 99));
  }

  grid.innerHTML = "";

  if (nations.length === 0) {
    grid.innerHTML = `<p class="nations-empty">No nations found for "<strong>${filter}</strong>".</p>`;
    return;
  }

  nations.forEach((nation) => {
    grid.appendChild(buildNationCard(nation));
  });
}

/* ============================================
   BUILD NATION CARD
   ============================================ */
function buildNationCard(nation) {
  const card = document.createElement("article");
  card.className = "card nation-card";
  card.setAttribute("tabindex", "0");
  card.setAttribute("role", "button");
  card.setAttribute(
    "aria-label",
    `View ${nation.team_name} — Group ${nation.group || "TBD"}`,
  );

  const flagUrl = getFlagUrl(nation.team_name, 640);
  const squadVal = formatCurrency(nation.squad_value_total_eur);
  const titles = nation.titles || 0;

  card.innerHTML = `
    <div class="nation-flag-wrapper">
      <img
        class="nation-flag-img"
        src="${flagUrl}"
        alt="${nation.team_name} flag"
        width="160" height="106"
        loading="lazy"
        onerror="this.src='https://flagcdn.com/w160/un.png'"/>
      <span class="nation-group-badge">Group ${nation.group || "—"}</span>
    </div>
    <div class="nation-card-body">
      <h3 class="nation-name">${nation.team_name}</h3>
      <div class="nation-meta">
        <span class="nation-meta-item">
          <span class="nation-meta-label">FIFA Rank</span>
          <span class="nation-meta-value">#${nation.fifa_rank || "N/A"}</span>
        </span>
        <span class="nation-meta-item">
          <span class="nation-meta-label">Titles</span>
          <span class="nation-meta-value">${titles} 🏆</span>
        </span>
        <span class="nation-meta-item">
          <span class="nation-meta-label">WC Apps</span>
          <span class="nation-meta-value">${nation.world_cup_appearances || "1"}</span>
        </span>
        <span class="nation-meta-item">
          <span class="nation-meta-label">Squad Value</span>
          <span class="nation-meta-value squad-val">${squadVal}</span>
        </span>
      </div>
    </div>
    <div class="nation-card-footer">
      <a
        href="encyclopedia.html?slug=${nation.team_slug}"
        class="btn btn-primary btn-sm"
        tabindex="-1"
        aria-label="View ${nation.team_name} nation page">
        View Nation
      </a>
    </div>`;

  card.addEventListener("click", (e) => {
    if (!e.target.closest(".btn")) {
      window.location.href = `encyclopedia.html?slug=${nation.team_slug}`;
    }
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      window.location.href = `encyclopedia.html?slug=${nation.team_slug}`;
    }
  });

  return card;
}

/* ============================================
   FILTER / SORT CONTROLS
   ============================================ */
function initNationsFilter() {
  const input = document.getElementById("nations-filter");
  if (!input) return;

  let debounceTimer;
  input.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const sortKey = document.getElementById("nations-sort")?.value || "rank";
      renderNationsGrid(input.value, sortKey);
    }, 200);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      input.value = "";
      renderNationsGrid(
        "",
        document.getElementById("nations-sort")?.value || "rank",
      );
    }
  });
}

function initNationsSort() {
  const select = document.getElementById("nations-sort");
  if (!select) return;
  select.addEventListener("change", () => {
    const filterVal = document.getElementById("nations-filter")?.value || "";
    renderNationsGrid(filterVal, select.value);
  });
}

function renderConfederationExplorer(activeFilter = "ALL") {
  const grid = document.getElementById("confederation-grid");
  if (!grid) return;

  const nations =
    activeFilter === "ALL"
      ? WC48_NATIONS
      : WC48_NATIONS.filter((n) => n.confederation === activeFilter);

  grid.innerHTML = nations
    .map(
      (n) => `
      <a class="confed-chip" href="encyclopedia.html?slug=${slugify(n.name)}" aria-label="View ${n.name}">
        <img src="${getFlagUrl(n.name, 80)}" alt="" width="32" height="21" loading="lazy" onerror="this.src='https://flagcdn.com/w80/un.png'" />
        <span class="confed-chip-name">${n.name}</span>
      </a>`,
    )
    .join("");
}

function initConfederationPills() {
  const wrap = document.getElementById("confederation-pills");
  if (!wrap) return;
  wrap.addEventListener("click", (e) => {
    const btn = e.target.closest(".confed-pill");
    if (!btn) return;
    wrap
      .querySelectorAll(".confed-pill")
      .forEach((p) => p.classList.toggle("active", p === btn));
    renderConfederationExplorer(btn.dataset.confed);
  });
}

/* ============================================
   GROUPS AT A GLANCE (directory extra 2)
   ============================================ */
function renderGroupsAtAGlance() {
  const grid = document.getElementById("groups-grid");
  if (!grid) return;

  const groups = {};
  WC48_NATIONS.forEach((n) => {
    if (!groups[n.group]) groups[n.group] = [];
    groups[n.group].push(n);
  });

  grid.innerHTML = Object.keys(groups)
    .sort()
    .map(
      (letter) => `
      <div class="group-card">
        <h3 class="group-card-title">Group ${letter}</h3>
        <ul class="group-card-list">
          ${groups[letter]
            .map(
              (n) => `
            <li>
              <a href="encyclopedia.html?slug=${slugify(n.name)}">
                <img src="${getFlagUrl(n.name, 40)}" alt="" width="20" height="13" loading="lazy" onerror="this.src='https://flagcdn.com/w40/un.png'" />
                ${n.name}
              </a>
            </li>`,
            )
            .join("")}
        </ul>
      </div>`,
    )
    .join("");
}

/* ============================================
   A–Z NATION INDEX (directory extra 3)
   ============================================ */
function renderAZIndex() {
  const wrap = document.getElementById("az-index");
  if (!wrap) return;

  const sorted = [...WC48_NATIONS].sort((a, b) => a.name.localeCompare(b.name));
  const byLetter = {};
  sorted.forEach((n) => {
    const letter = n.name[0].toUpperCase();
    if (!byLetter[letter]) byLetter[letter] = [];
    byLetter[letter].push(n);
  });

  wrap.innerHTML = Object.keys(byLetter)
    .sort()
    .map(
      (letter) => `
      <div class="az-block">
        <span class="az-letter">${letter}</span>
        <ul class="az-list">
          ${byLetter[letter]
            .map(
              (n) => `
            <li>
              <a href="encyclopedia.html?slug=${slugify(n.name)}">
                ${n.name}
                <span class="az-confed">${n.confederation}</span>
              </a>
            </li>`,
            )
            .join("")}
        </ul>
      </div>`,
    )
    .join("");
}

/* ============================================
   TRIVIA WALL — flip cards (directory extra 4)
   ============================================ */
function renderTriviaWall() {
  const grid = document.getElementById("trivia-grid");
  if (!grid) return;

  grid.innerHTML = WC48_NATIONS.map(
    (n, i) => `
    <button class="trivia-card" type="button" data-flipped="false" data-nation-index="${i}" data-fact-index="0" aria-label="Reveal a fact about ${n.name}">
      <span class="trivia-card-inner">
        <span class="trivia-face trivia-face-front">
          <img src="${getFlagUrl(n.name, 160)}" alt="" width="56" height="37" loading="lazy" onerror="this.src='https://flagcdn.com/w160/un.png'" />
          <span class="trivia-name">${n.name}</span>
          <span class="trivia-hint">Tap for a fact</span>
        </span>
        <span class="trivia-face trivia-face-back">
          <span class="trivia-fact">${n.facts[0]}</span>
          <span class="trivia-cycle-hint">Tap for another fact</span>
        </span>
      </span>
    </button>`,
  ).join("");
}

/* Tapping a card first flips it to reveal a fact; tapping an
   already-flipped card cycles to the next fact for that nation.
   Once the LAST fact has been shown, the next tap closes the card
   back to the front (flag + name) view instead of wrapping around
   to the first fact again. */
function initTriviaWall() {
  const grid = document.getElementById("trivia-grid");
  if (!grid) return;
  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".trivia-card");
    if (!card) return;

    const nation = WC48_NATIONS[Number(card.dataset.nationIndex)];
    if (!nation) return;

    const flipped = card.getAttribute("data-flipped") === "true";

    // First tap on a front-facing card: just flip it to show fact #1.
    if (!flipped) {
      card.setAttribute("data-flipped", "true");
      updateCycleHint(card, nation, 0);
      return;
    }

    const currentIndex = Number(card.dataset.factIndex);
    const onLastFact = currentIndex === nation.facts.length - 1;

    // All facts have been read — close the card instead of cycling.
    if (onLastFact) {
      card.setAttribute("data-flipped", "false");
      card.dataset.factIndex = "0";
      // Reset the back face for the *next* time this card is opened.
      const factEl = card.querySelector(".trivia-fact");
      if (factEl) factEl.textContent = nation.facts[0];
      updateCycleHint(card, nation, 0);
      return;
    }

    // Otherwise, advance to the next fact.
    const nextIndex = currentIndex + 1;
    card.dataset.factIndex = String(nextIndex);
    const factEl = card.querySelector(".trivia-fact");
    if (factEl) factEl.textContent = nation.facts[nextIndex];
    updateCycleHint(card, nation, nextIndex);
  });
}

/* Swaps the small hint under the fact text between "Tap for another
   fact" and "Tap to close", depending on whether the fact now showing
   is the last one in that nation's list. */
function updateCycleHint(card, nation, factIndex) {
  const hintEl = card.querySelector(".trivia-cycle-hint");
  if (!hintEl) return;
  const isLastFact = factIndex === nation.facts.length - 1;
  hintEl.textContent = isLastFact ? "Tap to close" : "Tap for another fact";
}

/* ════════════════════════════════════════════════
   MODE B — NATION DETAIL
   ════════════════════════════════════════════════ */

/* ============================================
   TOURNAMENT DASHBOARD — aggregate stats
   ============================================ */
function renderTournamentDashboard() {
  const grid = document.getElementById("tour-dash-grid");
  if (!grid || !window.appState || !window.appState.nations.length) return;

  const nations = window.appState.nations;
  const players = window.appState.players || [];

  // Total goals across all tournament_2026
  const totalGoals = nations.reduce(
    (sum, n) => sum + (n.tournament_2026?.goals_scored || 0),
    0,
  );
  const totalValue = nations.reduce(
    (sum, n) => sum + (n.squad_value_total_eur || 0),
    0,
  );

  const tdGoals = document.getElementById("td-total-goals");
  if (tdGoals) tdGoals.textContent = totalGoals;

  const tdValue = document.getElementById("td-total-value");
  if (tdValue) {
    if (totalValue >= 1e9) {
      tdValue.textContent = "€" + (totalValue / 1e9).toFixed(1) + "B";
    } else {
      tdValue.textContent = "€" + (totalValue / 1e6).toFixed(0) + "M";
    }
  }
}

/* ============================================
   HALL OF CHAMPIONS — past World Cup winners
   ============================================ */
const WC_CHAMPIONS = [
  { year: 1930, nation: "Uruguay", slug: "uruguay" },
  { year: 1934, nation: "Italy", slug: "italy" },
  { year: 1938, nation: "Italy", slug: "italy" },
  { year: 1950, nation: "Uruguay", slug: "uruguay" },
  { year: 1954, nation: "Germany", slug: "germany" },
  { year: 1958, nation: "Brazil", slug: "brazil" },
  { year: 1962, nation: "Brazil", slug: "brazil" },
  { year: 1966, nation: "England", slug: "england" },
  { year: 1970, nation: "Brazil", slug: "brazil" },
  { year: 1974, nation: "Germany", slug: "germany" },
  { year: 1978, nation: "Argentina", slug: "argentina" },
  { year: 1982, nation: "Italy", slug: "italy" },
  { year: 1986, nation: "Argentina", slug: "argentina" },
  { year: 1990, nation: "Germany", slug: "germany" },
  { year: 1994, nation: "Brazil", slug: "brazil" },
  { year: 1998, nation: "France", slug: "france" },
  { year: 2002, nation: "Brazil", slug: "brazil" },
  { year: 2006, nation: "Italy", slug: "italy" },
  { year: 2010, nation: "Spain", slug: "spain" },
  { year: 2014, nation: "Germany", slug: "germany" },
  { year: 2018, nation: "France", slug: "france" },
  { year: 2022, nation: "Argentina", slug: "argentina" },
  { year: 2026, nation: "Spain", slug: "spain" },
];

function renderHallOfChampions() {
  const grid = document.getElementById("champions-grid");
  if (!grid) return;

  // Group by nation
  const byNation = {};
  WC_CHAMPIONS.forEach((c) => {
    if (!byNation[c.slug]) {
      byNation[c.slug] = { nation: c.nation, slug: c.slug, years: [] };
    }
    byNation[c.slug].years.push(c.year);
  });

  // Sort by number of titles (desc)
  const sorted = Object.values(byNation).sort(
    (a, b) => b.years.length - a.years.length,
  );

  grid.innerHTML = sorted
    .map((c) => {
      const flagUrl = getFlagUrl(c.nation, 160);
      const flagEl = flagUrl
        ? `<img src="${flagUrl}" alt="${c.nation} flag" class="champion-card-flag" loading="lazy">`
        : `<div class="champion-card-flag--placeholder">🏆</div>`;

      const trophies = "🏆".repeat(c.years.length);
      const yearsStr = c.years.join(" · ");
      const isCurrent = c.years.includes(2026);

      return `<a href="encyclopedia.html?slug=${c.slug}" class="champion-card">
        ${flagEl}
        <div class="champion-card-name">${c.nation}</div>
        <div class="champion-card-titles">${trophies
          .split("")
          .map((t) => `<span class="champion-card-trophy">${t}</span>`)
          .join("")}</div>
        <div class="champion-card-years">${yearsStr}</div>
        ${isCurrent ? '<div class="champion-card-current">2026 Champions</div>' : ""}
      </a>`;
    })
    .join("");
}

/* ============================================
   STORYLINES — debutants & narratives
   ============================================ */
function renderStorylines() {
  const grid = document.getElementById("storylines-grid");
  if (!grid || !window.appState || !window.appState.nations.length) return;

  const nations = window.appState.nations;

  // Identify debutants (world_cup_appearances === 1)
  const debutants = nations.filter(
    (n) => n.world_cup_appearances === 1 || n.world_cup_appearances === 0,
  );

  // Identify top underdogs (FIFA rank > 50 but qualified)
  const underdogs = nations
    .filter((n) => n.fifa_rank > 50)
    .sort((a, b) => b.fifa_rank - a.fifa_rank)
    .slice(0, 4);

  // Nations with most titles still competing
  const comeback = nations
    .filter((n) => n.titles > 0)
    .sort((a, b) => b.titles - a.titles)
    .slice(0, 3);

  const cards = [];

  // Debutant cards
  debutants.forEach((n) => {
    const flagUrl = getFlagUrl(n.team_name, 160);
    const flagEl = flagUrl
      ? `<img src="${flagUrl}" alt="${n.team_name}" class="storyline-card-flag" loading="lazy">`
      : "";
    cards.push({
      badge: "debut",
      badgeText: "Debut",
      flag: flagEl,
      name: n.team_name,
      text: `First-ever World Cup appearance at the expanded 48-team tournament. ${n.cultural_narrative ? n.cultural_narrative.slice(0, 120) + "…" : "A historic moment for the nation."}`,
      meta: `<span>Group <strong>${n.group || "—"}</strong></span><span>FIFA Rank <strong>${n.fifa_rank || "—"}</strong></span>`,
      slug: n.team_slug,
    });
  });

  // Underdog cards
  underdogs.forEach((n) => {
    if (debutants.includes(n)) return; // avoid duplicate
    const flagUrl = getFlagUrl(n.team_name, 160);
    const flagEl = flagUrl
      ? `<img src="${flagUrl}" alt="${n.team_name}" class="storyline-card-flag" loading="lazy">`
      : "";
    cards.push({
      badge: "underdog",
      badgeText: "Underdog",
      flag: flagEl,
      name: n.team_name,
      text: `Ranked #${n.fifa_rank} in the world, they defied expectations to reach the 2026 tournament. ${n.cultural_narrative ? n.cultural_narrative.slice(0, 100) + "…" : ""}`,
      meta: `<span>Group <strong>${n.group || "—"}</strong></span><span>Rank <strong>${n.fifa_rank}</strong></span>`,
      slug: n.team_slug,
    });
  });

  // Comeback / record holder cards
  comeback.forEach((n) => {
    const flagUrl = getFlagUrl(n.team_name, 160);
    const flagEl = flagUrl
      ? `<img src="${flagUrl}" alt="${n.team_name}" class="storyline-card-flag" loading="lazy">`
      : "";
    cards.push({
      badge: "comeback",
      badgeText: `${n.titles}× Champion`,
      flag: flagEl,
      name: n.team_name,
      text: `With ${n.titles} World Cup title${n.titles > 1 ? "s" : ""} and ${n.world_cup_appearances} appearances, they carry the weight of history into 2026.`,
      meta: `<span>Best: <strong>${n.best_finish || "—"}</strong></span><span>Appearances: <strong>${n.world_cup_appearances}</strong></span>`,
      slug: n.team_slug,
    });
  });

  // Limit to 9 cards
  const display = cards.slice(0, 9);

  grid.innerHTML = display
    .map(
      (c) => `
      <a href="encyclopedia.html?slug=${c.slug}" class="storyline-card">
        <span class="storyline-card-badge storyline-card-badge--${c.badge}">${c.badgeText}</span>
        ${c.flag}
        <div class="storyline-card-name">${c.name}</div>
        <p class="storyline-card-text">${c.text}</p>
        <div class="storyline-card-meta">${c.meta}</div>
      </a>`,
    )
    .join("");
}

/* ============================================
   STAR POWER INDEX — top-rated players
   ============================================ */
function renderStarPower() {
  const grid = document.getElementById("star-power-grid");
  if (!grid || !window.appState || !window.appState.players.length) return;

  const players = window.appState.players;

  // Sort by tournament_2026.form_score (desc), fallback to avg_rating
  const sorted = players
    .map((p) => ({
      ...p,
      _formScore: p.tournament_2026?.form_score || 0,
      _avgRating: p.tournament_2026?.avg_rating || 0,
      _minutes_played: p.tournament_2026?.minutes_played || 0,
    }))
    .sort(
      (a, b) =>
        b._formScore - a._formScore ||
        b._minutes_played - a._minutes_played ||
        b._avgRating - a._avgRating,
    )
    .slice(0, 12);

  // Render synchronously with an empty photo wrapper per card, keyed by
  // player id (not name — names aren't guaranteed unique). The wrapper
  // starts empty; hydrateStarPowerPhoto() fills it in right after this
  // HTML lands in the DOM. Building this as a live DOM node (like
  // player.js does with #player-photo) — rather than trying to splice
  // a fetched URL into the template string itself — is required
  // because the fetch can't resolve before the string is built.
  grid.innerHTML = sorted
    .map((p, i) => {
      const formScore = p.tournament_2026?.form_score || 0;
      const rating = p.tournament_2026?.avg_rating || 0;
      const displayScore = formScore > 0 ? formScore : rating.toFixed(1);

      return `<a href="/encyclopedia/player.html?id=${p.id}" class="star-power-card">
        <span class="star-power-rank">#${i + 1}</span>
        <div class="star-power-photo-wrap" data-photo-id="${p.id}"></div>
        <div class="star-power-name">${p.name}</div>
        <div class="star-power-nation">${p.team_name}</div>
        <div class="star-power-form">★ ${displayScore}</div>
        <div class="star-power-pos">${p.detailed_position || p.position || ""}</div>
      </a>`;
    })
    .join("");

  // Now that the wrapper divs actually exist in the DOM, fill each one
  // in with a real photo (or the initials fallback).
  sorted.forEach((p) => {
    const wrap = grid.querySelector(`[data-photo-id="${p.id}"]`);
    if (wrap) hydrateStarPowerPhoto(wrap, p);
  });
}

/**
 * Fill a single star-power-photo-wrap element with the player's photo.
 * Image URLs in the data are pre-verified at build time (2026-09 data
 * audit): a missing wikipedia_image_url means the player has no English
 * Wikipedia page, so we render initials immediately — no runtime API
 * calls, nothing in the console.
 */
function hydrateStarPowerPhoto(wrap, player) {
  const initials = getInitials(player.name);
  const showInitials = () => {
    wrap.innerHTML = `<div class="star-power-photo-fallback">${initials}</div>`;
  };

  if (player.wikipedia_image_url) {
    const img = document.createElement("img");
    img.src = player.wikipedia_image_url;
    img.alt = player.name;
    img.className = "star-power-photo";
    img.loading = "lazy";
    img.onerror = showInitials;
    wrap.innerHTML = "";
    wrap.appendChild(img);
  } else {
    showInitials();
  }
}

/* ============================================
   HOST NATION SPOTLIGHT — USA, Mexico, Canada
   ============================================ */
const HOST_NATIONS = [
  {
    name: "United States",
    slug: "united-states",
    flagCode: "us",
    role: "Co-Host · 11 Venues",
    cities: 11,
    venues: 11,
    detail:
      "From MetLife Stadium in New York to SoFi Stadium in Los Angeles, the US hosted the bulk of the tournament including the Final.",
  },
  {
    name: "Mexico",
    slug: "mexico",
    flagCode: "mx",
    role: "Co-Host · 3 Venues",
    cities: 3,
    venues: 3,
    detail:
      "Estadio Azteca in Mexico City hosted the opening match. Guadalajara and Monterrey completed the Mexican leg.",
  },
  {
    name: "Canada",
    slug: "canada",
    flagCode: "ca",
    role: "Co-Host · 2 Venues",
    cities: 2,
    venues: 2,
    detail:
      "BMO Field in Toronto and BC Place in Vancouver brought the World Cup to Canadian soil for the first time.",
  },
];

function renderHostSpotlight() {
  const grid = document.getElementById("host-spotlight-grid");
  if (!grid) return;

  grid.innerHTML = HOST_NATIONS.map((h) => {
    const flagUrl = `https://flagcdn.com/w320/${h.flagCode}.png`;

    // Try to find nation in appState for extra data
    const nation = (window.appState?.nations || []).find(
      (n) => n.team_slug === h.slug,
    );

    const fifaRank = nation ? nation.fifa_rank : "—";
    const appearances = nation ? nation.world_cup_appearances : "—";

    return `<a href="encyclopedia.html?slug=${h.slug}" class="host-spotlight-card">
      <img src="${flagUrl}" alt="${h.name} flag" class="host-spotlight-flag" loading="lazy">
      <div class="host-spotlight-name">${h.name}</div>
      <div class="host-spotlight-role">${h.role}</div>
      <div class="host-spotlight-stats">
        <div class="host-spotlight-stat">
          <div class="host-spotlight-stat-num">${h.venues}</div>
          <div class="host-spotlight-stat-label">Venues</div>
        </div>
        <div class="host-spotlight-stat">
          <div class="host-spotlight-stat-num">${fifaRank}</div>
          <div class="host-spotlight-stat-label">FIFA Rank</div>
        </div>
        <div class="host-spotlight-stat">
          <div class="host-spotlight-stat-num">${appearances}</div>
          <div class="host-spotlight-stat-label">W Cups</div>
        </div>
      </div>
      <p class="host-spotlight-detail">${h.detail}</p>
      <span class="host-spotlight-link">Explore ${h.name} →</span>
    </a>`;
  }).join("");
}

/* ============================================
   LOAD NATION DETAIL — calls all render functions
   ============================================ */
function loadNationDetail(nationSlug) {
  const nations = window.appState?.nations || [];
  const nation = nations.find((t) => t.team_slug === nationSlug);

  if (!nation) {
    setText("nation-name", `Nation not found: "${nationSlug}"`);
    return;
  }

  updatePageContent(nation);
  updateSquadLink(nationSlug);
  initCarousel();

  // ── v2 Enrichment renderers ──
  updateTimeline(nation);
  updateAllTimeXI(nation);
  updateIconicMoments(nation);
  updatePathTo2026(nation);
  updateTournament2026(nation);
  updateLegends(nation);
  updateManagerProfile(nation);
  updateRivalries(nation);
  updateKeyPlayers(nation);
  updateFunFacts(nation);
  updateWCRecords(nation);
  updateCultureSection(nation);
  updateSquadAnalysis(nation);
  applyNationColors(nation);
}

/* ============================================
   SQUAD LINK
   ============================================ */
function updateSquadLink(nationSlug) {
  document
    .querySelectorAll("a[data-squad-link], a.squad-link")
    .forEach((link) => {
      link.href = `encyclopedia/squad.html?slug=${nationSlug}`;
    });
  const btn = document.getElementById("squad-cta-btn");
  if (btn) btn.href = `encyclopedia/squad.html?slug=${nationSlug}`;
}

/* ============================================
   MAIN PAGE HYDRATION — hero, stats, summary, culture narrative
   ============================================ */
function updatePageContent(nation) {
  document.title = `${nation.team_name} | Pitch26 — 2026 World Cup`;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc)
    metaDesc.setAttribute(
      "content",
      `${nation.team_name} at the 2026 FIFA World Cup — history, squad, All-Time XI, and iconic moments.`,
    );

  // ── Hero identity ──
  setText("nation-name", nation.team_name);
  setText("nation-hero-tla", nation.tla || "");
  setText("nation-hero-group", `Group ${nation.group || "--"}`);

  const flagEl = document.getElementById("nation-hero-flag");
  if (flagEl) {
    // Always use getFlagUrl — it resolves team_name to the correct
    // 2-letter flagcdn code via the embedded name→code map.
    // (The flag_svg field in the JSON uses 3-letter ISO codes that
    // flagcdn's PNG API does not support — e.g. "ury" instead of "uy".)
    flagEl.src = getFlagUrl(nation.team_name, 320);
    flagEl.alt = `${nation.team_name} flag`;
  }

  const blurEl = document.getElementById("nation-flag-blur");
  if (blurEl) {
    // High-res flag as blurred background, also via getFlagUrl
    const flagBg = getFlagUrl(nation.team_name, 1280);
    blurEl.style.backgroundImage = `url(${flagBg})`;
  }

  // ── Squad CTA Banner — dynamic nation-colored link to squad page ──
  const heroContent = document.querySelector(".nation-hero-content");
  if (heroContent) {
    // Remove any existing CTA (in case of re-render)
    const existingCta = heroContent.querySelector(".nation-squad-cta");
    if (existingCta) existingCta.remove();

    const squadSlug = nation.team_slug || nationSlug;
    const flagUrl = getFlagUrl(nation.team_name, 80);
    const squadCta = document.createElement("a");
    squadCta.className = "nation-squad-cta";
    squadCta.href = `encyclopedia/squad.html?slug=${squadSlug}`;
    squadCta.setAttribute("data-squad-link", "");
    squadCta.setAttribute(
      "aria-label",
      `View ${nation.team_name} 2026 World Cup squad`,
    );
    squadCta.innerHTML = `
      <img class="nation-squad-cta-flag" src="${flagUrl}" alt="${nation.team_name} flag" loading="lazy" />
      <div class="nation-squad-cta-text">
        <span class="nation-squad-cta-label">View the ${nation.team_name} WC26 Squad</span>
        <span class="nation-squad-cta-sub">Click the flag to explore the full 26-player roster</span>
      </div>
      <span class="nation-squad-cta-arrow" aria-hidden="true">→</span>
    `;
    // Insert at the end of the hero content, after the stat strip
    const strip = heroContent.querySelector(".nation-hero-strip");
    if (strip) {
      strip.after(squadCta);
    } else {
      heroContent.appendChild(squadCta);
    }
  }

  // ── Stat strip ──
  setText("stat-rank", `#${nation.fifa_rank || "--"}`);
  setText("stat-apps", nation.world_cup_appearances ?? "--");
  setText("stat-best", nation.best_finish || "N/A");
  setText("stat-titles", nation.titles ?? 0);
  setText("stat-goals", nation.total_goals_scored ?? "--");
  setText("stat-value", formatCurrency(nation.squad_value_total_eur));

  // ── History summary ──
  setText("summary-appearances", nation.world_cup_appearances ?? "--");
  setText("summary-best-finish", nation.best_finish || "N/A");
  setText("summary-titles", nation.titles ?? 0);
  setText("summary-goals", nation.total_goals_scored ?? "--");

  // ── Culture narrative (the string field, not the culture object) ──
  const narrative = document.getElementById("culture-narrative");
  if (narrative && nation.cultural_narrative) {
    narrative.innerHTML = nation.cultural_narrative;
  }
  const quote = document.getElementById("culture-quote");
  if (quote && nation.cultural_narrative) {
    const plain = nation.cultural_narrative.replace(/<[^>]+>/g, "");
    const first = plain.split(".")[0].trim() + ".";
    quote.textContent = `"${first}"`;
  }
}

/* ============================================
   TIMELINE — works with or without nation.years
   Falls back to getFinishForYear archive if years is missing
   ============================================ */
function updateTimeline(nation) {
  const timeline = document.getElementById("timeline");
  if (!timeline) return;
  timeline.innerHTML = "";

  // Determine which years to show — prefer nation.years, fall back to archive
  let years = nation.years;
  if (!years || !Array.isArray(years) || years.length === 0) {
    // Derive from the getFinishForYear archive
    const archive = getFinishForYearArchive();
    years = Object.keys(archive[nation.team_name] || {})
      .map(Number)
      .sort((a, b) => a - b);
  }

  if (!years || years.length === 0) {
    timeline.innerHTML = `<div style="color:var(--ink-muted);padding:var(--space-lg);">Timeline data coming soon for ${nation.team_name}.</div>`;
    return;
  }

  const cfg = {
    Winner: { cls: "winner-gold", emoji: "🏆", label: "Champions" },
    "Runner-up": { cls: "runner-silver", emoji: "🥈", label: "Runner-up" },
    "Runners-up": { cls: "runner-silver", emoji: "🥈", label: "Runner-up" },
    "Third Place": { cls: "third-bronze", emoji: "🥉", label: "3rd Place" },
    "Fourth Place": { cls: "fourth-blue", emoji: "🏅", label: "4th Place" },
    Semifinals: { cls: "semis-blue", emoji: "⚽", label: "Semi-finals" },
    "Semi-finals": { cls: "semis-blue", emoji: "⚽", label: "Semi-finals" },
    Quarterfinals: { cls: "quarters-purple", emoji: "📊", label: "Quarters" },
    "Quarter-finals": {
      cls: "quarters-purple",
      emoji: "📊",
      label: "Quarters",
    },
    "Round of 16": { cls: "r16-orange", emoji: "🏃", label: "R16" },
    "Round of 32": { cls: "r32-teal", emoji: "📋", label: "R32" },
    "Group Stage": { cls: "group-grey", emoji: "⏱️", label: "Groups" },
  };

  years.forEach((year) => {
    const finish = getFinishForYear(nation.team_name, year);
    const c = cfg[finish] || { cls: "group-grey", emoji: "⚽", label: finish };
    const node = document.createElement("div");
    node.className = "timeline-node";
    node.setAttribute("role", "listitem");
    node.setAttribute("aria-label", `${year}: ${c.label}`);
    node.innerHTML = `
      <span class="timeline-year">${year}</span>
      <span class="timeline-badge ${c.cls}" title="${c.label}" aria-hidden="true">${c.emoji}</span>
      <span class="timeline-round">${c.label}</span>`;
    timeline.appendChild(node);
  });
}

/* ============================================
   HISTORICAL FINISH DATA — returns the archive object
   ============================================ */
function getFinishForYearArchive() {
  return {
    Brazil: {
      1930: "Runner-up",
      1934: "Round of 16",
      1938: "Third Place",
      1950: "Runner-up",
      1954: "Quarterfinals",
      1958: "Winner",
      1962: "Winner",
      1966: "Group Stage",
      1970: "Winner",
      1974: "Fourth Place",
      1978: "Third Place",
      1982: "Round of 16",
      1986: "Quarterfinals",
      1990: "Round of 16",
      1994: "Winner",
      1998: "Runner-up",
      2002: "Winner",
      2006: "Quarterfinals",
      2010: "Quarterfinals",
      2014: "Fourth Place",
      2018: "Quarterfinals",
      2022: "Quarterfinals",
      2026: "Group Stage",
    },
    Argentina: {
      1930: "Runner-up",
      1934: "Round of 16",
      1958: "Group Stage",
      1962: "Group Stage",
      1966: "Quarterfinals",
      1974: "Round of 16",
      1978: "Winner",
      1982: "Round of 16",
      1986: "Winner",
      1990: "Runner-up",
      1994: "Round of 16",
      1998: "Quarterfinals",
      2002: "Group Stage",
      2006: "Quarterfinals",
      2010: "Quarterfinals",
      2014: "Runner-up",
      2018: "Round of 16",
      2022: "Winner",
      2026: "Runners-up",
    },
    France: {
      1930: "Group Stage",
      1934: "Round of 16",
      1938: "Quarterfinals",
      1954: "Group Stage",
      1958: "Third Place",
      1966: "Group Stage",
      1978: "Group Stage",
      1982: "Fourth Place",
      1986: "Third Place",
      1998: "Winner",
      2002: "Group Stage",
      2006: "Runner-up",
      2010: "Group Stage",
      2014: "Quarterfinals",
      2018: "Winner",
      2022: "Runner-up",
      2026: "Group Stage",
    },
    Germany: {
      1934: "Third Place",
      1938: "Quarterfinals",
      1954: "Winner",
      1958: "Fourth Place",
      1962: "Quarterfinals",
      1966: "Runner-up",
      1970: "Third Place",
      1974: "Winner",
      1978: "Third Place",
      1982: "Runner-up",
      1986: "Runner-up",
      1990: "Winner",
      1994: "Quarterfinals",
      1998: "Quarterfinals",
      2002: "Runner-up",
      2006: "Third Place",
      2010: "Third Place",
      2014: "Winner",
      2018: "Group Stage",
      2022: "Group Stage",
      2026: "Group Stage",
    },
    England: {
      1950: "Group Stage",
      1954: "Quarterfinals",
      1958: "Group Stage",
      1962: "Quarterfinals",
      1966: "Winner",
      1970: "Quarterfinals",
      1982: "Round of 16",
      1986: "Quarterfinals",
      1990: "Fourth Place",
      1998: "Round of 16",
      2002: "Quarterfinals",
      2006: "Quarterfinals",
      2010: "Round of 16",
      2014: "Group Stage",
      2018: "Fourth Place",
      2022: "Quarterfinals",
      2026: "Group Stage",
    },
    Spain: {
      1934: "Quarterfinals",
      1950: "Fourth Place",
      1962: "Group Stage",
      1966: "Group Stage",
      1978: "Group Stage",
      1982: "Round of 16",
      1986: "Quarterfinals",
      1990: "Round of 16",
      1994: "Quarterfinals",
      1998: "Round of 16",
      2002: "Quarterfinals",
      2006: "Round of 16",
      2010: "Winner",
      2014: "Group Stage",
      2018: "Round of 16",
      2022: "Round of 16",
      2026: "Winner",
    },
    Portugal: {
      1966: "Third Place",
      1986: "Group Stage",
      2002: "Group Stage",
      2006: "Fourth Place",
      2010: "Round of 16",
      2014: "Group Stage",
      2018: "Round of 16",
      2022: "Quarterfinals",
      2026: "Group Stage",
    },
    Italy: {
      1934: "Winner",
      1938: "Winner",
      1950: "Group Stage",
      1954: "Group Stage",
      1962: "Group Stage",
      1966: "Group Stage",
      1970: "Runner-up",
      1974: "Group Stage",
      1978: "Fourth Place",
      1982: "Winner",
      1986: "Round of 16",
      1990: "Third Place",
      1994: "Runner-up",
      1998: "Quarterfinals",
      2002: "Round of 16",
      2006: "Winner",
      2010: "Group Stage",
      2014: "Group Stage",
      2026: "Group Stage",
    },
    Uruguay: {
      1930: "Winner",
      1950: "Winner",
      1954: "Fourth Place",
      1962: "Quarterfinals",
      1966: "Quarterfinals",
      1970: "Fourth Place",
      1974: "Group Stage",
      1986: "Round of 16",
      1990: "Round of 16",
      2002: "Group Stage",
      2010: "Fourth Place",
      2014: "Round of 16",
      2018: "Quarterfinals",
      2022: "Group Stage",
      2026: "Group Stage",
    },
    Netherlands: {
      1934: "Round of 16",
      1938: "Quarterfinals",
      1974: "Runner-up",
      1978: "Runner-up",
      1990: "Round of 16",
      1994: "Quarterfinals",
      1998: "Fourth Place",
      2006: "Round of 16",
      2010: "Runner-up",
      2014: "Third Place",
      2022: "Quarterfinals",
      2026: "Group Stage",
    },
    Belgium: {
      1930: "Third Place",
      1934: "Round of 16",
      1938: "Round of 16",
      1954: "Group Stage",
      1970: "Group Stage",
      1982: "Round of 16",
      1986: "Fourth Place",
      1990: "Round of 16",
      1994: "Round of 16",
      1998: "Round of 16",
      2002: "Round of 16",
      2014: "Quarterfinals",
      2018: "Third Place",
      2022: "Group Stage",
      2026: "Group Stage",
    },
    Croatia: {
      1998: "Third Place",
      2002: "Group Stage",
      2006: "Group Stage",
      2014: "Group Stage",
      2018: "Runner-up",
      2022: "Third Place",
      2026: "Group Stage",
    },
    Mexico: {
      1930: "Group Stage",
      1950: "Group Stage",
      1954: "Group Stage",
      1958: "Group Stage",
      1962: "Group Stage",
      1966: "Group Stage",
      1970: "Quarterfinals",
      1978: "Group Stage",
      1986: "Quarterfinals",
      1994: "Round of 16",
      1998: "Round of 16",
      2002: "Round of 16",
      2010: "Round of 16",
      2014: "Round of 16",
      2018: "Round of 16",
      2022: "Group Stage",
      2026: "Group Stage",
    },
    "United States": {
      1930: "Semifinals",
      1934: "Round of 16",
      1950: "Group Stage",
      1990: "Group Stage",
      1994: "Round of 16",
      1998: "Group Stage",
      2002: "Quarterfinals",
      2006: "Group Stage",
      2010: "Round of 16",
      2014: "Round of 16",
      2022: "Round of 16",
      2026: "Group Stage",
    },
    Switzerland: {
      1934: "Quarterfinals",
      1938: "Quarterfinals",
      1950: "Group Stage",
      1954: "Quarterfinals",
      1962: "Group Stage",
      1966: "Group Stage",
      1994: "Round of 16",
      2006: "Round of 16",
      2010: "Group Stage",
      2014: "Round of 16",
      2018: "Round of 16",
      2022: "Group Stage",
      2026: "Group Stage",
    },
    Wales: {
      1958: "Quarterfinals",
      2022: "Group Stage",
      2026: "Group Stage",
    },
  };
}

function getFinishForYear(teamName, year) {
  const archive = getFinishForYearArchive();
  return (archive[teamName] || {})[year] || "Group Stage";
}

/* ============================================
   ALL-TIME XI
   Reads: nation.all_time_xi[] with {name, position, years}
   ============================================ */
function updateAllTimeXI(nation) {
  const container = document.getElementById("all-time-xi-list");
  if (!container) return;

  if (!nation.all_time_xi || nation.all_time_xi.length === 0) {
    container.innerHTML = `<div class="no-data-placeholder">All-Time XI coming soon for ${nation.team_name}.</div>`;
    return;
  }

  container.innerHTML = "";
  container.className = "xi-card-grid";

  nation.all_time_xi.forEach((player) => {
    const card = document.createElement("div");
    card.className = "xi-card";
    const wikiUrl = player.wikipedia_url || "#";
    const safeUrl = /^https?:\/\//.test(wikiUrl) ? wikiUrl : "#";
    card.innerHTML = `
      <div class="xi-card-position">${player.position}</div>
      <div class="xi-card-body">
        <h4 class="xi-card-name"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="atxi-name">${player.name}</a></h4>
        <p class="xi-card-years">${player.years || ""}</p>
      </div>`;
    container.appendChild(card);
  });
}

/* ============================================
   ICONIC MOMENTS CAROUSEL
   Reads: nation.iconic_moments[] with {title, year, description, opponent, score}
   ============================================ */
function updateIconicMoments(nation) {
  const track = document.getElementById("carousel-track");
  const dots = document.getElementById("carousel-dots");
  if (!track) return;
  track.innerHTML = "";
  if (dots) dots.innerHTML = "";

  const moments = nation.iconic_moments;
  if (!moments || moments.length === 0) {
    track.innerHTML = `
      <div class="moment-card">
        <div class="moment-card-accent"></div>
        <div class="moment-card-body">
          <p style="color:var(--ink-muted);">Iconic moments coming soon for ${nation.team_name}.</p>
        </div>
      </div>`;
    return;
  }

  moments.forEach((moment, idx) => {
    const card = document.createElement("div");
    card.className = "moment-card";
    card.innerHTML = `
      <div class="moment-card-accent"></div>
      <div class="moment-card-body">
        <div class="moment-year">${moment.year || ""}</div>
        <div class="moment-title">${moment.title || ""}</div>
        <div class="moment-description">${moment.description || ""}</div>
        ${
          moment.opponent || moment.score
            ? `
        <div class="moment-details">
          <span class="moment-opponent">${moment.opponent ? `vs ${moment.opponent}` : ""}</span>
          <span class="moment-score">${moment.score || ""}</span>
        </div>`
            : ""
        }
      </div>`;
    track.appendChild(card);

    if (dots) {
      const dot = document.createElement("button");
      dot.className = `carousel-dot${idx === 0 ? " active" : ""}`;
      dot.setAttribute("role", "tab");
      dot.setAttribute(
        "aria-label",
        `Moment ${idx + 1}: ${moment.title || ""}`,
      );
      dot.setAttribute("aria-selected", idx === 0 ? "true" : "false");
      dot.addEventListener("click", () => goToSlide(idx));
      dots.appendChild(dot);
    }
  });
}

/* ============================================
   CAROUSEL INIT
   ============================================ */
function initCarousel() {
  let current = 0;

  function goToSlide(index) {
    current = index;
    const track = document.getElementById("carousel-track");
    if (!track) return;
    const cards = track.querySelectorAll(".moment-card");
    const dotEls = document.querySelectorAll(".carousel-dot");
    if (!cards.length) return;

    track.style.transform = `translateX(-${index * 100}%)`;
    dotEls.forEach((d, i) => {
      d.classList.toggle("active", i === index);
      d.setAttribute("aria-selected", i === index ? "true" : "false");
    });
  }

  window.goToSlide = goToSlide;

  const prev = document.querySelector(".carousel-btn-prev");
  const next = document.querySelector(".carousel-btn-next");

  if (prev)
    prev.addEventListener("click", () => {
      const cards = document.querySelectorAll(".moment-card");
      current = (current - 1 + cards.length) % cards.length;
      goToSlide(current);
    });

  if (next)
    next.addEventListener("click", () => {
      const cards = document.querySelectorAll(".moment-card");
      current = (current + 1) % cards.length;
      goToSlide(current);
    });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const activeTag = document.activeElement?.tagName;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(activeTag)) return;

    const carousel = document.querySelector(".moments-carousel");
    if (!carousel) return;

    const rect = carousel.getBoundingClientRect();
    const inView = rect.top < window.innerHeight && rect.bottom > 0;
    if (!inView) return;

    const cards = document.querySelectorAll(".moment-card");
    if (!cards.length) return;

    if (e.key === "ArrowLeft") {
      current = (current - 1 + cards.length) % cards.length;
      goToSlide(current);
    }
    if (e.key === "ArrowRight") {
      current = (current + 1) % cards.length;
      goToSlide(current);
    }
  });

  let touchStartX = 0;
  const track = document.getElementById("carousel-track");
  if (track) {
    track.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.touches[0].clientX;
      },
      { passive: true },
    );
    track.addEventListener(
      "touchend",
      (e) => {
        const diff = touchStartX - e.changedTouches[0].clientX;
        const cards = track.querySelectorAll(".moment-card");
        if (Math.abs(diff) > 50) {
          current =
            diff > 0
              ? (current + 1) % cards.length
              : (current - 1 + cards.length) % cards.length;
          goToSlide(current);
        }
      },
      { passive: true },
    );
  }

  let autoTimer = null;
  let hovering = false;
  let visible = false;

  function startAuto() {
    if (autoTimer) return;
    autoTimer = setInterval(() => {
      const cards = document.querySelectorAll(".moment-card");
      if (cards.length > 1) {
        current = (current + 1) % cards.length;
        goToSlide(current);
      }
    }, 6000);
  }

  function stopAuto() {
    clearInterval(autoTimer);
    autoTimer = null;
  }

  const section = document.querySelector(".nation-moments");
  if (section) {
    section.addEventListener("mouseenter", () => {
      hovering = true;
      stopAuto();
    });
    section.addEventListener("mouseleave", () => {
      hovering = false;
      if (visible) startAuto();
    });

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visible = entry.isIntersecting;
          if (visible && !hovering) startAuto();
          else stopAuto();
        });
      },
      { threshold: 0.4 },
    );
    visibilityObserver.observe(section);
  } else {
    startAuto();
  }
}

/* ============================================
   PATH TO 2026
   Reads: nation.path_to_2026 with {
     qualification_route, qualifying_record,
     top_scorer_qualifying, squad_announcement_date
   }
   ============================================ */
function updatePathTo2026(nation) {
  const path = nation.path_to_2026;
  if (!path) return;

  // Map JSON fields to existing + new HTML element IDs
  setText(
    "path-confederation",
    path.qualification_route || path.confederation || "—",
  );
  setText(
    "path-record",
    path.qualifying_record || path.qualification_record || "—",
  );

  // These may not exist in older HTML — safe to try
  setText("path-top-scorer", path.top_scorer_qualifying || "—");
  setText("path-squad-date", path.squad_announcement_date || "—");

  // Legacy fields (if HTML has them and JSON doesn't, show "—")
  if (!path.matches_played) setText("path-matches", "—");
  if (!path.goals_scored) setText("path-goals", "—");
}

/* ════════════════════════════════════════════════
   v2 ENRICHMENT RENDERERS
   All functions below match the enriched JSON schema
   exactly. Each checks for its HTML container and
   silently skips if it doesn't exist.
   ════════════════════════════════════════════════ */

/* ============================================
   TOURNAMENT 2026
   Reads: nation.tournament_2026 with {
     final_result, matches_played, wins, draws, losses,
     goals_scored, goals_conceded,
     top_scorer, top_assister, best_player, clean_sheets, cards,
     matches[] with {round, opponent, score, result, date, venue}
   }
   Note: top_scorer / top_assister / best_player / clean_sheets / cards
   are this NATION's own tournament leaders for 2026 (not the overall
   Golden Boot/Ball), safe to populate now that the tournament is over.
   ============================================ */
function updateTournament2026(nation) {
  const t = nation.tournament_2026;

  if (!t) {
    setText("nation-tournament-result", "Data coming soon");
    setText("tournament-result-text", "Data coming soon");
    setText("tournament-standing", "—");
    setText("tournament-wdl", "—");
    setText("tournament-gf-gc", "—");
    setText("tournament-cards", "—");
    setText("tournament-clean-sheets", "—");
    setText("tournament-top-scorer", "—");
    setText("tournament-top-assister", "—");
    setText("tournament-best-player", "—");

    const grid = document.getElementById("tournament-matches-grid");
    if (grid)
      grid.innerHTML =
        '<div class="no-data-placeholder">Data coming soon</div>';
    return;
  }

  // Result and standing
  setText("nation-tournament-result", t.final_result || "Data coming soon");
  setText("tournament-result-text", t.final_result || "N/A");
  setText("tournament-standing", t.final_result || "N/A");

  // Win-Draw-Loss record
  const wins = t.wins ?? 0;
  const draws = t.draws ?? 0;
  const losses = t.losses ?? 0;
  setText("tournament-wdl", `${wins}W - ${draws}D - ${losses}L`);

  // Goals for / against
  const gf = t.goals_scored ?? 0;
  const gc = t.goals_conceded ?? 0;
  setText("tournament-gf-gc", `${gf} - ${gc}`);

  // 2026 tournament stat leaders — now part of the enriched schema
  setText("tournament-cards", t.cards || "—");
  setText(
    "tournament-clean-sheets",
    t.clean_sheets != null ? String(t.clean_sheets) : "—",
  );
  setText("tournament-top-scorer", t.top_scorer || "—");
  setText("tournament-top-assister", t.top_assister || "—");
  setText("tournament-best-player", t.best_player || "—");

  // Match cards
  const grid = document.getElementById("tournament-matches-grid");
  if (grid) {
    grid.innerHTML = "";
    if (t.matches && t.matches.length > 0) {
      t.matches.forEach((match) => {
        const card = document.createElement("div");
        card.className = "match-card";

        let badgeClass = "badge-draw";
        if (match.result === "W") badgeClass = "badge-win";
        else if (match.result === "L") badgeClass = "badge-loss";

        const opponentFlagUrl = getFlagUrl(match.opponent, 80);

        card.innerHTML = `
          <div class="match-card-header">
            <span class="match-round">${match.round}</span>
            <span class="match-date">${match.date}</span>
          </div>
          <div class="match-card-body">
            <div class="match-opponent-row">
              <img class="opponent-flag" src="${opponentFlagUrl}" alt="${match.opponent} flag" loading="lazy"
                onerror="this.src='https://flagcdn.com/w64/un.png'"/>
              <span class="opponent-name">${match.opponent}</span>
            </div>
            <div class="match-score-row">
              <span class="match-score">${match.score}</span>
              <span class="match-result-badge ${badgeClass}">${match.result}</span>
            </div>
            <div class="match-venue">${match.venue || ""}</div>
          </div>
        `;
        grid.appendChild(card);
      });
    } else {
      grid.innerHTML =
        '<div class="no-data-placeholder">No matches recorded</div>';
    }
  }
}

/* ============================================
   LEGENDARY PLAYERS
   Reads: nation.legendary_players[] with {
     name, position, era, achievement, description
   }
   ============================================ */
function updateLegends(nation) {
  const grid = document.getElementById("legends-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const legends = nation.legendary_players || [];
  if (legends.length === 0) {
    grid.innerHTML =
      '<div class="no-data-placeholder">Legends data coming soon</div>';
    return;
  }

  legends.forEach((legend) => {
    const card = document.createElement("div");
    card.className = "legend-card";
    card.innerHTML = `
      <div class="legend-card-header">
        <h3 class="legend-name">${legend.name}</h3>
        <span class="legend-position-badge">${legend.position || ""}</span>
      </div>
      <div class="legend-era">${legend.era || ""}</div>
      <div class="legend-achievement">${legend.achievement || ""}</div>
      <p class="legend-legacy">${legend.description || ""}</p>
    `;
    grid.appendChild(card);
  });
}

/* ============================================
   MANAGER PROFILE
   Reads: nation.manager with {
     name, nationality, age, appointment_date,
     playing_career, coaching_style, preferred_formation,
     previous_roles[] with {club, years, achievement}
   }
   ============================================ */
function updateManagerProfile(nation) {
  const m = nation.manager;
  if (!m) {
    setText("manager-name", "Data coming soon");
    setText("manager-nationality", "—");
    setText("manager-age", "—");
    setText("manager-appointed", "—");
    setText("manager-style", "—");
    setText("manager-quote", "—");
    setText("manager-formation", "—");
    const hEl = document.getElementById("manager-highlights");
    if (hEl) hEl.innerHTML = "<li>Data coming soon</li>";
    return;
  }

  setText("manager-name", m.name || "—");
  setText("manager-nationality", m.nationality || "—");
  setText("manager-age", m.age !== undefined ? `${m.age} years` : "—");
  setText("manager-appointed", m.appointment_date || m.appointed || "—");
  setText("manager-style", m.coaching_style || m.style || "—");
  setText("manager-formation", m.preferred_formation || "—");

  // Manager quote — not in current JSON schema, use playing_career as fallback
  setText(
    "manager-quote",
    m.playing_career ? `Playing career: ${m.playing_career}` : "—",
  );

  // Previous roles → render as highlights list
  const highlightsEl = document.getElementById("manager-highlights");
  if (highlightsEl) {
    highlightsEl.innerHTML = "";
    let roles = m.previous_roles || m.career_highlights || [];

    // Defensive: if previous_roles is a string (e.g. from raw data
    // import), split it into individual role entries so .forEach
    // doesn't crash with "forEach is not a function".
    if (typeof roles === "string") {
      roles = roles
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    // Ensure we have an array
    if (!Array.isArray(roles)) roles = [];

    if (roles.length > 0) {
      roles.forEach((r) => {
        const li = document.createElement("li");
        if (typeof r === "string") {
          li.textContent = r;
        } else {
          li.textContent = `${r.club || ""}${r.years ? ` (${r.years})` : ""}${r.achievement ? ` — ${r.achievement}` : ""}`;
        }
        highlightsEl.appendChild(li);
      });
    } else {
      highlightsEl.innerHTML = "<li>No highlights available</li>";
    }
  }
}

/* ============================================
   RIVALRIES
   Reads: nation.rivalries[] with {
     opponent, description, historical_record, memorable_match
   }
   ============================================ */
function updateRivalries(nation) {
  const grid = document.getElementById("rivalries-grid");
  if (!grid) return;
  grid.innerHTML = "";

  const rivalries = nation.rivalries || [];
  if (rivalries.length === 0) {
    grid.innerHTML =
      '<div class="no-data-placeholder">Rivalries data coming soon</div>';
    return;
  }

  rivalries.forEach((r) => {
    const card = document.createElement("div");
    card.className = "rivalry-card";
    const opponentFlagUrl = getFlagUrl(r.opponent, 80);

    card.innerHTML = `
      <div class="rivalry-card-header">
        <div class="rivalry-opponent-info">
          <img class="opponent-flag" src="${opponentFlagUrl}" alt="${r.opponent} flag" loading="lazy"
            onerror="this.src='https://flagcdn.com/w64/un.png'"/>
          <h3 class="rivalry-opponent">${r.opponent}</h3>
        </div>
      </div>
      <p class="rivalry-description">${r.description || ""}</p>
      <div class="rivalry-record">
        <span class="record-label">All-time Record:</span>
        <span class="record-stats">${r.historical_record || r.record || "N/A"}</span>
      </div>
      ${r.memorable_match ? `<div class="rivalry-memorable">⭐ ${r.memorable_match}</div>` : ""}
    `;
    grid.appendChild(card);
  });
}

/* ============================================
   KEY PLAYERS 2026
   Reads: nation.key_players_2026[] with {
     player_id, name, role, reason
   }
   Enriched from appState.players[] when available to add
   wikipedia_image_url, player_slug, etc.
   ============================================ */

/**
 * Look up a player in appState.players by player_id.
 * @returns The matching player object or null.
 */
function findPlayerInAppState(playerId) {
  const players = window.appState?.players;
  if (!Array.isArray(players)) return null;
  if (playerId == null) return null;
  const target = String(playerId);
  return (
    players.find(
      (p) =>
        String(p.id) === target ||
        String(p.player_id) === target ||
        String(p.playerId) === target,
    ) || null
  );
}

/**
 * Resolve the best available image URL for a key player.
 * Priority:
 *   1. wikipedia_image_url on the player object (from enrichment)
 *   2. API-Sports CDN using player_id directly — the IDs in the JSON
 *      cross-reference with players.json, so this is the primary path
 *   3. SVG initials placeholder (last resort, visual fallback only)
 */
function getKeyPlayerImage(playerId, playerName, enrichedPlayer) {
  // 1. If the player object carries a wikipedia_image_url (added by
  //    enrichKeyPlayer from appState.players), use it.
  if (enrichedPlayer && enrichedPlayer.wikipedia_image_url) {
    return enrichedPlayer.wikipedia_image_url;
  }

  // 2. API-Sports CDN — use the player_id directly. The IDs in
  //    key_players_2026 / best_xi_wc26 now cross-reference with
  //    players.json correctly, so this is the primary image path.
  if (playerId) {
    return `https://media.api-sports.io/football/players/${playerId}.png`;
  }

  // 3. Last resort: initials placeholder
  return makeInitialsPlaceholder(playerName);
}

/**
 * Build an inline SVG data-URI with the player's initials.
 * Used when no photo URL is available or the photo fails to load.
 */
function makeInitialsPlaceholder(playerName) {
  const initials = getInitials(playerName) || "?";
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>" +
    "<rect width='100' height='100' fill='%231a2560'/>" +
    "<text x='50' y='55' font-size='40' fill='%2300d4ff' " +
    "text-anchor='middle' font-family='sans-serif' " +
    `font-weight='700'>${initials}</text></svg>`;
  return `data:image/svg+xml,${svg}`;
}

/**
 * Build the correct "View Profile" link for a key player.
 * Uses ?id= when player_id is available (player.js reads ?id=),
 * falls back to ?slug= or ?name= for resilience.
 */
function getKeyPlayerProfileUrl(player) {
  const base = "encyclopedia/player.html";
  if (player.player_id) {
    return `${base}?id=${encodeURIComponent(player.player_id)}`;
  }
  // Try enriched slug from appState
  const p = findPlayerInAppState(player.player_id);
  if (p && p.player_slug) {
    return `${base}?slug=${encodeURIComponent(p.player_slug)}`;
  }
  // Last resort: name-based lookup
  if (player.name) {
    return `${base}?name=${encodeURIComponent(player.name)}`;
  }
  return base;
}

/**
 * Enrich a key_players_2026 entry with data from appState.players
 * (wikipedia_image_url, player_slug, etc.) without overwriting
 * the existing role/reason fields from the nation data.
 */
// Accent-insensitive name normalization for matching players
// across data files that may use different spelling conventions
// (e.g. "Darwin Nunez" in nation_archive vs "Darwin Núñez" in players.json)
function normalizeName(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents
    .replace(/[^a-z0-9\s]/gi, "") // strip punctuation
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function enrichKeyPlayer(player) {
  // Try player_id matching first
  let p = findPlayerInAppState(player.player_id);

  // Fallback: accent-insensitive name matching if ID didn't resolve
  if (!p && player.name) {
    const players = window.appState?.players;
    if (Array.isArray(players)) {
      const normalized = normalizeName(player.name);
      p = players.find((pp) => normalizeName(pp.name) === normalized) || null;
    }
  }

  if (!p) return player;

  // Check all possible image URL field names in the players.json
  // entry — the field may be called wikipedia_image_url, image_url,
  // photo_url, photo, headshot_url, thumb_url, or avatar depending
  // on how players.json was constructed.
  const imageFields = [
    "wikipedia_image_url",
    "image_url",
    "photo_url",
    "photo",
    "headshot_url",
    "headshot",
    "thumb_url",
    "thumbnail_url",
    "avatar_url",
    "avatar",
    "img_url",
    "img",
  ];
  let imageUrl = null;
  for (const field of imageFields) {
    if (p[field] && typeof p[field] === "string" && p[field].trim()) {
      imageUrl = p[field].trim();
      break;
    }
  }

  return {
    ...player,
    player_slug: player.player_slug || p.player_slug || p.slug || undefined,
    wikipedia_image_url: player.wikipedia_image_url || imageUrl || undefined,
  };
}

/**
 * Derive the 4 key players from appState.players using
 * tournament_2026.avg_rating when key_players_2026 is missing
 * or empty. This ensures the displayed key players are the
 * actual top performers from the tournament.
 */
function deriveKeyPlayersFromRatings(nation) {
  const players = window.appState?.players;
  if (!Array.isArray(players)) return [];

  // Filter to this nation's players
  const teamId = nation.team_id || nation.id;
  const teamName = nation.team_name;
  const squad = players.filter(
    (p) =>
      String(p.team_id) === String(teamId) ||
      String(p.team_name) === String(teamName) ||
      String(p.national_team) === String(teamName),
  );

  if (squad.length === 0) return [];

  // Sort by tournament_2026.avg_rating descending
  const rated = squad
    .filter((p) => p.tournament_2026?.avg_rating != null)
    .sort(
      (a, b) =>
        (b.tournament_2026?.avg_rating || 0) -
        (a.tournament_2026?.avg_rating || 0),
    );

  // Take top 4
  const top4 = rated.slice(0, 4);

  return top4.map((p) => ({
    player_id: p.id || p.player_id,
    name: p.name,
    role: p.position || p.role || "",
    reason: p.tournament_2026?.note || "",
    wikipedia_image_url: p.wikipedia_image_url,
    player_slug: p.player_slug || p.slug,
  }));
}

function updateKeyPlayers(nation) {
  const grid = document.getElementById("key-players-grid");
  if (!grid) return;
  grid.innerHTML = "";

  let keyPlayers = nation.key_players_2026 || [];

  // If no key players in the nation data, try to derive them
  // from appState.players using tournament_2026.avg_rating
  if (keyPlayers.length === 0) {
    keyPlayers = deriveKeyPlayersFromRatings(nation);
  }

  if (keyPlayers.length === 0) {
    grid.innerHTML =
      '<div class="no-data-placeholder">Key players data coming soon</div>';
    return;
  }

  // Enrich each player with appState data (slugs — images removed)
  keyPlayers = keyPlayers.map(enrichKeyPlayer);

  keyPlayers.forEach((player) => {
    const card = document.createElement("div");
    card.className = "key-player-card";

    const profileUrl = getKeyPlayerProfileUrl(player);
    const safeName = (player.name || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const safeRole = (player.role || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const safeReason = (player.reason || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // Build initials for the avatar circle (no photo images)
    const initials = (player.name || "?")
      .split(/\s+/)
      .map((w) => w[0] || "")
      .join("")
      .substring(0, 2)
      .toUpperCase();

    card.innerHTML = `
      <div class="key-player-head">
        <div class="key-player-avatar">${initials}</div>
        <div class="key-player-head-info">
          <h3 class="key-player-name">${safeName}</h3>
          <span class="key-player-role-badge">${safeRole}</span>
        </div>
      </div>
      <p class="key-player-reason">${safeReason}</p>
      <a href="${profileUrl}" class="key-player-link">View Profile</a>
    `;

    grid.appendChild(card);
  });
}

/* ============================================
   FUN FACTS
   Reads: nation.fun_facts[] with {category, fact}
   ============================================ */
function updateFunFacts(nation) {
  const container = document.getElementById("fun-facts-grid");
  if (!container) return;

  const facts = nation.fun_facts || [];
  if (facts.length === 0) {
    container.innerHTML =
      '<div class="no-data-placeholder">Fun facts coming soon</div>';
    return;
  }

  // Normalize facts to {category, fact} objects
  const normalized = facts.map((f) =>
    typeof f === "string" ? { category: "Trivia", fact: f } : f,
  );

  // Render as a grid of accent-bordered cards using --nation-accent
  // (set by applyNationColors from primary_colour) as border + category
  // colour on a paper background, not as a full coloured fill.
  container.className = "fun-fact-card-grid";
  container.innerHTML = "";

  normalized.forEach((f) => {
    const card = document.createElement("div");
    card.className = "fun-fact-card";
    card.innerHTML = `
      <div class="fun-fact-category">${f.category || "Trivia"}</div>
      <p class="fun-fact-text">${f.fact || ""}</p>`;
    container.appendChild(card);
  });
}

/* ============================================
   WC RECORDS
   Reads: nation.wc_records with {
     most_goals_single_tournament, most_appearances_total,
     biggest_win, biggest_loss, youngest_scorer, oldest_scorer,
     top_scorer_all_time, most_caps_world_cup
   }
   ============================================ */
function updateWCRecords(nation) {
  const r = nation.wc_records;
  const container = document.getElementById("records");

  if (!r) {
    // Try existing element IDs from v2 HTML
    setText("record-most-apps", "—");
    setText("record-most-goals", "—");
    setText("record-youngest", "—");
    setText("record-oldest", "—");
    return;
  }

  // Map JSON fields to existing element IDs
  setText(
    "record-most-apps",
    r.most_appearances_total || r.most_appearances || "—",
  );
  setText(
    "record-most-goals",
    r.most_goals_single_tournament || r.most_goals || "—",
  );
  setText("record-youngest", r.youngest_scorer || r.youngest_player || "—");
  setText("record-oldest", r.oldest_scorer || r.oldest_player || "—");

  // If the records container exists, render ALL 8 fields dynamically
  if (container) {
    const records = [
      {
        label: "Most Goals (Single Tournament)",
        value: r.most_goals_single_tournament,
      },
      { label: "Most Appearances (Total)", value: r.most_appearances_total },
      { label: "Biggest Win", value: r.biggest_win },
      { label: "Biggest Loss", value: r.biggest_loss },
      { label: "Youngest Scorer", value: r.youngest_scorer },
      { label: "Oldest Scorer", value: r.oldest_scorer },
      { label: "All-Time Top Scorer", value: r.top_scorer_all_time },
      { label: "Most Caps (World Cup)", value: r.most_caps_world_cup },
    ];

    const grid = container.querySelector(".records-grid") || container;
    grid.innerHTML = "";

    records.forEach((rec) => {
      if (!rec.value) return;
      const card = document.createElement("div");
      card.className = "record-card";
      card.innerHTML = `
        <div class="record-label">${rec.label}</div>
        <div class="record-value">${rec.value}</div>
      `;
      grid.appendChild(card);
    });
  }
}

/* ============================================
   CULTURE SECTION
   Reads: nation.culture with {
     footballing_identity, fan_culture, famous_chants,
     culinary_tradition, footballing_philosophy, cultural_impact
   }
   Note: cultural_narrative (string) is already rendered by
   updatePageContent. This function handles the culture OBJECT.
   ============================================ */
function updateCultureSection(nation) {
  const c = nation.culture;
  if (!c) return;

  // Try to render into existing culture section
  const cultureSection = document.getElementById("culture");
  if (!cultureSection) return;

  // Remove any existing grid (rebuild on each nation load)
  const existingGrid = document.getElementById("culture-detail-grid");
  if (existingGrid) existingGrid.remove();

  // Create the grid dynamically
  const cultureGrid = document.createElement("div");
  cultureGrid.id = "culture-detail-grid";
  cultureGrid.className = "culture-detail-grid";

  const fields = [
    {
      key: "footballing_identity",
      label: "Footballing Identity",
      icon: "⚽",
    },
    { key: "fan_culture", label: "Fan Culture", icon: "🎺" },
    { key: "famous_chants", label: "Famous Chants", icon: "🎤" },
    { key: "culinary_tradition", label: "Culinary Tradition", icon: "🍽️" },
    {
      key: "footballing_philosophy",
      label: "Footballing Philosophy",
      icon: "🧠",
    },
    { key: "cultural_impact", label: "Cultural Impact", icon: "🌍" },
  ];

  fields.forEach((f) => {
    if (!c[f.key]) return;
    const card = document.createElement("div");
    card.className = "culture-detail-card";
    card.innerHTML = `
        <div class="culture-detail-icon">${f.icon}</div>
        <h4 class="culture-detail-label">${f.label}</h4>
        <p class="culture-detail-text">${c[f.key]}</p>
      `;
    cultureGrid.appendChild(card);
  });

  // Append to the container, OUTSIDE the culture-layout grid
  // so the detail cards span full width below the narrative + quote
  const container = cultureSection.querySelector(".container");
  if (container) {
    container.appendChild(cultureGrid);
  } else {
    cultureSection.appendChild(cultureGrid);
  }
}

/* ============================================
   FORMATION PITCH GRAPHIC
   ----------------------------------------------
   Turns squad_analysis.predicted_xi (now an array of
   { name, position } — see Pitch26 AI Data Generation
   Prompts v3.0) plus manager.preferred_formation (e.g.
   "4-3-3") into a small SVG pitch diagram: one dot per
   player, grouped into horizontal lines, colour-graded
   between the nation's own primary/secondary colours.

   One generic algorithm handles ANY formation string
   (4-3-3, 4-2-3-1, 3-5-2, 3-4-1-2, 5-3-2, etc.) instead
   of hardcoding per-formation coordinate tables:

   1. Parse "4-2-3-1" -> outfield line sizes [4,2,3,1].
   2. Take predicted_xi in the order given — the prompt
      instructs the data to be ordered GK first, then
      each line defense->attack, left->right within a
      line — and slice it into chunks matching those
      line sizes.
   3. If the data doesn't match the formation's total
      (bad/missing data), fall back to grouping players
      by how advanced their position code is, so the
      graphic still renders something sane.
   ============================================ */

// How advanced/wide a position code is, purely for the
// FALLBACK grouping path (used only when predicted_xi's
// length doesn't match the formation string).
const FORMATION_POSITION_ADVANCEMENT = {
  GK: 0,
  SW: 1,
  CB: 1,
  RB: 1.6,
  LB: 1.6,
  RWB: 2.4,
  LWB: 2.4,
  CDM: 3,
  CM: 4,
  RM: 4.4,
  LM: 4.4,
  CAM: 5,
  RW: 6.4,
  LW: 6.4,
  CF: 6.8,
  ST: 7,
};

function parseFormationLayers(formationStr) {
  if (!formationStr) return null;
  const parts = String(formationStr)
    .split(/[-–]/)
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  return parts.length ? parts : null;
}

// Returns { gk, lines } where lines is an array (defense -> attack)
// of player arrays, or null if there's nothing to render.
function buildFormationLines(xi, formationStr) {
  if (!Array.isArray(xi) || xi.length === 0) return null;

  const gkIndex = xi.findIndex(
    (p) => String(p.position || "").toUpperCase() === "GK",
  );
  const gk = xi[gkIndex >= 0 ? gkIndex : 0];
  const outfield = xi.filter((_, i) => i !== (gkIndex >= 0 ? gkIndex : 0));

  const layers = parseFormationLayers(formationStr);
  const layerSum = layers ? layers.reduce((a, b) => a + b, 0) : 0;

  let lines;
  if (layers && layerSum === outfield.length) {
    // Trust the data's own left-to-right, defense-to-attack order.
    let idx = 0;
    lines = layers.map((count) => {
      const chunk = outfield.slice(idx, idx + count);
      idx += count;
      return chunk;
    });
  } else {
    // Fallback: derive 3 bands (defense/midfield/attack) from the
    // position codes themselves, so the graphic degrades gracefully
    // instead of breaking when a formation string is missing/odd.
    const score = (p) =>
      FORMATION_POSITION_ADVANCEMENT[String(p.position || "").toUpperCase()] ??
      4;
    const sorted = [...outfield].sort((a, b) => score(a) - score(b));
    const def = sorted.filter((p) => score(p) <= 2.4);
    const mid = sorted.filter((p) => score(p) > 2.4 && score(p) < 6);
    const fwd = sorted.filter((p) => score(p) >= 6);
    lines = [def, mid, fwd].filter((l) => l.length);
  }

  return { gk, lines };
}

function lastName(fullName) {
  const parts = String(fullName || "")
    .trim()
    .split(/\s+/);
  return parts[parts.length - 1] || fullName || "";
}

function hexToRgbTuple(hex) {
  const clean = String(hex || "").replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16) || 0;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixHexColors(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgbTuple(hexA);
  const [r2, g2, b2] = hexToRgbTuple(hexB);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

// Picks black or white text for readability against a given rgb() fill.
function readableTextColor(rgbString) {
  const m = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(rgbString);
  if (!m) return "#ffffff";
  const [, r, g, b] = m.map(Number);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#0b0f1e" : "#ffffff";
}

// Builds a flat, ordered [{name, position, color, textColor}] list —
// GK first, then each line defense->attack — shared by both the SVG
// pitch and the accessible chip list below it, so colours always match.
function buildFormationRowData(gk, lines, primary, secondary) {
  const totalRows = lines.length + 1; // + GK row
  const rows = [gk ? [gk] : [], ...lines];
  const flat = [];
  rows.forEach((rowPlayers, rowIndex) => {
    const t = totalRows <= 1 ? 0 : rowIndex / (totalRows - 1);
    const color = mixHexColors(primary, secondary, t);
    const textColor = readableTextColor(color);
    rowPlayers.forEach((p) => {
      flat.push({
        name: p.name,
        position: p.position || "",
        rowIndex,
        color,
        textColor,
      });
    });
  });
  return { rows, flat };
}

function renderFormationPitchSVG(nation, gk, lines) {
  const primary = nation.primary_colour || "#e61d25";
  const secondary = nation.secondary_colour || "#f5a623";
  const width = 400;
  const height = 560;
  const topPad = 46;
  const bottomPad = 46;

  const rows = [gk ? [gk] : [], ...lines]; // GK row first (bottom), attack last (top)
  const totalRows = rows.length;
  const rowStep =
    totalRows > 1 ? (height - topPad - bottomPad) / (totalRows - 1) : 0;

  let playersSVG = "";

  rows.forEach((rowPlayers, rowIndex) => {
    // rowIndex 0 = GK, drawn nearest the bottom of the pitch.
    const y = height - bottomPad - rowIndex * rowStep;
    const t = totalRows <= 1 ? 0 : rowIndex / (totalRows - 1);
    const fill = mixHexColors(primary, secondary, t);
    const textColor = readableTextColor(fill);

    const count = rowPlayers.length;
    const rowPadding = 46;
    const usableWidth = width - rowPadding * 2;

    rowPlayers.forEach((player, i) => {
      const x =
        count === 1 ? width / 2 : rowPadding + (usableWidth / (count - 1)) * i;
      const pos = (player.position || "").toUpperCase();
      const name = lastName(player.name).replace(/&/g, "&amp;");

      playersSVG += `
        <g>
          <circle class="formation-player-circle" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="22" fill="${fill}" />
          <text class="formation-player-pos" x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${textColor}">${pos}</text>
          <text class="formation-player-name" x="${x.toFixed(1)}" y="${(y + 36).toFixed(1)}">${name}</text>
        </g>`;
    });
  });

  return `
    <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
      <rect class="formation-pitch-line" x="12" y="12" width="${width - 24}" height="${height - 24}" rx="8" />
      <line class="formation-pitch-line" x1="12" y1="${height / 2}" x2="${width - 12}" y2="${height / 2}" />
      <circle class="formation-pitch-line" cx="${width / 2}" cy="${height / 2}" r="46" />
      <rect class="formation-pitch-line" x="${width / 2 - 90}" y="${height - 12 - 70}" width="180" height="70" />
      <rect class="formation-pitch-line" x="${width / 2 - 90}" y="12" width="180" height="70" />
      ${playersSVG}
    </svg>`;
}

/* ============================================
   SQUAD ANALYSIS (Tactical Breakdown)
   ============================================ */
function updateSquadAnalysis(nation) {
  const s = nation.squad_analysis;
  if (!s) {
    const strengthsEl = document.getElementById("analysis-strengths");
    if (strengthsEl) strengthsEl.innerHTML = "<li>Data coming soon</li>";
    const weaknessesEl = document.getElementById("analysis-weaknesses");
    if (weaknessesEl) weaknessesEl.innerHTML = "<li>Data coming soon</li>";
    setText("analysis-tactical", "Data coming soon");
    setText("analysis-formation-badge", "Formation: --");
    const pitchEl = document.getElementById("formation-pitch-wrap");
    if (pitchEl) pitchEl.innerHTML = "";
    const xiEl = document.getElementById("analysis-predicted-xi");
    if (xiEl)
      xiEl.innerHTML =
        '<div class="no-data-placeholder">Data coming soon</div>';
    return;
  }

  const strengthsEl = document.getElementById("analysis-strengths");
  if (strengthsEl) {
    strengthsEl.innerHTML = "";
    const strengths = s.strengths || [];
    if (strengths.length > 0) {
      strengths.forEach((str) => {
        const li = document.createElement("li");
        li.textContent = str;
        strengthsEl.appendChild(li);
      });
    } else {
      strengthsEl.innerHTML = "<li>No strengths listed</li>";
    }
  }

  const weaknessesEl = document.getElementById("analysis-weaknesses");
  if (weaknessesEl) {
    weaknessesEl.innerHTML = "";
    const weaknesses = s.weaknesses || [];
    if (weaknesses.length > 0) {
      weaknesses.forEach((wk) => {
        const li = document.createElement("li");
        li.textContent = wk;
        weaknessesEl.appendChild(li);
      });
    } else {
      weaknessesEl.innerHTML = "<li>No weaknesses listed</li>";
    }
  }

  setText(
    "analysis-tactical",
    s.tactical_setup || "No tactical details available",
  );

  // Prefer best_xi_wc26 (new schema: { formation, players }),
  // fall back to legacy predicted_xi (plain array of { name, position })
  const bestXI = s.best_xi_wc26 || null;
  const xi = bestXI ? bestXI.players || [] : s.predicted_xi || [];
  const formation =
    (bestXI && bestXI.formation) || nation.manager?.preferred_formation || "";

  setText(
    "analysis-formation-badge",
    formation ? `Formation: ${formation}` : "Formation: --",
  );

  const pitchEl = document.getElementById("formation-pitch-wrap");
  const xiEl = document.getElementById("analysis-predicted-xi");

  if (xi.length > 0 && xi.every((p) => p && typeof p === "object")) {
    const built = buildFormationLines(xi, formation);

    if (pitchEl) {
      pitchEl.innerHTML = built
        ? renderFormationPitchSVG(nation, built.gk, built.lines)
        : "";
    }

    if (xiEl) {
      xiEl.innerHTML = "";
      if (built) {
        const primary = nation.primary_colour || "#e61d25";
        const secondary = nation.secondary_colour || "#f5a623";
        const { flat } = buildFormationRowData(
          built.gk,
          built.lines,
          primary,
          secondary,
        );
        flat.forEach((p) => {
          const pNode = document.createElement("div");
          pNode.className = "predicted-player";
          pNode.setAttribute("role", "listitem");
          pNode.innerHTML = `
            <span class="player-position-badge" style="background:${p.color};color:${p.textColor}">${(p.position || "").toUpperCase()}</span>
            <span class="player-name-text">${p.name}</span>
          `;
          xiEl.appendChild(pNode);
        });
      } else {
        xiEl.innerHTML =
          '<div class="no-data-placeholder">No Best XI available</div>';
      }
    }
  } else if (xi.length > 0) {
    // Backward-compatible path for older data where predicted_xi was
    // still a plain array of name strings (pre v3.0 prompt schema) —
    // no position codes available, so render a plain list, no pitch.
    if (pitchEl) pitchEl.innerHTML = "";
    if (xiEl) {
      xiEl.innerHTML = "";
      xi.forEach((player) => {
        const pNode = document.createElement("div");
        pNode.className = "predicted-player";
        pNode.setAttribute("role", "listitem");
        pNode.innerHTML =
          '<span class="player-marker">\u26bd</span><span class="player-name-text">' +
          player +
          "</span>";
        xiEl.appendChild(pNode);
      });
    }
  } else {
    if (pitchEl) pitchEl.innerHTML = "";
    if (xiEl)
      xiEl.innerHTML =
        '<div class="no-data-placeholder">No Best XI available</div>';
  }
}

/* ============================================
   NATION COLOR THEMING
   ============================================ */
function applyNationColors(nation) {
  const detail = document.getElementById("encyclopedia-detail");
  if (!detail) return;

  const primary = nation.primary_colour || "#e61d25";
  const secondary = nation.secondary_colour || "#f5a623";

  detail.style.setProperty("--nation-primary", primary);
  detail.style.setProperty("--nation-secondary", secondary);
  detail.style.setProperty("--nation-accent", primary);
  detail.classList.add("nation-themed");

  var banner = document.getElementById("nation-hero-banner");
  if (banner) {
    banner.style.setProperty("--nation-primary", primary);
    banner.style.setProperty("--nation-secondary", secondary);
    banner.style.setProperty("--nation-accent", primary);
  }

  var culture = document.getElementById("culture");
  if (culture) {
    culture.style.setProperty("--nation-primary", primary);
    culture.style.setProperty("--nation-secondary", secondary);
    culture.style.setProperty("--nation-accent", primary);
  }

  // Apply nation colors to the squad CTA banner
  var squadCta = document.querySelector(".nation-squad-cta");
  if (squadCta) {
    squadCta.style.setProperty("--nation-primary", primary);
    squadCta.style.setProperty("--nation-secondary", secondary);
  }
}

function initNavHeightSync() {
  const nav = document.querySelector(".nav");
  if (!nav) return;

  const publishHeight = () => {
    document.documentElement.style.setProperty(
      "--main-nav-height",
      `${Math.ceil(nav.getBoundingClientRect().height)}px`,
    );
  };

  publishHeight();

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(publishHeight).observe(nav);
  } else {
    window.addEventListener("resize", publishHeight);
  }
}

/* ============================================
   STICKY SECTION NAV — scroll-position based
   ----------------------------------------------
   Previously used a single IntersectionObserver with a hardcoded
   "-100px" top rootMargin and a 0.25 area threshold. That had
   three real bugs:

   1. Hardcoded offset vs. real nav height — the -100px top
      rootMargin was a guess, while the actual sticky header height
      is already computed elsewhere (initNavHeightSync, the
      --main-nav-height CSS var). Any time the header's real height
      differed from 100px (mobile vs. desktop, or after any design
      change), the "active" zone didn't line up with what was
      visually under the header, so the wrong link — or none —
      would light up near the top/bottom of the page.

   2. Wrong link on fast/upward scrolling — the observer callback
      only reacted to entries whose intersection state had just
      *changed*, and only ever acted on entry.isIntersecting ===
      true. When several sections crossed the threshold in the same
      callback batch (common on fast scrolls or short sections),
      they're not guaranteed to arrive in top-to-bottom order, and
      each one independently overwrote which link was "active" —
      so whichever entry happened to be processed last in that
      batch won, regardless of which section was actually on
      screen. It also never handled isIntersecting === false, so a
      section leaving view didn't clear anything.

   3. Clicking a nav link scrolled the target directly to
      block: "start", i.e. right to the very top of the viewport —
      underneath the fixed header — so the destination heading
      landed hidden behind the nav bar instead of just below it.

   Fix: track scroll position directly (rAF-throttled), read the
   live --main-nav-height each time, and walk the sections in DOM
   order to find the last one whose top has crossed just below the
   header — that's always the single, correctly-ordered "current"
   section, with no batching ambiguity. Clicking a link computes
   the same offset for its scroll target, sets the "active" class
   immediately (so there's no lag), and briefly ignores scroll
   updates while the smooth-scroll animation is in flight so
   sections passing underneath don't flicker the active link.
   ============================================ */
function initDirectorySubnav() {
  // Only runs on the directory page (no ?slug=)
  const nav = document.querySelector(".encyclopedia-directory-nav");
  if (!nav) return;

  // Build a list of { id, heading, section } for each tracked section.
  // The nav links use data-section matching the heading IDs, but we
  // scroll-spy on the parent <section> elements for reliable rects.
  const navLinks = Array.from(
    document.querySelectorAll(".encyclopedia-directory-nav-link"),
  );
  if (!navLinks.length) return;

  const tracked = navLinks
    .map((link) => {
      const id = link.getAttribute("data-section");
      const heading = document.getElementById(id);
      if (!heading) return null;
      const section = heading.closest("section");
      return { id, heading, section: section || heading, link };
    })
    .filter(Boolean);

  if (!tracked.length) return;

  // Sort by DOM order to ensure top-to-bottom scanning works
  tracked.sort((a, b) => {
    if (a.section === b.section) return 0;
    const pos = a.section.compareDocumentPosition(b.section);
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    return 1;
  });

  function setActive(sectionId) {
    navLinks.forEach((link) => {
      link.classList.toggle(
        "active",
        link.getAttribute("data-section") === sectionId,
      );
    });
  }

  function getNavOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(
      "--main-nav-height",
    );
    const navHeight = parseFloat(raw) || 57;
    return navHeight + 57 + 16; // main nav + subnav height + breathing room
  }

  let ticking = false;
  let suppressScrollUpdates = false;
  let resumeTimer = null;

  function updateActiveFromScroll() {
    ticking = false;
    if (suppressScrollUpdates) return;

    const probeLine = getNavOffset() + 8;

    // Walk sections in DOM (top-to-bottom) order — the last one
    // whose top has crossed the probe line is the current section.
    let current = tracked[0];
    for (const entry of tracked) {
      if (entry.section.getBoundingClientRect().top - probeLine <= 0) {
        current = entry;
      } else {
        break;
      }
    }
    setActive(current.id);
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateActiveFromScroll);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  updateActiveFromScroll();

  // Smooth scroll on click — offset for both sticky navs
  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const targetId = link.getAttribute("data-section");
      const target = document.getElementById(targetId);
      if (!target) return;

      // Find the section to scroll to (heading or its parent section)
      const scrollTarget = target.closest("section") || target;
      const offset = getNavOffset();
      const top =
        scrollTarget.getBoundingClientRect().top + window.scrollY - offset + 1;

      window.scrollTo({ top, behavior: "smooth" });
      setActive(targetId);

      // Suppress scroll-based updates during the smooth-scroll
      // animation so passing sections don't flicker the active link
      suppressScrollUpdates = true;
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        suppressScrollUpdates = false;
        updateActiveFromScroll();
      }, 800);
    });
  });
}

function initStickySectionNav() {
  const sections = Array.from(
    document.querySelectorAll("#encyclopedia-detail section[id]"),
  );
  const navLinks = Array.from(document.querySelectorAll(".nation-nav-link"));
  if (!sections.length || !navLinks.length) return;

  const linkByHref = new Map(
    navLinks.map((link) => [link.getAttribute("href"), link]),
  );

  function setActive(sectionId) {
    const href = `#${sectionId}`;
    navLinks.forEach((link) => {
      link.classList.toggle("active", link === linkByHref.get(href));
    });
  }

  function getNavOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(
      "--main-nav-height",
    );
    const navHeight = parseFloat(raw) || 0;
    return navHeight + 16; // small breathing room below the header
  }

  let ticking = false;
  let suppressScrollUpdates = false;
  let resumeTimer = null;

  function updateActiveFromScrollPosition() {
    ticking = false;
    if (suppressScrollUpdates) return;

    const probeLine = getNavOffset() + 8;

    // Sections are in DOM (top-to-bottom) order, so the last one
    // whose top has crossed the probe line is the current section.
    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top - probeLine <= 0) {
        current = section;
      } else {
        break;
      }
    }
    setActive(current.id);
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateActiveFromScrollPosition);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  updateActiveFromScrollPosition();

  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const targetId = link.getAttribute("href")?.replace("#", "");
      const target = targetId ? document.getElementById(targetId) : null;
      if (!target) return;

      setActive(targetId); // optimistic — no wait for scroll to catch up

      suppressScrollUpdates = true;
      clearTimeout(resumeTimer);

      const destination =
        target.getBoundingClientRect().top + window.scrollY - getNavOffset();
      window.scrollTo({ top: destination, behavior: "smooth" });

      // Resume scroll-driven tracking once the smooth scroll has
      // had time to finish.
      resumeTimer = setTimeout(() => {
        suppressScrollUpdates = false;
        updateActiveFromScrollPosition();
      }, 700);
    });
  });
}

/* ============================================
   MOBILE NAV TOGGLE
   ============================================ */
function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const navLinks = document.querySelector(".nav-links");
  if (!toggle || !navLinks) return;

  // Guard against double-binding (main.js + page JS both call this)
  if (toggle.dataset.navBound === "true") return;
  toggle.dataset.navBound = "true";

  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    navLinks.classList.toggle("open", !expanded);
  });

  document.addEventListener("click", (e) => {
    if (!toggle.contains(e.target) && !navLinks.contains(e.target)) {
      toggle.setAttribute("aria-expanded", "false");
      navLinks.classList.remove("open");
    }
  });
}
