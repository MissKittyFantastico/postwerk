/**
 * Dateien für den Druck am Handy schreiben (Entscheidung der Nutzerin 25.11.2026: Druck-PDF in exakter Größe,
 * Inhalt als 300-dpi-Bild; PNG und JPEG mit dpi-Angabe).
 *
 * Warum eigene Kodierer: Ein iPhone erlaubt Zeichenflächen nur bis 16.777.216 Pixel (4096²); ein A3-Plakat hat
 * 3508 × 4961 = 17,4 Mio. Pixel, ein A2-Plakat mit 300 dpi 34,8 Mio. Das Bild wird deshalb in Streifen
 * gezeichnet (bildausgabe.js) und hier Zeile für Zeile zu einer Datei zusammengesetzt – ohne dass es je
 * ganz im Speicher liegt.
 *
 *   jpegKodierer({ breite, hoehe, dpi, qualitaet })  → { zeilen(rgba, anzahl), fertig() → Blob }
 *   pngKodierer({ breite, hoehe, dpi })              → { async zeilen(rgba, anzahl), fertig() → Promise<Blob> }
 *   pdfBauen(seiten, { titel })                      → Blob; seiten: [{ jpeg: Uint8Array, breite, hoehe, breiteMm, hoeheMm }]
 *
 * zeilen() nimmt RGBA-Daten ganzer Zeilen (Uint8ClampedArray, z. B. aus getImageData), beliebig viele auf einmal.
 * JPEG: Grundverfahren (baseline) nach ITU T.81 mit den Standardtabellen aus Anhang K, ohne Farbunterabtastung
 * (4:4:4, scharfe Schrift). PNG: RGB 8 bit, Filter Paeth, deflate über CompressionStream des Browsers.
 */

/* ------------------------------------------------------------------ */
/* JPEG                                                                */
/* ------------------------------------------------------------------ */

// Stelle jedes Koeffizienten (Zeilenfolge) in der Zickzack-Folge
const ZICKZACK = [
  0, 1, 5, 6, 14, 15, 27, 28, 2, 4, 7, 13, 16, 26, 29, 42, 3, 8, 12, 17, 25, 30, 41, 43, 9, 11, 18, 24, 31, 40, 44, 53,
  10, 19, 23, 32, 39, 45, 52, 54, 20, 22, 33, 38, 46, 51, 55, 60, 21, 34, 37, 47, 50, 56, 59, 61, 35, 36, 48, 49, 57, 58, 62, 63,
];
// Quantisierung Helligkeit und Farbe (T.81 Anhang K.1, Zeilenfolge)
const Q_HELL = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const Q_FARBE = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
  ...new Array(32).fill(99)];
