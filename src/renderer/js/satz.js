/**
 * Satz eines Entwurfs: alle Fassungen eines Designs (Format × Fotostil) und bei mehrseitigen
 * Beiträgen alle Seiten. Ein Entwurf füllt den ganzen Satz (Entscheidung vom 20.10.2026):
 *
 *  - Seitenfolge (Paket 2, 22.11.2026): Der Entwurf hat eine eigene Folge von Seiten
 *    (seitenfolge = [{ id, quelle, kopie? }]). quelle ist die Seite des Designs in der Bibliothek,
 *    deren Layouts die Seite nutzt; id ist fest und trägt Inhalte und Layoutänderungen. So lassen
 *    sich Seiten verdoppeln, löschen und umsortieren (Entscheidung der Nutzerin 22.11.2026), ohne
 *    dass Inhalte an die falsche Stelle rutschen. „Seite n“ ist immer die Stelle in dieser Folge.
 *  - Inhalte gelten je Seite (seiten[id] = { texte, fotos }); Format- und Fotostil-Wechsel
 *    behalten sie. Haben Fassungen andere Ebenen-Kennungen (z. B. Facebook ↔ Story der
 *    klassischen Anlässe), werden die Inhalte über die Rolle (slot) übertragen.
 *  - Mehrseitig: Eine Eingabe wird auf alle Seiten übertragen, deren Feld denselben
 *    Standardtext trägt und noch denselben Wert hat (z. B. der Tiername). Fotos ebenso über
 *    dasselbe Beispielfoto. Einzelne Felder lassen sich davon lösen („nur hier“); eine
 *    verdoppelte Seite ist von Anfang an gelöst (eigene Inhalte, z. B. ein weiteres Tier).
 *  - Layoutänderungen gelten je Seite und Fassung (layouts[„Seiten-id|Vorlagen-id“]).
 *  - Paket 3 (22.11.2026): Gestaltung, Einfügen und Löschen lassen sich auf Nachfrage in alle
 *    Fassungen der Seite übernehmen (gestaltungInAlle, einfuegenInAlle, loeschenInAlle); die
 *    Lage bleibt je Fassung (gemeinsam/gestaltung.js).
 *
 * Darstellung, Prüfung, Export und Veröffentlichen arbeiten weiter mit (vorlage, inhalt)
 * der gewählten Fassung und Seite.
 */
import { zustand, tief, neueId } from './kern.js';
import { formatSchluessel, fotostileOrdnen, sparteDesFormats, FORMATE, satzSchluessel } from '../../gemeinsam/formate.js';
import { istFotofeld } from '../../gemeinsam/ebenen.js';
import { gestaltungUebertragen, ebeneUmrechnen, standardMerken } from '../../gemeinsam/gestaltung.js';
import { wiederholungen } from '../../gemeinsam/felder.js';

// Schlüssel des Satzes steht in gemeinsam/formate.js (auch das Bauwerkzeug der Handy-Fassung braucht ihn)
export { satzSchluessel };

/** Höchstzahl der Seiten = Bilder eines Instagram-Karussells (auch für Veröffentlichen). */
export const SEITEN_MAX = 10;


const seiteVon = (v) => (v.karussell && v.karussell.seite) || 1;

/** Satzmitglieder zu einem Satzschlüssel (Bibliothek); behalten: diese Vorlage auch aus dem Archiv. */
export function mitgliederVon(schluessel, behalten = null) {
  return zustand.vorlagen
    .filter((v) => satzSchluessel(v) === schluessel && (!v.archiviert || v.id === behalten))
    .map((v) => ({ id: v.id, seite: seiteVon(v), formatKey: formatSchluessel(v), fotostil: v.fotostil || '', vorlage: v }));
}

/* ------------------------------------------------------------------ */
/* Seitenfolge                                                         */
/* ------------------------------------------------------------------ */

/** Kennung der Seite an Stelle n (1-basiert). */
const slotVon = (e, n) => (e.seitenfolge[n - 1] || {}).id;
/** Kennung der aktuellen Seite. */
const aktuelleSeitenId = (e) => slotVon(e, e.seite);
/** Schlüssel der aktuellen Fassung (Seite + Vorlage). */
export const aktuellerSchluessel = (e) => aktuelleSeitenId(e) + '|' + e.vorlageId;
const leer = () => ({ texte: {}, fotos: {} });

