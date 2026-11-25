/**
 * Eigenschaften (Paket 3, 22.11.2026): rechte Spalte des Studios. Ein Modus für alles
 * (Entscheidung der Nutzerin): Wer ein Element anklickt, sieht hier seine Gestaltung und Lage.
 *
 *  - Texte frei gestalten: Schrift aus Designset und mitgelieferter Auswahl (nur echte Schnitte,
 *    schriftkatalog.js), Stärke, kursiv, Größe, volle Farbauswahl.
 *  - Abweichung vom Designset (Schrift, Farbe): nur ein Hinweis mit „Auf Standard“
 *    (gemeinsam/gestaltung.js). Echte Fehler meldet weiter die Markenprüfung.
 *  - Jede Änderung der Gestaltung meldet sich bei der Fassungsfrage (fassungsfrage.js), die Lage nicht.
 *  - Symbole: frei einfärben (Linie, Füllung) oder austauschen.
 */
import { el, zustand, tief, neueId, tastenText, istHandy } from './kern.js';
import { istMarkenfarbe } from '../../gemeinsam/markenset.js';
import { istGrafik } from '../../gemeinsam/ebenen.js';
import { sparteVon } from '../../gemeinsam/formate.js';
import { abweichungen, standardMerken, vomStandardGeaendert, aufStandard } from '../../gemeinsam/gestaltung.js';
import { gruppen, schriftVon, alleGewichte, hatSchnitt, hatKursiv, naechsterSchnitt, staerkeName } from '../../gemeinsam/schriftkatalog.js';
import { symbolFarben, vorlagenDrehung } from '../../gemeinsam/symbolfarben.js';
import { waechstMit } from './darstellung.js';
import { einheiten, ausrichten, verteilen } from './anordnen.js';
import * as fassungsfrage from './fassungsfrage.js';

/**
 * Verbindung zum Studio:
 *  geaendert({ neu }) – Entwurf geändert (Layout), Bühne und Listen neu; neu: auch diese Spalte neu zeichnen
 *  duplizieren(l), loeschen(ids), stapeln(l, richtung), gruppieren(liste), gruppeLoesen(liste),
 *  symbolFaerben(l, farben), symbolTauschen(l), baukasten()
 */
let studio = null;
export function eigenschaftenEinrichten(verbindung) {
  studio = verbindung;
}

const ARTEN = { text: 'Text', image: 'Foto', shape: 'Fläche' };
export const artVon = (l) => (l.symbol ? 'Symbol' : istGrafik(l) ? 'Grafik' : ARTEN[l.type] || l.type);

/**
 * Spalte zeichnen.
 * @param {HTMLElement} ziel
 * @param {object[]} auswahl  gewählte Ebenen (leer: Seite)
 */
export function eigenschaftenZeichnen(ziel, auswahl) {
  const scroll = ziel.scrollTop;
  ziel.replaceChildren();
  const e = zustand.entwurf;
  if (!e) return;
  if (auswahl.length > 1) ziel.append(mehrfach(auswahl));
  else if (auswahl.length === 1) ziel.append(...einzeln(auswahl[0]));
  else ziel.append(...seite(e.vorlage));
  ziel.scrollTop = scroll;
}

/* ------------------------------------------------------------------ */
/* Änderungen                                                          */
/* ------------------------------------------------------------------ */

/** Gestaltung ändern: Standard merken, Fassungsfrage vormerken, ändern, melden. */
function gestalten(l, aendern, neu = false) {
  fassungsfrage.vorStilAenderung(l);
  standardMerken(l);
  aendern();
  studio.geaendert({ neu });
  fassungsfrage.zeichnen();
}

/** Lage ändern (gilt nur in dieser Fassung). */
function lage(aendern, neu = false) {
  aendern();
  studio.geaendert({ neu });
}

/* ------------------------------------------------------------------ */
/* Seite (nichts gewählt)                                              */
/* ------------------------------------------------------------------ */

