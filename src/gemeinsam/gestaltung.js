/**
 * Gestaltung einer Ebene (Paket 3, 22.11.2026) – an einer Stelle für Studio, Handy,
 * Markenprüfung und Export:
 *
 *  - Lage (Rahmen, Ausschnitt, Drehung) gehört zur Fassung; alles andere ist Gestaltung und
 *    kann auf Nachfrage in alle Fassungen der Seite übertragen werden (gestaltungUebertragen).
 *  - Abweichungen vom Designset bei Schrift und Farbe sind nur ein Hinweis (Entscheidung
 *    22.11.2026): Sie erscheinen bei der Ebene mit „Auf Standard“, der Export fragt deshalb
 *    nicht nach. Alle übrigen Befunde der Markenprüfung bleiben, wie sie sind.
 *  - „Standard“ ist die Gestaltung, mit der die Ebene aus der Vorlage (oder dem Baukasten) kam;
 *    sie wird vor der ersten Änderung gemerkt (standardMerken).
 */
import { istMarkenfarbe, istMarkenschrift } from './markenset.js';

/** Felder der Lage – je Fassung verschieden, werden nie übertragen. */
const LAGE = ['box', 'clip', 'drehung', 'drehpunkt'];
/** Verwaltungsfelder – gehören zur Ebene selbst, nicht zur Gestaltung. */
const EIGEN = ['id', 'slot', 'gruppe', 'verbund', 'standard'];
/** Größenangaben, die beim Übertragen im selben Verhältnis geändert werden wie in der Fassung, in der geändert wurde. */
const SKALIERT = new Set(['font.size', 'font.letterSpacing', 'font.lineHeight', 'layout.padding.t', 'layout.padding.r', 'layout.padding.b', 'layout.padding.l', 'borderRadius', 'border.width']);
/** Was „Auf Standard“ zurücksetzt: Schrift und Farben, bei Symbolen die Grafik und ihre Farben. */
const STIL = ['font', 'color', 'background', 'fill', 'gradient', 'border', 'medium', 'symbolFarben', 'symbolQuelle', 'symbolDrehung'];

/**
 * Regeln der Markenprüfung, die nur ein Hinweis sind (kein Nachfragen vor dem Export). „Farbwelt“: Druckbausteine
 * aus einer anderen Farbwelt als der Aushang (Entscheidung der Nutzerin 24.11.2026: Vorauswahl + Prüfhinweis).
 */
const NUR_HINWEIS = ['Schrift', 'Farbe', 'Farbwelt'];
export const istNurHinweis = (befund) => NUR_HINWEIS.includes(befund.regel);
/** Vor der Ausgabe nachfragen? Bei echten Befunden ja, bei reinen Hinweisen (Schrift, Farbe, Farbwelt) nicht. */
export const nachfragenNoetig = (befunde) => befunde.some((b) => !istNurHinweis(b));
/**
 * Druckstück mit mehreren Seiten (Flyer außen/innen, verdoppelte Aushänge – 24.11.2026): der Kontoname genügt auf
 * einer Seite; der Befund bleibt nur, wenn er auf allen Seiten fehlt (Rechner und Handy).
 */
export const kontonameJeDruckstueck = (befunde, seiten) => (seiten > 1 && befunde.filter((b) => b.regel === 'Kontoname').length < seiten ? befunde.filter((b) => b.regel !== 'Kontoname') : befunde);

const kopie = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

/* ------------------------------------------------------------------ */
/* Abweichungen vom Designset (Schrift, Farbe)                         */
/* ------------------------------------------------------------------ */

/** Farbwerte in Verläufen und rgba-Angaben als #RRGGBB auslesen. */
function farbenIn(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/#[0-9a-fA-F]{6}\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    out.push(m[0].startsWith('#') ? m[0].toUpperCase() : '#' + [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase());
  }
  return out;
}

const hexVon = (w) => (typeof w === 'object' ? w.hex : w);

/**
 * Abweichungen einer Ebene vom Designset – Wortlaut wie bisher in der Markenprüfung (ohne den
 * Ebenennamen davor). Liefert [{ regel: 'Schrift' | 'Farbe', text }].
 */
export function abweichungen(l, markenset) {
  const aus = [];
  if (l.type === 'text') {
    const f = l.font || {};
    if (!markenset.schriftenErlaubt.includes(f.family)) aus.push({ regel: 'Schrift', text: `Schrift „${f.family}“ gehört nicht zum Markenset.` });
    else if (!istMarkenschrift(markenset, f.family, f.weight, f.style)) aus.push({ regel: 'Schrift', text: `${f.family} ${f.weight}${f.style === 'italic' ? ' kursiv' : ''} ist kein freigegebener Schnitt.` });
    for (const [feld, wert] of [['Textfarbe', l.color], ['Hintergrund', l.background], ['Rahmen', l.border && l.border.color]]) {
      if (wert && !istMarkenfarbe(markenset, wert)) aus.push({ regel: 'Farbe', text: `${feld} ${hexVon(wert)} gehört nicht zum Markenset.` });
    }
  } else if (l.type === 'shape') {
    // je Fläche die erste abweichende Farbe (wie bisher)
    const hex = [l.fill, ...farbenIn(l.gradient)].filter(Boolean).find((x) => !istMarkenfarbe(markenset, x));
    if (hex) aus.push({ regel: 'Farbe', text: `Farbe ${hexVon(hex)} gehört nicht zum Markenset.` });
  } else if (l.type === 'image' && l.symbolFarben) {
    // frei eingefärbtes Symbol (nur im Studio; die Markenprüfung prüft Grafiken nicht auf Farben)
    for (const [feld, wert] of [['Linie', l.symbolFarben.linie], ['Füllung', l.symbolFarben.fuellung]]) {
      if (wert && !istMarkenfarbe(markenset, wert)) aus.push({ regel: 'Farbe', text: `${feld} ${wert} gehört nicht zum Markenset.` });
    }
  }
  return aus;
}

