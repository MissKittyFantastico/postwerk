/**
 * Felder, Wiederholungen und Schriftstufen (Printmaterial, Entscheidungen der Nutzerin 24.11.2026).
 * Gemeinsam für Darstellung, Studio, Markenprüfung, Ausgabe und Einlesen.
 *
 *  - Felder: Angaben, die in einer Vorlage mehrfach vorkommen (Name, Telefonnummer, Stand), werden
 *    einmal eingegeben und an allen Stellen eingesetzt. Eine Textebene mit Feldern trägt ein Muster
 *    („Das wünscht sich {name}“); ohne Eingabe steht dort der Platzhalter – das ergibt genau den
 *    Text der Vorlage. Jede Stelle bleibt einzeln änderbar: ein eigener Text an der Stelle
 *    (inhalt.texte) geht vor. Eingaben stehen in inhalt.felder.
 *  - Wiederholung (Feld „repeat“ der Quelle): Textebenen derselben Gruppe mit demselben slot – die
 *    acht Abreißstreifen – tragen immer denselben Text.
 *  - Schriftstufen (Feld „fontSizeSteps“ der Quelle): Die Schriftgröße richtet sich nach der Zahl der
 *    Zeichen. Ändert man die Schriftgröße von Hand, gilt sie (Stufen nur, solange die Größe der
 *    ersten Stufe entspricht).
 *  - Plakate (Entscheidungen 24.11.2026 abends): Eine Feldmarke kann den Platzhalter ihrer Stelle tragen
 *    („{telefon:[Telefonnummer]}“ – die Plakate schreiben ihn in eckigen Klammern); „Stand“ der Plakate
 *    ist Monat/Jahr (Feld „monat“, aktueller Monat vorbelegt). Ebenen mit „entfaelltOhne“ entfallen im
 *    Ausdruck, solange das Feld leer ist und die Stelle keinen eigenen Text hat (Zeile „Tel. …“ und
 *    Abreißstreifen laut Paket: „leer lassen = Zeile entfällt“); das Studio zeigt sie blass.
 */

export const FELDER = {
  name: { name: 'Name', platzhalter: 'Name', hilfe: 'Wird überall eingesetzt, wo der Name steht – auch auf den Abreißstreifen.' },
  telefon: { name: 'Telefonnummer', platzhalter: 'Telefonnummer', hilfe: 'Wird überall eingesetzt, wo die Telefonnummer steht – auch auf den Abreißstreifen.' },
  stand: { name: 'Stand', platzhalter: 'TT.MM.JJJJ', hilfe: 'Datum in der Fußzeile.', vorbelegen: 'heute' },
  // Plakate: „Stand: 11/2026“ in der Herausgeber-Zeile – am Wert erkannt, nicht an einem Platzhalterwort
  monat: { name: 'Stand', platzhalter: 'MM/JJJJ', hilfe: 'Monat und Jahr in der Herausgeber-Zeile.', vorbelegen: 'monat', erkennen: /(?<=Stand: )\d{2}\/\d{4}(?!\d)/g },
};

/** Feldmarke „{id}“ oder „{id:Platzhalter der Stelle}“. */
const MARKE = /\{([a-z]+)(?::([^{}]*))?\}/g;

/** Trägt die Textebene das Feld id in ihrem Muster? */
export const hatFeld = (l, id) => Boolean(l && l.muster) && [...String(l.muster).matchAll(MARKE)].some((m) => m[1] === id);

/** Felder, die in den Mustern der Ebenen vorkommen – in der Reihenfolge von FELDER. */
export function felderVon(vorlage) {
  const da = new Set();
  for (const l of (vorlage && vorlage.layers) || []) {
    if (l.type !== 'text' || !l.muster || l.versteckt) continue;
    for (const m of String(l.muster).matchAll(MARKE)) if (FELDER[m[1]]) da.add(m[1]);
  }
  return Object.keys(FELDER).filter((k) => da.has(k));
}

/** Eingabe eines Feldes oder null (leer). */
function eingabe(inhalt, id) {
  const w = inhalt && inhalt.felder && inhalt.felder[id];
  return w != null && String(w).trim() !== '' ? String(w) : null;
}

/** Muster mit den Feldwerten füllen; ohne Eingabe steht der Platzhalter der Stelle, sonst der des Feldes. */
function musterFuellen(muster, inhalt) {
  return String(muster).replace(MARKE, (t, id, eigen) => (FELDER[id] ? eingabe(inhalt, id) ?? (eigen != null ? eigen : FELDER[id].platzhalter) : t));
}

/** Text einer Ebene: eigener Text an der Stelle, sonst Muster mit Feldern, sonst Standardtext der Vorlage. */
export function textVon(l, inhalt) {
  const t = inhalt && inhalt.texte && inhalt.texte[l.id];
  if (t != null) return String(t);
  if (l.muster) return musterFuellen(l.muster, inhalt);
  return String(l.text || '');
}

