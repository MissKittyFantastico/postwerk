/**
 * Plandokument (Postwerk 2.1.0): Redaktionsplan, Tierliste, Ideen und private Notizen als ein Dokument, dazu der
 * Austausch per Datei („alle tauschen Dateien“, Entscheidung der Nutzerin 18.12.2026). Rechner und Handy rechnen gleich;
 * sie unterscheiden sich nur darin, wo das Dokument liegt (Datei bzw. IndexedDB).
 *
 *   { format, geraet, name, sammlungen: { eintraege, kampagnen, tiere, ideen }, privat: { tage: { datum: text }, notiz } }
 *   Sammlung: { kennung: { w: { feld: wert }, z: { feld: [stempel, frühere Stempel …] } } }
 *
 * Zusammengeführt wird je Feld. Jede Änderung trägt einen Stempel (Zeit + Gerät) und kennt die Stempel, auf denen sie
 * aufbaut. Kennt eine Seite den Stand der anderen, ist es eine Weiterentwicklung („geändert“); kennen sich beide nicht,
 * haben beide dasselbe Feld geändert („bei beiden geändert“) und die neuere Änderung gilt.
 * Felder ohne Stempel stammen aus der Jahresanlage; jede Änderung geht ihnen vor.
 */
import { ARTEN, STATUS, istDatum, jahresplan, heute, statusAusBeitraegen } from './redaktionsplan.js';
import { nameInPostwerk } from './vorlagenverweise.js';

const FORMAT = 'postwerk-plan/1';
/** Erste Zeile der Austauschdatei (RP17). */
const KOPFZEILE = 'Postwerk-Plan – bitte in Postwerk über „Plan einspielen …“ öffnen.';
const FRUEHERE_MAX = 12;
const ENTFERNT = '_entfernt';

/** Erlaubte Felder je Sammlung mit Höchstlänge; alles andere wird beim Ändern und Einspielen verworfen. */
const FELDER = {
  eintraege: { datum: 10, zeitIg: 5, zeitFb: 5, art: 20, inhalt: 300, vorlagen: 20, kampagne: 80, tier: 60, status: 20, verantwortlich: 80, notiz: 2500 },
  kampagnen: { name: 80, start: 10, ende: 10, worum: 300, ablauf: 600, vorlagen: 20, ziel: 80, ergebnis: 80 },
  tiere: { name: 80, notiz: 500, zuletzt: 10 },
  ideen: { text: 500, von: 80, angelegt: 10, bestaetigt: 10, erledigt: 1 },
};
/** Höchstlängen der Texte außerhalb der Sammlungen. */
const PRIVAT = { tag: 2500, notiz: 20000, name: 40 };
/** Höchstlänge für das Eingabefeld, damit Postwerk nichts unbemerkt kürzt. */
export const hoechstlaenge = (sammlung, feld) => (sammlung === 'privat' ? PRIVAT : FELDER[sammlung])[feld];
/** Felder, die nur auf diesem Gerät gelten: Verknüpfung mit Entwurf und Beiträgen, Status vor dem Einplanen. */
export const NUR_HIER = ['entwurfId', 'beitragIds', 'statusVorher'];
export const SAMMLUNGEN = Object.keys(FELDER);
/** Ohne diese Angaben gibt es den Datensatz nicht; ein geleertes Feld behält beim Ändern seinen Wert. */
const PFLICHT = { eintraege: ['datum', 'inhalt'], kampagnen: ['name', 'start', 'ende'], tiere: ['name'], ideen: ['text'] };

const UHRZEIT = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Zulässige Werte je Feld; anderes wird durch den Ersatz ersetzt. */
const PRUEFUNG = Object.assign(
  Object.fromEntries(['datum', 'start', 'ende', 'zuletzt', 'angelegt', 'bestaetigt'].map((f) => [f, { ok: istDatum, sonst: '' }])),
  Object.fromEntries(['zeitIg', 'zeitFb'].map((f) => [f, { ok: (t) => UHRZEIT.test(t), sonst: '' }])),
  { status: { ok: (t) => STATUS.includes(t), sonst: 'Offen' }, art: { ok: (t) => ARTEN.includes(t), sonst: 'Anlass' } }
);

export function neuesDokument(geraet) {
  return { format: FORMAT, geraet, name: '', sammlungen: Object.fromEntries(SAMMLUNGEN.map((s) => [s, {}])), privat: { tage: {}, notiz: '' } };
}

