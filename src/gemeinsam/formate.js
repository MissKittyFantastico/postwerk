/**
 * Formate und Plattform-Grenzwerte. Einzige Quelle für Hauptprozess und Oberfläche.
 *
 * Hauptformate des AHE-Designsets sind Feed 4:5 und Story 9:16 (massvorgaben.json).
 * Die übrigen Formate bleiben für eigene Vorlagen wählbar („Weitere Formate“,
 * Entscheidung 4 vom 19.10.2026).
 */
export const FORMATE = {
  ig_portrait: {
    label: 'Feed Hochformat 4:5',
    kurz: '4:5',
    w: 1080,
    h: 1350,
    haupt: true,
    plattformen: ['instagram', 'facebook'],
    hinweis: 'Hauptformat des Designsets für Feed und Karussell.',
    rasterSchnitt: 3 / 4,
  },
  story: {
    label: 'Story 9:16',
    kurz: '9:16',
    w: 1080,
    h: 1920,
    haupt: true,
    plattformen: ['instagram', 'facebook'],
    hinweis: 'Vollbild. Oben und unten je 285 px Sicherheitszone (massvorgaben.json).',
    rasterSchnitt: null,
  },
  ig_raster: {
    label: 'Feed Hochformat 3:4',
    kurz: '3:4',
    w: 1080,
    h: 1440,
    haupt: false,
    plattformen: ['instagram', 'facebook'],
    hinweis: 'Füllt die Profilvorschau ohne Anschnitt. Über die Instagram-Schnittstelle nicht sicher veröffentlichbar.',
    rasterSchnitt: null,
  },
  quadrat: {
    label: 'Quadrat 1:1',
    kurz: '1:1',
    w: 1080,
    h: 1080,
    haupt: false,
    plattformen: ['instagram', 'facebook'],
    hinweis: 'Im Profilraster seitlich auf 3:4 beschnitten.',
    rasterSchnitt: 3 / 4,
  },
  fb_quer: {
    label: 'Facebook Querformat 1,91:1',
    kurz: '1,91:1',
    w: 1200,
    h: 630,
    haupt: false,
    plattformen: ['facebook'],
    hinweis: 'Für Linkvorschauen und Titelmotive.',
    rasterSchnitt: null,
  },
  // Printmaterial (24.11.2026): Druckformate, Maße in Pixeln bei 300 dpi; ausgegeben als Druck-PDF ohne Rand
  a4_hoch: {
    label: 'DIN A4 Hochformat',
    kurz: 'A4',
    w: 2480,
    h: 3508,
    haupt: false,
    sparte: 'print',
    druck: { format: 'A4', breiteMm: 210, hoeheMm: 297, dpi: 300 },
    plattformen: [],
    hinweis: 'Druckformat 210 × 297 mm bei 300 dpi, ohne Rand.',
    rasterSchnitt: null,
  },
  // Plakate (Paket vom 24.11.2026, LIESMICH „Formate“): A3 mit 300 dpi; A2 mit 150 dpi und damit denselben
  // Pixelmaßen wie A4 – A2 ist daher nur über den Formatschlüssel (canvas.print der Quelle) erkennbar.
  a3_hoch: {
    label: 'DIN A3 Hochformat',
    kurz: 'A3',
    w: 3508,
    h: 4961,
    haupt: false,
    sparte: 'print',
    druck: { format: 'A3', breiteMm: 297, hoeheMm: 420, dpi: 300 },
    plattformen: [],
    hinweis: 'Druckformat 297 × 420 mm bei 300 dpi, ohne Rand.',
    rasterSchnitt: null,
  },
  a2_hoch: {
    label: 'DIN A2 Hochformat',
    kurz: 'A2',
    w: 2480,
    h: 3508,
    haupt: false,
    sparte: 'print',
    druck: { format: 'A2', breiteMm: 420, hoeheMm: 594, dpi: 150 },
    plattformen: [],
    hinweis: 'Druckformat 420 × 594 mm bei 150 dpi, ohne Rand.',
    rasterSchnitt: null,
  },
  // Flyer (Paket „Vereinsflyer“ vom 24.11.2026, LIESMICH „Neue Plattformen“): Endformat ohne Beschnitt, 300 dpi.
  // Die Falze stehen je Seite in der Vorlage (Wickelfalz: Außen- und Innenseite verschieden); das Antragsblatt A4 ist A4.
  dinlang_8s: {
    label: 'Flyer DIN lang 8-seitig',
    kurz: 'DIN lang 8S',
    w: 4677,
    h: 2480,
    haupt: false,
    sparte: 'print',
    druck: { format: 'Flyer DIN lang 8-seitig', breiteMm: 396, hoeheMm: 210, dpi: 300, falzart: 'Leporello (Zickzackfalz)' },
    plattformen: [],
    hinweis: 'Offen 396 × 210 mm, gefalzt DIN lang (99 × 210 mm), 300 dpi.',
    rasterSchnitt: null,
  },
  dinlang_6s: {
    label: 'Flyer DIN lang 6-seitig',
    kurz: 'DIN lang 6S',
    w: 3508,
    h: 2480,
    haupt: false,
    sparte: 'print',
    druck: { format: 'Flyer DIN lang 6-seitig', breiteMm: 297, hoeheMm: 210, dpi: 300, falzart: 'Wickelfalz' },
    plattformen: [],
    hinweis: 'Offen 297 × 210 mm, gefalzt DIN lang, 300 dpi.',
    rasterSchnitt: null,
  },
  a5_hoch: {
    label: 'Flyer A5',
    kurz: 'A5',
    w: 1748,
    h: 2480,
    haupt: false,
    sparte: 'print',
    druck: { format: 'Flyer A5', breiteMm: 148, hoeheMm: 210, dpi: 300 },
    plattformen: [],
    hinweis: 'Druckformat 148 × 210 mm bei 300 dpi, ohne Falz.',
    rasterSchnitt: null,
  },
};

