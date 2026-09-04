/**
 * flags.js
 * --------
 * Utility for resolving country names → flagcdn.com image URLs.
 *
 * Source data: flags.json (code → name)
 * This module inverts that map to name → code, then exposes helper functions.
 *
 * Usage:
 *   getFlagCode("France")          // → "fr"
 *   getFlagUrl("France")           // → "https://flagcdn.com/w160/fr.png"
 *   getFlagUrl("France", 40)       // → "https://flagcdn.com/w40/fr.png"
 *   getFlagImg("France")           // → <img> element
 *   getAllFlags()                   // → [{ name, code, url }, ...]
 */

// ─── Raw data (code → name) ───────────────────────────────────────────────────

const FLAG_CODE_MAP = {
  ad: "Andorra",
  ae: "United Arab Emirates",
  af: "Afghanistan",
  ag: "Antigua and Barbuda",
  ai: "Anguilla",
  al: "Albania",
  am: "Armenia",
  ao: "Angola",
  aq: "Antarctica",
  ar: "Argentina",
  as: "American Samoa",
  at: "Austria",
  au: "Australia",
  aw: "Aruba",
  ax: "Åland Islands",
  az: "Azerbaijan",
  ba: "Bosnia and Herzegovina",
  bb: "Barbados",
  bd: "Bangladesh",
  be: "Belgium",
  bf: "Burkina Faso",
  bg: "Bulgaria",
  bh: "Bahrain",
  bi: "Burundi",
  bj: "Benin",
  bl: "Saint Barthélemy",
  bm: "Bermuda",
  bn: "Brunei",
  bo: "Bolivia",
  bq: "Caribbean Netherlands",
  br: "Brazil",
  bs: "Bahamas",
  bt: "Bhutan",
  bv: "Bouvet Island",
  bw: "Botswana",
  by: "Belarus",
  bz: "Belize",
  ca: "Canada",
  cc: "Cocos (Keeling) Islands",
  cd: "DR Congo",
  cf: "Central African Republic",
  cg: "Republic of the Congo",
  ch: "Switzerland",
  ci: "Côte d'Ivoire (Ivory Coast)",
  ck: "Cook Islands",
  cl: "Chile",
  cm: "Cameroon",
  cn: "China",
  co: "Colombia",
  cr: "Costa Rica",
  cu: "Cuba",
  cv: "Cape Verde",
  cw: "Curaçao",
  cx: "Christmas Island",
  cy: "Cyprus",
  cz: "Czechia",
  de: "Germany",
  dj: "Djibouti",
  dk: "Denmark",
  dm: "Dominica",
  do: "Dominican Republic",
  dz: "Algeria",
  ec: "Ecuador",
  ee: "Estonia",
  eg: "Egypt",
  eh: "Western Sahara",
  er: "Eritrea",
  es: "Spain",
  et: "Ethiopia",
  eu: "European Union",
  fi: "Finland",
  fj: "Fiji",
  fk: "Falkland Islands",
  fm: "Micronesia",
  fo: "Faroe Islands",
  fr: "France",
  ga: "Gabon",
  gb: "United Kingdom",
  "gb-eng": "England",
  "gb-nir": "Northern Ireland",
  "gb-sct": "Scotland",
  "gb-wls": "Wales",
  gd: "Grenada",
  ge: "Georgia",
  gf: "French Guiana",
  gg: "Guernsey",
  gh: "Ghana",
  gi: "Gibraltar",
  gl: "Greenland",
  gm: "Gambia",
  gn: "Guinea",
  gp: "Guadeloupe",
  gq: "Equatorial Guinea",
  gr: "Greece",
  gs: "South Georgia",
  gt: "Guatemala",
  gu: "Guam",
  gw: "Guinea-Bissau",
  gy: "Guyana",
  hk: "Hong Kong",
  hm: "Heard Island and McDonald Islands",
  hn: "Honduras",
  hr: "Croatia",
  ht: "Haiti",
  hu: "Hungary",
  id: "Indonesia",
  ie: "Ireland",
  il: "Israel",
  im: "Isle of Man",
  in: "India",
  io: "British Indian Ocean Territory",
  iq: "Iraq",
  ir: "Iran",
  is: "Iceland",
  it: "Italy",
  je: "Jersey",
  jm: "Jamaica",
  jo: "Jordan",
  jp: "Japan",
  ke: "Kenya",
  kg: "Kyrgyzstan",
  kh: "Cambodia",
  ki: "Kiribati",
  km: "Comoros",
  kn: "Saint Kitts and Nevis",
  kp: "North Korea",
  kr: "South Korea",
  kw: "Kuwait",
  ky: "Cayman Islands",
  kz: "Kazakhstan",
  la: "Laos",
  lb: "Lebanon",
  lc: "Saint Lucia",
  li: "Liechtenstein",
  lk: "Sri Lanka",
  lr: "Liberia",
  ls: "Lesotho",
  lt: "Lithuania",
  lu: "Luxembourg",
  lv: "Latvia",
  ly: "Libya",
  ma: "Morocco",
  mc: "Monaco",
  md: "Moldova",
  me: "Montenegro",
  mf: "Saint Martin",
  mg: "Madagascar",
  mh: "Marshall Islands",
  mk: "North Macedonia",
  ml: "Mali",
  mm: "Myanmar",
  mn: "Mongolia",
  mo: "Macau",
  mp: "Northern Mariana Islands",
  mq: "Martinique",
  mr: "Mauritania",
  ms: "Montserrat",
  mt: "Malta",
  mu: "Mauritius",
  mv: "Maldives",
  mw: "Malawi",
  mx: "Mexico",
  my: "Malaysia",
  mz: "Mozambique",
  na: "Namibia",
  nc: "New Caledonia",
  ne: "Niger",
  nf: "Norfolk Island",
  ng: "Nigeria",
  ni: "Nicaragua",
  nl: "Netherlands",
  no: "Norway",
  np: "Nepal",
  nr: "Nauru",
  nu: "Niue",
  nz: "New Zealand",
  om: "Oman",
  pa: "Panama",
  pe: "Peru",
  pf: "French Polynesia",
  pg: "Papua New Guinea",
  ph: "Philippines",
  pk: "Pakistan",
  pl: "Poland",
  pm: "Saint Pierre and Miquelon",
  pn: "Pitcairn Islands",
  pr: "Puerto Rico",
  ps: "Palestine",
  pt: "Portugal",
  pw: "Palau",
  py: "Paraguay",
  qa: "Qatar",
  re: "Réunion",
  ro: "Romania",
  rs: "Serbia",
  ru: "Russia",
  rw: "Rwanda",
  sa: "Saudi Arabia",
  sb: "Solomon Islands",
  sc: "Seychelles",
  sd: "Sudan",
  se: "Sweden",
  sg: "Singapore",
  sh: "Saint Helena, Ascension and Tristan da Cunha",
  si: "Slovenia",
  sj: "Svalbard and Jan Mayen",
  sk: "Slovakia",
  sl: "Sierra Leone",
  sm: "San Marino",
  sn: "Senegal",
  so: "Somalia",
  sr: "Suriname",
  ss: "South Sudan",
  st: "São Tomé and Príncipe",
  sv: "El Salvador",
  sx: "Sint Maarten",
  sy: "Syria",
  sz: "Eswatini (Swaziland)",
  tc: "Turks and Caicos Islands",
  td: "Chad",
  tf: "French Southern and Antarctic Lands",
  tg: "Togo",
  th: "Thailand",
  tj: "Tajikistan",
  tk: "Tokelau",
  tl: "Timor-Leste",
  tm: "Turkmenistan",
  tn: "Tunisia",
  to: "Tonga",
  tr: "Turkey",
  tt: "Trinidad and Tobago",
  tv: "Tuvalu",
  tw: "Taiwan",
  tz: "Tanzania",
  ua: "Ukraine",
  ug: "Uganda",
  um: "United States Minor Outlying Islands",
  un: "United Nations",
  us: "United States",
  "us-ak": "Alaska",
  "us-al": "Alabama",
  "us-ar": "Arkansas",
  "us-az": "Arizona",
  "us-ca": "California",
  "us-co": "Colorado",
  "us-ct": "Connecticut",
  "us-de": "Delaware",
  "us-fl": "Florida",
  "us-ga": "Georgia",
  "us-hi": "Hawaii",
  "us-ia": "Iowa",
  "us-id": "Idaho",
  "us-il": "Illinois",
  "us-in": "Indiana",
  "us-ks": "Kansas",
  "us-ky": "Kentucky",
  "us-la": "Louisiana",
  "us-ma": "Massachusetts",
  "us-md": "Maryland",
  "us-me": "Maine",
  "us-mi": "Michigan",
  "us-mn": "Minnesota",
  "us-mo": "Missouri",
  "us-ms": "Mississippi",
  "us-mt": "Montana",
  "us-nc": "North Carolina",
  "us-nd": "North Dakota",
  "us-ne": "Nebraska",
  "us-nh": "New Hampshire",
  "us-nj": "New Jersey",
  "us-nm": "New Mexico",
  "us-nv": "Nevada",
  "us-ny": "New York",
  "us-oh": "Ohio",
  "us-ok": "Oklahoma",
  "us-or": "Oregon",
  "us-pa": "Pennsylvania",
  "us-ri": "Rhode Island",
  "us-sc": "South Carolina",
  "us-sd": "South Dakota",
  "us-tn": "Tennessee",
  "us-tx": "Texas",
  "us-ut": "Utah",
  "us-va": "Virginia",
  "us-vt": "Vermont",
  "us-wa": "Washington",
  "us-wi": "Wisconsin",
  "us-wv": "West Virginia",
  "us-wy": "Wyoming",
  uy: "Uruguay",
  uz: "Uzbekistan",
  va: "Vatican City (Holy See)",
  vc: "Saint Vincent and the Grenadines",
  ve: "Venezuela",
  vg: "British Virgin Islands",
  vi: "United States Virgin Islands",
  vn: "Vietnam",
  vu: "Vanuatu",
  wf: "Wallis and Futuna",
  ws: "Samoa",
  xk: "Kosovo",
  ye: "Yemen",
  yt: "Mayotte",
  za: "South Africa",
  zm: "Zambia",
  zw: "Zimbabwe",
};

