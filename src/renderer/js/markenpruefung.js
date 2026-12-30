/**
 * Markenregel-Prüfung. Misst im fertig aufgebauten Dokument (nicht in den
 * Vorlagendaten) und meldet Abweichungen vom Markenset und von den Regeln des
 * Designsets. Grundlage: 09_werkzeuge/_check.js und 08_regeln/Gestaltungsregeln.
 *
 * Wird vor jedem Export, im Prüflauf und auf Wunsch im Studio aufgerufen – stets
 * mit derselben Funktion.
 *
 * Stufen:  fehler   – Inhalt wäre falsch oder unvollständig (z. B. IBAN, fehlendes Foto)
 *          warnung  – Abweichung vom Markenset oder von Gestaltungsregeln
 *  Schrift und Farbe abseits des Markensets sind seit 22.11.2026 nur ein Hinweis: Der Export
 *  fragt ihretwegen nicht nach (gemeinsam/gestaltung.js, NUR_HINWEIS).
 */
import { abweichungen } from '../../gemeinsam/gestaltung.js';
import { istGrafik } from '../../gemeinsam/ebenen.js';
import { textFuer, fotoFuer } from './darstellung.js';

/** Zwei Wörter mit derselben Drehung (schräg, nicht senkrecht): im gedrehten Koordinatensystem vergleichen. */
const gleichGedreht = (a, b) => Boolean(a.kern && b.kern && Math.abs(a.kern.winkel - b.kern.winkel) < 0.01);
function kernFlaeche(a, b) {
  const w = (-a.winkel * Math.PI) / 180;
  const dreh = (k) => ({ x: k.cx * Math.cos(w) - k.cy * Math.sin(w), y: k.cx * Math.sin(w) + k.cy * Math.cos(w) });
  const p = dreh(a);
  const q = dreh(b);
  const ueber = (m1, h1, m2, h2) => Math.max(0, Math.min(m1 + h1, m2 + h2) - Math.max(m1 - h1, m2 - h2));
  return ueber(p.x, a.hw, q.x, b.hw) * ueber(p.y, a.hh, q.y, b.hh);
}

const flaeche = (a, b) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/**
 * @param {object} vorlage
 * @param {object} inhalt
 * @param {{ wurzel: HTMLElement, elemente: Map }} aufbau   Ergebnis von aufbauen()
 * @param {object} markenset
 * @param {object} opt  { beispielfotos }
 * @returns {Array<{ stufe, regel, text, ebene }>}
 */
