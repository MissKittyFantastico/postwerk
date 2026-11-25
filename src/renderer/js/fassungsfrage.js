/**
 * Fassungsfrage (Paket 3, Entscheidung der Nutzerin 22.11.2026: „Jedes Mal fragen“, als Leiste):
 * Nach einer Änderung der Gestaltung, nach Einfügen oder Löschen erscheint unter der Bühne
 *
 *   „Titel“ geändert. Auch in den anderen 5 Fassungen dieser Seite?  [In allen übernehmen] [Nur hier]
 *
 * Die Leiste blockiert nichts und sammelt alle Änderungen an derselben Ebene, bis geantwortet wird.
 * Wird ohne Antwort weitergearbeitet (andere Ebene, andere Fassung oder Seite, Widerrufen),
 * gilt „Nur hier“. Die Übertragung selbst steht in satz.js.
 */
import { $, el, zustand, meldung, tief } from './kern.js';
import { FORMATE } from '../../gemeinsam/formate.js';
import * as satz from './satz.js';
import * as entwurf from './entwurf.js';

/** Offene Frage: { art: 'stil' | 'einfuegen' | 'loeschen', id, name, vorher?, ebenen? } */
let offen = null;
let nachAntwort = () => {};

/** Rückruf nach „In allen übernehmen“ (Studio zeichnet neu). */
export function beiUebernahme(fn) {
  nachAntwort = fn;
}

const fassungsname = (m) => `${FORMATE[m.formatKey] ? FORMATE[m.formatKey].kurz : m.formatKey}${m.fotostil ? ' · ' + m.fotostil : ''}`;

/**
 * Vor einer Änderung der Gestaltung aufrufen (den Stand vorher braucht die Übertragung).
 * Eine offene Frage zu derselben Ebene bleibt stehen und sammelt weiter.
 */
export function vorStilAenderung(l) {
  if (!satz.andereFassungen(zustand.entwurf).length) return verwerfen();
  if (offen && offen.id === l.id && (offen.art === 'stil' || offen.art === 'einfuegen')) return;
  offen = { art: 'stil', id: l.id, name: l.name || l.id, vorher: tief(l) };
}

/** Nach dem Einfügen einer Ebene – oder mehrerer auf einmal (Druckbaustein, in Stapelfolge). */
export function nachEinfuegen(l, name = null) {
  if (!satz.andereFassungen(zustand.entwurf).length) return verwerfen();
  const liste = Array.isArray(l) ? l : [l];
  offen = { art: 'einfuegen', id: liste[0].id, ids: liste.map((x) => x.id), name: name || liste[0].name || liste[0].id };
  zeichnen();
}

/** Vor dem Löschen von Ebenen (die Ebenen selbst werden festgehalten). */
export function vorLoeschen(ebenen) {
  if (!satz.andereFassungen(zustand.entwurf).length || !ebenen.length) return verwerfen();
  // Gerade eingefügt und gleich wieder gelöscht: nichts zu fragen
  if (offen && offen.art === 'einfuegen' && ebenen.some((l) => l.id === offen.id)) return verwerfen();
  offen = { art: 'loeschen', id: ebenen[0].id, name: ebenen.length > 1 ? `${ebenen.length} Ebenen` : ebenen[0].name || ebenen[0].id, ebenen: tief(ebenen) };
  zeichnen();
}

/** Ohne Antwort weitergearbeitet: „Nur hier“. */
export function verwerfen() {
  if (!offen) return;
  offen = null;
  zeichnen();
}

/** Andere Ebene gewählt: Frage zu einer anderen Ebene verwerfen. */
export function auswahlGewechselt(ids) {
  if (offen && offen.art !== 'loeschen' && !ids.includes(offen.id)) verwerfen();
}

function uebernehmen() {
  const e = zustand.entwurf;
  const f = offen;
  offen = null;
  if (!e || !f) return zeichnen();
  let n = 0;
  if (f.art === 'loeschen') n = satz.loeschenInAlle(e, f.ebenen);
  else {
    if (f.art === 'einfuegen') {
      for (const id of f.ids || [f.id]) {
        const l = e.vorlage.layers.find((x) => x.id === id);
        if (l) n = Math.max(n, satz.einfuegenInAlle(e, l));
      }
    } else {
      const l = e.vorlage.layers.find((x) => x.id === f.id);
      if (l) n = satz.gestaltungInAlle(e, f.vorher, l);
    }
  }
  zeichnen();
  if (n) {
    entwurf.geaendert({ layout: true });
    meldung('In allen Fassungen', `${f.name}: in ${n} ${n === 1 ? 'weiterer Fassung' : 'weiteren Fassungen'} übernommen.`, 'gut', 3500);
  } else meldung('Nichts zu übernehmen', 'In den anderen Fassungen gibt es diese Ebene nicht.', 'warn', 3500);
  nachAntwort();
}

/** Leiste zeichnen (bei Stiländerungen nach jeder Änderung, damit sie sichtbar wird). */
export function zeichnen() {
  const leiste = $('#fassungsfrage');
  if (!leiste) return;
  const e = zustand.entwurf;
  if (!offen || !e || zustand.schritt === 'veroeffentlichen') {
    leiste.hidden = true;
    return leiste.replaceChildren();
  }
  const andere = satz.andereFassungen(e);
  const wort = { stil: 'geändert', einfuegen: 'eingefügt', loeschen: 'gelöscht' }[offen.art];
  const frage = { stil: 'Auch in den anderen', einfuegen: 'Auch in die anderen', loeschen: 'Auch in den anderen' }[offen.art];
  const tun = { stil: 'übernehmen', einfuegen: 'einfügen', loeschen: 'löschen' }[offen.art];
  leiste.hidden = false;
  leiste.replaceChildren(
    el('span', { class: 'frage', title: andere.map(fassungsname).join(' · ') }, [
      el('b', { text: `„${offen.name}“ ${wort}.` }),
      ` ${frage} ${andere.length} ${andere.length === 1 ? 'Fassung' : 'Fassungen'} dieser Seite?`,
    ]),
    el('button', { class: 'knopf klein haupt', text: `In allen ${tun}`, onclick: uebernehmen }),
    el('button', { class: 'knopf klein still', text: 'Nur hier', onclick: verwerfen }),
  );
}