// ─── Inverted map (name → code) ───────────────────────────────────────────────
// Built once at load time. Lookup is case-insensitive via normalisation below.

const FLAG_NAME_MAP = Object.fromEntries(
  Object.entries(FLAG_CODE_MAP).map(([code, name]) => [
    name.toLowerCase(),
    code,
  ])
);

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Normalise a country name for lookup:
 * trims whitespace and lowercases so "  france  " and "France" both resolve.
 * @param {string} name
 * @returns {string}
 */
function normaliseName(name) {
  return String(name).trim().toLowerCase();
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Returns the flagcdn code for a given country name, or null if not found.
 *
 * @param {string} countryName - e.g. "France", "South Korea", "England"
 * @returns {string|null} - e.g. "fr", "kr", "gb-eng"
 *
 * @example
 * getFlagCode("France");       // → "fr"
 * getFlagCode("South Korea");  // → "kr"
 * getFlagCode("England");      // → "gb-eng"
 * getFlagCode("Wakanda");      // → null
 */
function getFlagCode(countryName) {
  return FLAG_NAME_MAP[normaliseName(countryName)] ?? null;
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
function getFlagUrl(countryName, width = 160) {
  const code = getFlagCode(countryName);
  if (!code) {
    console.warn(`flags.js: No flag code found for "${countryName}"`);
    return null;
  }
  return `https://flagcdn.com/w${width}/${code}.png`;
}

/**
 * Creates and returns an <img> element with src, alt, and optional width set.
 * Returns null if the country name is not recognised.
 *
 * @param {string} countryName - e.g. "Japan"
 * @param {number} [width=160]
 * @returns {HTMLImageElement|null}
 *
 * @example
 * const img = getFlagImg("Japan", 40);
 * document.body.appendChild(img);
 */
function getFlagImg(countryName, width = 160) {
  const url = getFlagUrl(countryName, width);
  if (!url) return null;

  const img = document.createElement("img");
  img.src = url;
  img.alt = `Flag of ${countryName}`;
  img.width = width;
  img.loading = "lazy";
  return img;
}

/**
 * Returns every entry in the dataset as an array of objects.
 * Useful for rendering a full flag gallery.
 *
 * @param {number} [width=160]
 * @returns {{ name: string, code: string, url: string }[]}
 *
 * @example
 * getAllFlags().forEach(({ name, url }) => console.log(name, url));
 */
function getAllFlags(width = 160) {
  return Object.entries(FLAG_CODE_MAP).map(([code, name]) => ({
    name,
    code,
    url: `https://flagcdn.com/w${width}/${code}.png`,
  }));
}

/**
 * Searches for flags whose country name contains the query string (case-insensitive).
 * Handy for autocomplete or search UIs.
 *
 * @param {string} query
 * @param {number} [width=160]
 * @returns {{ name: string, code: string, url: string }[]}
 *
 * @example
 * searchFlags("saint");
 * // → [{ name: "Saint Barthélemy", ... }, { name: "Saint Kitts and Nevis", ... }, ...]
 */
function searchFlags(query, width = 160) {
  const q = normaliseName(query);
  return getAllFlags(width).filter(({ name }) =>
    name.toLowerCase().includes(q)
  );
}