/**
 * Alle Fassungen aller Seiten des Entwurfs: je Stelle der Seitenfolge die Vorlagen ihrer
 * Quellseite. seite = Stelle (1-basiert), key = eindeutige Fassung im Entwurf.
 */
export function mitglieder(e) {
  const bibliothek = mitgliederVon(e.satz.schluessel, e.vorlageId);
  const aus = [];
  e.seitenfolge.forEach((s, i) => {
    for (const m of bibliothek) if (m.seite === s.quelle) aus.push({ ...m, quelle: s.quelle, seite: i + 1, slot: s.id, key: s.id + '|' + m.id });
  });
  return aus;
}

/** Auswahlmöglichkeiten im Satz. */
export function achsen(e) {
  return achsenVon(mitglieder(e));
}

/**
 * Formate, Fotostile und Seiten einer Liste von Satzmitgliedern – auch für die Entwurfsliste
 * (Paket 2), damit sie dieselben Seiten zählt wie das Studio.
 */
export function achsenVon(m) {
  const ordne = (a) => [...new Set(a)].sort();
  // Druckformate in der Reihenfolge der Formatliste (A4 · A3 · A2), Social Media wie bisher alphabetisch
  const reihe = Object.keys(FORMATE);
  const formate = ordne(m.map((x) => x.formatKey));
  if (formate.every((k) => sparteDesFormats(k) === 'print')) formate.sort((a, b) => reihe.indexOf(a) - reihe.indexOf(b));
  return {
    formate,
    fotostile: fotostileOrdnen(m.map((x) => x.fotostil)),
    seiten: ordne(m.map((x) => x.seite)).sort((a, b) => a - b),
    anzahl: m.length,
  };
}

/** Hat der Entwurf mehrere Seiten (Karussell aus der Bibliothek oder selbst ergänzt)? */
export const mehrseitig = (e) => e.seitenfolge.length > 1;

/** Aktuelle Wahl des Entwurfs. */
export function wahl(e) {
  return { seite: e.seite, formatKey: formatSchluessel(e.vorlage), fotostil: e.vorlage.fotostil || '' };
}

/** Mitglied zu einer Wahl; fehlt die genaue Kombination, das nächstliegende (gleiche Seite und Format). */
export function finden(e, w) {
  const m = mitglieder(e);
  return m.find((x) => x.seite === w.seite && x.formatKey === w.formatKey && x.fotostil === w.fotostil)
    || m.find((x) => x.seite === w.seite && x.formatKey === w.formatKey)
    || m.find((x) => x.seite === w.seite)
    || null;
}

/**
 * Älteren oder neuen Entwurf mit den Satz-Feldern versehen. Entwürfe ohne Seitenfolge (vor
 * Paket 2) werden umgestellt: Seiten der Bibliothek → Seitenfolge, Inhalte, gelöste Felder und
 * Layouts von der Seitennummer auf die Seitenkennung.
 */
export function vorbereiten(e) {
  if (!e.satz) e.satz = { schluessel: satzSchluessel(e.vorlage) };
  e.satz.karussell = Boolean(e.vorlage.karussell && e.vorlage.gruppe);
  e.geloest = e.geloest || [];
  e.layouts = e.layouts || {};
  if (!Array.isArray(e.seitenfolge)) {
    const bibliothek = mitgliederVon(e.satz.schluessel, e.vorlageId);
    const eigene = seiteVon(e.vorlage);
    const quellen = [...new Set([...bibliothek.map((m) => m.seite), eigene])].sort((a, b) => a - b);
    const id = (q) => 'p' + q;
    e.seitenfolge = quellen.map((q) => ({ id: id(q), quelle: q }));
    // Inhalte: bisher nach Seitennummer (oder nur e.inhalt)
    const alt = e.seiten || { [eigene]: Object.assign(leer(), e.inhalt) };
    const aktuell = e.seiten ? Number(e.seite) : eigene;
    e.seiten = {};
    for (const [n, inhalt] of Object.entries(alt)) if (/^\d+$/.test(n)) e.seiten[id(Number(n))] = inhalt;
    e.seite = quellen.indexOf(aktuell) + 1 || 1;
    e.geloest = e.geloest.map((k) => k.replace(/^(\d+):/, (_, n) => id(Number(n)) + ':'));
    const quelleVon = (vid, l) => {
      const m = bibliothek.find((x) => x.id === vid);
      return m ? m.seite : seiteVon((l && l.vorlage) || {});
    };
    const layouts = {};
    for (const [vid, l] of Object.entries(e.layouts)) layouts[vid.includes('|') ? vid : id(quelleVon(vid, l)) + '|' + vid] = l;
    e.layouts = layouts;
  }
  if (!e.seitenfolge[e.seite - 1]) e.seite = 1;
  e.seiten = e.seiten || {};
  inhaltVerknuepfen(e);
  return e;
}

