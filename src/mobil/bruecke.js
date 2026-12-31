/**
 * Brücke der Handy-Fassung: stellt window.postwerk im Browser bereit – dieselben Aufrufe und
 * dieselbe Antwortform ({ ok, daten, fehler }) wie am Rechner (src/main/preload.js), soweit
 * die Handy-Fassung sie braucht. So arbeiten kern.js, entwurf.js, satz.js und darstellung.js
 * unverändert.
 *
 * Daten (gebaut mit werkzeuge/mobil-bauen.js; „Grundstock sofort, Rest bei Bedarf“, 25.11.2026):
 *   daten/start.json         Bereiche (je Kachel), Vorschau-Vorlage je Kachel, Baukasten wie am Rechner
 *                            mit „passend“ (Symbolgrafik → Farbkombination, Drehung)
 *   daten/bereiche/….json    Vorlagen einer Kachel – erst, wenn die Kachel oder ein Entwurf daraus öffnet
 *   daten/druck.json         Plakat-/Urkunden- und Flyer-Bausteine, leere Flyerformate – erst für Druckvorlagen
 *   daten/medien/…           Grafiken einzeln; der Browser lädt nur, was gezeigt wird
 *   IndexedDB                Entwürfe, am Handy geänderte Vorlagen, eigene Fotos, Einstellungen, Redaktionsplan (speicher.js)
 * Einmal Geladenes legt der Service Worker ab (sw.js); danach geht es ohne Internet.
 *
 * Muss vor kern.js geladen werden (kern.js liest window.postwerk beim Laden): erst
 * `await bruecke.bereit()`, dann die Oberfläche importieren.
 */
import * as speicher from './speicher.js';
import { planaufrufe } from './plandateien.js';
import { markensetAufbauen } from '../gemeinsam/markenset.js';

const DATEN = new URL('daten/', document.baseURI);
const MEDIEN = new URL('medien/', DATEN);
const DESIGNSET = new URL('../gemeinsam/designset/', import.meta.url);

const ok = (daten) => ({ ok: true, daten });
const fehler = (e) => ({ ok: false, fehler: (e && e.message) || String(e) });
const sicher = (fn) => async (...a) => { try { return ok(await fn(...a)); } catch (e) { return fehler(e); } };
const tief = (o) => JSON.parse(JSON.stringify(o));
const neueId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const stand = { version: '', mitgeliefert: new Map(), fotos: new Map(), markenset: null, baukasten: null, bereiche: [], geladen: new Map(), grafiken: new Set() };

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

/** Grundstock (Übersicht, Baukasten), Markenset und eigene Fotos laden. */
export async function bereit() {
  const [start, tokens, mass, symbole] = await Promise.all([
    json(new URL('start.json', DATEN)),
    json(new URL('tokens.json', DESIGNSET)), json(new URL('massvorgaben.json', DESIGNSET)), json(new URL('symbole-index.json', DESIGNSET)),
  ]);
  for (const v of start.vertreter) stand.mitgeliefert.set(v.id, v);
  stand.version = start.version;
  stand.bereiche = start.bereiche;
  stand.grafiken = new Set(start.grafiken); // nur mitgelieferte Grafiken haben eine Adresse in daten/medien
  stand.baukasten = start.baukasten;
  stand.markenset = markensetAufbauen(tokens, mass, symbole, stand.baukasten.druckbausteine);
  await fotosAufraeumen();
  for (const name of await speicher.schluessel('fotos')) {
    const f = await speicher.holen('fotos', name);
    stand.fotos.set(name, URL.createObjectURL(new Blob([f.daten], { type: f.typ })));
  }
  window.postwerk = postwerk;
  return postwerk;
}

