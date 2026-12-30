/** Darstellung von Planwerten als Text – gleich in den Ansichten am Rechner und am Handy (Wortlaute RP1–RP24). */
import { ausText, kalenderwoche, tageSpaeter, tagesAbstand, ohneVerantwortliche } from './redaktionsplan.js';

const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const ohneZeitzone = (datum, wie) => ausText(datum).toLocaleDateString('de-DE', Object.assign({ timeZone: 'UTC' }, wie));

const tagMonatZahl = (datum) => `${datum.slice(8)}.${datum.slice(5, 7)}.`;
export const wochentagKurz = (datum) => TAGE[ausText(datum).getUTCDay()];
/** „Di 12.01.“ */
export const datumKurz = (datum) => `${wochentagKurz(datum)} ${tagMonatZahl(datum)}`;
/** „12.01.2027“ */
export const datumZahl = (datum) => ohneZeitzone(datum, { day: '2-digit', month: '2-digit', year: 'numeric' });
/** „Dienstag, 12. Januar 2027“ */
export const datumLang = (datum) => ohneZeitzone(datum, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** „4. Januar“ */
const tagUndMonat = (datum) => ohneZeitzone(datum, { day: 'numeric', month: 'long' });
/** „2027-01“ → „Januar 2027“ */
export const monatsname = (monat) => ohneZeitzone(monat + '-01', { month: 'long', year: 'numeric' });
/** Zeitpunkt am Gerät: „04.01.2027, 08:30“ */
export const zeitpunktLang = (iso) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const zeitpunktKurz = (iso) => new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export const uhrzeiten = (e) => [e.zeitIg, e.zeitFb].filter(Boolean).join(' / ');

/** „KW 1 · 4. – 10. Januar“ */
export function wochentitel(beginn) {
  const ende = tageSpaeter(beginn, 6);
  const von = beginn.slice(0, 7) === ende.slice(0, 7) ? `${Number(beginn.slice(8))}.` : tagUndMonat(beginn);
  return `KW ${kalenderwoche(beginn)} · ${von} – ${tagUndMonat(ende)}`;
}

/** „Woche ab 4. Januar“ (Handy, RP22) */
export const wocheAb = (beginn) => `Woche ab ${tagUndMonat(beginn)}`;

/** „17 Einträge, 9 ohne Verantwortliche“ (RP8) */
export const eintragszahl = (liste) => `${liste.length} ${liste.length === 1 ? 'Eintrag' : 'Einträge'}, ${liste.filter(ohneVerantwortliche).length} ohne Verantwortliche`;

/** Kampagnenleiste (RP8): { titel, text } der laufenden und der nächsten Kampagne. */
export const kampagneLaufend = (k) => ({
  titel: `Kampagne ${k.name}`,
  text: [` · bis ${tagMonatZahl(k.ende)}`, k.ziel && `Ziel ${k.ziel}`, k.ergebnis && `Ergebnis ${k.ergebnis}`].filter(Boolean).join(' · '),
});
export const kampagneNaechste = (k) => ({ titel: `Nächste Kampagne: ${k.name}`, text: ` · ${tagMonatZahl(k.start)}–${tagMonatZahl(k.ende)}` });

/** „zuletzt gezeigt 08.12.2026 (vor 27 Tagen)“ / „noch nie gezeigt“ (RP14) */
export function zuletztGezeigt(tier, heute) {
  if (!tier.zuletzt) return 'noch nie gezeigt';
  const n = tagesAbstand(tier.zuletzt, heute);
  const wann = n === 0 ? 'heute' : n === 1 ? 'vor 1 Tag' : n > 1 ? `vor ${n} Tagen` : '';
  return `zuletzt gezeigt ${datumZahl(tier.zuletzt)}${wann ? ` (${wann})` : ''}`;
}

/* ---------- Übersicht beim Einspielen (RP20, RP21, RP24) ---------- */

const FELDNAMEN = {
  datum: 'Datum', zeitIg: 'Uhrzeit Instagram', zeitFb: 'Uhrzeit Facebook', art: 'Art', inhalt: 'Inhalt', vorlagen: 'Vorlage', kampagne: 'Kampagne',
  tier: 'Tier', status: 'Status', verantwortlich: 'Verantwortlich', notiz: 'Notiz', name: 'Name', zuletzt: 'Zuletzt gezeigt', start: 'Start', ende: 'Ende',
  worum: 'Worum es geht', ablauf: 'Ablauf', ziel: 'Ziel', ergebnis: 'Ergebnis', text: 'Idee', von: 'Von', angelegt: 'Angelegt', bestaetigt: 'Noch aktuell?', erledigt: 'Erledigt',
};
const LISTENNAMEN = { kampagnen: 'Kampagne', tiere: 'Tier', ideen: 'Idee' };
const feldname = (feld) => FELDNAMEN[feld] || feld;

/** Titel eines Datensatzes: „Di 12.01. · Vermittlung: Tier der Woche“, „Tier: Luna“ … */
const satztitel = (sammlung, satz) => (sammlung === 'eintraege' ? `${datumKurz(satz.datum)} · ${satz.inhalt}` : `${LISTENNAMEN[sammlung]}: ${satz.name || satz.text || ''}`);

function wertText(feld, wert, tiername) {
  if (wert === undefined || wert === '' || (Array.isArray(wert) && !wert.length)) return '–';
  if (feld === 'tier') return tiername(wert) || '–';
  if (Array.isArray(wert)) return wert.join('; ');
  return /^\d{4}-\d{2}-\d{2}$/.test(wert) ? datumZahl(wert) : String(wert);
}

/**
 * Vergleich als anzeigbare Abschnitte: [{ art, titel, zeilen: [{ text, neben } | { text, hier, dort }] }] mit
 * hier/dort = { kopf, text, gilt }. tierHier(id): Name eines Tiers aus dem eigenen Stand.
 */
export function vergleichsabschnitte(v, tierHier = () => '') {
  const ausDatei = new Map([...v.neu, ...v.geaendert].filter((x) => x.sammlung === 'tiere').map((x) => [x.id, x.satz.name]));
  const tiername = (id) => ausDatei.get(id) || tierHier(id);
  const titel = (x) => satztitel(x.sammlung, x.satz);
  const nebenNeu = (x) => (x.sammlung === 'eintraege' ? [x.satz.art, x.satz.status, x.satz.verantwortlich].filter(Boolean).join(' · ') : x.satz.notiz || x.satz.von || '');
  const nebenGeaendert = (f) => `${feldname(f.feld)}: ${wertText(f.feld, f.hier, tiername)} → ${wertText(f.feld, f.dort, tiername)}`;
  const fassung = (x, wer, zeit, wert, gilt) => ({ kopf: `${wer} · ${zeitpunktKurz(zeit)}${gilt ? ' · gilt' : ''}`, text: `${feldname(x.feld)}: ${wertText(x.feld, wert, tiername)}`, gilt });
  return [
    { art: 'neu', titel: `Neu (${v.neu.length})`, zeilen: v.neu.map((x) => ({ text: titel(x), neben: nebenNeu(x) })) },
    { art: 'geaendert', titel: `Geändert (${v.geaendert.length})`, zeilen: v.geaendert.map((x) => ({ text: titel(x), neben: x.felder.map(nebenGeaendert).join(' · ') })) },
    { art: 'entfernt', titel: `Entfernt (${v.entfernt.length})`, zeilen: v.entfernt.map((x) => ({ text: titel(x), neben: '' })) },
    {
      art: 'beide', titel: `Bei beiden geändert (${v.beide.length}) – die neuere Änderung gilt`,
      zeilen: v.beide.map((x) => ({ text: titel(x), hier: fassung(x, 'Ihr Stand', x.zeitHier, x.hier, x.gilt === 'hier'), dort: fassung(x, v.von || 'Datei', x.zeitDort, x.dort, x.gilt === 'dort') })),
    },
  ].filter((a) => a.zeilen.length);
}

/** „von Jonas, Stand 03.01.2027, 21:14“ */
export const dateiherkunft = (v) => [v.von ? `von ${v.von}` : '', v.stand ? `Stand ${zeitpunktLang(v.stand)}` : ''].filter(Boolean).join(', ');
/** „Übernommen: 2 neu, 2 geändert, 1 entfernt.“ */
export const uebernommenText = (r) => `Übernommen: ${r.neu} neu, ${r.geaendert} geändert, ${r.entfernt} entfernt.`;