/** Folgt die Ebene den Feldern (kein eigener Text an der Stelle)? */
export const folgtFeldern = (l, inhalt) => Boolean(l.muster) && !(inhalt && inhalt.texte && inhalt.texte[l.id] != null);

/** Entfällt die Ebene im Ausdruck (Feld leer, Stelle folgt den Feldern)? */
export const entfaellt = (l, inhalt) => Boolean(l && l.entfaelltOhne) && folgtFeldern(l, inhalt) && eingabe(inhalt, l.entfaelltOhne) == null;

/** Heutiges Datum in der Schreibweise der Vorlagen (TT.MM.JJJJ). */
export function heute(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** Aktueller Monat in der Schreibweise der Plakate (MM/JJJJ). */
export function monat(d = new Date()) {
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** Vorbelegte Felder (Stand = heute bzw. aktueller Monat) in einen Inhalt eintragen, soweit noch leer. Liefert den Inhalt. */
export function felderVorbelegen(vorlage, inhalt) {
  inhalt.felder = inhalt.felder || {};
  for (const id of felderVon(vorlage)) {
    if (inhalt.felder[id] != null) continue;
    if (FELDER[id].vorbelegen === 'heute') inhalt.felder[id] = heute();
    if (FELDER[id].vorbelegen === 'monat') inhalt.felder[id] = monat();
  }
  return inhalt;
}

/**
 * Muster aus einem Text der Quelle: das Platzhalterwort jedes genannten Feldes (als ganzes Wort) wird zur
 * Feldmarke; steht es in eckigen Klammern, behält die Marke diese Schreibweise als Platzhalter der Stelle
 * („[Telefonnummer]“ → „{telefon:[Telefonnummer]}“). Felder mit „erkennen“ werden am Wert erkannt
 * (Plakate: „Stand: 11/2026“ → „Stand: {monat:11/2026}“). Liefert null, wenn keines vorkommt.
 */
export function musterAus(text, felder) {
  let m = String(text || '');
  let gefunden = false;
  for (const id of felder) {
    const f = FELDER[id];
    if (!f) continue;
    let neu;
    if (f.erkennen) neu = m.replace(f.erkennen, (wert) => `{${id}:${wert}}`);
    else {
      const wort = f.platzhalter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      neu = m.replace(new RegExp(`\\[${wort}\\]`, 'g'), (t) => `{${id}:${t}}`);
      neu = neu.replace(new RegExp(`(^|[^\\wÄÖÜäöüß{:[])${wort}(?![\\wÄÖÜäöüß\\]])`, 'g'), (_t, vor) => `${vor}{${id}}`);
    }
    if (neu !== m) gefunden = true;
    m = neu;
  }
  return gefunden ? m : null;
}

/* --- Wiederholung ------------------------------------------------------- */

/** Schlüssel einer wiederholten Ebene (Gruppe + slot) oder null. */
export const wiederholungVon = (l) => (l && l.type === 'text' && l.repeat && l.repeat.group ? `${l.repeat.group}|${l.slot || ''}` : null);

/** Alle Ebenen derselben Wiederholung (einschließlich l). */
export function wiederholungen(vorlage, l) {
  const k = wiederholungVon(l);
  if (!k) return [l];
  return vorlage.layers.filter((x) => wiederholungVon(x) === k);
}

/* --- Schriftstufen ------------------------------------------------------ */

/**
 * Stufe für einen Text: die erste, deren Zeichenzahl reicht (maxChars null = alle längeren).
 * Gezählt wird der ganze Text der Ebene ohne Ränder (beim Streifen „Name sucht dich“).
 * Liefert null, wenn die Ebene keine Stufen hat oder ihre Größe von Hand geändert wurde.
 */
export function schriftStufe(l, text) {
  const stufen = l && l.fontSizeSteps;
  if (!Array.isArray(stufen) || !stufen.length || !l.font) return null;
  if (Math.abs((l.font.size || 0) - stufen[0].size) > 0.01) return null;
  const n = [...String(text || '').trim()].length;
  return stufen.find((s) => s.maxChars == null || n <= s.maxChars) || stufen[stufen.length - 1];
}

/** Ebene mit angewandter Schriftstufe (flache Kopie) – oder die Ebene selbst. */
export function mitStufe(l, text) {
  const s = schriftStufe(l, text);
  if (!s || (s.size === l.font.size && !s.lines)) return l;
  const font = Object.assign({}, l.font, { size: s.size });
  if (s.lineHeight != null) font.lineHeight = s.lineHeight;
  const layout = Object.assign({}, l.layout);
  if (s.lines) {
    layout.lines = s.lines;
    layout.nowrap = s.lines < 2;
  }
  return Object.assign({}, l, { font, layout });
}