/**
 * Formatschlüssel zu einem Druckformat der Quelle (canvas.print: Name wie „A3“ oder „Flyer A5“, sonst Maße in mm
 * und dpi – „Antragsblatt A4“ ist A4) oder null.
 */
export const formatZumDruck = (druckformat, mm = null) => {
  const name = String(druckformat || '').toUpperCase();
  const t = Object.entries(FORMATE).find(([, f]) => f.druck && f.druck.format.toUpperCase() === name)
    || (mm && Object.entries(FORMATE).find(([, f]) => f.druck && f.druck.breiteMm === Number(mm.widthMm) && f.druck.hoeheMm === Number(mm.heightMm) && f.druck.dpi === Number(mm.dpi)));
  return t ? t[0] : null;
};

/** Sparten der Vorlagen: Social Media (Vorlagen) und Printmaterial (eigener Hauptpunkt, 24.11.2026). */
export const SPARTEN = { social: 'Social Media', print: 'Printmaterial' };

/** Sparte eines Formats. */
export const sparteDesFormats = (schluessel) => (FORMATE[schluessel] && FORMATE[schluessel].sparte) || 'social';

/** Formate einer Sparte als [Schlüssel, Format]. */
export const formateDerSparte = (sparte) => Object.entries(FORMATE).filter(([k]) => sparteDesFormats(k) === sparte);

/**
 * Grenzwerte je Plattform. Instagram erlaubt seit Dezember 2025 höchstens
 * 5 Hashtags je Beitrag, Hashtags im ersten Kommentar zählen mit
 * (Entscheidung 7 vom 19.10.2026).
 */
export const PLATTFORMEN = {
  instagram: {
    label: 'Instagram',
    textMax: 2200,
    hashtagMax: 5,
    kurz: 'IG',
    kannEinplanen: false,
    hinweis: 'Nur Business- oder Creator-Konten. Instagram nimmt ausschließlich JPEG an.',
  },
  facebook: {
    label: 'Facebook-Seite',
    textMax: 63206,
    hashtagMax: 30,
    kurz: 'FB',
    kannEinplanen: true,
    hinweis: 'Nur Seiten. Persönliche Profile lassen sich per Schnittstelle nicht bespielen.',
  },
};

export const ANLAESSE = [
  'Veranstaltung',
  'Mitteilung',
  'Rückblick',
  'Statement',
  'Mitgliedersuche',
  'Glückwunsch',
  'Danke',
  'Sonstiges',
];

export const FOTOSTILE = ['Vollbild', 'Mittel', 'Blur-Fill'];

/**
 * Reihenfolge aller Fotostile: die drei des Designsets, dann die der Plakate (Paket 24.11.2026,
 * photoStyle der Quelle unverändert). Weitere Stile stehen danach in der Reihenfolge ihres Vorkommens.
 */
const FOTOSTIL_REIHE = [...FOTOSTILE, '2 Fotos nebeneinander', '3 Fotos nebeneinander', 'ohne Foto'];

/** Vorkommende Fotostile in fester Reihenfolge (leere Angaben fallen weg). */
export function fotostileOrdnen(stile) {
  const da = [...new Set(stile)].filter(Boolean);
  const rang = (s) => (FOTOSTIL_REIHE.includes(s) ? FOTOSTIL_REIHE.indexOf(s) : FOTOSTIL_REIHE.length + da.indexOf(s));
  return da.sort((a, b) => rang(a) - rang(b));
}