/** Eigene Fotos und eingefärbte Symbole, die weder ein Entwurf noch eine am Handy geänderte Vorlage nutzt, entfernen (Speicherplatz). */
async function fotosAufraeumen() {
  const genutzt = new Set();
  for (const e of [...await speicher.alle('entwuerfe'), ...await speicher.alle('vorlagen')]) {
    JSON.stringify(e, (k, w) => { if (k === 'medium' && typeof w === 'string') genutzt.add(w); return w; });
  }
  for (const name of await speicher.schluessel('fotos')) if (!genutzt.has(name)) await speicher.entfernen('fotos', name);
}

/** Einmal laden, bei Fehlschlag beim nächsten Mal neu versuchen. */
function einmal(schluessel, laden) {
  if (!stand.geladen.has(schluessel)) {
    const p = laden();
    p.catch(() => stand.geladen.delete(schluessel));
    stand.geladen.set(schluessel, p);
  }
  return stand.geladen.get(schluessel);
}

/** Vorlagen einer Kachel laden (beim ersten Mal aus dem Netz, danach aus der Ablage des Service Workers). */
function bereichLaden(kachel) {
  const b = stand.bereiche.find((x) => x.kachel === kachel);
  if (!b) return Promise.resolve(false);
  return einmal('bereich:' + kachel, async () => {
    const inhalt = await json(new URL(b.datei, document.baseURI));
    for (const v of inhalt.vorlagen) stand.mitgeliefert.set(v.id, v);
    return true;
  });
}

/** Adresse eines Mediums: eigenes Foto (Blob) oder mitgelieferte Grafik (Datei, lädt erst beim Zeigen). */
function medienUrl(name) {
  if (!name) return '';
  return stand.fotos.get(name) || (stand.grafiken.has(name) ? new URL(name, MEDIEN).href : '');
}

/** Name eines Fotos wie am Rechner: Prüfsumme des Inhalts (20 Zeichen) + Endung. */
async function fotoSpeichern(blob, endung) {
  const summe = new Uint8Array(await crypto.subtle.digest('SHA-1', await blob.arrayBuffer()));
  const name = [...summe].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 20) + '.' + endung;
  if (!stand.fotos.has(name)) {
    // Als Bytes + Typ, nicht als Blob: WebKit lehnt Blobs in IndexedDB teils ab (gemessen:
    // „BlobURLs are not yet supported“), ArrayBuffer geht überall.
    await speicher.setzen('fotos', name, { typ: blob.type || 'image/jpeg', daten: await blob.arrayBuffer() });
    stand.fotos.set(name, URL.createObjectURL(blob));
  }
  return name;
}

function entwurfKurz(e) {
  return { id: e.id, name: e.name, vorlageId: e.vorlageId, vorlageName: e.vorlage && e.vorlage.name, updatedAt: e.updatedAt, createdAt: e.createdAt, vorlage: e.vorlage, inhalt: e.inhalt, seitenfolge: e.seitenfolge };
}

