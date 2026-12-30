/**
 * Redaktionsplan im Fenster (Postwerk 2.1.0): zuletzt gelesener Stand, Änderungen und verzögertes Sichern. Gerechnet und
 * gespeichert wird im gemeinsamen Plandienst (src/gemeinsam/plandienst.js); jeder Aufruf liefert den neuen Stand.
 */
import { pw, pruefe, meldung, el } from './kern.js';

let stand = null;
/** Zuletzt gelesener Stand: { name, jahre, tage, notiz, vorher, eintraege, kampagnen, tiere, ideen }. */
export const planstand = () => stand;
export const eintragMit = (id) => stand.eintraege.find((e) => e.id === id) || null;
export const tiername = (id) => { const t = stand && stand.tiere.find((x) => x.id === id); return t ? t.name : ''; };

async function mitStand(aufruf, titel = 'Die Änderung konnte nicht gespeichert werden') {
  const d = pruefe(await aufruf, titel);
  if (d) stand = d;
  return d;
}

export const planLaden = () => mitStand(pw.plan.lesen(), 'Der Redaktionsplan konnte nicht geladen werden');
export const aendern = (sammlung, id, felder) => mitStand(pw.plan.aendern(sammlung, id, felder));
export const anlegen = (sammlung, felder) => mitStand(pw.plan.anlegen(sammlung, felder));
export const zurueckholen = (sammlung, id) => mitStand(pw.plan.zurueckholen(sammlung, id));
export const jahrAnlegen = (jahr) => mitStand(pw.plan.jahrAnlegen(jahr));
export const tagesnotiz = (datum, text) => mitStand(pw.plan.tagesnotiz(datum, text));
export const freieNotiz = (text) => mitStand(pw.plan.freieNotiz(text));
export const uebernehmen = (auftrag) => mitStand(pw.plan.uebernehmen(auftrag));
export const zuruecknehmen = () => mitStand(pw.plan.zuruecknehmen());
export const entwurfVerknuepfen = (eintragId, entwurfId) => mitStand(pw.plan.entwurfVerknuepfen(eintragId, entwurfId));
export const beitraegeVerknuepfen = (eintragId, ids) => mitStand(pw.plan.beitraegeVerknuepfen(eintragId, ids));

/** Meldung mit „Rückgängig“; rueckgaengig stellt den alten Stand her, neu zeichnet die Ansicht. */
export function meldungRueckgaengig(titel, rueckgaengig, neu) {
  const m = meldung(titel, '', 'warn', 9000);
  m.append(el('button', { class: 'knopf klein', text: 'Rückgängig', onclick: async () => { m.remove(); if (await rueckgaengig()) neu(); } }));
}

export async function entfernen(sammlung, id, titel, neu) {
  if (!(await mitStand(pw.plan.entfernen(sammlung, id)))) return;
  neu();
  meldungRueckgaengig(titel, () => zurueckholen(sammlung, id), neu);
}

/* ---------- Verzögertes Sichern beim Tippen ---------- */

const VERZOEGERUNG = 600;
const offen = new Map(); // Schlüssel → { sichern, zeitgeber }

export function spaeterSichern(schluessel, sichern) {
  const alt = offen.get(schluessel);
  if (alt) clearTimeout(alt.zeitgeber);
  offen.set(schluessel, { sichern, zeitgeber: setTimeout(() => einesSichern(schluessel), VERZOEGERUNG) });
}

async function einesSichern(schluessel) {
  const o = offen.get(schluessel);
  if (!o) return true;
  clearTimeout(o.zeitgeber);
  offen.delete(schluessel);
  const gelungen = Boolean(await o.sichern());
  // Fehlgeschlagen: für den nächsten Versuch merken, außer es wurde inzwischen weitergetippt
  if (!gelungen && !offen.has(schluessel)) offen.set(schluessel, o);
  return gelungen;
}

/** Alles Ausstehende sofort sichern; false, wenn etwas nicht gespeichert werden konnte. */
export async function allesSichern() {
  return (await Promise.all([...offen.keys()].map(einesSichern))).every(Boolean);
}

/** Setzer für die Eingaben eines Datensatzes: Tippen sichert verzögert, eine Auswahl sofort. */
export const setzerFuer = (sammlung, id) => (feld, wert, sofort) => {
  const sichern = () => aendern(sammlung, id, { [feld]: wert });
  if (sofort) return sichern();
  spaeterSichern([sammlung, id, feld].join('/'), sichern);
  return Promise.resolve(true);
};
