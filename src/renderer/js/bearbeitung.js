/**
 * Elemente eines Entwurfs bearbeiten (Paket 3, 22.11.2026) – gemeinsam für das Studio am Rechner und
 * die Handy-Fassung: neues Element, einfügen (auch Bausteine aus mehreren Ebenen), verdoppeln, löschen,
 * stapeln, gruppieren, Symbol austauschen und einfärben.
 *
 * Jede Funktion ändert den Entwurf (zustand.entwurf), die Auswahl (zustand.auswahl, .markiert) und
 * meldet Gestaltung, Einfügen und Löschen der Fassungsfrage. Sichern und neu zeichnen macht der Aufrufer
 * (Rückgabe true/Ebene: geändert; false/null: nichts geändert).
 */
import { pw, zustand, neueId, pruefe, warnung } from './kern.js';
import { felderVorbelegen } from '../../gemeinsam/felder.js';
import { standardMerken } from '../../gemeinsam/gestaltung.js';
import { symbolVariante, symbolDatei, variantenFarben, svgFaerben, vorlagenDrehung } from '../../gemeinsam/symbolfarben.js';
import { gruppieren, gruppeAufheben, ebeneEinfuegen as einfuegenIn, ebenenEntfernen, grafikTauschen } from './anordnen.js';
import { ebeneKopieren } from './eigenschaften.js';
import * as fassungsfrage from './fassungsfrage.js';

/** Gewählte Ebenen: die Mehrfachauswahl (sonst die eine gewählte Ebene), um ganze Gruppen erweitert (außer „einzeln“). */
export function gewaehlte() {
  const e = zustand.entwurf;
  if (!e || !zustand.auswahl) return [];
  const ids = zustand.markiert && zustand.markiert.includes(zustand.auswahl) ? zustand.markiert : [zustand.auswahl];
  const verbuende = new Set(zustand.einzeln ? [] : e.vorlage.layers.filter((l) => ids.includes(l.id) && l.verbund).map((l) => l.verbund));
  return e.vorlage.layers.filter((l) => ids.includes(l.id) || (l.verbund && verbuende.has(l.verbund)));
}

/**
 * Ebene wählen (nur der Zustand; neu zeichnen macht der Aufrufer). `erweitern` (Umschalt am Rechner, „Mehrere
 * wählen“ am Handy): zur Auswahl hinzufügen oder herausnehmen. `einzeln` (Ebenenliste): nur diese Ebene, nicht
 * ihre ganze Gruppe.
 */
export function waehlen(id, { erweitern = false, einzeln = false } = {}) {
  const v = zustand.entwurf.vorlage;
  const ids = gewaehlte().map((l) => l.id);
  if (erweitern && id) {
    const l = v.layers.find((x) => x.id === id);
    const mit = einzeln || !l.verbund ? [id] : v.layers.filter((x) => x.verbund === l.verbund).map((x) => x.id);
    const neu = ids.includes(id) ? ids.filter((x) => !mit.includes(x)) : ids.concat(mit.filter((x) => !ids.includes(x)));
    zustand.markiert = neu.length > 1 ? neu : null;
    zustand.auswahl = neu.includes(id) ? id : neu[neu.length - 1] || null;
    zustand.einzeln = einzeln || zustand.einzeln;
  } else if (id && ids.length > 1 && ids.includes(id) && !einzeln) {
    zustand.auswahl = id;
  } else {
    zustand.markiert = null;
    zustand.auswahl = id;
    zustand.einzeln = einzeln;
  }
  if (zustand.ausschnitt && zustand.ausschnitt !== zustand.auswahl) zustand.ausschnitt = null;
  fassungsfrage.auswahlGewechselt(gewaehlte().map((l) => l.id));
}

/** Neues Element (Text, Foto, Fläche) im Raster des Markensets. Ein Textfeld ist gleich beschreibbar. */
export function neueEbene(typ) {
  const v = zustand.entwurf.vorlage;
  const ms = zustand.markenset;
  const rand = (ms && ms.raster && ms.raster.randLinks) || 70;
  const id = 'e' + neueId('');
  const box = { x: rand, y: Math.round(v.height * 0.4), w: v.width - 2 * rand, h: Math.round(v.height * 0.1) };
  if (typ === 'text') {
    return {
      id, type: 'text', name: 'Neuer Text', box, text: 'Text',
      font: { family: 'Nunito Sans', size: 34, weight: 800, lineHeight: 40.8, letterSpacing: 0, style: 'normal', transform: 'none' },
      color: '#FBF3E8', align: 'start', layout: { lines: 3, nowrap: false, verticalAlign: 'top', padding: { t: 0, r: 0, b: 0, l: 0 } },
      editable: true, autoFit: true, slot: id,
    };
  }
  if (typ === 'image') return { id, type: 'image', name: 'Neues Foto', box: Object.assign(box, { h: Math.round(v.height * 0.3) }), gruppe: id, role: 'main', fit: 'cover', editable: true };
  return { id, type: 'shape', name: 'Neue Fläche', box, fill: '#E07A45' };
}