const postwerk = {
  mobil: true,
  medienUrl,
  marke: { lesen: sicher(async () => stand.markenset) },
  vorlagen: {
    /** Mitgelieferte Vorlagen, am Handy geänderte überdecken sie. */
    liste: sicher(async () => {
      const eigen = new Map((await speicher.alle('vorlagen')).map((v) => [v.id, v]));
      const liste = [...stand.mitgeliefert.values()].map((v) => tief(eigen.get(v.id) || v));
      for (const [id, v] of eigen) if (!stand.mitgeliefert.has(id)) liste.push(tief(v));
      return liste;
    }),
    speichern: sicher(async (vorlage, grund) => {
      if (!vorlage || !vorlage.name) throw new Error('Die Vorlage braucht einen Namen.');
      const v = tief(vorlage);
      if (!v.id) v.id = neueId('vl');
      const alt = (await speicher.holen('vorlagen', v.id)) || stand.mitgeliefert.get(v.id);
      v.version = alt ? Math.max(Number(v.version) || 1, (Number(alt.version) || 1) + 1) : Number(v.version) || 1;
      v.aenderungsgrund = grund || 'Geändert';
      v.updatedAt = new Date().toISOString();
      if (!v.createdAt) v.createdAt = v.updatedAt;
      return speicher.setzen('vorlagen', v.id, v);
    }),
    /** Am Handy geänderte Vorlage wieder auf die mitgelieferte zurücksetzen. */
    /** Handy: Bereiche der Übersicht (je Kachel) mit Zahl der Vorlagen und Designs, Größe, Stand des Ladens. */
    bereiche: sicher(async () => stand.bereiche.map((b) => ({ ...b, geladen: stand.geladen.has('bereich:' + b.kachel) }))),
    /** Handy: Vorlagen einer Kachel laden; danach liefert liste() sie mit. */
    bereichLaden: sicher(async (kachel) => bereichLaden(kachel)),
    originalZuruecksetzen: sicher(async (id) => {
      await speicher.entfernen('vorlagen', id);
      return tief(stand.mitgeliefert.get(id) || null);
    }),
  },
  entwuerfe: {
    liste: sicher(async () => (await speicher.alle('entwuerfe')).map(entwurfKurz).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))),
    holen: sicher(async (id) => (await speicher.holen('entwuerfe', id)) || null),
    speichern: sicher(async (entwurf) => {
      const e = tief(entwurf);
      if (!e.id) e.id = neueId('ent');
      e.format = 'postwerk-entwurf/1';
      e.updatedAt = new Date().toISOString();
      if (!e.createdAt) e.createdAt = e.updatedAt;
      await speicher.setzen('entwuerfe', e.id, e);
      return { id: e.id, updatedAt: e.updatedAt, createdAt: e.createdAt };
    }),
    /** Ohne Rückfrage – die fragt die Oberfläche der Handy-Fassung selbst. */
    loeschen: sicher(async (id) => {
      await speicher.entfernen('entwuerfe', id);
      return { geloescht: id };
    }),
  },
  bibliothek: {
    /** Baukasten wie am Rechner (pw.bibliothek.baukasten), dazu „passend“. */
    baukasten: sicher(async () => stand.baukasten),
    /** Handy: Plakat-/Urkunden- und Flyer-Bausteine und leere Flyerformate in den Baukasten laden. */
    druckLaden: sicher(async () => einmal('druck', async () => {
      Object.assign(stand.baukasten, await json(new URL('druck.json', DATEN)));
      return true;
    })),
  },
  medien: {
    /** SVG-Text einer Grafik der Bibliothek (Symbol einfärben, wie am Rechner). */
    svg: sicher(async (name) => {
      if (!/^[\w-]+\.svg$/.test(String(name))) throw new Error('Nur SVG-Dateien der Medienablage.');
      const r = await fetch(new URL(name, MEDIEN));
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.text();
    }),
    /**
     * Foto oder eingefärbtes Symbol übernehmen (Blob, ArrayBuffer oder Bytes) – Aufruf wie am Rechner
     * (preload.js): ausDaten(daten, endung, name) → { name, medium }.
     */
    ausDaten: sicher(async (daten, endung, name) => {
      const typ = { png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp' }[endung] || 'image/jpeg';
      const blob = daten instanceof Blob ? daten : new Blob([daten], { type: typ });
      return { name: name || '', medium: await fotoSpeichern(blob, endung || 'jpg') };
    }),
  },
  einstellungen: {
    lesen: sicher(async () => (await speicher.holen('einstellungen', 'alle')) || {}),
    schreiben: sicher(async (werte) => {
      const neu = Object.assign((await speicher.holen('einstellungen', 'alle')) || {}, werte);
      await speicher.setzen('einstellungen', 'alle', neu);
      return neu;
    }),
  },
  plan: Object.fromEntries(Object.entries(planaufrufe).map(([name, fn]) => [name, sicher(fn)])),
  hilfe: { info: sicher(async () => ({ fassung: 'handy', version: stand.version })) },
  ereignisse: { beiMenue: () => {}, beiFortschritt: () => {} },
};