function seite(v) {
  return [
    abschnitt('Seite', [
      regler('Hintergrund', farbwahl(v.hintergrund, (w) => lage(() => { v.hintergrund = w; }, true))),
    ]),
    el('div', { class: 'hinweiskasten' }, [el('span', { text: istHandy
      ? 'Ein Element auf der Vorschau antippen, um es zu gestalten; ziehen verschiebt es, der runde Griff ändert die Größe.'
      : 'Ein Element auf der Bühne oder in der Liste links anklicken, um es zu gestalten. Doppelklick auf einen Text schreibt direkt auf der Bühne, Doppelklick auf ein Foto verschiebt den Ausschnitt. Umschalt + Klick wählt mehrere Elemente.' })]),
  ];
}

/* ------------------------------------------------------------------ */
/* Eine Ebene                                                          */
/* ------------------------------------------------------------------ */

function einzeln(l) {
  const teile = [
    el('div', { class: 'eigenschaften-kopf' }, [
      el('span', { class: 'art', text: artVon(l) }),
      el('b', { class: 'name', text: l.name || l.id }),
      el('button', { class: 'knopf klein still', text: 'Duplizieren', title: 'Element verdoppeln', onclick: () => studio.duplizieren(l) }),
      el('button', { class: 'knopf klein warn', text: 'Löschen', title: 'Element löschen (Entf)', onclick: () => studio.loeschen([l.id]) }),
    ]),
    standardHinweis(l),
  ];
  if (l.type === 'text') teile.push(...textGestaltung(l));
  else if (l.type === 'image' && l.symbol) teile.push(symbolGestaltung(l));
  else if (l.type === 'image' && istGrafik(l)) teile.push(grafikHinweis(l));
  else if (l.type === 'image') teile.push(fotoGestaltung(l));
  else if (l.type === 'shape') teile.push(flaechenGestaltung(l));
  teile.push(lageAbschnitt(l), verhaltenAbschnitt(l));
  return teile.filter(Boolean);
}

/** Hinweis bei Abweichung vom Designset; „Auf Standard“, sobald die Gestaltung geändert wurde. */
function standardHinweis(l) {
  const ab = zustand.markenset ? abweichungen(l, zustand.markenset) : [];
  const geaendert = vomStandardGeaendert(l);
  if (!ab.length && !geaendert) return null;
  const zurueck = geaendert
    ? el('button', { class: 'knopf klein', text: 'Auf Standard zurücksetzen', title: 'Schrift und Farben wie in der Vorlage', onclick: () => gestalten(l, () => aufStandard(l), true) })
    : null;
  return el('div', { class: 'hinweiskasten standardhinweis' + (ab.length ? ' abweichung' : '') }, [
    ab.length
      ? el('div', {}, [el('b', { text: 'Weicht vom Designset ab' }), el('ul', { class: 'befunde' }, ab.map((x) => el('li', { text: x.text })))])
      : el('span', { text: 'Gestaltung gegenüber der Vorlage geändert.' }),
    zurueck,
  ]);
}

/* --- Text --------------------------------------------------------------- */