export function pruefen(vorlage, inhalt, aufbau, markenset, opt = {}) {
  const befunde = [];
  const melde = (stufe, regel, text, ebene = null) => befunde.push({ stufe, regel, text, ebene });
  const W = aufbau.wurzel.getBoundingClientRect();
  const k = W.width / vorlage.width || 1; // Bildschirm-Pixel je Vorlagen-Pixel
  const rel = (r) => ({ left: (r.left - W.left) / k, right: (r.right - W.left) / k, top: (r.top - W.top) / k, bottom: (r.bottom - W.top) / k, width: r.width / k, height: r.height / k });
  const R = markenset.regeln;
  const flaecheKachel = vorlage.kachelbereich
    ? { left: vorlage.kachelbereich.x, top: vorlage.kachelbereich.y, right: vorlage.kachelbereich.x + vorlage.kachelbereich.w, bottom: vorlage.kachelbereich.y + vorlage.kachelbereich.h }
    : { left: 0, top: 0, right: vorlage.width, bottom: vorlage.height };

  const textGruppen = [];
  let gesamtText = '';

  for (const l of vorlage.layers || []) {
    if (l.versteckt) continue;
    const e = aufbau.elemente.get(l.id);
    if (!e) continue;
    const name = l.name || l.id;

    if (l.type === 'text') {
      const t = e.firstChild;
      const text = textFuer(l, inhalt);
      gesamtText += '\n' + text;
      if (!text.trim()) continue;
      const cs = getComputedStyle(t);
      const fs = parseFloat(cs.fontSize);
      if (fs < markenset.pruefgrenzeSchrift) {
        melde('warnung', 'Mindestschrift', `„${name}“: Schrift ${Math.round(fs)} px, Mindestgröße ${markenset.mindestschrift} px.`, l.id);
      }
      const f = l.font || {};
      // Schrift und Farbe: dieselbe Prüfung wie der Hinweis im Studio (gemeinsam/gestaltung.js)
      const ab = abweichungen(l, markenset);
      for (const x of ab.filter((x) => x.regel === 'Schrift')) melde('warnung', x.regel, `„${name}“: ${x.text}`, l.id);
      if (document.fonts && !document.fonts.check(`${f.style === 'italic' ? 'italic ' : ''}${f.weight || 400} 40px "${f.family}"`)) {
        melde('fehler', 'Schrift geladen', `„${name}“: Schrift ${f.family} ${f.weight} ist nicht geladen.`, l.id);
      }
      for (const x of ab.filter((x) => x.regel === 'Farbe')) melde('warnung', x.regel, `„${name}“: ${x.text}`, l.id);

      // Wörter mit ihrer Lage im Dokument messen: Lage im Bild mit Drehung,
      // Zeilenzugehörigkeit (y) ohne Drehung – gedrehte Zeilen sind sonst schräg.
      const woerter = [];
      const knoten = t.firstChild;
      if (knoten) {
        const bereiche = [...knoten.textContent.matchAll(/\S+/g)].map((m) => {
          const r = document.createRange();
          r.setStart(knoten, m.index);
          r.setEnd(knoten, m.index + m[0].length);
          return { w: m[0], r };
        });
        const drehung = e.style.transform;
        if (drehung) e.style.transform = 'none';
        const ungedreht = bereiche.map(({ r }) => rel(r.getBoundingClientRect()));
        const zeilenY = ungedreht.map((q) => (q.top + q.bottom) / 2);
        if (drehung) e.style.transform = drehung;
        // Senkrecht gesetzte Zeilen (Drehung um ±90°, z. B. Abreißstreifen): die Schriftmitte liegt quer
        // zur Zeile auf der x-Achse – dort wird auf den Kern der Buchstaben verkleinert, nicht auf y.
        const senkrecht = Boolean(l.drehung) && Math.abs(Math.sin((l.drehung * Math.PI) / 180)) > 0.7;
        bereiche.forEach(({ w, r }, i) => {
          const rc = r.getBoundingClientRect();
          if (!rc.width) return;
          const q = rel(rc);
          const mitte = (q.top + q.bottom) / 2;
          const mitteX = (q.left + q.right) / 2;
          // Schräg gesetzte Schrift (Stickerbogen der Flyer, 24.11.2026: −2 … −4°): Kern des Wortes in seiner eigenen
          // Lage (Mitte nach der Drehung, Maße ohne Drehung) – das achsenparallele Rechteck wäre um Breite × sin(Winkel) höher
          const kern = l.drehung && !senkrecht ? { cx: mitteX, cy: mitte, hw: ungedreht[i].width / 2 - 1, hh: ungedreht[i].height * 0.28, winkel: l.drehung } : null;
          woerter.push({ w, y: zeilenY[i], kern, rc: senkrecht
            ? { left: mitteX - q.width * 0.28, right: mitteX + q.width * 0.28, top: q.top + 1, bottom: q.bottom - 1 }
            : { left: q.left + 1, right: q.right - 1, top: mitte - q.height * 0.28, bottom: mitte + q.height * 0.28 } });
        });
      }
      if (!woerter.length) continue;

      // Zeilen bilden (nur bei umbrechendem Text)
      if (!(l.layout && l.layout.nowrap)) {
        for (const absatz of absaetze(woerter, text)) {
          const zeilen = [];
          for (const w of absatz) {
            let z = zeilen.find((x) => Math.abs(x.y - w.y) < fs * 0.45);
            if (!z) zeilen.push((z = { y: w.y, ws: [] }));
            z.ws.push(w);
          }
          if (zeilen.length > 1) {
            const letzte = zeilen.sort((a, b) => a.y - b.y)[zeilen.length - 1];
            if (letzte.ws.length === 1 && !new RegExp(R.einzelwortErlaubt).test(letzte.ws[0].w)) {
              melde('warnung', 'Einzelwort', `„${name}“: „${letzte.ws[0].w}“ steht allein in der letzten Zeile.`, l.id);
            }
          }
        }
      }

      // Geschützte Textstellen dürfen nicht umbrochen werden.
      const voll = woerter.map((w) => w.w).join(' ');
      for (const g of R.geschuetzt) {
        for (const m of voll.matchAll(new RegExp(g.muster, 'g'))) {
          const teile = m[0].split(' ').length;
          const ab = voll.slice(0, m.index).split(' ').length - 1;
          const ws = woerter.slice(ab, ab + teile);
          if (ws.length > 1 && Math.max(...ws.map((w) => w.y)) - Math.min(...ws.map((w) => w.y)) > fs * 0.6) {
            melde('fehler', 'Umbruch', `„${name}“: ${g.name} „${m[0]}“ ist auf zwei Zeilen verteilt.`, l.id);
          }
        }
      }

      const u = woerter.reduce((a, w) => ({ left: Math.min(a.left, w.rc.left), top: Math.min(a.top, w.rc.top), right: Math.max(a.right, w.rc.right), bottom: Math.max(a.bottom, w.rc.bottom) }),
        { left: 1e9, top: 1e9, right: -1e9, bottom: -1e9 });
      if (u.left < flaecheKachel.left - 1 || u.right > flaecheKachel.right + 1 || u.top < flaecheKachel.top - 1 || u.bottom > flaecheKachel.bottom + 1) {
        melde('fehler', 'Außerhalb', `„${name}“: Text ragt aus dem Bild.`, l.id);
      }
      const innen = e.clientWidth;
      if (t.scrollWidth > innen + 1 && l.layout && l.layout.nowrap) {
        melde('warnung', 'Überlänge', `„${name}“: Text ist breiter als sein Rahmen.`, l.id);
      }
      if (l.maxChars && text.length > l.maxChars) {
        melde('warnung', 'Zeichenzahl', `„${name}“: ${text.length} Zeichen, das Feld ist auf ${l.maxChars} ausgelegt.`, l.id);
      }
      // Eckige Klammern der Vorlagen („[X]“, „[Name]“) sind auszufüllen (RP23). Im Prüflauf der Originale stehen sie zu Recht.
      if (!opt.beispielfotos) {
        for (const p of new Set(text.match(/\[[^[\]]+\]/g))) melde('warnung', 'Platzhalter', `„${name}“: Platzhalter „${p}“ ist noch nicht ersetzt.`, l.id);
      }
      if (vorlage.height === 1920 && !vorlage.kachelbereich && markenset.storyZone) {
        const z = markenset.storyZone;
        if (u.top < z.oben || u.bottom > vorlage.height - z.unten) {
          melde('warnung', 'Sicherheitszone', `„${name}“: liegt in der Story-Sicherheitszone (oben ${z.oben} px, unten ${z.unten} px).`, l.id);
        }
      }
      textGruppen.push({ l, name, woerter });
    } else if (l.type === 'image') {
      if (istGrafik(l)) {
        const img = e.querySelector('img');
        if (!l.medium) melde('fehler', 'Grafik fehlt', `„${name}“: Die Grafikdatei fehlte beim Einlesen (${l.grafikFehlt}).`, l.id);
        else if (img && !img.naturalWidth) melde('fehler', 'Grafik', `„${name}“: Grafik lädt nicht.`, l.id);
        continue;
      }
      if (l.role === 'background-blur') continue;
      const foto = fotoFuer(l, inhalt, opt);
      if (!foto) {
        melde('fehler', 'Foto fehlt', `„${name}“: Es ist noch kein Foto eingesetzt.`, l.id);
        continue;
      }
      const img = e.querySelector('img');
      if (img && !img.naturalWidth) melde('fehler', 'Foto lädt nicht', `„${name}“: Das Foto lässt sich nicht laden.`, l.id);
    } else if (l.type === 'shape') {
      for (const x of abweichungen(l, markenset)) melde('warnung', x.regel, `„${name}“: ${x.text}`, l.id);
    }
  }

  // Überlappende Texte
  for (let i = 0; i < textGruppen.length; i++) {
    for (let j = i + 1; j < textGruppen.length; j++) {
      let treffer = 0;
      for (const a of textGruppen[i].woerter) for (const b of textGruppen[j].woerter) treffer += gleichGedreht(a, b) ? kernFlaeche(a.kern, b.kern) : flaeche(a.rc, b.rc);
      if (treffer > 40) melde('warnung', 'Überlappung', `„${textGruppen[i].name}“ und „${textGruppen[j].name}“ überlappen.`, textGruppen[j].l.id);
    }
  }

  // Symbole, die Text überdecken
  for (const l of vorlage.layers || []) {
    if (l.versteckt || l.type !== 'image' || !l.symbol) continue;
    const e = aufbau.elemente.get(l.id);
    if (!e) continue;
    const sr = rel(e.getBoundingClientRect());
    for (const g of textGruppen) {
      const w = g.woerter.find((x) => flaeche(sr, x.rc) > 0.15 * (x.rc.right - x.rc.left) * (x.rc.bottom - x.rc.top));
      if (w) {
        melde('warnung', 'Symbol überdeckt Text', `Symbol ${l.symbol} überdeckt „${w.w}“.`, l.id);
        break;
      }
    }
  }

  // Inhaltliche Pflichtangaben
  // Geprüft werden geschriebene Kontonummern: Formularfelder „IBAN *“ und „Kreditinstitut“ der Antragsflyer
  // (24.11.2026) sind leere Felder für das Konto des Mitglieds, keine Spendendaten.
  const ohneLeer = (s) => s.replace(/\s+/g, '');
  // Gläubiger-Identifikationsnummern (SEPA-Mandat, „DE53ZZZ…“) haben die Form einer IBAN – sie zählen nicht.
  const ibans = [...gesamtText.matchAll(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g)].map((m) => ohneLeer(m[0])).filter((x) => !/^[A-Z]{2}\d{2}ZZZ/.test(x));
  const bics = [...gesamtText.matchAll(/\bBIC:?\s+([A-Z0-9]{8,11})\b/g)].map((m) => m[1]);
  if (ibans.some((x) => x !== ohneLeer(R.iban))) melde('fehler', 'Spendendaten', `IBAN weicht ab. Freigegeben ist: ${R.iban}`);
  if (bics.some((x) => x !== R.bic)) melde('fehler', 'Spendendaten', `BIC weicht ab. Freigegeben ist: ${R.bic}`);
  for (const v of R.verboten) if (new RegExp(v.muster, 'i').test(gesamtText)) melde('fehler', 'Spendendaten', v.meldung);
  const nurFoto = (vorlage.layers || []).some((l) => l.type === 'image' && !istGrafik(l)) && gesamtText.replace(/\s/g, '').length < 40;
  if (markenset.handle && gesamtText.trim() && !gesamtText.includes(markenset.handle) && !nurFoto) {
    melde('warnung', 'Kontoname', `Der Kontoname ${markenset.handle} fehlt.`);
  }
  if (/undefined|NaN|\{\{/.test(gesamtText)) melde('fehler', 'Platzhalter', 'Im Text steht ein Platzhalter-Rest (undefined, NaN oder {{ }}).');

  // Printmaterial: Bausteine aus verschiedenen Farbwelten (Markenregel der Druckbausteine, nur Hinweis)
  const welten = new Set([vorlage.farbwelt, ...(vorlage.layers || []).filter((l) => !l.versteckt).map((l) => l.farbwelt)].filter(Boolean));
  if (welten.size > 1) {
    const name = (nr) => nr.split('-').map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(' · ');
    melde('warnung', 'Farbwelt', `Farbwelten gemischt: ${[...welten].map(name).join(', ')}. Die Druckbausteine einer Druckvorlage sollen aus derselben Farbwelt stammen.`);
  }

  return befunde;
}

/** Wörter nach festen Zeilenumbrüchen im Text in Absätze teilen. */
function absaetze(woerter, text) {
  const grenzen = [];
  let n = 0;
  for (const zeile of text.split('\n')) {
    n += (zeile.match(/\S+/g) || []).length;
    grenzen.push(n);
  }
  const out = [];
  let ab = 0;
  for (const g of grenzen) {
    if (g > ab) out.push(woerter.slice(ab, g));
    ab = g;
  }
  return out.filter((a) => a.length);
}