// Huffman-Tabellen (T.81 Anhang K.3): Anzahl Codes je Länge 1–16, Werte
const DC_HELL = { bits: [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], werte: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
const DC_FARBE = { bits: [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], werte: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
const AC_HELL = {
  bits: [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d],
  werte: [
    0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
    0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
    0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
    0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
    0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
    0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
    0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
  ],
};
const AC_FARBE = {
  bits: [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77],
  werte: [
    0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91,
    0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
    0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58,
    0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
    0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
    0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
    0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
  ],
};
// Skalierung der schnellen DCT nach Arai, Agui, Nakajima (wie libjpeg jfdctflt.c)
const AAN = [1.0, 1.387039845, 1.306562965, 1.175875602, 1.0, 0.785694958, 0.5411961, 0.275899379];

/** Codetabelle { Wert: [Code, Länge] } aus Anzahl je Länge und Werten. */
function codes({ bits, werte }) {
  const t = [];
  let code = 0;
  let k = 0;
  for (let laenge = 1; laenge <= 16; laenge++) {
    for (let i = 0; i < bits[laenge - 1]; i++) t[werte[k++]] = [code++, laenge];
    code <<= 1;
  }
  return t;
}

/** Quantisierungstabelle für eine Güte 1–100 (Formel der IJG), Zeilenfolge. */
function quant(basis, guete) {
  const s = guete < 50 ? 5000 / guete : 200 - guete * 2;
  return basis.map((q) => Math.min(255, Math.max(1, Math.floor((q * s + 50) / 100))));
}

/** Schnelle Vorwärts-DCT (Gleitkomma) und Quantisierung eines 8×8-Blocks; Ergebnis in Zickzack-Folge. */
function dctQuant(d, faktor, aus) {
  for (let i = 0; i < 64; i += 8) dct8(d, i, 1);
  for (let i = 0; i < 8; i++) dct8(d, i, 8);
  for (let i = 0; i < 64; i++) aus[ZICKZACK[i]] = Math.round(d[i] * faktor[i]);
}

function dct8(d, o, s) {
  const d0 = d[o]; const d1 = d[o + s]; const d2 = d[o + 2 * s]; const d3 = d[o + 3 * s];
  const d4 = d[o + 4 * s]; const d5 = d[o + 5 * s]; const d6 = d[o + 6 * s]; const d7 = d[o + 7 * s];
  const t0 = d0 + d7; const t7 = d0 - d7; const t1 = d1 + d6; const t6 = d1 - d6;
  const t2 = d2 + d5; const t5 = d2 - d5; const t3 = d3 + d4; const t4 = d3 - d4;
  // gerade Teile
  let t10 = t0 + t3; const t13 = t0 - t3; let t11 = t1 + t2; let t12 = t1 - t2;
  d[o] = t10 + t11;
  d[o + 4 * s] = t10 - t11;
  const z1 = (t12 + t13) * 0.707106781;
  d[o + 2 * s] = t13 + z1;
  d[o + 6 * s] = t13 - z1;
  // ungerade Teile
  t10 = t4 + t5; t11 = t5 + t6; t12 = t6 + t7;
  const z5 = (t10 - t12) * 0.382683433;
  const z2 = 0.5411961 * t10 + z5;
  const z4 = 1.306562965 * t12 + z5;
  const z3 = t11 * 0.707106781;
  const z11 = t7 + z3; const z13 = t7 - z3;
  d[o + 5 * s] = z13 + z2;
  d[o + 3 * s] = z13 - z2;
  d[o + s] = z11 + z4;
  d[o + 7 * s] = z11 - z4;
}

/** Bits schreiben, mit Bytestopfen (nach 0xFF folgt 0x00). */
class Bitschreiber {
  constructor() { this.puffer = new Uint8Array(1 << 16); this.n = 0; this.teile = []; this.wert = 0; this.zahl = 0; }
  byte(b) {
    if (this.n === this.puffer.length) { this.teile.push(this.puffer); this.puffer = new Uint8Array(1 << 16); this.n = 0; }
    this.puffer[this.n++] = b;
  }
  bits(code, laenge) {
    this.wert = (this.wert << laenge) | code;
    this.zahl += laenge;
    while (this.zahl >= 8) {
      const b = (this.wert >>> (this.zahl - 8)) & 0xff;
      this.byte(b);
      if (b === 0xff) this.byte(0);
      this.zahl -= 8;
      this.wert &= (1 << this.zahl) - 1;
    }
  }
  schliessen() {
    if (this.zahl > 0) this.bits((1 << (8 - this.zahl)) - 1, 8 - this.zahl);
    this.teile.push(this.puffer.slice(0, this.n));
    return this.teile;
  }
}

const bitlaenge = (v) => { let a = Math.abs(v); let n = 0; while (a) { n++; a >>= 1; } return n; };

/** Kopfdaten einer JPEG-Datei bis zum Beginn der Bilddaten. */
function jpegKopf(breite, hoehe, dpi, qh, qf) {
  const b = [];
  const w16 = (v) => b.push((v >> 8) & 0xff, v & 0xff);
  b.push(0xff, 0xd8);
  // JFIF mit Auflösung in dpi
  b.push(0xff, 0xe0); w16(16); b.push(0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1); w16(dpi); w16(dpi); b.push(0, 0);
  // Quantisierungstabellen in Zickzack-Folge
  b.push(0xff, 0xdb); w16(132);
  for (const [id, q] of [[0, qh], [1, qf]]) {
    b.push(id);
    const zz = new Array(64);
    for (let i = 0; i < 64; i++) zz[ZICKZACK[i]] = q[i];
    b.push(...zz);
  }
  // Bildgröße, drei Komponenten ohne Unterabtastung
  b.push(0xff, 0xc0); w16(17); b.push(8); w16(hoehe); w16(breite); b.push(3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1);
  // Huffman-Tabellen
  const tabellen = [[0x00, DC_HELL], [0x10, AC_HELL], [0x01, DC_FARBE], [0x11, AC_FARBE]];
  b.push(0xff, 0xc4); w16(2 + tabellen.reduce((s, [, t]) => s + 17 + t.werte.length, 0));
  for (const [id, t] of tabellen) b.push(id, ...t.bits, ...t.werte);
  // Beginn der Bilddaten
  b.push(0xff, 0xda); w16(12); b.push(3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0);
  return new Uint8Array(b);
}

/**
 * JPEG zeilenweise schreiben.
 * @param {{ breite: number, hoehe: number, dpi?: number, qualitaet?: number }} a  qualitaet 0–1 wie toBlob
 */
export function jpegKodierer({ breite, hoehe, dpi = 72, qualitaet = 0.93 }) {
  const guete = Math.max(1, Math.min(100, Math.round(qualitaet * 100)));
  const qh = quant(Q_HELL, guete);
  const qf = quant(Q_FARBE, guete);
  const faktor = (q) => q.map((x, i) => 1 / (x * AAN[i >> 3] * AAN[i & 7] * 8));
  const fh = faktor(qh);
  const ff = faktor(qf);
  const dcH = codes(DC_HELL); const acH = codes(AC_HELL); const dcF = codes(DC_FARBE); const acF = codes(AC_FARBE);
  const kopf = jpegKopf(breite, hoehe, dpi, qh, qf);
  const bw = new Bitschreiber();
  const vorher = [0, 0, 0];
  const band = new Float32Array(breite * 8 * 3); // acht Zeilen Y, Cb, Cr (um 128 verschoben)
  let imBand = 0;
  let zeilenGesamt = 0;
  const block = new Float32Array(64);
  const koeff = new Int32Array(64);

  const blockSchreiben = (k, dc, ac) => {
    const diff = koeff[0] - vorher[k];
    vorher[k] = koeff[0];
    const kat = bitlaenge(diff);
    bw.bits(dc[kat][0], dc[kat][1]);
    if (kat) bw.bits(diff < 0 ? diff + (1 << kat) - 1 : diff, kat);
    let ende = 63;
    while (ende > 0 && koeff[ende] === 0) ende--;
    let lauf = 0;
    for (let i = 1; i <= ende; i++) {
      const v = koeff[i];
      if (v === 0) { lauf++; continue; }
      while (lauf > 15) { bw.bits(ac[0xf0][0], ac[0xf0][1]); lauf -= 16; }
      const n = bitlaenge(v);
      const sym = (lauf << 4) | n;
      bw.bits(ac[sym][0], ac[sym][1]);
      bw.bits(v < 0 ? v + (1 << n) - 1 : v, n);
      lauf = 0;
    }
    if (ende < 63) bw.bits(ac[0][0], ac[0][1]);
  };

  /** Ein volles Band aus acht Zeilen kodieren (fehlende Zeilen am Ende: letzte wiederholt). */
  const bandSchreiben = () => {
    for (let z = imBand; z < 8; z++) band.copyWithin(z * breite * 3, (imBand - 1) * breite * 3, imBand * breite * 3);
    for (let bx = 0; bx < breite; bx += 8) {
      for (let k = 0; k < 3; k++) {
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            const sx = Math.min(bx + x, breite - 1); // rechter Rand: letzte Spalte wiederholt
            block[y * 8 + x] = band[(y * breite + sx) * 3 + k];
          }
        }
        dctQuant(block, k ? ff : fh, koeff);
        blockSchreiben(k, k ? dcF : dcH, k ? acF : acH);
      }
    }
    imBand = 0;
  };

  return {
    /** RGBA-Daten ganzer Zeilen anhängen. */
    zeilen(rgba, anzahl) {
      for (let z = 0; z < anzahl; z++) {
        if (zeilenGesamt >= hoehe) return;
        const o = z * breite * 4;
        const ziel = imBand * breite * 3;
        for (let x = 0; x < breite; x++) {
          const r = rgba[o + x * 4]; const g = rgba[o + x * 4 + 1]; const b = rgba[o + x * 4 + 2];
          band[ziel + x * 3] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
          band[ziel + x * 3 + 1] = -0.168736 * r - 0.331264 * g + 0.5 * b;
          band[ziel + x * 3 + 2] = 0.5 * r - 0.418688 * g - 0.081312 * b;
        }
        imBand++;
        zeilenGesamt++;
        if (imBand === 8) bandSchreiben();
      }
    },
    fertig() {
      if (zeilenGesamt !== hoehe) throw new Error(`JPEG: ${zeilenGesamt} von ${hoehe} Zeilen`);
      if (imBand) bandSchreiben();
      return new Blob([kopf, ...bw.schliessen(), new Uint8Array([0xff, 0xd9])], { type: 'image/jpeg' });
    },
  };
}