/** Inhalt der aktuellen Seite verknüpfen (beim Öffnen, nach Widerrufen). */
export function inhaltVerknuepfen(e) {
  const id = aktuelleSeitenId(e);
  if (!e.seiten[id]) e.seiten[id] = leer();
  e.inhalt = e.seiten[id];
  return e.inhalt;
}

/** Inhalt von einer Fassung auf eine andere übertragen (gleiche Kennung, sonst gleiche Rolle). */
function uebertragen(inhalt, von, nach) {
  if (!inhalt || von === nach) return inhalt;
  const rolle = (l) => l.slot || l.id;
  const ziel = new Map(nach.layers.map((l) => [l.id, l]));
  const nachRolle = new Map(nach.layers.filter((l) => l.type === 'text').map((l) => [rolle(l), l.id]));
  const texte = {};
  for (const [id, wert] of Object.entries(inhalt.texte || {})) {
    if (ziel.has(id)) { texte[id] = wert; continue; }
    const quelle = von.layers.find((l) => l.id === id);
    const neu = quelle && nachRolle.get(rolle(quelle));
    if (neu) texte[neu] = wert;
  }
  const aus = { texte, fotos: Object.assign({}, inhalt.fotos) };
  if (inhalt.felder) aus.felder = Object.assign({}, inhalt.felder);
  return aus;
}

/** Vorlage einer Fassung: im Entwurf geändertes Layout oder Kopie aus der Bibliothek. */
export function vorlageFuer(e, mitglied) {
  if (mitglied.key === aktuellerSchluessel(e)) return e.vorlage;
  return e.layouts[mitglied.key] ? e.layouts[mitglied.key].vorlage : tief(mitglied.vorlage);
}

/** Inhalt einer Seite für eine bestimmte Fassung (für Export, Kontaktbogen, Seitenleiste). */
export function inhaltFuer(e, mitglied) {
  const quelle = e.seiten[mitglied.slot] || leer();
  return uebertragen(quelle, e.vorlage, vorlageFuer(e, mitglied));
}

/** Zu einer anderen Fassung oder Seite wechseln. Layoutänderungen bleiben je Seite und Fassung erhalten. */
export function wechseln(e, w) {
  const ziel = finden(e, w);
  if (!ziel || ziel.key === aktuellerSchluessel(e)) return false;
  const alt = e.vorlage;
  if (e.layoutGeaendert) e.layouts[aktuellerSchluessel(e)] = { vorlage: e.vorlage, version: e.vorlageVersion };
  const gespeichert = e.layouts[ziel.key];
  e.vorlage = gespeichert ? gespeichert.vorlage : tief(ziel.vorlage);
  e.vorlageId = ziel.id;
  e.vorlageVersion = gespeichert ? gespeichert.version : ziel.vorlage.version || 1;
  e.layoutGeaendert = Boolean(gespeichert);
  if (gespeichert) delete e.layouts[ziel.key];
  if (ziel.seite === e.seite) {
    e.seiten[ziel.slot] = uebertragen(e.inhalt, alt, e.vorlage);
  } else {
    e.seite = ziel.seite;
    if (!e.seiten[ziel.slot]) e.seiten[ziel.slot] = leer();
  }
  e.inhalt = e.seiten[ziel.slot];
  return true;
}

/* ------------------------------------------------------------------ */
/* Seiten verdoppeln, löschen, umsortieren (Paket 2)                   */
/* ------------------------------------------------------------------ */