/* ------------------------------------------------------------------ */
/* Standard merken und zurücksetzen                                    */
/* ------------------------------------------------------------------ */

/** Gestaltung vor der ersten Änderung merken (einmal je Ebene). */
export function standardMerken(l) {
  if (l.standard) return;
  const s = {};
  for (const k of STIL) s[k] = kopie(l[k]) ?? null;
  l.standard = s;
}

/** Wurde die Gestaltung gegenüber dem Standard geändert? */
export function vomStandardGeaendert(l) {
  if (!l.standard) return false;
  return STIL.some((k) => JSON.stringify(l[k] ?? null) !== JSON.stringify(l.standard[k]));
}

/** Schrift und Farben auf den gemerkten Standard zurücksetzen. Liefert true, wenn es einen gab. */
export function aufStandard(l) {
  if (!l.standard) return false;
  for (const k of STIL) {
    if (l.standard[k] == null) delete l[k];
    else l[k] = kopie(l.standard[k]);
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Gestaltung auf andere Fassungen übertragen                          */
/* ------------------------------------------------------------------ */

/** Ebene als flache Liste von Pfaden ohne Lage und Verwaltung: { 'font.size': 34, … }. */
function flach(l) {
  const aus = {};
  const geh = (wert, pfad) => {
    if (wert && typeof wert === 'object' && !Array.isArray(wert) && Object.keys(wert).length) {
      for (const [k, v] of Object.entries(wert)) geh(v, pfad ? pfad + '.' + k : k);
    } else aus[pfad] = wert;
  };
  for (const [k, v] of Object.entries(l)) if (!LAGE.includes(k) && !EIGEN.includes(k)) geh(v, k);
  return aus;
}

function setzen(ziel, pfad, wert) {
  const teile = pfad.split('.');
  let o = ziel;
  for (const t of teile.slice(0, -1)) {
    if (!o[t] || typeof o[t] !== 'object') o[t] = {};
    o = o[t];
  }
  const letzter = teile[teile.length - 1];
  if (wert === undefined) delete o[letzter];
  else o[letzter] = kopie(wert);
}

/**
 * Was sich an einer Ebene geändert hat (vorher → jetzt), auf eine Ebene einer anderen Fassung
 * übertragen. Nur geänderte Angaben; Größen im selben Verhältnis (dort größer, wenn sie dort
 * schon größer war). Liefert die Zahl übertragener Angaben.
 */
export function gestaltungUebertragen(vorher, jetzt, ziel) {
  const a = flach(vorher);
  const b = flach(jetzt);
  const dort = flach(ziel);
  let n = 0;
  for (const pfad of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (JSON.stringify(a[pfad]) === JSON.stringify(b[pfad])) continue;
    let wert = b[pfad];
    if (SKALIERT.has(pfad) && typeof a[pfad] === 'number' && a[pfad] !== 0 && typeof b[pfad] === 'number' && typeof dort[pfad] === 'number') {
      wert = +(dort[pfad] * (b[pfad] / a[pfad])).toFixed(2);
    }
    setzen(ziel, pfad, wert);
    n++;
  }
  // Teilobjekte, die vorher nicht da waren und jetzt fehlen (z. B. border entfernt): ganz entfernen
  for (const k of Object.keys(ziel)) if (!LAGE.includes(k) && !EIGEN.includes(k) && !(k in jetzt) && (k in vorher)) delete ziel[k];
  return n;
}

/**
 * Ebene für eine andere Fassung umrechnen (Einfügen in allen Fassungen): Rahmen anteilig von
 * der Bildfläche (bzw. Kachel) der Quelle in die des Ziels, Größen mit dem kleineren Maßstab.
 */
export function ebeneUmrechnen(l, von, nach) {
  const flaeche = (v) => v.kachelbereich || { x: 0, y: 0, w: v.width, h: v.height };
  const q = flaeche(von);
  const z = flaeche(nach);
  const sx = z.w / q.w;
  const sy = z.h / q.h;
  const st = Math.min(sx, sy);
  const k = kopie(l);
  const box = (b) => b && { x: +(z.x + (b.x - q.x) * sx).toFixed(1), y: +(z.y + (b.y - q.y) * sy).toFixed(1), w: +(b.w * sx).toFixed(1), h: +(b.h * sy).toFixed(1) };
  k.box = box(k.box);
  if (k.clip) k.clip = box(k.clip);
  if (k.drehpunkt) k.drehpunkt = { x: +(z.x + (k.drehpunkt.x - q.x) * sx).toFixed(1), y: +(z.y + (k.drehpunkt.y - q.y) * sy).toFixed(1) };
  if (st !== 1) {
    for (const pfad of SKALIERT) {
      const teile = pfad.split('.');
      let o = k;
      for (const t of teile.slice(0, -1)) o = o && o[t];
      const t = teile[teile.length - 1];
      if (o && typeof o[t] === 'number') o[t] = +(o[t] * st).toFixed(2);
    }
  }
  return k;
}
