// Country flags for team names. openfootball uses full country names; we map
// to ISO-3166 alpha-2 codes for flagcdn images, with an emoji fallback.
// Knockout placeholder slots ("Winner Group A", "1A", "2B"…) resolve to null.

const NAME_TO_ISO2: Record<string, string> = {
  Argentina: "ar", Australia: "au", Austria: "at", Belgium: "be", Brazil: "br",
  Cameroon: "cm", Canada: "ca", Chile: "cl", Colombia: "co", "Costa Rica": "cr",
  Croatia: "hr", "Czech Republic": "cz", Czechia: "cz", Denmark: "dk", Ecuador: "ec",
  Egypt: "eg", England: "gb-eng", France: "fr", Germany: "de", Ghana: "gh",
  Greece: "gr", Hungary: "hu", Iceland: "is", Iran: "ir", "IR Iran": "ir",
  Italy: "it", "Ivory Coast": "ci", "Côte d'Ivoire": "ci", Jamaica: "jm", Japan: "jp",
  "South Korea": "kr", "Korea Republic": "kr", Mexico: "mx", Morocco: "ma",
  Netherlands: "nl", "New Zealand": "nz", Nigeria: "ng", Norway: "no", Panama: "pa",
  Paraguay: "py", Peru: "pe", Poland: "pl", Portugal: "pt", "Qatar": "qa",
  "Republic of Ireland": "ie", Ireland: "ie", Romania: "ro", "Russia": "ru",
  "Saudi Arabia": "sa", Scotland: "gb-sct", Senegal: "sn", Serbia: "rs",
  Slovakia: "sk", Slovenia: "si", "South Africa": "za", Spain: "es", Sweden: "se",
  Switzerland: "ch", Tunisia: "tn", Turkey: "tr", "Türkiye": "tr", Ukraine: "ua",
  "United States": "us", USA: "us", Uruguay: "uy", Wales: "gb-wls", Algeria: "dz",
  "Burkina Faso": "bf", "Cape Verde": "cv", "DR Congo": "cd", Mali: "ml", Gabon: "ga",
  "Bosnia and Herzegovina": "ba", Albania: "al", "North Macedonia": "mk", Georgia: "ge",
  "United Arab Emirates": "ae", Iraq: "iq", "Uzbekistan": "uz", Jordan: "jo", Oman: "om",
  Bolivia: "bo", Venezuela: "ve", Honduras: "hn", "El Salvador": "sv", Guatemala: "gt",
  "Curaçao": "cw", Haiti: "ht", "Trinidad and Tobago": "tt", "New Caledonia": "nc",
  "Ivory Coast ": "ci", Angola: "ao", Zambia: "zm", Kenya: "ke", Uganda: "ug",
};

// "1A", "2B", "Winner Group A", "Runner-up Group C", "Loser SF1", "W73" → placeholder
const PLACEHOLDER_RE = /winner|runner|loser|^\s*[12][a-z]\s*$|^[wl]\d+$|group\s+[a-z]$|^\d/i;

export function isPlaceholderTeam(name: string): boolean {
  if (!name) return true;
  return PLACEHOLDER_RE.test(name.trim()) && !NAME_TO_ISO2[name.trim()];
}

function iso2(name: string, fifaCode?: string | null): string | null {
  const direct = NAME_TO_ISO2[name?.trim()];
  if (direct) return direct;
  // crude fallback: some openfootball names match a case-insensitive key
  const key = Object.keys(NAME_TO_ISO2).find((k) => k.toLowerCase() === name?.trim().toLowerCase());
  if (key) return NAME_TO_ISO2[key];
  // fifa 3-letter → not reliably ISO2; skip rather than guess wrong
  void fifaCode;
  return null;
}

export interface FlagInfo {
  url: string;
  url2x: string;
  emoji: string;
}

function emojiFromIso2(code: string): string {
  const base = code.split("-")[0].toUpperCase();
  if (base.length !== 2) return "🏳️";
  return String.fromCodePoint(...[...base].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function getFlag(name: string, fifaCode?: string | null): FlagInfo | null {
  if (isPlaceholderTeam(name)) return null;
  const code = iso2(name, fifaCode);
  if (!code) return null;
  return {
    url: `https://flagcdn.com/w40/${code}.png`,
    url2x: `https://flagcdn.com/w80/${code}.png`,
    emoji: emojiFromIso2(code),
  };
}