const zufall = () => Math.random().toString(36).slice(2, 8);
export const neueKennung = () => Date.now().toString(36) + zufall();
/** Stempel einer Änderung; das Gerät macht ihn eindeutig, die Zeit steht vorn und entscheidet. */
const stempelJetzt = (dok, jetzt) => `${jetzt.toISOString()}~${dok.geraet}`;
const zeitAusStempel = (stempel) => (stempel || '').split('~')[0];

function wertSaeubern(sammlung, feld, wert) {
  const laenge = FELDER[sammlung][feld];
  if (feld === 'vorlagen') return (Array.isArray(wert) ? wert : []).map((x) => nameInPostwerk(String(x).slice(0, 120))).slice(0, laenge);
  const text = String(wert == null ? '' : wert).slice(0, laenge);
  const p = PRUEFUNG[feld];
  return p && !p.ok(text) ? p.sonst : text;
}

const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const juengster = (z) => Object.entries(z).filter(([f]) => f !== ENTFERNT).reduce((m, [, s]) => (s[0] > m ? s[0] : m), '');
/** Entfernt ist ein Datensatz, solange danach niemand etwas an ihm geändert hat. */
const istEntfernt = (d) => Boolean(d.w[ENTFERNT]) && d.z[ENTFERNT][0] > juengster(d.z);

/** Jeder gelesene Datensatz hat alle Felder, auch wenn eine fremde Datei welche auslässt. */
const LEER = Object.fromEntries(SAMMLUNGEN.map((s) => [s, () => Object.fromEntries(Object.keys(FELDER[s]).map((f) => [f, f === 'vorlagen' ? [] : '']))]));

/** Datensätze einer Sammlung als einfache Objekte { id, …felder } (ohne entfernte). */
export function lesen(dok, sammlung) {
  return Object.entries(dok.sammlungen[sammlung]).filter(([, d]) => !istEntfernt(d)).map(([id, d]) => Object.assign({ id }, LEER[sammlung](), d.w));
}

export function holen(dok, sammlung, id) {
  const d = dok.sammlungen[sammlung][id];
  return d && !istEntfernt(d) ? Object.assign({ id }, d.w) : null;
}

function feldSetzen(d, feld, wert, stempel) {
  if (gleich(d.w[feld], wert)) return false;
  d.w[feld] = wert;
  d.z[feld] = [stempel, ...(d.z[feld] || [])].slice(0, FRUEHERE_MAX);
  return true;
}

/** Felder ändern; unbekannte Felder werden verworfen. Liefert true, wenn sich etwas geändert hat. */
export function aendern(dok, sammlung, id, felder, jetzt = new Date()) {
  const d = dok.sammlungen[sammlung][id];
  if (!d) return false;
  const stempel = stempelJetzt(dok, jetzt);
  let geaendert = false;
  for (const [feld, wert] of Object.entries(felder)) {
    if (sammlung === 'eintraege' && NUR_HIER.includes(feld)) { geaendert = !gleich(d.w[feld], wert) || geaendert; d.w[feld] = wert; continue; }
    if (!(feld in FELDER[sammlung])) continue;
    const sauber = wertSaeubern(sammlung, feld, wert);
    if (PFLICHT[sammlung].includes(feld) && !sauber.trim()) continue;
    geaendert = feldSetzen(d, feld, sauber, stempel) || geaendert;
  }
  if (sammlung === 'eintraege') tierGezeigt(dok, d.w, stempel);
  return geaendert;
}

/** Steht ein Eintrag mit Tier auf „Veröffentlicht“, trägt die Tierliste das Datum ein (nie ein früheres). */
function tierGezeigt(dok, eintrag, stempel) {
  const tier = eintrag.status === 'Veröffentlicht' && eintrag.tier ? dok.sammlungen.tiere[eintrag.tier] : null;
  if (tier && eintrag.datum > (tier.w.zuletzt || '')) feldSetzen(tier, 'zuletzt', eintrag.datum, stempel);
}

export function anlegen(dok, sammlung, felder, jetzt = new Date(), id = neueKennung()) {
  const fehlt = PFLICHT[sammlung].find((f) => !wertSaeubern(sammlung, f, felder[f]).trim());
  if (fehlt) throw new Error('Pflichtangabe fehlt: ' + fehlt);
  dok.sammlungen[sammlung][id] = { w: {}, z: {} };
  aendern(dok, sammlung, id, felder, jetzt);
  return id;
}

