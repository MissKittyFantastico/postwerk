/**
 * Filter-Bausteine (Paket 2, 22.11.2026) – gemeinsam für Vorlagen, Entwürfe und Planer:
 * Schalterreihe (Format, Fotostil, Variante …) und Leiste der aktiven Filter.
 * Jeder wirksame Filter erscheint als Schild „Art: Wert ×“; „Alle Filter zurücksetzen“ hebt alle
 * auf. So wirkt kein Filter unsichtbar (vorher: Anlass, Variante, Kachel im Archiv).
 */
import { el } from './kern.js';

/**
 * Schalterreihe mit Anzahl je Schalter; leere Auswahl = alle.
 * @param {string} titel
 * @param {Array<[string, string, number]>} eintraege  [Wert, Beschriftung, Anzahl bei Auswahl]
 * @param {Set<string>} gewaehlt  wird beim Klicken verändert
 * @param {() => void} neu  danach neu zeichnen
 */
export function schalterReihe(titel, eintraege, gewaehlt, neu) {
  return el('div', { class: 'schalterreihe', role: 'group', 'aria-label': titel }, [
    el('span', { class: 'mikro', text: titel }),
    el('button', { class: 'schalter-chip', 'aria-pressed': String(!gewaehlt.size), text: 'Alle', onclick: () => { gewaehlt.clear(); neu(); } }),
    ...eintraege.map(([wert, text, anzahl]) => el('button', {
      class: 'schalter-chip', 'aria-pressed': String(gewaehlt.has(wert)), disabled: !anzahl && !gewaehlt.has(wert),
      onclick: () => { if (gewaehlt.has(wert)) gewaehlt.delete(wert); else gewaehlt.add(wert); neu(); },
    }, [text, el('small', { text: String(anzahl) })])),
  ]);
}

/**
 * @param {HTMLElement} ziel  Behälter der Leiste (wird ersetzt; ohne Filter verborgen)
 * @param {Array<{ art: string, wert: string, entfernen: () => void }>} filter
 * @param {() => void} alleZuruecksetzen
 */
export function aktiveFilterZeichnen(ziel, filter, alleZuruecksetzen) {
  ziel.hidden = !filter.length;
  // replaceChildren gäbe null als Text „null“ aus – leere Einträge vorher entfernen
  ziel.replaceChildren(...[
    el('span', { class: 'mikro', text: 'Aktive Filter' }),
    ...filter.map((f) => el('span', { class: 'filterchip' }, [
      el('span', { text: `${f.art}: ${f.wert}` }),
      el('button', { class: 'filterchip-weg', text: '×', title: `Filter „${f.art}“ aufheben`, 'aria-label': `Filter ${f.art}: ${f.wert} aufheben`, onclick: f.entfernen }),
    ])),
    filter.length > 1 ? el('button', { class: 'knopf klein still', text: 'Alle Filter zurücksetzen', onclick: alleZuruecksetzen }) : null,
  ].filter(Boolean));
}