/** Formatschlüssel einer Vorlage, notfalls über die Maße ermittelt. */
export function formatSchluessel(vorlage) {
  if (vorlage.formatKey && FORMATE[vorlage.formatKey]) return vorlage.formatKey;
  return formatNachMass(vorlage.width, vorlage.height) || 'ig_portrait';
}

// Plakate (24.11.2026): plakat-a4/-a3/-a2 sind Größen desselben Designs (Entscheidung der Nutzerin: ein Entwurf)
const PRAEFIX = /^(instagram-feed-portrait|instagram-story|instagram-feed|facebook|plakat-a[234])--/;
/** Schlüssel des Satzes: Karussell-Gruppe oder Design ohne Plattform und Fotostil
 *  (gemeinsam für satz.js und das Bauwerkzeug der Handy-Fassung). */
export function satzSchluessel(v) {
  if (v.karussell && v.gruppe) return 'k:' + v.gruppe.replace(/^kachel-/, '');
  return 'd:' + v.id.replace(PRAEFIX, '').replace(/^kachel-/, '').replace(/--(vollbild|mittel|blur-fill|zwei-fotos|drei-fotos|ohne-foto)$/, '');
}

/**
 * Vorschau einer Kachel: bevorzugt Feed 4:5, dann Story, 1:1, Facebook; Vollbild; erste Seite
 * (gemeinsam für die Übersicht am Rechner, die Handy-Fassung und ihr Bauwerkzeug).
 */
const FORMAT_RANG = { ig_portrait: 0, story: 1, ig_raster: 2, quadrat: 3, fb_quer: 4, a4_hoch: 5, a3_hoch: 6, a2_hoch: 7 };
export function stellvertreter(liste) {
  const rang = (v) => (FORMAT_RANG[formatSchluessel(v)] ?? 5) * 2 + (v.fotostil === 'Vollbild' ? 0 : 1) + (v.karussell && v.karussell.seite > 1 ? 20 : 0);
  return [...liste].sort((a, b) => rang(a) - rang(b) || a.id.localeCompare(b.id))[0];
}

/** Sparte einer Vorlage (oder eines Entwurfs über seine Vorlage). */
export function sparteVon(vorlage) {
  return sparteDesFormats(formatSchluessel(vorlage));
}

/** Druckmaße einer Vorlage oder null (Social Media). */
export function druckVon(vorlage) {
  const f = FORMATE[formatSchluessel(vorlage)];
  return f && f.druck ? f.druck : null;
}

/**
 * Druck-PDF mit Beschnitt (Flyer, Entscheidung der Nutzerin 24.11.2026; LIESMICH „Druck“: 3 mm Beschnitt,
 * „Hintergrundflächen an den Außenkanten 3 mm über den Rand ziehen“): Seite ringsum um mm größer, alle Ebenen
 * verschoben; ungedrehte Flächen und Bilder, die an eine Papierkante stoßen (±1 px), wachsen über diese Kante
 * hinaus. Seitenfarbe füllt den Beschnitt ohnehin. Liefert { vorlage, druck } – Daten bleiben unverändert.
 */
export function mitBeschnitt(vorlage, mm = 3) {
  const d = druckVon(vorlage);
  const b = +((mm * vorlage.width) / d.breiteMm).toFixed(2);
  const W = vorlage.width;
  const H = vorlage.height;
  const schieben = (k) => k && Object.assign({}, k, { x: k.x + b, y: k.y + b });
  const ausdehnen = (k) => {
    if (!k) return k;
    const n = Object.assign({}, k);
    if (k.x <= 1) { n.x -= b; n.w += b; }
    if (k.y <= 1) { n.y -= b; n.h += b; }
    if (k.x + k.w >= W - 1) n.w += b;
    if (k.y + k.h >= H - 1) n.h += b;
    return n;
  };
  const layers = (vorlage.layers || []).map((l) => {
    const randab = (l.type === 'shape' || l.type === 'image') && !l.drehung;
    const k = Object.assign({}, l, { box: schieben(randab ? ausdehnen(l.box) : l.box) });
    if (l.clip) k.clip = schieben(randab ? ausdehnen(l.clip) : l.clip);
    if (l.drehpunkt) k.drehpunkt = schieben(l.drehpunkt);
    return k;
  });
  return {
    vorlage: Object.assign({}, vorlage, { width: +(W + 2 * b).toFixed(2), height: +(H + 2 * b).toFixed(2), layers }),
    druck: Object.assign({}, d, { breiteMm: d.breiteMm + 2 * mm, hoeheMm: d.hoeheMm + 2 * mm, beschnittMm: mm }),
  };
}

function formatNachMass(w, h) {
  const treffer = Object.entries(FORMATE).find(([, f]) => f.w === w && f.h === h);
  return treffer ? treffer[0] : null;
}
