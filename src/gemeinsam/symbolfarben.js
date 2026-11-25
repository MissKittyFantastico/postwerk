/**
 * Symbole frei einfärben (Paket 3, Entscheidung 22.11.2026; bestätigt 23.11.2026).
 *
 * Symbol-Bibliothek seit 23.11.2026 (Schema ahe-symbole/1.0): 101 Symbole × 14 Farbkombinationen
 * als SVG. Eine Kombination (Variante) heißt wie ihr Ordner, z. B. „mit-fuellung--navy-orange“;
 * modus 'mit' (Kontur + Fläche), 'navy' (nur eine Fläche, Regel für Navy-Hintergründe), 'ohne'.
 * Jede SVG hat genau zwei Farben: Kontur (fg) und Fläche (acc) – gemessen an allen 1.414 Dateien.
 * Einfärben = diese beiden Farbwerte im SVG ersetzen; das Ergebnis wird als eigenes Medium
 * gespeichert, so zeichnen Studio, Export und Handy es ohne Sonderweg.
 *
 * Symbole aus Vorlagen sind PNG-Grafiken, die Zeichnung darin oft leicht gedreht. Kombination und
 * Drehung kennt der Baukasten über „passend“ (bibliothek/symbol-passend.json). Die PNG bleibt, bis
 * eine Farbe geändert wird – dann tritt das SVG der Bibliothek an ihre Stelle, mit derselben Drehung
 * (symbolDrehung, in der Darstellung um die Bildmitte).
 */

/** Varianten der früheren Bibliothek (88 × 12 × mit/ohne, bis 22.11.2026) → Kombination. */
const FRUEHER = {
  '01|mit': 'mit-fuellung--navy-orange', '01|ohne': 'ohne-fuellung--navy', '02|mit': 'mit-fuellung--navy-mint', '02|ohne': 'ohne-fuellung--navy',
  '03|mit': 'mit-fuellung--navy-terrakotta', '03|ohne': 'ohne-fuellung--navy', '04|mit': 'mit-fuellung--terrakotta-orange', '04|ohne': 'ohne-fuellung--terrakotta',
  '05|mit': 'mit-fuellung--navy-creme', '05|ohne': 'ohne-fuellung--navy', '06|mit': 'mit-fuellung--navy-orange', '06|ohne': 'ohne-fuellung--navy',
  '07|mit': 'mit-fuellung-fuer-navy--creme-orange', '07|ohne': 'ohne-fuellung--creme', '08|mit': 'mit-fuellung-fuer-navy--mint-orange', '08|ohne': 'ohne-fuellung--mint',
  '09|mit': 'mit-fuellung-fuer-navy--creme-mint', '09|ohne': 'ohne-fuellung--creme', '10|mit': 'mit-fuellung-fuer-navy--orange-creme', '10|ohne': 'ohne-fuellung--orange',
  '11|mit': 'mit-fuellung--navy-creme', '11|ohne': 'ohne-fuellung--navy', '12|mit': 'mit-fuellung--navy-mint', '12|ohne': 'ohne-fuellung--navy',
};

/** Kombination (Ordnername) aus einer gespeicherten Angabe – auch aus der früheren Form „NN|mit“. */
const kombiVon = (angabe) => (angabe && FRUEHER[angabe]) || angabe || null;

/** Eintrag einer Vorlagengrafik in „passend“: { kombi, drehung } (früher nur „NN|mit“). */
const passendVon = (baukasten, medium) => {
  const p = baukasten && baukasten.passend && baukasten.passend[medium];
  return typeof p === 'string' ? { kombi: kombiVon(p), drehung: null } : p || null;
};

/** Kombination einer Symbolebene: Variante aus dem Baukasten ({ nr, name, fg, acc, modus }) oder null. */
export function symbolVariante(l, baukasten) {
  if (!l || !l.symbol || !baukasten || !baukasten.symbole) return null;
  const p = passendVon(baukasten, l.medium);
  const nr = kombiVon(l.symbolQuelle || l.symbolVariante) || (p && p.kombi);
  return baukasten.symbole.varianten.find((v) => v.nr === nr) || null;
}

/** Drehung der Zeichnung in der Vorlagengrafik (Grad; null = unbekannt). */
export const vorlagenDrehung = (l, baukasten) => {
  const p = passendVon(baukasten, l.medium);
  return p ? p.drehung : null;
};

/** SVG-Datei der Bibliothek zu einem Symbol in einer Kombination (Medienname) oder null. */
export function symbolDatei(baukasten, symbol, variante) {
  const s = baukasten && baukasten.symbole;
  return (s && variante && s.dateien[`${variante.nr}|${symbol}`]) || null;
}

/** Farben einer Kombination: { linie, fuellung } (fuellung null ohne Fläche). */
export const variantenFarben = (variante) => ({ linie: variante.fg, fuellung: variante.acc || null });

/** Aktuelle Farben einer Symbolebene (frei gewählt oder die ihrer Kombination). */
export function symbolFarben(l, baukasten) {
  if (l.symbolFarben) return l.symbolFarben;
  const v = symbolVariante(l, baukasten);
  return v ? variantenFarben(v) : null;
}

/** Farben im SVG-Text ersetzen (gleichzeitig, damit sich Kontur und Fläche tauschen lassen). */
export function svgFaerben(svg, alt, neu) {
  const tausch = new Map();
  if (alt.linie && neu.linie) tausch.set(alt.linie.toUpperCase(), neu.linie.toUpperCase());
  if (alt.fuellung && neu.fuellung) tausch.set(alt.fuellung.toUpperCase(), neu.fuellung.toUpperCase());
  return svg.replace(/#[0-9a-fA-F]{6}\b/g, (h) => tausch.get(h.toUpperCase()) || h);
}
