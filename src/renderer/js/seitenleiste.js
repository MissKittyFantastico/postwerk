/**
 * Seitenleiste im Studio (Paket 2, 22.11.2026): alle Seiten des Beitrags als Miniaturen in der
 * gewählten Fassung (Format, Fotostil), je Seite ihr Stand (fehlende Fotos) und ihre Aktionen:
 * wählen, verdoppeln, löschen, nach vorn/hinten oder per Ziehen umsortieren.
 * Ersetzt die Knöpfe „Seite 1 / 2 / …“ der Formatschiene. Die Logik steht in satz.js.
 */
import { el, zustand, medienUrl, tastenText } from './kern.js';
import { aufbauen } from './darstellung.js';
import { brauchtFoto } from '../../gemeinsam/ebenen.js';
import * as satz from './satz.js';

const HOEHE = 56; // Höhe der Miniaturen in Bildschirmpixeln (Leiste ≈ 100 px – die Bühne soll groß bleiben)

/** Fehlende Fotos einer Seite (Fotogruppen ohne Foto). */
function fehlendeFotos(vorlage, inhalt) {
  const gruppen = new Set(vorlage.layers.filter((l) => brauchtFoto(l) && !l.versteckt).map((l) => l.gruppe || l.id));
  return [...gruppen].filter((g) => !(inhalt && inhalt.fotos && inhalt.fotos[g])).length;
}

/**
 * Miniaturen: Jede ist ein vollständiger Aufbau der Vorlage (mit Schriftvermessung). Deshalb
 * (gemessen 22.11.2026: Neuzeichnen der Bühne nach Widerrufen sonst teils > 400 ms verspätet)
 *  - je Fassung zwischengespeichert und nur neu aufgebaut, wenn sich Layout oder Inhalt geändert hat,
 *  - neue Aufbauten erst im Leerlauf des Browsers – die Bühne hat Vorrang.
 */
const miniaturen = new Map(); // Fassung (key) → { stand, knoten }
let leerlauf = null;
const anstehend = new Map(); // Fassung → () => void

function miniatur(key, v, inhalt) {
  const stand = JSON.stringify([v.width, v.height, v.layers, v.hintergrund, inhalt]);
  const skala = HOEHE / v.height;
  const vorhanden = miniaturen.get(key);
  if (vorhanden && vorhanden.stand === stand) return vorhanden.knoten;
  if (miniaturen.size > 200) miniaturen.clear(); // andere Entwürfe: alte Fassungen nicht ewig halten
  // bisherige Miniatur zeigen, bis die neue gebaut ist (sonst ein leerer Platzhalter gleicher Größe)
  const knoten = el('div', { class: 'seitenbild' + (vorhanden ? '' : ' leer'), style: `height:${HOEHE}px;width:${Math.round(v.width * skala)}px` }, vorhanden ? [...vorhanden.knoten.childNodes] : []);
  miniaturen.set(key, { stand, knoten });
  anstehend.set(key, () => {
    const eintrag = miniaturen.get(key);
    if (!eintrag || eintrag.knoten !== knoten) return; // inzwischen erneut geändert
    const innen = el('div', { style: `transform:scale(${skala});transform-origin:0 0;width:${v.width}px;height:${v.height}px` });
    aufbauen(innen, v, inhalt || {}, { medienUrl, platzhalter: true, beispielfotos: false });
    knoten.classList.remove('leer');
    knoten.replaceChildren(innen);
  });
  if (!leerlauf) {
    const los = () => {
      leerlauf = null;
      const auftraege = [...anstehend.values()];
      anstehend.clear();
      for (const a of auftraege) a();
    };
    leerlauf = window.requestIdleCallback ? requestIdleCallback(los, { timeout: 1500 }) : setTimeout(los, 200);
  }
  return knoten;
}

/**
 * Leiste zeichnen.
 * @param {HTMLElement} ziel
 * @param {{ waehlen: (seite: number) => void, geaendert: (meldung: string) => void }} aktionen
 *   waehlen: Seite anzeigen; geaendert: nach Verdoppeln/Löschen/Verschieben (Entwurf gesichert, neu zeichnen)
 */