function textGestaltung(l) {
  const f = (l.font = l.font || {});
  const lay = (l.layout = l.layout || { lines: 1, nowrap: false, verticalAlign: 'center', padding: { t: 0, r: 0, b: 0, l: 0 } });
  const s = schriftVon(f.family);
  return [
    abschnitt('Schrift', [
      schriftwahl(l),
      el('div', { class: 'zeile' }, [
        regler('Größe px', zahl(f.size || 34, (w) => gestalten(l, () => { f.size = Math.max(6, w); }), 6, 400)),
        regler('Laufweite px', zahl(f.letterSpacing || 0, (w) => gestalten(l, () => { f.letterSpacing = w; }), -20, 40, 0.1)),
      ]),
      el('div', { class: 'zeile' }, [
        regler('Zeilenhöhe', auswahl(f.lineHeight === 'normal' || f.lineHeight == null ? 'normal' : 'px', [['normal', 'Normal (Schrift)'], ['px', 'Fester Wert']], (w) => gestalten(l, () => { f.lineHeight = w === 'normal' ? 'normal' : Math.round((f.size || 34) * 1.2); }, true))),
        typeof f.lineHeight === 'number' ? regler('Zeilenhöhe px', zahl(f.lineHeight, (w) => gestalten(l, () => { f.lineHeight = Math.max(1, w); }), 1, 600, 0.1)) : el('span'),
      ]),
      el('div', { class: 'zeile' }, [
        regler('Ausrichtung', auswahl(l.align === 'right' ? 'right' : l.align === 'center' ? 'center' : 'start', [['start', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']], (w) => gestalten(l, () => { l.align = w; }))),
        regler('Schreibweise', auswahl(f.transform === 'uppercase' ? 'uppercase' : 'none', [['none', 'Wie eingegeben'], ['uppercase', 'GROSSBUCHSTABEN']], (w) => gestalten(l, () => { f.transform = w; }))),
      ]),
      s && s.versalien ? el('small', { class: 'hilfe', text: `${s.family} hat nur Großbuchstaben.` }) : null,
    ]),
    abschnitt('Farben', [
      regler('Textfarbe', farbwahl(l.color, (w) => gestalten(l, () => { l.color = w; }, true))),
      regler('Schild (Hintergrund)', farbwahl(l.background, (w) => gestalten(l, () => { if (w) l.background = w; else delete l.background; }, true), true)),
      l.background ? umrandung(l) : null,
      l.background ? el('div', { class: 'zeile' }, [
        regler('Ecken abrunden px', zahl(l.borderRadius || 0, (w) => gestalten(l, () => { l.borderRadius = Math.max(0, w) || undefined; }), 0, 400)),
        regler('Innenabstand px', textfeld(['t', 'r', 'b', 'l'].map((k) => (lay.padding || {})[k] || 0).join(' '), (w) => gestalten(l, () => {
          const z = w.trim().split(/\s+/).map((x) => parseFloat(x) || 0);
          const [t, r = t, u = t, li = r] = z;
          lay.padding = { t, r, b: u, l: li };
        })), 'Oben rechts unten links'),
      ]) : null,
    ]),
  ];
}

/**
 * Schriftauswahl: Designset und mitgelieferte Schriften in Gruppen; Stärken und Kursive nur, wenn
 * es den Schnitt gibt – sonst ausgegraut mit Hinweis.
 */
function schriftwahl(l) {
  const f = l.font;
  const bekannt = Boolean(schriftVon(f.family));
  const famWahl = el('select', { 'aria-label': 'Schrift' }, [
    ...gruppen().map(([gruppe, liste]) => el('optgroup', { label: gruppe === 'Designset' ? 'Designset' : `Weitere: ${gruppe}` }, liste.map((s) => el('option', { value: s.family, text: s.family })))),
    bekannt ? null : el('option', { value: f.family, text: f.family + ' (aus der Vorlage)' }),
  ]);
  famWahl.value = f.family;
  famWahl.addEventListener('change', () => gestalten(l, () => {
    f.family = famWahl.value;
    Object.assign(f, naechsterSchnitt(f.family, f.weight, f.style));
  }, true));

  const kursiv = f.style === 'italic';
  const gewichte = [...new Set([...alleGewichte(f.family), Number(f.weight) || 400])].sort((a, b) => a - b);
  const gewWahl = el('select', { 'aria-label': 'Stärke' }, gewichte.map((w) => {
    const da = hatSchnitt(f.family, w, f.style);
    return el('option', { value: String(w), text: staerkeName(w) + (da ? '' : kursiv ? ' (nicht kursiv)' : ' (nur kursiv)'), disabled: !da });
  }));
  gewWahl.value = String(Number(f.weight) || 400);
  gewWahl.addEventListener('change', () => gestalten(l, () => { f.weight = Number(gewWahl.value); }, true));

  const kursivDa = hatSchnitt(f.family, f.weight, 'italic');
  const aufrechtDa = hatSchnitt(f.family, f.weight, 'normal');
  const box = el('input', { type: 'checkbox', 'aria-label': 'Kursiv', disabled: kursiv ? !aufrechtDa : !kursivDa });
  box.checked = kursiv;
  box.addEventListener('change', () => gestalten(l, () => { f.style = box.checked ? 'italic' : 'normal'; }, true));
  const grund = !bekannt ? null
    : !hatKursiv(f.family) ? `${f.family} hat keine Kursive.`
      : !kursiv && !kursivDa ? `Keine Kursive in der Stärke ${f.weight}.`
        : kursiv && !aufrechtDa ? `In der Stärke ${f.weight} gibt es nur die Kursive.` : null;
  return el('div', {}, [
    el('div', { class: 'zeile' }, [regler('Schrift', famWahl), regler('Stärke', gewWahl)]),
    el('label', { class: 'schalter' + (box.disabled ? ' aus' : '') }, [box, el('span', { class: 'txt' }, ['Kursiv', grund ? el('small', { text: grund }) : null])]),
  ]);
}

/* --- Symbol, Grafik, Foto, Fläche ------------------------------------- */

function symbolGestaltung(l) {
  const bk = studio.baukastenDaten ? studio.baukastenDaten() : null;
  const farben = bk ? symbolFarben(l, bk) : null;
  const felder = [];
  if (farben) {
    // Vorlagengrafik ohne bekannte Drehung (12 Katzen-Duo-Vorlagen, Pfoten): nach dem Einfärben steht das Symbol gerade
    if (!l.symbolQuelle && !l.symbolVariante && vorlagenDrehung(l, bk) === null) felder.push(el('small', { class: 'hilfe', text: 'Die Zeichnung dieser Grafik ist leicht gedreht, um wie viel, ist nicht bekannt. Nach dem Einfärben steht sie gerade – bei Bedarf unter „Lage und Größe“ drehen.' }));
    felder.push(regler('Linie', farbwahl(farben.linie, (w) => w && studio.symbolFaerben(l, { ...farben, linie: w }))));
    if (farben.fuellung) felder.push(regler('Füllung', farbwahl(farben.fuellung, (w) => w && studio.symbolFaerben(l, { ...farben, fuellung: w }))));
  } else {
    felder.push(el('small', { class: 'hilfe', text: 'Für dieses Symbol liegt keine Vorlage zum Einfärben vor (nur als Bild geliefert).' }));
  }
  felder.push(el('div', { class: 'reihe knopfreihe' }, [el('button', { class: 'knopf klein', text: 'Anderes Symbol …', onclick: () => studio.symbolTauschen(l) })]));
  return abschnitt(`Symbol ${l.symbol}`, felder);
}

function grafikHinweis(l) {
  return el('div', { class: 'hinweiskasten' + (l.medium ? '' : ' fehler') }, [el('span', { text: !l.medium ? `Die Grafikdatei fehlte beim Einlesen (${l.grafikFehlt}). Vorlage mit der Datei neu einlesen.` : 'Feste Grafik der Vorlage (Logo oder Badge).' })]);
}

function fotoGestaltung(l) {
  return abschnitt('Foto', [
    regler('Einpassung', auswahl(l.fit || 'cover', [['cover', 'Fläche füllen'], ['contain', 'Vollständig einpassen']], (w) => gestalten(l, () => { l.fit = w; }))),
    regler('Ecken abrunden px', zahl(l.borderRadius || 0, (w) => gestalten(l, () => { l.borderRadius = Math.max(0, w) || undefined; }), 0, 400)),
    regler('Filter (CSS)', textfeld(l.filter || '', (w) => gestalten(l, () => { l.filter = w.trim() || undefined; })), 'Etwa blur(30px) saturate(1.25) brightness(.82) für den unscharfen Hintergrund.'),
    el('small', { class: 'hilfe', text: istHandy ? 'Foto einsetzen und Ausschnitt wählen: unter „Fotos“.' : 'Foto einsetzen: links unter „Inhalte“. Ausschnitt: Doppelklick auf das Foto, dann ziehen und mit dem Mausrad vergrößern.' }),
  ]);
}

function flaechenGestaltung(l) {
  return abschnitt('Fläche', [
    regler('Füllung', farbwahl(l.fill, (w) => gestalten(l, () => { if (w) l.fill = w; else delete l.fill; }, true), true)),
    regler('Verlauf (CSS)', textfeld(l.gradient || '', (w) => gestalten(l, () => { l.gradient = w.trim() || undefined; }, true)), 'Etwa linear-gradient(180deg, rgba(21,32,91,0) 0%, rgba(21,32,91,.96) 100%).'),
    regler('Ecken abrunden px', zahl(l.borderRadius || 0, (w) => gestalten(l, () => { l.borderRadius = Math.max(0, w) || undefined; }), 0, 400)),
    schalter('Als Ellipse', l.form === 'ellipse', (w) => gestalten(l, () => { l.form = w ? 'ellipse' : undefined; })),
    regler('Schatten (CSS)', textfeld(l.boxShadow || '', (w) => gestalten(l, () => { l.boxShadow = w.trim() || undefined; }))),
    umrandung(l),
  ]);
}

function umrandung(l) {
  const felder = [schalter('Umrandung', Boolean(l.border), (w) => gestalten(l, () => { l.border = w ? { width: 3, style: 'solid', color: '#FBF3E8' } : undefined; }, true))];
  if (l.border && !l.border.widths) {
    felder.push(
      el('div', { class: 'zeile' }, [
        regler('Stärke px', zahl(l.border.width, (w) => gestalten(l, () => { l.border.width = Math.max(0.5, w); }), 0.5, 60, 0.5)),
        regler('Strichart', auswahl(l.border.style || 'solid', [['solid', 'durchgezogen'], ['dashed', 'gestrichelt']], (w) => gestalten(l, () => { l.border.style = w; }))),
      ]),
      regler('Farbe der Umrandung', farbwahl(l.border.color, (w) => gestalten(l, () => { l.border.color = w || '#FBF3E8'; }, true)))
    );
  }
  return el('div', {}, felder);
}

/* --- Lage und Verhalten --------------------------------------------------- */

function lageAbschnitt(l) {
  const b = l.box;
  const ebenen = zustand.entwurf.vorlage.layers;
  const stelle = ebenen.indexOf(l);
  const setzeBox = (k, w) => lage(() => {
    const alt = l.box[k];
    l.box = Object.assign({}, l.box, { [k]: w });
    if (l.clip && (k === 'x' || k === 'y')) l.clip = Object.assign({}, l.clip, { [k]: l.clip[k] + (w - alt) });
  });
  return aufklapp('Lage und Größe', 'lage', [
    el('div', { class: 'zeile' }, [regler('X', zahl(b.x, (w) => setzeBox('x', w))), regler('Y', zahl(b.y, (w) => setzeBox('y', w)))]),
    el('div', { class: 'zeile' }, [regler('Breite', zahl(b.w, (w) => setzeBox('w', Math.max(8, w)))), regler('Höhe', zahl(b.h, (w) => setzeBox('h', Math.max(8, w))))]),
    el('div', { class: 'zeile' }, [
      regler('Drehung °', zahl(l.drehung || 0, (w) => lage(() => { l.drehung = w || undefined; }), -180, 180, 0.5)),
      regler('Deckkraft', bereich(l.opacity == null ? 1 : l.opacity, (w) => gestalten(l, () => { l.opacity = w; }))),
    ]),
    el('div', { class: 'reihe knopfreihe' }, [
      el('button', { class: 'knopf klein', text: '▲ Nach vorne', title: 'Eine Ebene nach vorne', disabled: stelle === ebenen.length - 1, onclick: () => studio.stapeln(l, 1) }),
      el('button', { class: 'knopf klein', text: '▼ Nach hinten', title: 'Eine Ebene nach hinten', disabled: stelle === 0, onclick: () => studio.stapeln(l, -1) }),
    ]),
    schalter('Position sperren', Boolean(l.gesperrt), (w) => lage(() => { l.gesperrt = w || undefined; }, true), 'Gesperrte Elemente lassen sich nicht versehentlich verschieben.'),
    l.verbund ? el('div', { class: 'reihe', style: 'margin-top:10px' }, [
      el('span', { class: 'mikro', style: 'flex:1', text: 'Teil einer Gruppe – auf der Bühne wird die ganze Gruppe gewählt.' }),
      el('button', { class: 'knopf klein', text: 'Aus Gruppe lösen', onclick: () => studio.gruppeLoesen([l]) }),
    ]) : null,
  ]);
}

function verhaltenAbschnitt(l) {
  const felder = [regler('Bezeichnung', textfeld(l.name || '', (w) => lage(() => { l.name = w; }, true)))];
  if (l.type === 'text') {
    const lay = l.layout;
    felder.push(
      regler('Standardtext der Vorlage', mehrzeilig(l.text || '', (w) => lage(() => { l.text = w; })), 'Steht im Feld, solange nichts eingegeben ist.'),
      el('div', { class: 'zeile' }, [
        regler('Vertikal', auswahl(lay.verticalAlign || 'center', [['top', 'Oben'], ['center', 'Mitte'], ['bottom', 'Unten']], (w) => gestalten(l, () => { lay.verticalAlign = w; }))),
        regler('Erwartete Zeilen', zahl(lay.lines || 1, (w) => lage(() => { lay.lines = Math.max(1, Math.round(w)); }), 1, 30), 'Nur für den Hinweis im Eingabefeld.'),
      ]),
      schalter('Einzeilig (nicht umbrechen)', Boolean(lay.nowrap), (w) => gestalten(l, () => { lay.nowrap = w; }, true), 'Für Namen, Daten, Kontoname, Buttons – geschützte Angaben werden nie getrennt.'),
      lay.nowrap ? schalter('Breite wächst mit dem Text', waechstMit(l), (w) => gestalten(l, () => { l.mitwachsen = w; }), 'Für Schilder und Buttons: Bei anderem Text wird die Fläche breiter oder schmaler, verankert nach der Ausrichtung.') : null,
      schalter('Bei Überlänge verkleinern', Boolean(l.autoFit), (w) => gestalten(l, () => { l.autoFit = w; }), 'Nie unter die Mindestschrift des Markensets.'),
      schalter(istHandy ? 'Unter „Texte“ ausfüllbar' : 'Links unter „Inhalte“ ausfüllbar', l.editable !== false, (w) => lage(() => { l.editable = w; if (w && !l.slot) l.slot = l.id; }, true)),
    );
  } else if (l.type === 'image' && !istGrafik(l)) {
    felder.push(schalter(istHandy ? 'Unter „Fotos“ ausfüllbar' : 'Links unter „Inhalte“ ausfüllbar', l.editable !== false, (w) => lage(() => { l.editable = w; }, true)));
  }
  return aufklapp('Weitere Einstellungen', 'verhalten', felder);
}

/* ------------------------------------------------------------------ */
/* Mehrere Ebenen                                                      */
/* ------------------------------------------------------------------ */

function mehrfach(liste) {
  const zahlEinheiten = einheiten(liste).length;
  const eineGruppe = liste.every((x) => x.verbund && x.verbund === liste[0].verbund);
  const knopf = (text, titel, fn, aus = false) => el('button', { class: 'knopf klein', text, title: titel, 'aria-label': titel, disabled: aus, onclick: fn });
  const ordnen = (fn) => () => lage(fn);
  return el('div', { class: 'abschnitt mehrfach' }, [
    el('h3', { class: 'mikro', style: 'margin:0 0 8px', text: `${liste.length} Elemente ausgewählt` + (eineGruppe ? ' (Gruppe)' : '') }),
    el('p', { class: 'mikro', text: liste.map((x) => x.name || x.id).join(' · ') }),
    el('h3', { class: 'mikro', style: 'margin:12px 0 6px', text: 'Ausrichten' }),
    el('div', { class: 'reihe knopfreihe' }, [
      knopf('⇤ Links', 'Linke Kanten bündig', ordnen(() => ausrichten(liste, 'links')), zahlEinheiten < 2),
      knopf('↔ Mitte', 'Waagrecht zentrieren', ordnen(() => ausrichten(liste, 'mitte')), zahlEinheiten < 2),
      knopf('Rechts ⇥', 'Rechte Kanten bündig', ordnen(() => ausrichten(liste, 'rechts')), zahlEinheiten < 2),
    ]),
    el('div', { class: 'reihe knopfreihe' }, [
      knopf('⤒ Oben', 'Obere Kanten bündig', ordnen(() => ausrichten(liste, 'oben')), zahlEinheiten < 2),
      knopf('↕ Mitte', 'Senkrecht zentrieren', ordnen(() => ausrichten(liste, 'mittig')), zahlEinheiten < 2),
      knopf('Unten ⤓', 'Untere Kanten bündig', ordnen(() => ausrichten(liste, 'unten')), zahlEinheiten < 2),
    ]),
    el('h3', { class: 'mikro', style: 'margin:12px 0 6px', text: 'Verteilen (ab drei)' }),
    el('div', { class: 'reihe knopfreihe' }, [
      knopf('Waagrecht', 'Gleiche Abstände waagrecht', ordnen(() => verteilen(liste, 'x')), zahlEinheiten < 3),
      knopf('Senkrecht', 'Gleiche Abstände senkrecht', ordnen(() => verteilen(liste, 'y')), zahlEinheiten < 3),
    ]),
    el('div', { class: 'reihe knopfreihe', style: 'margin-top:14px' }, [
      eineGruppe
        ? knopf('Gruppierung aufheben', tastenText('Gruppierung aufheben (Strg + Umschalt + G)'), () => studio.gruppeLoesen(liste))
        : knopf('Gruppieren', tastenText('Zu einer Gruppe verbinden (Strg + G)'), () => studio.gruppieren(liste)),
      el('button', { class: 'knopf klein warn', text: 'Elemente löschen', onclick: () => studio.loeschen(liste.map((x) => x.id)) }),
    ]),
    el('div', { class: 'hinweiskasten', style: 'margin-top:14px' }, [el('span', { text: istHandy
      ? 'Ziehen auf der Vorschau oder die Pfeile bewegen alle gewählten Elemente. Eine Gruppe wird als Ganzes gewählt. Gesperrte Elemente bleiben stehen.'
      : 'Ziehen oder Pfeiltasten bewegen alle gewählten Elemente. Auf der Bühne wird eine Gruppe als Ganzes gewählt, in der Liste links jedes Element einzeln. Gesperrte Elemente bleiben stehen.' })]),
  ]);
}

/* ------------------------------------------------------------------ */
/* Farbwahl: Designset-Farben, dazu jede beliebige Farbe               */
/* ------------------------------------------------------------------ */

/**
 * Farbfelder des Markensets, Farbwähler und Hex-Eingabe für jede andere Farbe. Eine Farbe abseits
 * des Designsets ist erlaubt und wird nur markiert (Entscheidung 22.11.2026).
 */
function farbwahl(wert, beiAenderung, leerErlaubt = false) {
  const ms = zustand.markenset;
  const hex = wert && typeof wert === 'object' ? wert.hex : wert;
  const alpha = wert && typeof wert === 'object' ? wert.alpha : null;
  const mitAlpha = (h) => (alpha != null ? { hex: h, alpha } : h);
  const huelle = el('div', { class: 'farbwahl' });
  const felder = el('div', { class: 'farbfelder' });
  // Farben der Druckbausteine nur bei Druckvorlagen anbieten (Printmaterial, 24.11.2026)
  const druck = zustand.entwurf && sparteVon(zustand.entwurf.vorlage) === 'print';
  for (const f of ms ? ms.farben.filter((x) => druck || x.gruppe !== 'Printmaterial') : []) {
    felder.append(el('button', {
      type: 'button',
      class: 'farbfeld' + (hex && hex.toUpperCase() === f.hex ? ' aktiv' : ''),
      style: `background:${f.hex}`,
      title: `${f.name} ${f.hex} (${f.gruppe})`,
      'aria-label': `${f.name} ${f.hex}`,
      onclick: () => beiAenderung(mitAlpha(f.hex)),
    }));
  }
  if (leerErlaubt) felder.append(el('button', { type: 'button', class: 'farbfeld leer' + (!hex ? ' aktiv' : ''), title: 'Keine Farbe', 'aria-label': 'Keine Farbe', onclick: () => beiAenderung(undefined) }));
  const gueltig = (v) => /^#[0-9a-fA-F]{6}$/.test(v);
  const waehler = el('input', { type: 'color', value: gueltig(hex || '') ? hex.toLowerCase() : '#000000', 'aria-label': 'Beliebige Farbe wählen', title: 'Beliebige Farbe wählen' });
  waehler.addEventListener('change', () => beiAenderung(mitAlpha(waehler.value.toUpperCase())));
  const eigen = el('input', { type: 'text', value: hex || '', placeholder: '#RRGGBB', 'aria-label': 'Farbe als Hex-Wert', style: 'flex:1' });
  eigen.addEventListener('change', () => {
    const v = eigen.value.trim();
    if (!v && leerErlaubt) return beiAenderung(undefined);
    if (gueltig(v)) beiAenderung(mitAlpha(v.toUpperCase()));
  });
  huelle.append(felder, el('div', { class: 'reihe eng', style: 'margin-top:6px' }, [waehler, eigen, alpha != null ? el('span', { class: 'mikro', text: `Deckkraft ${Math.round(alpha * 100)} %` }) : null]));
  if (hex && ms && !istMarkenfarbe(ms, hex)) huelle.append(el('small', { class: 'markenhinweis', text: 'Nicht im Designset – nur ein Hinweis' }));
  return huelle;
}

/* ------------------------------------------------------------------ */
/* Formularhelfer                                                      */
/* ------------------------------------------------------------------ */

function abschnitt(titel, inhalt) {
  return el('section', { class: 'eigenschaften-abschnitt' }, [el('h3', { class: 'mikro', text: titel }), ...inhalt]);
}

/** Aufklappbarer Abschnitt; offen/zu bleibt beim Wechsel der Auswahl erhalten. */
const offen = { lage: true, verhalten: false };
function aufklapp(titel, schluessel, inhalt) {
  const d = el('details', { class: 'eigenschaften-abschnitt', open: offen[schluessel] }, [el('summary', { class: 'mikro', text: titel }), ...inhalt]);
  d.addEventListener('toggle', () => { offen[schluessel] = d.open; });
  return d;
}

function regler(name, eingabe, hilfe) {
  return el('label', { class: 'feld' }, [el('span', { class: 'name' }, [name]), eingabe, hilfe ? el('small', { class: 'hilfe', text: hilfe }) : null]);
}

function textfeld(wert, beiAenderung) {
  const i = el('input', { type: 'text', value: wert });
  i.addEventListener('change', () => beiAenderung(i.value));
  return i;
}

function mehrzeilig(wert, beiAenderung) {
  const i = el('textarea', { rows: '3' }, wert);
  i.addEventListener('input', () => beiAenderung(i.value));
  return i;
}

function zahl(wert, beiAenderung, min = -9999, max = 9999, schritt = 1) {
  const i = el('input', { type: 'number', value: String(+(+wert).toFixed(2)), min: String(min), max: String(max), step: String(schritt) });
  i.addEventListener('input', () => {
    const w = parseFloat(i.value);
    if (!Number.isNaN(w)) beiAenderung(w);
  });
  return i;
}

function bereich(wert, beiAenderung) {
  const i = el('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(wert) });
  i.addEventListener('input', () => beiAenderung(parseFloat(i.value)));
  return i;
}

function auswahl(wert, paare, beiAenderung) {
  const s = el('select', {}, paare.map(([v, t]) => el('option', { value: v, text: t })));
  s.value = wert;
  s.addEventListener('change', () => beiAenderung(s.value));
  return s;
}

function schalter(beschriftung, an, beiAenderung, hilfe) {
  const box = el('input', { type: 'checkbox' });
  box.checked = an;
  box.addEventListener('change', () => beiAenderung(box.checked));
  return el('label', { class: 'schalter' }, [box, el('span', { class: 'txt' }, [beschriftung, hilfe ? el('small', { text: hilfe }) : null])]);
}

/** Ebene verdoppeln (neue Kennung, leicht versetzt, ohne Gruppe). */
export function ebeneKopieren(l) {
  const k = tief(l);
  k.id = 'e' + neueId('');
  k.name = (l.name || 'Element') + ' Kopie';
  k.box = Object.assign({}, k.box, { x: k.box.x + 20, y: k.box.y + 20 });
  if (k.clip) k.clip = Object.assign({}, k.clip, { x: k.clip.x + 20, y: k.clip.y + 20 });
  if (k.slot) k.slot = k.id;
  delete k.verbund;
  return k;
}