/**
 * Fertige Ebene (neu, aus dem Baukasten oder als Kopie) oben einfügen und auswählen. Eine Liste
 * (Druckbaustein) wird in ihrer Stapelfolge eingefügt und als Ganzes gewählt. Rückgabe: die Ebenen.
 */
export function einfuegen(neu) {
  const e = zustand.entwurf;
  const liste = Array.isArray(neu) ? neu : [neu];
  if (!liste.length) return [];
  for (const l of liste) einfuegenIn(e.vorlage, l);
  felderVorbelegen(e.vorlage, e.inhalt);
  zustand.auswahl = liste[0].id;
  zustand.markiert = liste.length > 1 ? liste.map((l) => l.id) : null;
  zustand.einzeln = false;
  fassungsfrage.nachEinfuegen(liste, liste.length > 1 ? `Baustein (${liste.length} Ebenen)` : null);
  return liste;
}

/** Ebene verdoppeln (leicht versetzt, ohne Gruppe). */
export const verdoppeln = (l) => einfuegen(ebeneKopieren(l));

/** Ebenen löschen (die Fassungsfrage bietet an, sie auch in den anderen Fassungen zu löschen). */
export function loeschen(ids) {
  const e = zustand.entwurf;
  fassungsfrage.vorLoeschen(e.vorlage.layers.filter((l) => ids.includes(l.id)));
  ebenenEntfernen(e, ids);
  zustand.auswahl = null;
  zustand.markiert = null;
  zustand.ausschnitt = null;
}

/** Zwei Stellen im Stapel tauschen. */
export function tauschen(a, b) {
  const ebenen = zustand.entwurf.vorlage.layers;
  if (b < 0 || b >= ebenen.length) return false;
  [ebenen[a], ebenen[b]] = [ebenen[b], ebenen[a]];
  return true;
}

/** Eine Ebene nach vorn (1) oder hinten (-1). */
export function stapeln(l, richtung) {
  const i = zustand.entwurf.vorlage.layers.indexOf(l);
  return i >= 0 && tauschen(i, i + richtung);
}

/** Gewählte Ebenen zu einer Gruppe verbinden. */
export function auswahlGruppieren(liste) {
  if (liste.length < 2) return false;
  gruppieren(liste);
  zustand.einzeln = false;
  return true;
}

/** Gruppierung aufheben; einzelne Ebene: nur sie aus ihrer Gruppe lösen (eine verbleibende Ebene ebenso). */
export function gruppeLoesen(liste) {
  const v = zustand.entwurf.vorlage;
  const verbuende = new Set(liste.map((x) => x.verbund).filter(Boolean));
  if (!verbuende.size) return false;
  gruppeAufheben(liste);
  for (const id of verbuende) {
    const rest = v.layers.filter((x) => x.verbund === id);
    if (rest.length === 1) gruppeAufheben(rest);
  }
  return true;
}

/** Symbol (oder Grafik) gegen ein Element des Baukastens austauschen: gleiche Stelle, gleiche Größe. */
export function symbolErsetzen(l, neu) {
  fassungsfrage.vorStilAenderung(l);
  const r = grafikTauschen(zustand.entwurf.vorlage, l.id, neu);
  if (r) zustand.auswahl = r.id;
  return r;
}

/**
 * Symbol einfärben: SVG der Bibliothek in der Farbvariante des Symbols holen, Linie und Füllung
 * ersetzen, als eigenes Medium speichern (gemeinsam/symbolfarben.js).
 */
export async function symbolFaerben(l, farben, baukasten) {
  const variante = symbolVariante(l, baukasten);
  const datei = variante && symbolDatei(baukasten, l.symbol, variante);
  if (!datei) {
    warnung('Nicht einfärbbar', `Für Symbol ${l.symbol} liegt keine SVG-Datei in der Bibliothek.`);
    return false;
  }
  const svg = pruefe(await pw.medien.svg(datei), 'Das Symbol konnte nicht gelesen werden');
  if (svg == null) return false;
  const neu = svgFaerben(svg, variantenFarben(variante), farben);
  const r = pruefe(await pw.medien.ausDaten(new TextEncoder().encode(neu), 'svg', `symbol-${l.symbol}.svg`), 'Das Symbol konnte nicht eingefärbt werden');
  if (!r) return false;
  // Erstes Einfärben einer Vorlagengrafik: ihre Drehung übernehmen (die SVG der Bibliothek ist ungedreht)
  const grad = !l.symbolQuelle && !l.symbolVariante ? vorlagenDrehung(l, baukasten) : null;
  fassungsfrage.vorStilAenderung(l);
  standardMerken(l);
  l.medium = r.medium;
  if (grad) l.symbolDrehung = grad;
  l.symbolQuelle = variante.nr;
  l.symbolFarben = { linie: farben.linie, fuellung: farben.fuellung || null };
  delete l.grafikFehlt;
  return true;
}