/* ------------------------------------------------------------------ */
/* PNG                                                                 */
/* ------------------------------------------------------------------ */

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(teile) {
  let c = 0xffffffff;
  for (const d of teile) for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngAbschnitt(typ, daten) {
  const kopf = new Uint8Array(8);
  const dv = new DataView(kopf.buffer);
  dv.setUint32(0, daten.length);
  const t = new TextEncoder().encode(typ);
  kopf.set(t, 4);
  const ende = new Uint8Array(4);
  new DataView(ende.buffer).setUint32(0, crc32([t, daten]));
  return [kopf, daten, ende];
}

/**
 * PNG zeilenweise schreiben (RGB, Filter Paeth).
 * @param {{ breite: number, hoehe: number, dpi?: number }} a
 */
export function pngKodierer({ breite, hoehe, dpi = 72 }) {
  const strom = new CompressionStream('deflate');
  const schreiber = strom.writable.getWriter();
  const gepackt = new Response(strom.readable).arrayBuffer();
  let vorige = new Uint8Array(breite * 3);
  let zeilenGesamt = 0;
  return {
    /** Wie beim JPEG; wartet, bis der Packer die Zeilen angenommen hat (Speicher). */
    async zeilen(rgba, anzahl) {
      const n = Math.min(anzahl, hoehe - zeilenGesamt);
      if (n <= 0) return;
      const aus = new Uint8Array(n * (1 + breite * 3));
      for (let z = 0; z < n; z++) {
        const jetzt = new Uint8Array(breite * 3);
        const o = z * breite * 4;
        for (let x = 0; x < breite; x++) { jetzt[x * 3] = rgba[o + x * 4]; jetzt[x * 3 + 1] = rgba[o + x * 4 + 1]; jetzt[x * 3 + 2] = rgba[o + x * 4 + 2]; }
        const ziel = z * (1 + breite * 3);
        aus[ziel] = 4; // Paeth
        for (let i = 0; i < jetzt.length; i++) {
          const a = i >= 3 ? jetzt[i - 3] : 0;
          const b = vorige[i];
          const c = i >= 3 ? vorige[i - 3] : 0;
          const p = a + b - c;
          const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c);
          const vorhersage = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          aus[ziel + 1 + i] = (jetzt[i] - vorhersage) & 0xff;
        }
        vorige = jetzt;
      }
      zeilenGesamt += n;
      await schreiber.write(aus);
    },
    async fertig() {
      if (zeilenGesamt !== hoehe) throw new Error(`PNG: ${zeilenGesamt} von ${hoehe} Zeilen`);
      await schreiber.close();
      const daten = new Uint8Array(await gepackt);
      const ihdr = new Uint8Array(13);
      const dv = new DataView(ihdr.buffer);
      dv.setUint32(0, breite); dv.setUint32(4, hoehe);
      ihdr.set([8, 2, 0, 0, 0], 8); // 8 bit, RGB, deflate, Filter, ohne Zeilensprung
      const phys = new Uint8Array(9);
      const ppm = Math.round(dpi / 0.0254);
      new DataView(phys.buffer).setUint32(0, ppm);
      new DataView(phys.buffer).setUint32(4, ppm);
      phys[8] = 1; // Meter
      const teile = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ...pngAbschnitt('IHDR', ihdr), ...pngAbschnitt('pHYs', phys)];
      for (let i = 0; i < daten.length; i += 1 << 20) teile.push(...pngAbschnitt('IDAT', daten.subarray(i, i + (1 << 20))));
      teile.push(...pngAbschnitt('IEND', new Uint8Array(0)));
      return new Blob(teile, { type: 'image/png' });
    },
  };
}

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */

const PT = 72 / 25.4;
const zahl = (x) => String(+x.toFixed(4));

/**
 * PDF mit je einer Seite in Druckmaß (mm), die ein JPEG ganz ausfüllt.
 * @param {Array<{ jpeg: Uint8Array, breite: number, hoehe: number, breiteMm: number, hoeheMm: number }>} seiten
 * @param {{ titel?: string }} a
 */
export function pdfBauen(seiten, { titel = 'Postwerk' } = {}) {
  const teile = [];
  const versatz = [];
  let laenge = 0;
  const text = (s) => { const b = new TextEncoder().encode(s); teile.push(b); laenge += b.length; };
  const bytes = (b) => { teile.push(b); laenge += b.length; };
  const objekt = (nr, inhalt) => { versatz[nr] = laenge; text(`${nr} 0 obj\n${inhalt}\nendobj\n`); };
  // Titel als UTF-16 mit Byte-Reihenfolge-Marke (Umlaute)
  const hex = (s) => '<FEFF' + [...s].map((z) => z.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase() + '>';
  text('%PDF-1.4\n%âãÏÓ\n'); // Kennzeichen „binär“ (Zeichen über 127)
  const n = seiten.length;
  const kinder = seiten.map((_s, i) => `${4 + i * 3} 0 R`).join(' ');
  objekt(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objekt(2, `<< /Type /Pages /Kids [${kinder}] /Count ${n} >>`);
  objekt(3, `<< /Title ${hex(titel)} /Producer (Postwerk Handy) /Creator (Postwerk) >>`);
  seiten.forEach((s, i) => {
    const seite = 4 + i * 3;
    const w = s.breiteMm * PT;
    const h = s.hoeheMm * PT;
    objekt(seite, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${zahl(w)} ${zahl(h)}] /Resources << /XObject << /Bild ${seite + 2} 0 R >> >> /Contents ${seite + 1} 0 R >>`);
    const inhalt = `q ${zahl(w)} 0 0 ${zahl(h)} 0 0 cm /Bild Do Q`;
    objekt(seite + 1, `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`);
    versatz[seite + 2] = laenge;
    text(`${seite + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${s.breite} /Height ${s.hoehe} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.jpeg.length} >>\nstream\n`);
    bytes(s.jpeg);
    text('\nendstream\nendobj\n');
  });
  const anzahl = 4 + n * 3;
  const xref = laenge;
  text(`xref\n0 ${anzahl}\n0000000000 65535 f \n` + versatz.slice(1).map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join(''));
  text(`trailer\n<< /Size ${anzahl} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(teile, { type: 'application/pdf' });
}