/** Text- und Fotofelder aller Fassungen einer Quellseite (Kennungen). */
function feldKennungen(e, quelle) {
  const ids = new Set();
  for (const m of mitgliederVon(e.satz.schluessel, e.vorlageId)) {
    if (m.seite !== quelle) continue;
    for (const l of m.vorlage.layers) {
      if (l.type === 'text' && l.editable !== false) ids.add(l.id);
      if (istFotofeld(l)) ids.add(l.gruppe || l.id);
    }
  }
  return ids;
}

/**
 * Seite n verdoppeln: Die Kopie steht direkt dahinter, übernimmt Inhalte und Layoutänderungen
 * und ist von der Übertragung gelöst (eigene Inhalte). Liefert die Stelle der Kopie oder 0.
 */
export function seiteVerdoppeln(e, n) {
  const quelle = e.seitenfolge[n - 1];
  if (!quelle || e.seitenfolge.length >= SEITEN_MAX) return 0;
  const neu = { id: neueId('s'), quelle: quelle.quelle, kopie: true };
  e.seitenfolge.splice(n, 0, neu);
  e.seiten[neu.id] = tief(e.seiten[quelle.id] || leer());
  for (const [k, l] of Object.entries(e.layouts)) if (k.startsWith(quelle.id + '|')) e.layouts[neu.id + k.slice(quelle.id.length)] = tief(l);
  // Die geänderte aktuelle Fassung steckt in e.vorlage, nicht in layouts: für die Kopie mitnehmen
  if (n === e.seite && e.layoutGeaendert) e.layouts[neu.id + '|' + e.vorlageId] = { vorlage: tief(e.vorlage), version: e.vorlageVersion };
  for (const id of feldKennungen(e, quelle.quelle)) e.geloest.push(`${neu.id}:${id}`);
  if (e.seite > n) e.seite += 1;
  return n + 1;
}

/** Seite n löschen (nicht die letzte verbliebene). Liefert true bei Erfolg. */
export function seiteLoeschen(e, n) {
  if (e.seitenfolge.length < 2 || !e.seitenfolge[n - 1]) return false;
  if (n === e.seite) {
    // erst auf die Nachbarseite (gleiche Fassung) wechseln, dann löschen
    const nachbar = n < e.seitenfolge.length ? n + 1 : n - 1;
    if (!wechseln(e, { ...wahl(e), seite: nachbar })) return false;
  }
  const [weg] = e.seitenfolge.splice(n - 1, 1);
  delete e.seiten[weg.id];
  for (const k of Object.keys(e.layouts)) if (k.startsWith(weg.id + '|')) delete e.layouts[k];
  e.geloest = e.geloest.filter((k) => !k.startsWith(weg.id + ':'));
  if (e.seite > n) e.seite -= 1;
  return true;
}

/** Seite von Stelle von nach Stelle nach verschieben (1-basiert). */
export function seiteVerschieben(e, von, nach) {
  const n = e.seitenfolge.length;
  if (von === nach || von < 1 || nach < 1 || von > n || nach > n) return false;
  const aktuell = aktuelleSeitenId(e);
  const [s] = e.seitenfolge.splice(von - 1, 1);
  e.seitenfolge.splice(nach - 1, 0, s);
  e.seite = e.seitenfolge.findIndex((x) => x.id === aktuell) + 1;
  return true;
}

/* ------------------------------------------------------------------ */
/* Mehrseitig: Eingaben über die Seiten übertragen                     */
/* ------------------------------------------------------------------ */

const geloest = (e, slot, id) => e.geloest.includes(`${slot}:${id}`);

/** Vorlagen der anderen Seiten in der aktuellen Fassung. */
function andereSeiten(e) {
  const w = wahl(e);
  const seiten = achsen(e).seiten.filter((s) => s !== e.seite);
  return seiten.map((s) => finden(e, { seite: s, formatKey: w.formatKey, fotostil: w.fotostil })).filter(Boolean)
    .map((m) => ({ seite: m.seite, slot: m.slot, vorlage: vorlageFuer(e, m) }));
}

