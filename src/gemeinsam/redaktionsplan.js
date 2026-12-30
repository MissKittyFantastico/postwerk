/**
 * Redaktionsplan (Postwerk 2.1.0) – gemeinsame Logik für Rechner und Handy: Termine eines Jahres aus den Regeln der
 * Excel-Jahresvorlage, Status, Hinweise, Tierliste. Speichern und Zusammenführen: plandokument.js.
 * Entscheidungen der Nutzerin 18. und 28.12.2026: Postwerk-Umbau/ENTSCHEIDUNGEN-2026-12-18.md, Texte RP1–RP26.
 *
 * Datumswerte sind Texte „JJJJ-MM-TT“; gerechnet wird in UTC, damit die Sommerzeit keinen Tag verschiebt.
 */
import { PLANREGELN, KAMPAGNENREGELN } from './planregeln.js';

export const STATUS = ['Offen', 'In Arbeit', 'Freigegeben', 'Geplant', 'Veröffentlicht', 'Entfällt'];
export const ARTEN = ['Wochenplan', 'Anlass'];
const HINWEIS_ANLASS = 'Anlass am selben Tag: diesen Post verschieben oder weglassen';
/** Eine Idee fragt nach so vielen Tagen „Noch aktuell?“ (RP15). */
const IDEE_FRAGT_NACH_TAGEN = 60;

const TAG_MS = 86400000;
const tagUtc = (jahr, monat, tag) => new Date(Date.UTC(jahr, monat - 1, tag));
const plusTage = (d, n) => new Date(d.getTime() + n * TAG_MS);
/** Wochentag 1 (Montag) bis 7 (Sonntag). */
const wochentag = (d) => d.getUTCDay() || 7;
const alsText = (d) => d.toISOString().slice(0, 10);
export const ausText = (text) => new Date(text + 'T00:00:00Z');
/** Gibt es diesen Kalendertag („JJJJ-MM-TT“)? 31.02. oder ein 13. Monat nicht. */
export function istDatum(text) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(text) ? ausText(text) : null;
  return Boolean(d) && !Number.isNaN(d.getTime()) && alsText(d) === text;
}
export const tagesAbstand = (von, bis) => Math.round((ausText(bis) - ausText(von)) / TAG_MS);
/** Montag der Woche eines Tages. */
export const wochenbeginn = (text) => { const d = ausText(text); return alsText(plusTage(d, 1 - wochentag(d))); };
export const tageSpaeter = (text, n) => alsText(plusTage(ausText(text), n));

/** Heutiges Datum am Gerät. */
export function heute(jetzt = new Date()) {
  return `${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, '0')}-${String(jetzt.getDate()).padStart(2, '0')}`;
}

/** Kalenderwoche nach ISO 8601: Die Woche gehört zum Jahr ihres Donnerstags. */
export function kalenderwoche(text) {
  const donnerstag = plusTage(ausText(wochenbeginn(text)), 3);
  return 1 + Math.floor((donnerstag - tagUtc(donnerstag.getUTCFullYear(), 1, 1)) / TAG_MS / 7);
}

/** Ostersonntag nach Gauß (dieselbe Rechnung wie Zelle E2 der Excel-Jahresvorlage, gültig 1900–2099). */
export function ostersonntag(jahr) {
  const a = jahr % 19;
  const d = (19 * a + 24) % 30;
  const e = (2 * (jahr % 4) + 4 * (jahr % 7) + 6 * d + 5) % 7;
  const eineWocheFrueher = (d === 29 && e === 6) || (d === 28 && e === 6 && a > 10);
  return plusTage(tagUtc(jahr, 3, 22), d + e - (eineWocheFrueher ? 7 : 0));
}

const ersterAdvent = (jahr) => { const weihnachten = tagUtc(jahr, 12, 25); return plusTage(weihnachten, -wochentag(weihnachten) - 21); };

/** Terminregel → Datum: fest | wochentag (erster im Monat + Tage) | ostern | advent (1. Advent + Tage) | frueher (von zweien). */
function terminFuer(regel, jahr) {
  const [art, ...w] = regel;
  if (art === 'fest') return alsText(tagUtc(jahr, w[0], w[1]));
  if (art === 'wochentag') {
    const erster = tagUtc(jahr, w[0], 1);
    return alsText(plusTage(erster, ((w[1] - wochentag(erster) + 7) % 7) + w[2]));
  }
  if (art === 'ostern') return alsText(plusTage(ostersonntag(jahr), w[0]));
  if (art === 'advent') return alsText(plusTage(ersterAdvent(jahr), w[0]));
  if (art === 'frueher') return [terminFuer(w[0], jahr), terminFuer(w[1], jahr)].sort()[0];
  throw new Error('Unbekannte Terminregel: ' + art);
}

/** Übliche Uhrzeiten eines Tages { zeitIg, zeitFb } (Leitfaden: Di/übrige, Do, Wochenende). */
export function uhrzeitenFuer(datum) {
  const t = wochentag(ausText(datum));
  if (t >= 6) return { zeitIg: '18:00', zeitFb: '11:00' };
  return t === 4 ? { zeitIg: '18:30', zeitFb: '19:00' } : { zeitIg: '17:30', zeitFb: '18:00' };
}

