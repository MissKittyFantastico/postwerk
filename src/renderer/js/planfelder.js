/**
 * Eingabefelder der Plan-Dialoge (Eintrag, Kampagne, Tier, Idee): lesen ihren Wert aus dem Datensatz und melden jede
 * Änderung an setzen(feld, wert, sofort). So arbeiten „bearbeiten“ (sichert selbst) und „hinzufügen“ (sammelt) gleich.
 */
import { el, feld } from './kern.js';
import { hoechstlaenge } from '../../gemeinsam/plandokument.js';
import { VORLAGENNAMEN, zieleFuer } from '../../gemeinsam/vorlagenverweise.js';

/** Auswahlliste: werte = Texte oder [Wert, Beschriftung]. */
export function auswahlliste(werte, wert, attr = {}) {
  const s = el('select', attr, werte.map((w) => { const [v, t] = Array.isArray(w) ? w : [w, w]; return el('option', { value: v, text: t }); }));
  s.value = wert;
  return s;
}

/** @param {string} sammlung  @param {object} satz  @param {(feld: string, wert: any, sofort: boolean) => any} setzen */
export function felderFuer(sammlung, satz, setzen) {
  const wert = (f) => satz[f] || '';
  const tippen = (e, f) => { e.addEventListener('input', () => setzen(f, e.value, false)); return e; };
  const waehlen = (e, f) => { e.addEventListener('change', () => setzen(f, e.value, true)); return e; };
  return {
    text: (f, name, hilfe) => feld(name, tippen(el('input', { type: 'text', value: wert(f), maxlength: hoechstlaenge(sammlung, f), 'data-feld': f }), f), hilfe),
    mehrzeilig: (f, name, hilfe) => feld(name, tippen(el('textarea', { rows: '3', maxlength: hoechstlaenge(sammlung, f), 'data-feld': f }, [wert(f)]), f), hilfe),
    datum: (f, name, hilfe) => feld(name, waehlen(el('input', { type: 'date', value: wert(f), 'data-feld': f }), f), hilfe),
    zeit: (f, name) => feld(name, waehlen(el('input', { type: 'time', value: wert(f), 'data-feld': f }), f)),
    auswahl: (f, name, werte, hilfe) => feld(name, waehlen(auswahlliste(werte, wert(f), { 'data-feld': f }), f), hilfe),
    vorlagen: (name, oeffnen) => vorlagenfeld(satz, setzen, name, oeffnen),
  };
}

/** Vorlagen eines Eintrags: jede mit Verweis auf ihre Kachel (oeffnen) und „×“, darunter eine Auswahl zum Ergänzen. */
function vorlagenfeld(satz, setzen, titel, oeffnen) {
  let namen = [...(satz.vorlagen || [])];
  const liste = el('div', { class: 'vorlagenliste' });
  const aendernAuf = (neu) => { namen = neu; setzen('vorlagen', namen, true); zeichnen(); };
  function zeichnen() {
    const dazu = auswahlliste([['', 'Vorlage hinzufügen …'], ...[...new Set(VORLAGENNAMEN)].filter((n) => !namen.includes(n)).sort((a, b) => a.localeCompare(b, 'de'))], '', { 'aria-label': 'Vorlage hinzufügen', 'data-feld': 'vorlagen' });
    dazu.addEventListener('change', () => { if (dazu.value) aendernAuf([...namen, dazu.value]); });
    liste.replaceChildren(...namen.map((n) => el('span', { class: 'filterchip' }, [
      oeffnen && zieleFuer(satz, n).length ? el('button', { class: 'planverweis', title: 'In den Vorlagen zeigen', text: n, onclick: () => oeffnen(n) }) : el('span', { text: n }),
      el('button', { class: 'filterchip-weg', text: '×', 'aria-label': `Vorlage ${n} entfernen`, onclick: () => aendernAuf(namen.filter((x) => x !== n)) }),
    ])), dazu);
  }
  zeichnen();
  return el('div', { class: 'feldgruppe', role: 'group', 'aria-label': titel }, [el('span', { class: 'name', text: titel }), liste]);
}