/** Textfelder anderer Seiten mit demselben Standardtext, die noch synchron sind. */
function textPartner(e, l, wert) {
  if (!mehrseitig(e) || !l.text) return [];
  const treffer = [];
  for (const s of andereSeiten(e)) {
    const inhalt = e.seiten[s.slot] || { texte: {} };
    for (const x of s.vorlage.layers) {
      if (x.type !== 'text' || x.editable === false || x.text !== l.text || geloest(e, s.slot, x.id)) continue;
      const jetzt = inhalt.texte && inhalt.texte[x.id] != null ? inhalt.texte[x.id] : x.text;
      if (jetzt === wert) treffer.push({ seite: s.seite, slot: s.slot, id: x.id });
    }
  }
  return treffer;
}

/** Seiten, auf die eine Eingabe in diesem Feld mit übertragen wird (für die Anzeige). */
export function textVerknuepft(e, l) {
  if (geloest(e, aktuelleSeitenId(e), l.id)) return { geloest: true, seiten: [] };
  const wert = e.inhalt.texte[l.id] != null ? e.inhalt.texte[l.id] : l.text || '';
  return { geloest: false, seiten: [...new Set(textPartner(e, l, wert).map((t) => t.seite))] };
}

/**
 * Text setzen; bei mehreren Seiten auf synchrone Felder anderer Seiten übertragen. Wiederholte
 * Ebenen (Abreißstreifen, gemeinsam/felder.js) bekommen alle denselben Text.
 */
export function textSetzen(e, l, wert) {
  const vorher = e.inhalt.texte[l.id] != null ? e.inhalt.texte[l.id] : l.text || '';
  const partner = geloest(e, aktuelleSeitenId(e), l.id) ? [] : textPartner(e, l, vorher);
  for (const x of wiederholungen(e.vorlage, l)) e.inhalt.texte[x.id] = wert;
  for (const p of partner) {
    if (!e.seiten[p.slot]) e.seiten[p.slot] = leer();
    e.seiten[p.slot].texte[p.id] = wert;
  }
  return partner.length;
}

/** Eigenen Text einer Stelle (und ihrer Wiederholungen) verwerfen: sie zeigt wieder die Vorgabe bzw. die Felder. */
export function textVerwerfen(e, l) {
  for (const x of wiederholungen(e.vorlage, l)) delete e.inhalt.texte[x.id];
}

/** Feld (Name, Telefonnummer, Stand) für die aktuelle Seite setzen; leer = Platzhalter. */
export function feldSetzen(e, id, wert) {
  e.inhalt.felder = e.inhalt.felder || {};
  e.inhalt.felder[id] = wert;
}

/** Feld von der Übertragung lösen oder wieder verbinden. */
export function loesen(e, l, an) {
  const k = `${aktuelleSeitenId(e)}:${l.id}`;
  e.geloest = e.geloest.filter((x) => x !== k);
  if (an) e.geloest.push(k);
}

/** Beispielfoto einer Fotogruppe (Erkennungsmerkmal für dasselbe Tier auf anderen Seiten). */
function beispielVon(vorlage, gruppe) {
  const l = vorlage.layers.find((x) => istFotofeld(x) && (x.gruppe || x.id) === gruppe);
  return l && l.beispiel;
}

/** Foto setzen; bei mehreren Seiten auf Gruppen anderer Seiten mit demselben Beispielfoto übertragen, die noch leer oder synchron sind. */
export function fotoSetzen(e, gruppe, foto) {
  const vorher = e.inhalt.fotos[gruppe] && e.inhalt.fotos[gruppe].medium;
  e.inhalt.fotos[gruppe] = foto;
  const b = beispielVon(e.vorlage, gruppe);
  if (!mehrseitig(e) || !b || geloest(e, aktuelleSeitenId(e), gruppe)) return 0;
  let n = 0;
  for (const s of andereSeiten(e)) {
    const gruppen = [...new Set(s.vorlage.layers.filter((x) => istFotofeld(x) && x.beispiel === b).map((x) => x.gruppe || x.id))];
    for (const g of gruppen) {
      if (geloest(e, s.slot, g)) continue;
      if (!e.seiten[s.slot]) e.seiten[s.slot] = leer();
      const dort = e.seiten[s.slot].fotos[g];
      if (dort && dort.medium !== vorher) continue;
      e.seiten[s.slot].fotos[g] = { medium: foto.medium, name: foto.name, position: null, zoom: 1 };
      n++;
    }
  }
  return n;
}