/** „17:30 / 18:00“ → { zeitIg, zeitFb }; null, wenn der Text keine zwei Uhrzeiten enthält. */
export function uhrzeitenAus(text) {
  const m = /^\s*(\d{1,2}:\d{2})\s*\/\s*(\d{1,2}:\d{2})\s*$/.exec(text || '');
  return m ? { zeitIg: m[1].padStart(5, '0'), zeitFb: m[2].padStart(5, '0') } : null;
}

/**
 * Alle Einträge und Kampagnen eines Jahres nach den Regeln. Die Kennungen hängen nur an Jahr und Regel: Legen zwei
 * Personen dasselbe Jahr an, sind es beim Austausch dieselben Einträge.
 */
export function jahresplan(jahr) {
  const eintraege = PLANREGELN.map(([regel, zeit, art, inhalt, vorlagen, kampagne], i) => {
    const datum = terminFuer(regel, jahr);
    return Object.assign({ id: `${jahr}-r${String(i + 1).padStart(3, '0')}`, datum }, zeit ? uhrzeitenAus(zeit) : uhrzeitenFuer(datum),
      { art, inhalt, vorlagen, kampagne, status: 'Offen', verantwortlich: '', tier: '', notiz: '' });
  });
  const kampagnen = KAMPAGNENREGELN.map(([name, start, ende, worum, ablauf, vorlagen], i) => (
    { id: `${jahr}-k${i + 1}`, name, start: terminFuer(start, jahr), ende: terminFuer(ende, jahr), worum, ablauf, vorlagen, ziel: '', ergebnis: '' }));
  return { eintraege, kampagnen };
}

export const nachDatum = (a, b) => a.datum.localeCompare(b.datum) || String(a.zeitIg).localeCompare(String(b.zeitIg)) || a.id.localeCompare(b.id);

/** Tage, an denen ein Anlass steht (für hinweisFuer; einmal je Liste bestimmen). */
export const anlassTage = (eintraege) => new Set(eintraege.filter((e) => e.art === 'Anlass' && e.status !== 'Entfällt').map((e) => e.datum));

/** Hinweis wie in der Excel-Spalte „Hinweis“: ein Post des Wochenplans fällt auf den Tag eines Anlasses. */
export const hinweisFuer = (e, tage) => (e.art !== 'Anlass' && e.status !== 'Entfällt' && tage.has(e.datum) ? HINWEIS_ANLASS : '');

/** Filter der Ansicht: { jahr, monat: 'JJJJ-MM', status, art, suche, ohneVerantwortliche }; tiername(id) für die Suche. */
export function gefiltert(eintraege, f, tiername = () => '') {
  const suche = (f.suche || '').trim().toLowerCase();
  return eintraege.filter((e) => (!f.jahr || e.datum.startsWith(String(f.jahr)))
    && (!f.monat || e.datum.startsWith(f.monat))
    && (!f.status || e.status === f.status)
    && (!f.art || e.art === f.art)
    && (!f.ohneVerantwortliche || ohneVerantwortliche(e))
    && (!suche || [e.inhalt, tiername(e.tier), e.verantwortlich].join(' ').toLowerCase().includes(suche)));
}

/** Noch zu erledigen und niemand eingetragen. */
export const ohneVerantwortliche = (e) => !(e.verantwortlich || '').trim() && !['Veröffentlicht', 'Entfällt'].includes(e.status);

/** Einträge nach Wochen: [{ beginn, eintraege }] in Reihenfolge der Termine. */
export function nachWochen(eintraege) {
  const wochen = new Map();
  for (const e of [...eintraege].sort(nachDatum)) {
    const w = wochenbeginn(e.datum);
    if (!wochen.has(w)) wochen.set(w, []);
    wochen.get(w).push(e);
  }
  return [...wochen].map(([beginn, liste]) => ({ beginn, eintraege: liste }));
}

/** Laufende Kampagne (oder null) und die nächste danach (oder null). */
export function kampagnenLage(kampagnen, tag) {
  const sortiert = [...kampagnen].sort((a, b) => a.start.localeCompare(b.start));
  return { laufend: sortiert.find((k) => k.start <= tag && tag <= k.ende) || null, naechste: sortiert.find((k) => k.start > tag) || null };
}

/** Tierliste: noch nie gezeigte zuerst, dann die am längsten nicht gezeigten. */
export const tiereSortiert = (tiere) => [...tiere].sort((a, b) => (a.zuletzt || '').localeCompare(b.zuletzt || '') || a.name.localeCompare(b.name, 'de'));

export const ideeAlt = (idee, tag) => tagesAbstand(idee.bestaetigt || idee.angelegt, tag) >= IDEE_FRAGT_NACH_TAGEN;

/**
 * Status, den Postwerk aus den verknüpften Beiträgen ableitet (Zustände: beitragszustaende.js); null = nichts abzuleiten.
 * Veröffentlicht erst, wenn kein verknüpfter Beitrag mehr aussteht (z. B. Instagram raus, Facebook wartet noch).
 */
export function statusAusBeitraegen(beitraege) {
  if (!beitraege.length) return null;
  return beitraege.every((b) => b.status === 'veroeffentlicht') ? 'Veröffentlicht' : 'Geplant';
}
