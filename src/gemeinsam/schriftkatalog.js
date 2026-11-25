/**
 * Schriftkatalog (Paket 3, 22.11.2026): welche Schriften es gibt und welche Schnitte echt sind.
 * Einzige Stelle für diese Frage – Schriftauswahl im Studio, Handy und Prüfung greifen hierauf zu.
 * Die Daten stehen in schriftkatalog-daten.js (aus den Schriftdateien erzeugt).
 *
 * Entscheidung 22.11.2026: nur echte Schnitte. Fehlt eine Stärke oder die Kursive, wird sie in der
 * Auswahl ausgegraut – der Browser darf nichts nachahmen (font-synthesis: none in der Darstellung).
 */
import { SCHRIFTEN } from './schriftkatalog-daten.js';

export { SCHRIFTEN };

/** Namen der Stärken (CSS-Stufen). */
const STAERKEN = { 100: 'Hauchdünn', 200: 'Extraleicht', 300: 'Leicht', 400: 'Normal', 500: 'Mittel', 600: 'Halbfett', 700: 'Fett', 800: 'Extrafett', 900: 'Schwarz', 1000: 'Extraschwarz' };

/** Gruppen in Anzeigereihenfolge: [[gruppe, [schrift, …]], …]. */
export function gruppen() {
  const aus = new Map();
  for (const s of SCHRIFTEN) {
    if (!aus.has(s.gruppe)) aus.set(s.gruppe, []);
    aus.get(s.gruppe).push(s);
  }
  return [...aus];
}

export const schriftVon = (family) => SCHRIFTEN.find((s) => s.family === family) || null;

/** Wählbare Stärken einer Schrift in einer Lage (kursiv ja/nein): Hunderterstufen im Bereich echter Schnitte. */
export function gewichte(family, kursiv = false) {
  const s = schriftVon(family);
  if (!s) return [];
  const aus = new Set();
  for (const x of s.schnitte) {
    if (x.kursiv !== kursiv) continue;
    for (let w = Math.ceil(x.von / 100) * 100; w <= x.bis; w += 100) aus.add(w);
    aus.add(x.von);
    aus.add(x.bis);
  }
  return [...aus].sort((a, b) => a - b);
}

/** Alle Stärken einer Schrift, gleich welche Lage (für die Auswahlliste; nicht vorhandene werden ausgegraut). */
export const alleGewichte = (family) => [...new Set([...gewichte(family, false), ...gewichte(family, true)])].sort((a, b) => a - b);

/** Gibt es den Schnitt echt? Unbekannte Schriften: unbekannt → true (sie stammen aus eingelesenen Vorlagen). */
export function hatSchnitt(family, weight, style) {
  const s = schriftVon(family);
  if (!s) return true;
  const w = Number(weight) || 400;
  return s.schnitte.some((x) => x.kursiv === (style === 'italic') && w >= x.von && w <= x.bis);
}

/** Hat die Schrift überhaupt eine Kursive? */
export const hatKursiv = (family) => {
  const s = schriftVon(family);
  return Boolean(s && s.schnitte.some((x) => x.kursiv));
};

/**
 * Nächster echter Schnitt, z. B. nach einem Schriftwechsel: gleiche Lage, wenn vorhanden, sonst
 * aufrecht; Stärke so nah wie möglich (bei Gleichstand die kräftigere).
 */
export function naechsterSchnitt(family, weight, style) {
  const kursiv = style === 'italic' && gewichte(family, true).length > 0;
  const liste = gewichte(family, kursiv);
  if (!liste.length) return { weight: Number(weight) || 400, style: 'normal' };
  const w = Number(weight) || 400;
  const best = liste.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) || (Math.abs(b - w) === Math.abs(a - w) && b > a) ? b : a));
  return { weight: best, style: kursiv ? 'italic' : 'normal' };
}

/** Anzeigename einer Stärke, z. B. „700 Fett“. */
export const staerkeName = (w) => `${w} ${STAERKEN[Math.round(w / 100) * 100] || ''}`.trim();