/**
 * Fassungen mit Layoutänderungen, die nur im Entwurf stehen (außer der aktuellen).
 * id = Vorlage, key = Fassung im Entwurf; kopie: gehört zu einer verdoppelten Seite.
 */
export function weitereLayouts(e) {
  const kopien = new Set(e.seitenfolge.filter((s) => s.kopie).map((s) => s.id));
  return Object.entries(e.layouts || {}).map(([key, x]) => {
    const [slot, id] = key.split('|');
    return { id, key, kopie: kopien.has(slot), name: x.vorlage.name };
  });
}

/* ------------------------------------------------------------------ */
/* Fassungen einer Seite gemeinsam ändern (Paket 3, 22.11.2026)        */
/* ------------------------------------------------------------------ */

/** Die anderen Fassungen der aktuellen Seite (andere Formate und Fotostile). */
export function andereFassungen(e) {
  const k = aktuellerSchluessel(e);
  const slot = aktuelleSeitenId(e);
  return mitglieder(e).filter((m) => m.slot === slot && m.key !== k);
}

/** Gegenstück einer Ebene in einer anderen Fassung: gleiche Kennung, bei Texten sonst gleiche Rolle. */
function gegenstueck(v, l) {
  return v.layers.find((x) => x.id === l.id)
    || (l.type === 'text' ? v.layers.find((x) => x.type === 'text' && (x.slot || x.id) === (l.slot || l.id)) : null)
    || null;
}

/** Vorlage einer anderen Fassung ändern; was sich ändert, wird als Layout dieser Fassung gemerkt. */
function fassungAendern(e, m, aendern) {
  const v = vorlageFuer(e, m);
  if (!aendern(v)) return false;
  const alt = e.layouts[m.key];
  e.layouts[m.key] = { vorlage: v, version: alt ? alt.version : m.vorlage.version || 1 };
  return true;
}

/**
 * Gestaltung einer Ebene (Stand vorher → jetzt in der gezeigten Fassung) in alle anderen Fassungen
 * der Seite übernehmen. Liefert die Zahl der Fassungen, in denen sich etwas geändert hat.
 */
export function gestaltungInAlle(e, vorher, jetzt) {
  let n = 0;
  for (const m of andereFassungen(e)) {
    if (fassungAendern(e, m, (v) => {
      const ziel = gegenstueck(v, vorher);
      if (!ziel) return false;
      standardMerken(ziel);
      return gestaltungUebertragen(vorher, jetzt, ziel) > 0;
    })) n++;
  }
  return n;
}

/**
 * Eingefügte Ebene auch in die anderen Fassungen der Seite einfügen – Rahmen anteilig umgerechnet,
 * im Stapel über dem Gegenstück der Ebene darunter. Liefert die Zahl der Fassungen.
 */
export function einfuegenInAlle(e, l) {
  const i = e.vorlage.layers.findIndex((x) => x.id === l.id);
  const darunter = i > 0 ? e.vorlage.layers[i - 1] : null;
  let n = 0;
  for (const m of andereFassungen(e)) {
    if (fassungAendern(e, m, (v) => {
      if (v.layers.some((x) => x.id === l.id)) return false;
      const neu = ebeneUmrechnen(l, e.vorlage, v);
      const unten = darunter ? gegenstueck(v, darunter) : null;
      if (unten) v.layers.splice(v.layers.indexOf(unten) + 1, 0, neu);
      else if (darunter) v.layers.push(neu);
      else v.layers.unshift(neu);
      return true;
    })) n++;
  }
  return n;
}

/** Ebenen (vor dem Löschen festgehalten) auch in den anderen Fassungen der Seite löschen. Liefert die Zahl der Fassungen. */
export function loeschenInAlle(e, ebenen) {
  let n = 0;
  for (const m of andereFassungen(e)) {
    if (fassungAendern(e, m, (v) => {
      const weg = new Set(ebenen.map((l) => gegenstueck(v, l)).filter(Boolean));
      if (!weg.size) return false;
      v.layers = v.layers.filter((x) => !weg.has(x));
      return true;
    })) n++;
  }
  return n;
}