/** Entfernen gilt immer nach dem letzten Stand, auch wenn der von einem Gerät mit vorgehender Uhr stammt. */
export function entfernen(dok, sammlung, id, jetzt = new Date()) {
  const d = dok.sammlungen[sammlung][id];
  if (!d) return false;
  const danach = Date.parse(juengster(d.z).split('~')[0]) + 1 || 0;
  return feldSetzen(d, ENTFERNT, true, stempelJetzt(dok, new Date(Math.max(jetzt.getTime(), danach))));
}

/** Entfernen rückgängig machen. */
export function zurueckholen(dok, sammlung, id, jetzt = new Date()) {
  const d = dok.sammlungen[sammlung][id];
  return Boolean(d) && feldSetzen(d, ENTFERNT, false, stempelJetzt(dok, jetzt));
}

/** Jahr nach den Regeln anlegen; vorhandene Einträge des Jahres bleiben unverändert. Liefert die Zahl neuer Einträge. */
export function jahrAnlegen(dok, jahr) {
  const plan = jahresplan(jahr);
  let neu = 0;
  for (const sammlung of ['eintraege', 'kampagnen']) {
    for (const { id, ...felder } of plan[sammlung]) {
      if (dok.sammlungen[sammlung][id]) continue;
      dok.sammlungen[sammlung][id] = { w: Object.fromEntries(Object.entries(felder).map(([f, w]) => [f, wertSaeubern(sammlung, f, w)])), z: {} };
      if (sammlung === 'eintraege') neu++;
    }
  }
  return neu;
}

export const jahreMitPlan = (dok) => [...new Set(lesen(dok, 'eintraege').map((e) => Number(e.datum.slice(0, 4))))].filter(Boolean).sort();

export function tagesnotizSetzen(dok, datum, text) {
  const t = String(text || '').trim().slice(0, PRIVAT.tag);
  if (!istDatum(datum)) return;
  if (t) dok.privat.tage[datum] = t; else delete dok.privat.tage[datum];
}
/** Name oder Kürzel für Dateiname und Ideen (RP18). */
export function nameSetzen(dok, name) { dok.name = String(name || '').trim().slice(0, PRIVAT.name); }
export function freieNotizSetzen(dok, text) { dok.privat.notiz = String(text || '').slice(0, PRIVAT.notiz); }

/**
 * Status aus den verknüpften Beiträgen übernehmen. beitraege: alle Datensätze des Planers. Entfernte Beiträge lösen die
 * Verknüpfung; ohne Beitrag gilt wieder der Status von vorher. Liefert true, wenn sich etwas geändert hat.
 */
export function mitBeitraegenAbgleichen(dok, beitraege, jetzt = new Date()) {
  const nachId = new Map(beitraege.map((b) => [b.id, b]));
  let geaendert = false;
  for (const e of lesen(dok, 'eintraege')) {
    // „Entfällt“ setzt nur ein Mensch – das bleibt, auch wenn noch ein Beitrag wartet
    if (!(e.beitragIds || []).length || e.status === 'Entfällt') continue;
    const vorhandene = e.beitragIds.filter((id) => nachId.has(id));
    const status = statusAusBeitraegen(vorhandene.map((id) => nachId.get(id))) || e.statusVorher || 'In Arbeit';
    geaendert = aendern(dok, 'eintraege', e.id, { beitragIds: vorhandene, status }, jetzt) || geaendert;
  }
  return geaendert;
}

/** Eintrag mit neuen Beiträgen verknüpfen (Einplanen oder Veröffentlichen aus dem Studio). */
export function beitraegeVerknuepfen(dok, eintragId, beitragIds) {
  const e = holen(dok, 'eintraege', eintragId);
  if (!e) return false;
  const bisher = e.beitragIds || [];
  return aendern(dok, 'eintraege', eintragId, { beitragIds: [...new Set([...bisher, ...beitragIds])], statusVorher: bisher.length ? e.statusVorher : e.status });
}

/* ------------------------------------------------------------------ */
/* Austausch per Datei                                                  */
/* ------------------------------------------------------------------ */

const ohneHier = (w) => Object.fromEntries(Object.entries(w).filter(([f]) => !NUR_HIER.includes(f)));

export const dateiname = (name, tag = heute()) => `Postwerk-Plan_${tag}_${String(name || '').normalize('NFC').replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '') || 'Plan'}.txt`;

