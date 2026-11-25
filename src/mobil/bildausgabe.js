/**
 * Bild im Browser erzeugen (Handy-Fassung). Am Rechner nimmt der Hauptprozess das fertig
 * aufgebaute Dokument als Bild auf; ein Browser kann das nicht. Hier wird dieselbe Darstellung
 * (darstellung.js) aufgebaut, als SVG mit eingebettetem HTML (foreignObject) auf eine
 * Zeichenfläche gezeichnet und als JPEG oder PNG ausgegeben. Schriften und Bilder werden dafür
 * als data:-Adressen eingebettet – ein SVG-Bild darf nichts nachladen.
 *
 * Wie am Rechner prüft die Markenprüfung (markenpruefung.js) das fertig gesetzte Dokument, bevor es
 * ausgegeben wird (Rückgabe befunde).
 *
 * Druck (Printmaterial): rastern() zeichnet in Streifen mit beliebigem Maßstab (z. B. 300 dpi) – ein iPhone
 * erlaubt Zeichenflächen nur bis 16,7 Mio. Pixel; kodieren.js setzt die Streifen zu einer Datei zusammen.
 */
import { aufbauen } from '../renderer/js/darstellung.js';
import { pruefen } from '../renderer/js/markenpruefung.js';
import { schriftenEinrichten, schriftenEingebettet, familienVon } from './schriften.js';
import { weichVorbereiten } from './weichzeichnen.js';
import { stricheErsetzen } from './striche.js';

/** Höchstfläche einer Zeichenfläche je Streifen (iPhone: 16.777.216; mit Abstand, wegen des Speichers kleiner). */
const STREIFEN_PIXEL = 4 * 1024 * 1024;

const alsDataUrl = (blob) => new Promise((ok, fehler) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => fehler(r.error);
  r.readAsDataURL(blob);
});

async function holen(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.blob();
}

/**
 * Bilder im Klon durch data:-Adressen ersetzen (gleiche Adresse nur einmal laden). Weichgezeichnete
 * Fotos werden vorab berechnet (weichzeichnen.js); dafür dient das Original im Dokument.
 */
async function bilderEinbetten(original, klon) {
  const cache = new Map();
  const quellen = [...original.querySelectorAll('img')];
  const ziele = [...klon.querySelectorAll('img')];
  for (let i = 0; i < ziele.length; i++) {
    if (await weichVorbereiten(quellen[i], ziele[i])) continue;
    const src = ziele[i].getAttribute('src');
    if (!src || src.startsWith('data:')) continue;
    if (!cache.has(src)) cache.set(src, holen(src).then(alsDataUrl));
    ziele[i].setAttribute('src', await cache.get(src));
  }
}

const XHTML = 'http://www.w3.org/1999/xhtml';

/**
 * Sehr große Schrift (gemessen 25.11.2026: WebKit zeichnet Schrift ab etwa 500 px in einem SVG-Bild nur als
 * Kasten, z. B. „5 €“ der Plakate mit 750–1.060 px; 400 px sind korrekt): Im Ausgabe-Dokument wird ein solcher
 * Text mit Schrift und Abständen geteilt durch k gesetzt und per CSS um k vergrößert. Ein Platzhalter in der
 * gemessenen Größe des Textes hält seine Lage im Layout fest. Gilt nur für die Bildausgabe, nicht für die Bühne.
 */