export function seitenleisteZeichnen(ziel, aktionen) {
  const e = zustand.entwurf;
  ziel.hidden = !e;
  if (!e) return ziel.replaceChildren();
  const w = satz.wahl(e);
  const n = e.seitenfolge.length;
  const voll = n >= satz.SEITEN_MAX;

  const kacheln = e.seitenfolge.map((s, i) => {
    const pos = i + 1;
    const m = satz.finden(e, { ...w, seite: pos });
    const aktiv = pos === e.seite;
    const v = m ? satz.vorlageFuer(e, m) : null;
    const inhalt = m ? (m.key === satz.aktuellerSchluessel(e) ? e.inhalt : satz.inhaltFuer(e, m)) : null;
    const fehlen = v ? fehlendeFotos(v, inhalt) : 0;
    let bild = el('div', { class: 'seitenbild leer', style: `height:${HOEHE}px;width:${Math.round(HOEHE * 0.8)}px` });
    // Nur eine Seite: einzeilig ohne Miniatur (die Seite steht ja groß auf der Bühne)
    if (n === 1) bild = null;
    else if (v) bild = miniatur(m.key, v, inhalt);
    const knopf = (text, titel, aktion, aus) => el('button', { class: 'seitenaktion', text, title: titel, 'aria-label': titel, disabled: aus, onclick: (ev) => { ev.stopPropagation(); aktion(); } });
    const kachel = el('div', {
      class: 'seitenkachel' + (aktiv ? ' aktiv' : '') + (n === 1 ? ' einzeln' : ''), 'data-seite': String(pos), draggable: String(n > 1),
      'aria-current': aktiv ? 'page' : null,
    }, [
      el('button', { class: 'seitenwahl', title: `Seite ${pos} anzeigen${s.kopie ? ' (verdoppelte Seite)' : ''}`, 'aria-label': `Seite ${pos} anzeigen`, onclick: () => aktionen.waehlen(pos) }, [
        bild,
        el('span', { class: 'seitennummer', text: String(pos) }),
        // Stand als Schild auf der Miniatur (keine eigene Zeile – die Leiste bleibt niedrig)
        fehlen ? el('span', { class: 'seitenstand', title: `${fehlen} Foto${fehlen > 1 ? 's' : ''} fehlt${fehlen > 1 ? 'en' : ''}`, text: fehlen > 1 ? `${fehlen} Fotos fehlen` : 'Foto fehlt' }) : el('span', { class: 'seitenstand ok', title: 'Alle Fotos eingesetzt', text: '✓' }),
      ]),
      el('div', { class: 'seitenaktionen' }, [
        knopf('◀', `Seite ${pos} nach vorn`, () => { satz.seiteVerschieben(e, pos, pos - 1); aktionen.geaendert(`Seite ${pos} ist jetzt Seite ${pos - 1}.`); }, pos === 1),
        knopf('▶', `Seite ${pos} nach hinten`, () => { satz.seiteVerschieben(e, pos, pos + 1); aktionen.geaendert(`Seite ${pos} ist jetzt Seite ${pos + 1}.`); }, pos === n),
        knopf('⧉', voll ? `Höchstens ${satz.SEITEN_MAX} Seiten` : `Seite ${pos} verdoppeln`, () => { const neu = satz.seiteVerdoppeln(e, pos); aktionen.geaendert(`Seite ${pos} verdoppelt – die Kopie ist Seite ${neu} und hat eigene Inhalte.`); }, voll),
        knopf('✕', n < 2 ? 'Die einzige Seite lässt sich nicht löschen' : `Seite ${pos} löschen`, () => { satz.seiteLoeschen(e, pos); aktionen.geaendert(`Seite ${pos} gelöscht – ${tastenText('Strg + Z')} holt sie zurück.`); }, n < 2),
      ]),
    ]);
    // Umsortieren per Ziehen
    kachel.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/x-postwerk-seite', String(pos)); ev.dataTransfer.effectAllowed = 'move'; });
    kachel.addEventListener('dragover', (ev) => { if ([...ev.dataTransfer.types].includes('text/x-postwerk-seite')) { ev.preventDefault(); kachel.classList.add('ziel'); } });
    kachel.addEventListener('dragleave', () => kachel.classList.remove('ziel'));
    kachel.addEventListener('drop', (ev) => {
      ev.preventDefault();
      kachel.classList.remove('ziel');
      const von = Number(ev.dataTransfer.getData('text/x-postwerk-seite'));
      if (von && satz.seiteVerschieben(e, von, pos)) aktionen.geaendert(`Seite ${von} ist jetzt Seite ${pos}.`);
    });
    return kachel;
  });

  ziel.replaceChildren(
    el('div', { class: 'seitenkopf' }, [
      el('span', { class: 'mikro', text: 'Seiten' }),
      el('small', { text: n === 1 ? '1 Seite' : `${n} Seiten${voll ? ' (höchstens)' : ''}` }),
    ]),
    el('div', { class: 'seitenreihe' }, kacheln),
  );
}