/** Inhalt der Austauschdatei: Plan, Tierliste und Ideen; Privates und Verknüpfungen bleiben hier. */
export function dateiErzeugen(dok, jetzt = new Date()) {
  const sammlungen = Object.fromEntries(SAMMLUNGEN.map((s) => [s, Object.fromEntries(Object.entries(dok.sammlungen[s]).map(([id, d]) => [id, { w: ohneHier(d.w), z: d.z }]))]));
  const inhalt = JSON.stringify({ format: FORMAT, von: dok.name, stand: jetzt.toISOString(), sammlungen });
  return `${KOPFZEILE}\n${inhalt}\n`;
}

/** Größte Datei, die eingelesen wird (ein Jahresplan hat rund 100 KB). */
export const DATEI_MAX = 20 * 1024 * 1024;
/** Texte RP21 */
export const DATEIFEHLER = {
  fremd: 'Diese Datei ist kein Postwerk-Plan. Bitte die Datei wählen, die aus „Plan teilen“ stammt.',
  neuer: 'Diese Datei stammt aus einer neueren Fassung. Bitte zuerst Postwerk aktualisieren.',
  unvollstaendig: 'Die Datei ist unvollständig. Bitte noch einmal schicken lassen.',
};

const STEMPEL = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z~[\w-]{1,40}$/;

/** Datei prüfen und lesen: nur bekannte Felder, geprüfte Werte und Stempel. Wirft einen Fehler aus DATEIFEHLER. */
export function dateiLesen(text) {
  const inhalt = String(text || '').replace(/^\uFEFF/, '');
  const start = inhalt.indexOf('{');
  if (start < 0 || !inhalt.startsWith(KOPFZEILE.slice(0, 13))) throw new Error(DATEIFEHLER.fremd);
  let d;
  try { d = JSON.parse(inhalt.slice(start)); } catch { throw new Error(DATEIFEHLER.unvollstaendig); }
  const fassung = /^postwerk-plan\/(\d+)$/.exec(d.format || '');
  if (!fassung || !d.sammlungen) throw new Error(DATEIFEHLER.fremd);
  if (Number(fassung[1]) > 1) throw new Error(DATEIFEHLER.neuer);
  const sammlungen = {};
  for (const s of SAMMLUNGEN) {
    sammlungen[s] = {};
    for (const [id, satz] of Object.entries(d.sammlungen[s] || {})) {
      // Kennungen wie „constructor“ gibt es an jedem Objekt schon
      if (!/^[\w-]{1,60}$/.test(id) || id in {} || !satz || !satz.w || typeof satz.w !== 'object') continue;
      const w = {}; const z = {};
      for (const feld of [...Object.keys(FELDER[s]), ENTFERNT]) {
        if (!(feld in satz.w)) continue;
        w[feld] = feld === ENTFERNT ? satz.w[feld] === true : wertSaeubern(s, feld, satz.w[feld]);
        const folge = (satz.z && Array.isArray(satz.z[feld]) ? satz.z[feld] : []).filter((x) => STEMPEL.test(x)).slice(0, FRUEHERE_MAX);
        if (folge.length) z[feld] = folge;
      }
      if (w[ENTFERNT] && !z[ENTFERNT]) delete w[ENTFERNT];
      if (PFLICHT[s].some((f) => !(w[f] || '').trim())) continue;
      sammlungen[s][id] = { w, z };
    }
  }
  return { von: String(d.von || '').slice(0, 80), stand: String(d.stand || ''), sammlungen };
}

/** Ein Feld beider Seiten vergleichen: 'gleich' | 'hier' (unseres bleibt) | 'dort' (ihres gilt); beide: unabhängig geändert. */
function feldVergleich(hier, dort, feld) {
  const h = hier.z[feld] || []; const d = dort.z[feld] || [];
  if (!(feld in dort.w) || gleich(hier.w[feld], dort.w[feld])) return { gilt: 'gleich' };
  if (!d.length) return { gilt: 'hier' };
  if (!h.length || d.includes(h[0])) return { gilt: 'dort' };
  if (h.includes(d[0])) return { gilt: 'hier' };
  return { gilt: d[0] > h[0] ? 'dort' : 'hier', beide: true };
}

/**
 * Datei gegen das Dokument halten, ohne etwas zu ändern: { neu, geaendert, entfernt, beide } mit
 * { sammlung, id, satz, felder: [{ feld, hier, dort }] } bzw. bei „beide“ { …, feld, hier, dort, zeitHier, zeitDort, gilt }.
 */