const SCHRIFT_GRENZE = 400;
function grosseSchriftTeilen(original, klon) {
  const quellen = [...original.querySelectorAll('.pw-text')];
  const ziele = [...klon.querySelectorAll('.pw-text')];
  quellen.forEach((o, i) => {
    const cs = getComputedStyle(o);
    const groesse = parseFloat(cs.fontSize);
    if (!(groesse > SCHRIFT_GRENZE) || cs.textShadow !== 'none') return;
    const k = Math.ceil(groesse / SCHRIFT_GRENZE);
    const t = ziele[i];
    const platz = document.createElementNS(XHTML, 'div');
    platz.setAttribute('style', `position:relative;flex:none;width:${o.offsetWidth}px;height:${o.offsetHeight}px;margin:${cs.margin};`);
    const zahl = (wert) => (wert === 'normal' ? 'normal' : `${parseFloat(wert) / k}px`);
    t.style.fontSize = `${groesse / k}px`;
    t.style.lineHeight = zahl(cs.lineHeight);
    t.style.letterSpacing = zahl(cs.letterSpacing);
    t.style.margin = '0';
    t.style.width = `${o.offsetWidth / k}px`;
    t.style.position = 'absolute';
    t.style.left = '0';
    t.style.top = '0';
    t.style.transform = `scale(${k})`;
    t.style.transformOrigin = '0 0';
    t.replaceWith(platz);
    platz.append(t);
  });
}

/**
 * Dokument aufbauen, prüfen und als eingebettetes HTML vorbereiten.
 * @returns {Promise<{ html: string, W: number, H: number, befunde: Array, aufbau }>}
 */
async function vorbereiten({ vorlage, inhalt = {}, medienUrl, mindestschrift = 26, platzhalter = true, leereZeilen, markenset = null }) {
  const W = vorlage.width;
  const H = vorlage.height;
  await schriftenEinrichten();
  const buehne = document.createElement('div');
  buehne.style.cssText = `position:fixed;left:-${W + 4000}px;top:0;width:${W}px;height:${H}px;overflow:hidden;`;
  document.body.append(buehne);
  try {
    const aufbau = aufbauen(buehne, vorlage, inhalt, { medienUrl, platzhalter, beispielfotos: false, mindestschrift, leereZeilen });
    await aufbau.fertig;
    // Markenprüfung im fertig gesetzten Dokument (wie am Rechner vor dem Export)
    const befunde = markenset ? pruefen(vorlage, inhalt, aufbau, markenset) : [];
    // Nach dem Aufbau (Einpassen, mitwachsende Schilder) den fertigen Stand übernehmen
    const klon = aufbau.wurzel.cloneNode(true);
    await bilderEinbetten(aufbau.wurzel, klon);
    // Gestrichelte Rahmen selbst zeichnen (striche.js); Listen vor dem Einfügen der SVGs bilden
    const alle = [...aufbau.wurzel.querySelectorAll('div')];
    const kopien = [...klon.querySelectorAll('div')];
    alle.forEach((e, i) => stricheErsetzen(e, kopien[i]));
    grosseSchriftTeilen(aufbau.wurzel, klon);
    const huelle = document.createElementNS(XHTML, 'div');
    huelle.setAttribute('style', `width:${W}px;height:${H}px;`);
    const stil = document.createElementNS(XHTML, 'style');
    stil.textContent = await schriftenEingebettet(familienVon(vorlage));
    huelle.append(stil, klon);
    return { html: new XMLSerializer().serializeToString(huelle), W, H, befunde, aufbau };
  } finally {
    buehne.remove();
  }
}

/**
 * Ausschnitt (x, y, w, h in Vorlagenpixeln) auf eine Zeichenfläche breite × hoehe zeichnen.
 * Safari (WebKit) entschlüsselt eingebettete Bilder eines SVG-Bildes erst nach dem ersten Zeichnen, nach und
 * nach; die ersten Ergebnisse sind unvollständig (gemessen: Fotos fehlen bis ~0,6 s). Darum neu zeichnen, bis
 * zwei Durchgänge gleich aussehen (höchstens ~4 s).
 */
