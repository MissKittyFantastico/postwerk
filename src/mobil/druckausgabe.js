/**
 * Druckvorlagen am Handy speichern (Printmaterial; Entscheidung der Nutzerin 25.11.2026):
 *
 *  - Druck-PDF: Seite in exakter Größe (mm des Druckformats, wahlweise mit 3 mm Beschnitt wie am Rechner),
 *    Inhalt als Bild mit 300 dpi (A2-Plakate: Vorlage 150 dpi, gezeichnet im doppelten Maßstab).
 *  - PNG und JPEG: Vorlagengröße in Pixeln mit der Auflösung des Druckformats in der Datei (wie am Rechner).
 *  - Mehrere Seiten (Flyer außen/innen, verdoppelte Aushänge): ein PDF mit allen Seiten; Bilder je Seite eine
 *    Datei (-01, -02 …).
 *  - Markenprüfung im fertig gesetzten Dokument wie am Rechner; der Kontoname genügt auf einer Seite.
 */
import { rastern } from './bildausgabe.js';
import { jpegKodierer, pngKodierer, pdfBauen } from './kodieren.js';
import { druckVon, mitBeschnitt } from '../gemeinsam/formate.js';
import { kontonameJeDruckstueck } from '../gemeinsam/gestaltung.js';

/** Auflösung des Bildes im Druck-PDF (Entscheidung 25.11.2026). */
export const PDF_DPI = 300;
const QUALITAET = 0.93;

/**
 * @param {{ seiten: Array<{ vorlage, inhalt }>, art: 'pdf'|'png'|'jpeg', beschnitt?: boolean, dateiname: string,
 *           medienUrl, markenset, mindestschrift?: number }} a
 * @param {(text: string, anteil: number) => void} [fortschritt]
 * @returns {Promise<{ dateien: File[], befunde: Array, druck, breite: number, hoehe: number }>}
 */
export async function druckErzeugen({ seiten, art, beschnitt = false, dateiname, medienUrl, markenset, mindestschrift = 26 }, fortschritt = () => {}) {
  const mitRand = art === 'pdf' && beschnitt;
  const liste = seiten.map((s) => (mitRand ? { ...s, ...mitBeschnitt(s.vorlage, 3) } : { ...s, druck: druckVon(s.vorlage) }));
  if (!liste[0].druck) throw new Error('Die Vorlage hat kein Druckformat.');
  let befunde = [];
  const bilder = [];
  let masse = null;
  for (const [i, s] of liste.entries()) {
    const d = s.druck;
    const skala = art === 'pdf' ? PDF_DPI / d.dpi : 1;
    const breite = Math.round(s.vorlage.width * skala);
    const hoehe = Math.round(s.vorlage.height * skala);
    const kodierer = art === 'png' ? pngKodierer({ breite, hoehe, dpi: d.dpi }) : jpegKodierer({ breite, hoehe, dpi: art === 'pdf' ? PDF_DPI : d.dpi, qualitaet: QUALITAET });
    const seite = liste.length > 1 ? `Seite ${i + 1} von ${liste.length}: ` : '';
    const r = await rastern({ vorlage: s.vorlage, inhalt: s.inhalt, medienUrl, markenset, mindestschrift, platzhalter: true }, skala,
      (rgba, n) => kodierer.zeilen(rgba, n), (anteil) => fortschritt(`${seite}${Math.round(anteil * 100)} %`, (i + anteil) / liste.length));
    befunde = befunde.concat(liste.length > 1 ? r.befunde.map((b) => ({ ...b, text: `Seite ${i + 1}: ${b.text}` })) : r.befunde);
    const blob = await kodierer.fertig();
    bilder.push({ blob, breite, hoehe, d });
    masse = { breite, hoehe };
  }
  befunde = kontonameJeDruckstueck(befunde, liste.length);
  const basis = String(dateiname || 'druck').replace(/\.(jpg|png|pdf)$/i, '');
  let dateien;
  if (art === 'pdf') {
    const pdf = pdfBauen(await Promise.all(bilder.map(async (b) => ({ jpeg: new Uint8Array(await b.blob.arrayBuffer()), breite: b.breite, hoehe: b.hoehe, breiteMm: b.d.breiteMm, hoeheMm: b.d.hoeheMm }))), { titel: basis });
    dateien = [new File([pdf], basis + '.pdf', { type: 'application/pdf' })];
  } else {
    const endung = art === 'png' ? 'png' : 'jpg';
    dateien = bilder.map((b, i) => new File([b.blob], `${basis}${bilder.length > 1 ? '-' + String(i + 1).padStart(2, '0') : ''}.${endung}`, { type: b.blob.type }));
  }
  return { dateien, befunde, druck: liste[0].druck, ...masse };
}