export function vergleichen(dok, datei) {
  const r = { neu: [], geaendert: [], entfernt: [], beide: [] };
  for (const sammlung of SAMMLUNGEN) {
    for (const [id, dort] of Object.entries(datei.sammlungen[sammlung])) {
      const hier = dok.sammlungen[sammlung][id];
      const wegDort = istEntfernt(dort);
      if (!hier) { if (!wegDort) r.neu.push({ sammlung, id, satz: Object.assign({ id }, dort.w) }); continue; }
      const wegHier = istEntfernt(hier);
      const danach = zusammengefuehrt(hier, dort);
      const satz = Object.assign({ id }, danach.w);
      if (istEntfernt(danach)) { if (!wegHier) r.entfernt.push({ sammlung, id, satz: Object.assign({ id }, hier.w) }); continue; }
      if (wegHier) { r.neu.push({ sammlung, id, satz }); continue; }
      const felder = [];
      for (const feld of Object.keys(dort.w)) {
        if (feld === ENTFERNT) continue;
        const v = feldVergleich(hier, dort, feld);
        if (v.beide) r.beide.push({ sammlung, id, satz, feld, hier: hier.w[feld], dort: dort.w[feld], zeitHier: zeitAusStempel(hier.z[feld][0]), zeitDort: zeitAusStempel(dort.z[feld][0]), gilt: v.gilt });
        else if (v.gilt === 'dort') felder.push({ feld, hier: hier.w[feld], dort: dort.w[feld] });
      }
      if (felder.length) r.geaendert.push({ sammlung, id, satz, felder });
    }
  }
  return r;
}

export const nichtsNeues = (v) => !v.neu.length && !v.geaendert.length && !v.entfernt.length && !v.beide.some((b) => b.gilt === 'dort');

function zusammengefuehrt(hier, dort) {
  const w = Object.assign({}, hier.w); const z = Object.assign({}, hier.z);
  for (const feld of Object.keys(dort.w)) {
    const h = hier.z[feld] || []; const d = dort.z[feld] || [];
    const { gilt } = feldVergleich(hier, dort, feld);
    const dortGilt = gilt === 'dort' || (gilt === 'gleich' && (d[0] || '') > (h[0] || ''));
    if (dortGilt) w[feld] = dort.w[feld];
    // Vorn der Stempel des geltenden Werts, dahinter alle bekannten – so bleibt erkennbar, worauf diese Fassung aufbaut
    if (d.length) z[feld] = [...new Set(dortGilt ? [...d, ...h] : [...h, ...d])].slice(0, FRUEHERE_MAX);
  }
  return { w, z };
}

/** Datei übernehmen; Privates und Verknüpfungen auf diesem Gerät bleiben. */
export function uebernehmen(dok, datei) {
  for (const sammlung of SAMMLUNGEN) {
    const ziel = dok.sammlungen[sammlung];
    for (const [id, dort] of Object.entries(datei.sammlungen[sammlung])) ziel[id] = ziel[id] ? zusammengefuehrt(ziel[id], dort) : { w: Object.assign({}, dort.w), z: Object.assign({}, dort.z) };
  }
}

/** Früheren Stand der geteilten Listen wiederherstellen; Privates und Verknüpfungen bleiben, wie sie jetzt sind. */
export function standZuruecksetzen(dok, vorher) {
  const jetzt = dok.sammlungen.eintraege;
  dok.sammlungen = vorher.sammlungen;
  for (const [id, d] of Object.entries(dok.sammlungen.eintraege)) {
    for (const f of NUR_HIER) if (jetzt[id] && jetzt[id].w[f] !== undefined) d.w[f] = jetzt[id].w[f];
  }
}

/** Gelesenes Dokument prüfen (Datei am Rechner, IndexedDB am Handy); fehlt oder fehlerhaft → neues Dokument. */
export function dokumentAus(gespeichert, geraet) {
  if (!gespeichert || gespeichert.format !== FORMAT || !gespeichert.sammlungen) return neuesDokument(geraet);
  const leer = neuesDokument(gespeichert.geraet || geraet);
  return Object.assign(leer, gespeichert, { sammlungen: Object.assign(leer.sammlungen, gespeichert.sammlungen), privat: Object.assign(leer.privat, gespeichert.privat) });
}