async function zeichnen({ html, W, H }, ausschnitt, breite, hoehe) {
  const { x, y, w, h } = ausschnitt;
  // Ausschnitt und Maßstab: im HTML per CSS-Transformation, nicht über die viewBox – WebKit (Safari) wendet bei
  // eingebettetem HTML weder Versatz noch Skalierung der viewBox an (gemessen 25.11.2026: A3-Plakat in Streifen bis
  // 42 % abweichend, jeder Streifen vom Seitenanfang; A2-PDF mit 300 dpi in halber Größe). Das SVG hat die Pixelmaße
  // der Zeichenfläche.
  const sx = breite / w;
  const sy = hoehe / h;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${breite}" height="${hoehe}" viewBox="0 0 ${breite} ${hoehe}"><foreignObject x="0" y="0" width="${breite}" height="${hoehe}"><div xmlns="${XHTML}" style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;transform:scale(${sx},${sy}) translate(${-x}px,${-y}px);">${html}</div></foreignObject></svg>`;
  const bild = new Image();
  bild.decoding = 'sync';
  bild.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await bild.decode();
  const flaeche = document.createElement('canvas');
  flaeche.width = breite;
  flaeche.height = hoehe;
  const ctx = flaeche.getContext('2d', { willReadFrequently: true });
  const malen = () => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, breite, hoehe);
    ctx.drawImage(bild, 0, 0, breite, hoehe);
  };
  const stichprobe = () => {
    const d = ctx.getImageData(0, 0, breite, hoehe).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4 * 97) s = (s * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 2147483647;
    return s;
  };
  malen();
  let vorher = stichprobe();
  for (let n = 0, gleich = 0; n < 20 && gleich < 2; n++) {
    await new Promise((ok) => setTimeout(ok, 200));
    malen();
    const jetzt = stichprobe();
    gleich = jetzt === vorher ? gleich + 1 : 0;
    vorher = jetzt;
  }
  return flaeche;
}

/**
 * Vorlage mit Inhalt als Bild ausgeben (Social Media: Vorlagengröße, JPEG oder PNG).
 * @param {{ vorlage, inhalt, medienUrl, mindestschrift?, format?: 'jpeg'|'png', qualitaet?: number, markenset? }} a
 * @returns {Promise<{ blob: Blob, breite: number, hoehe: number, befunde: Array }>}
 */
export async function bildErzeugen({ format = 'jpeg', qualitaet = 0.93, ...a }) {
  const doc = await vorbereiten(a);
  const flaeche = await zeichnen(doc, { x: 0, y: 0, w: doc.W, h: doc.H }, doc.W, doc.H);
  const blob = await new Promise((ok, fehler) => flaeche.toBlob((b) => (b ? ok(b) : fehler(new Error('Das Bild ließ sich nicht erzeugen.'))), format === 'png' ? 'image/png' : 'image/jpeg', qualitaet));
  return { blob, breite: doc.W, hoehe: doc.H, befunde: doc.befunde };
}

/**
 * Vorlage im Maßstab skala in Streifen zeichnen und die Zeilen weitergeben (Druck).
 * @param {object} a  wie bildErzeugen (vorlage, inhalt, medienUrl, markenset …)
 * @param {number} skala  1 = Vorlagenpixel; 2 = doppelte Auflösung (z. B. A2 150 → 300 dpi)
 * @param {(rgba: Uint8ClampedArray, zeilen: number) => (void|Promise<void>)} jeStreifen
 * @param {(fertig: number) => void} [fortschritt]  Anteil 0–1
 * @returns {Promise<{ breite: number, hoehe: number, befunde: Array }>}
 */
export async function rastern(a, skala, jeStreifen, fortschritt = () => {}) {
  const doc = await vorbereiten(a);
  const breite = Math.round(doc.W * skala);
  const hoehe = Math.round(doc.H * skala);
  const streifen = Math.max(8, Math.floor(STREIFEN_PIXEL / breite / 8) * 8);
  for (let y0 = 0; y0 < hoehe; y0 += streifen) {
    const h = Math.min(streifen, hoehe - y0);
    const flaeche = await zeichnen(doc, { x: 0, y: y0 / skala, w: doc.W, h: h / skala }, breite, h);
    await jeStreifen(flaeche.getContext('2d').getImageData(0, 0, breite, h).data, h);
    flaeche.width = flaeche.height = 0; // Speicher sofort freigeben (WebKit)
    fortschritt(Math.min(1, (y0 + h) / hoehe));
  }
  return { breite, hoehe, befunde: doc.befunde };
}
