/**
 * Felder zum Ausfüllen – gemeinsam für das Studio am Rechner („Inhalte“) und die Handy-Fassung
 * („Texte“, „Fotos“): welche Text- und Fotofelder eine Seite hat und in welcher Reihenfolge, Hilfe der
 * Angaben (Name, Telefonnummer, Stand) und der Warnhinweis an Rechtstexten.
 */
import { zustand, meldung, istHandy } from './kern.js';
import { istFotofeld } from '../../gemeinsam/ebenen.js';
import { FELDER, folgtFeldern, wiederholungVon, hatFeld } from '../../gemeinsam/felder.js';

/** Felder in Lesereihenfolge des Bildes: von oben nach unten, dann von links nach rechts. */
const lesefolge = (a, b) => (Math.abs(a.box.y - b.box.y) > 12 ? a.box.y - b.box.y : a.box.x - b.box.x);

/** Ausfüllbare Textfelder; wiederholte Ebenen (acht Abreißstreifen) sind ein Feld – das erste steht für alle. */
export function textfelderVon(v) {
  const gesehen = new Set();
  return v.layers.filter((l) => l.type === 'text' && l.editable !== false && !l.versteckt).sort(lesefolge).filter((l) => {
    const k = wiederholungVon(l);
    if (!k) return true;
    if (gesehen.has(k)) return false;
    gesehen.add(k);
    return true;
  });
}

/** Fotogruppen: je Gruppe die erste Bildebene ({ gruppe, ebene }). */
export function fotogruppenVon(v) {
  const gruppen = [];
  for (const l of v.layers) {
    if (!istFotofeld(l) || l.versteckt) continue;
    const g = l.gruppe || l.id;
    if (!gruppen.some((x) => x.gruppe === g)) gruppen.push({ gruppe: g, ebene: l });
  }
  return gruppen;
}

/** Wie oft ein wiederholtes Textfeld vorkommt (Abreißstreifen), sonst 1. */
export function anzahlStellen(v, l) {
  const k = wiederholungVon(l);
  return k ? v.layers.filter((x) => wiederholungVon(x) === k && !x.versteckt).length : 1;
}

/** Hilfe unter einer Angabe (Name, Telefonnummer, Stand): wo sie steht, was ohne Eingabe passiert. */
export function angabenHilfe(e, id) {
  const f = FELDER[id];
  const stellen = e.vorlage.layers.filter((l) => l.type === 'text' && !l.versteckt && hatFeld(l, id));
  // Wiederholte Stellen (acht Streifen) zählen einmal
  const eigene = new Set(stellen.filter((l) => !folgtFeldern(l, e.inhalt)).map((l) => wiederholungVon(l) || l.id)).size;
  // Plakate: Stellen, die ohne Eingabe im Ausdruck entfallen (gemeinsam/felder.js)
  const entfallen = stellen.some((l) => l.entfaelltOhne === id) ? ` Leer lassen: Die Zeile entfällt im Ausdruck (${istHandy ? 'in der Vorschau' : 'im Studio'} blass).` : '';
  return f.hilfe + entfallen + (eigene ? ` ${eigene} ${eigene === 1 ? 'Stelle hat' : 'Stellen haben'} einen eigenen Text und ${eigene === 1 ? 'bleibt' : 'bleiben'} so.` : '');
}

/**
 * Rechtstexte der Flyer (SEPA-Lastschriftmandat, Datenschutz, Vereinssatzung – im Wortlaut des Vereins): änderbar
 * mit Warnhinweis (Entscheidung der Nutzerin 24.11.2026). Hinweis am Feld; beim ersten Ändern je Abschnitt eine Meldung.
 */
export const rechtstextHinweis = (l) => `Rechtstext (${l.rechtstext}) im Wortlaut des Vereins – bitte nicht umformulieren.`;
const rechtstextGewarnt = new Set();
export function rechtstextWarnen(l) {
  if (!l.rechtstext) return;
  const k = zustand.entwurf.id + '|' + l.rechtstext;
  if (rechtstextGewarnt.has(k)) return;
  rechtstextGewarnt.add(k);
  meldung('Rechtstext wird geändert', rechtstextHinweis(l) + ' Änderungen bitte mit dem Vorstand abstimmen.', 'warn', 8000);
}
