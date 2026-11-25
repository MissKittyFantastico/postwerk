/**
 * Baukasten: Designelemente der mitgelieferten Bibliothek in eine Vorlage einfügen –
 * Symbole (101 × 14 Farbkombinationen, Symbol-Bibliothek vom 22.11.2026), Logos, Badges, Textrollen der
 * Typo-Skala und wiederkehrende Bausteine aus den Vorlagen.
 * Printmaterial (24.11.2026): Druckvorlagen bekommen zusätzlich die Druckbausteine ihres Bereichs und Formats
 * (Aushang A4: 17 Bausteine in drei Farbwelten; Plakate und Urkunden: 55 je Format, A4/A2 und A3 – Entscheidung
 * der Nutzerin 24.11.2026 abends). Vorgewählt ist die Farbwelt der Vorlage; eine andere ist wählbar, die
 * Prüfung meldet dann „Farbwelten gemischt“ (Entscheidung der Nutzerin 24.11.2026).
 */
import { el, pw, pruefe, dialog, dialogZu, neueId, medienUrl } from './kern.js';
import { aufbauen } from './darstellung.js';
import { formatSchluessel, sparteVon } from '../../gemeinsam/formate.js';
import { einordnen, istFlyer } from '../../gemeinsam/anlaesse.js';

let daten = null;

export async function baukastenLaden() {
  if (!daten) daten = pruefe(await pw.bibliothek.baukasten(), 'Der Baukasten konnte nicht geladen werden');
  return daten;
}

/** Helle Schrift auf dunklem Grund, dunkle auf hellem. */
function textfarbe(hintergrund) {
  const h = String(hintergrund || '#15205B').replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140 ? '#FBF3E8' : '#2A2517';
}

/** Box mittig in der Vorlage. */
function mittig(v, w, h) {
  return { x: Math.round((v.width - w) / 2), y: Math.round((v.height - h) / 2), w: Math.round(w), h: Math.round(h) };
}

/**
 * Dialog öffnen. einfuegen(ebene) legt die Ebene in der Vorlage an.
 * @param {object} v  aktuelle Vorlage
 * @param {(ebene: object) => void} einfuegen
 */
export async function baukastenOeffnen(v, einfuegen) {
  const b = await baukastenLaden();
  if (!b) return;
  const fertig = (ebene) => { dialogZu(); einfuegen(ebene); };
  const inhalt = el('div', { class: 'baukasten-inhalt' });
  const { bereiche, erster } = baukastenBereiche(b, v, fertig);
  const reiter = el('div', { class: 'reiter', role: 'tablist' });
  const zeige = (name) => {
    for (const k of reiter.children) k.setAttribute('aria-selected', String(k.textContent === name));
    inhalt.replaceChildren(bereiche[name]());
  };
  for (const name of Object.keys(bereiche)) reiter.append(el('button', { class: 'knopf klein', role: 'tab', text: name, onclick: () => zeige(name) }));
  dialog({ titel: 'Baukasten', unter: 'Designelemente aus dem Designset einfügen. Sie lassen sich danach wie jede Ebene verschieben, skalieren und bearbeiten.', breite: '920px', rumpf: el('div', {}, [reiter, inhalt]), knoepfe: [{ text: 'Schließen' }] });
  zeige(erster);
}

/**
 * Bereiche des Baukastens für die Vorlage v – Dialog am Rechner, Auswahl am Handy:
 * { bereiche: { Name: () => Element }, erster: vorgewählter Name }. fertig(ebene oder Ebenen) fügt ein.
 * symbolKombi: vorgewählte Farbkombination der Symbole (Handy beim Austauschen: die des alten Symbols,
 * Entscheidung der Nutzerin 07.11.2026).
 */
export function baukastenBereiche(b, v, fertig, { symbolKombi = null } = {}) {
  const druck = bausteinSatz(b, v);
  const druckReiter = druck ? ({ 'Plakate und Urkunden': 'Plakat- und Urkunden-Bausteine', Flyer: 'Flyer-Bausteine' }[druck.name] || 'Aushang-Bausteine') : null;
  const bereiche = {
    ...(druck ? { [druckReiter]: () => druckbausteine(druck, v, fertig) } : {}),
    Symbole: () => symbole(b, v, fertig, symbolKombi),
    'Logos & Badges': () => bilder(b, v, fertig),
    Textrollen: () => textrollen(b, v, fertig),
    Bausteine: () => bausteine(b, v, fertig),
  };
  return { bereiche, erster: druck ? druckReiter : 'Symbole' };
}

/* --- Druckbausteine (Printmaterial) ------------------------------------- */

/**
 * Bausteinsatz einer Druckvorlage (Baukasten, Druckrand im Studio, Neue Druckvorlage), sonst null:
 * Plakate und Urkunden → Satz ihres Formats (A2 nutzt den A4-Satz, gleiche Pixelmaße); Aushang und übrige
 * Druckvorlagen im Format der Aushang-Bausteine → Aushang-Bausteine.
 */
export function bausteinSatz(b, v) {
  if (!b || !v || sparteVon(v) !== 'print') return null;
  const fk = formatSchluessel(v);
  const p = b.plakatbausteine && b.plakatbausteine[fk === 'a2_hoch' ? 'a4_hoch' : fk];
  const kachel = einordnen(v).kachel;
  // Flyer (24.11.2026): ein Satz für alle Flyerformate und Fassungen
  if (istFlyer(kachel) && b.flyerbausteine) return b.flyerbausteine;
  if (p && (kachel === 'Plakate' || kachel === 'Urkunden' || !b.druckbausteine || b.druckbausteine.formatKey !== fk)) return p;
  return b.druckbausteine && b.druckbausteine.formatKey === fk ? b.druckbausteine : null;
}

/**
 * Druckrand und Falze einer Druckvorlage als SVG-Teile in Vorlagenpixeln (Studio am Rechner, Vorschau am Handy):
 * Rand der Druckbausteine (tokens.json der Lieferungen: Aushang 125 px ≈ 10,6 mm; Plakate A4/A2 124,9 px, A3 176,7 px);
 * Flyer (24.11.2026): Sicherheitsabstände der Seite aus canvas.print (10,6 mm zur Kante, 8 mm zum Falz) und Falzlinien.
 */
export function druckhilfenSvg(b, v) {
  const dh = v.druckhilfen;
  const satzDruck = bausteinSatz(b, v);
  const r = dh ? dh.randKante : (satzDruck && satzDruck.rand) || 125;
  const teile = [`<rect x="${r}" y="${r}" width="${v.width - 2 * r}" height="${v.height - 2 * r}" fill="none" stroke="#FFC94A" stroke-width="3" stroke-dasharray="18 14"/>`];
  for (const x of (dh && dh.falze) || []) {
    teile.push(
      `<rect x="${x - dh.randFalz}" y="0" width="${2 * dh.randFalz}" height="${v.height}" fill="#FFC94A" opacity="0.10" class="falzband"/>`,
      `<line x1="${x}" y1="0" x2="${x}" y2="${v.height}" stroke="#3A5BFF" stroke-width="4" stroke-dasharray="40 20" class="falzlinie"/>`
    );
  }
  return teile;
}

/** Farbwelt einer Druckvorlage: angegeben, sonst die der meisten Bausteine darin, sonst die erste. */
function farbweltVon(d, v) {
  if (v.farbwelt && d.farbwelten.some((f) => f.nr === v.farbwelt)) return v.farbwelt;
  const zahl = new Map();
  for (const l of v.layers || []) if (l.farbwelt) zahl.set(l.farbwelt, (zahl.get(l.farbwelt) || 0) + 1);
  return [...zahl].sort((a, b) => b[1] - a[1]).map(([k]) => k)[0] || d.farbwelten[0].nr;
}

function druckbausteine(d, v, fertig) {
  const fw = el('select', { 'aria-label': 'Farbwelt' }, d.farbwelten.map((f) => el('option', { value: f.nr, text: f.name })));
  fw.value = farbweltVon(d, v);
  const hinweis = el('small', { class: 'hilfe' });
  const liste = el('div');
  // Flyer (24.11.2026): Bausteine in Sie- und Du-Fassung – vorgewählt die Anrede der Vorlage
  const anrede = d.anreden ? el('select', { 'aria-label': 'Anrede' }, [el('option', { value: '', text: 'Sie und Du' }), ...d.anreden.map((a) => el('option', { value: a, text: a }))]) : null;
  if (anrede) anrede.value = d.anreden.find((a) => new RegExp(` · ${a}( · |$)`).test(String(v.anlass || ''))) || '';
  // Flyer: Fassung (Hund & Katze, Katzen …) – vorgewählt die Kachel der Vorlage; Bausteine gleicher Ebenen gelten für alle ihre Fassungen
  const fassung = d.fassungen && d.fassungen.length > 1 ? el('select', { 'aria-label': 'Fassung' }, [el('option', { value: '', text: 'Alle Fassungen' }), ...d.fassungen.map((f) => el('option', { value: f, text: f.replace(/^Flyer /, '') }))]) : null;
  if (fassung) fassung.value = d.fassungen.includes(einordnen(v).kachel) ? einordnen(v).kachel : '';
  const eineFarbwelt = d.farbwelten.length === 1;
  const zeichnen = () => {
    const eigen = farbweltVon(d, v);
    hinweis.textContent = eineFarbwelt ? 'Bausteine an ihrer Stelle in der Ursprungsvorlage.' : fw.value === eigen ? 'Farbwelt dieser Vorlage.' : 'Andere Farbwelt als diese Vorlage – die Prüfung meldet „Farbwelten gemischt“.';
    hinweis.style.color = eineFarbwelt || fw.value === eigen ? '' : 'var(--signal)';
    const gruppen = new Map();
    for (const x of d.elemente) {
      if (anrede && anrede.value && x.anrede !== anrede.value) continue;
      if (fassung && fassung.value && !(x.fassungen || []).includes(fassung.value)) continue;
      if (!gruppen.has(x.gruppe)) gruppen.set(x.gruppe, []);
      gruppen.get(x.gruppe).push(x);
    }
    liste.replaceChildren(...[...gruppen].map(([name, teile]) => el('div', {}, [
      el('h4', { class: 'mikro', text: name }),
      el('div', { class: 'baukasten-raster druckbausteine' }, teile.map((x) => {
        // Plakate: Bausteine mit eigenen Farben (weißer Fotorahmen, orange Aufforderung, Kästen) gibt es nur in einer
        // Farbwelt; sie passen unverändert zu jeder (Prüfung der Nutzerin 24.11.2026: „eigentlich weiß“)
        const nr = farbweltDes(x, fw.value);
        const bild = x.farbwelten[nr].vorschau;
        // Handy: ohne Vorschaubilder (zeigen Beispielfotos) – die Ebenen selbst verkleinert zeigen
        const vorschau = bild ? el('img', { src: medienUrl(bild), alt: x.name, loading: 'lazy' }) : ebenenVorschau(x.farbwelten[nr].ebenen, x.groesse.w, x.groesse.h, 150, 150);
        const eigeneFw = nr !== fw.value ? ' · feste Farben' : '';
        return el('button', {
          class: 'baukasten-teil breit', title: `${x.name}${x.beschreibung ? ' – ' + x.beschreibung : ''} · ${Math.round(x.groesse.w)} × ${Math.round(x.groesse.h)} px, an seiner Stelle in der Vorlage${eigeneFw}`,
          onclick: () => fertig(druckbausteinEbenen(v, x, fw.value)),
        }, [vorschau, el('small', { text: x.name + eigeneFw }), x.herkunft ? el('small', { class: 'mikro', text: x.herkunft }) : null]);
      })),
    ])));
  };
  fw.addEventListener('change', zeichnen);
  if (anrede) anrede.addEventListener('change', zeichnen);
  if (fassung) fassung.addEventListener('change', zeichnen);
  zeichnen();
  return el('div', {}, [el('div', { class: 'reihe baukasten-filter' }, [eineFarbwelt ? null : fw, fassung, anrede, hinweis]), liste]);
}

/** Farbwelt, aus der ein Baustein eingesetzt wird: die gewünschte, sonst seine erste (Plakat-Bausteine mit eigenen Farben). */
const farbweltDes = (x, gewuenscht) => (x.farbwelten[gewuenscht] ? gewuenscht : Object.keys(x.farbwelten)[0]);

/**
 * Ebenen eines Druckbausteins für die Vorlage v (Lieferung „So baut Postwerk einen Baustein ein“): an seine
 * Stelle im Aushang (lage) verschoben, eigene Kennungen, Textstellen eindeutig (body, body_2 …; wiederholte
 * Streifen behalten ihren slot), Fotogruppe eindeutig (photo, photo_2 …), Farbwelt vermerkt, als Gruppe
 * verbunden. Gemeinsam für Baukasten und das Grundgerüst neuer Aushänge.
 */
export function druckbausteinEbenen(v, x, gewuenscht, lage = x.lage) {
  const fw = farbweltDes(x, gewuenscht);
  const quelle = x.farbwelten[fw];
  const vorhanden = v.layers || [];
  const ids = new Set(vorhanden.map((l) => l.id));
  const slots = new Set(vorhanden.map((l) => l.slot).filter(Boolean));
  const gruppen = new Set(vorhanden.filter((l) => l.type === 'image').map((l) => l.gruppe || l.id));
  const frei = (menge, basis) => {
    let n = basis;
    for (let i = 2; menge.has(n); i++) n = `${basis}_${i}`;
    menge.add(n);
    return n;
  };
  const gruppeNeu = new Map();
  const verbund = quelle.ebenen.length > 1 ? neueId('v') : null;
  const schieben = (b) => b && Object.assign({}, b, { x: +(b.x + lage.x).toFixed(2), y: +(b.y + lage.y).toFixed(2) });
  const neu = quelle.ebenen.map((roh) => {
    const l = JSON.parse(JSON.stringify(roh));
    l.id = frei(ids, 'e' + neueId(''));
    l.box = schieben(l.box);
    if (l.clip) l.clip = schieben(l.clip);
    if (l.drehpunkt) l.drehpunkt = schieben(l.drehpunkt);
    if (l.type === 'image' && l.gruppe) {
      if (!gruppeNeu.has(l.gruppe)) gruppeNeu.set(l.gruppe, gruppen.has(l.gruppe) ? frei(gruppen, l.gruppe.replace(/_\d+$/, '')) : l.gruppe);
      l.gruppe = gruppeNeu.get(l.gruppe);
    }
    if (l.slot && !l.repeat && slots.has(l.slot)) l.slot = frei(slots, l.slot.replace(/_\d+$/, ''));
    else if (l.slot) slots.add(l.slot);
    // Vermerk = gewählte Farbwelt: ein Baustein mit eigenen Farben passt zu jeder und mischt keine Farbwelten
    l.farbwelt = gewuenscht || fw;
    if (verbund) l.verbund = verbund;
    return l;
  });
  return neu;
}

function symbole(b, v, fertig, vorwahl = null) {
  const s = b.symbole;
  const variante = el('select', { 'aria-label': 'Farbkombination' }, s.varianten.map((x) => el('option', { value: x.nr, text: x.name })));
  if (vorwahl && s.varianten.some((x) => x.nr === vorwahl)) variante.value = vorwahl;
  const kategorie = el('select', { 'aria-label': 'Kategorie' }, [el('option', { value: '', text: 'Alle Kategorien' }), ...s.kategorien.map((k) => el('option', { value: k.name, text: k.name }))]);
  const suche = el('input', { type: 'text', placeholder: 'Bedeutung suchen, z. B. verschmust', 'aria-label': 'Symbole durchsuchen' });
  const raster = el('div', { class: 'baukasten-raster' });
  const zeichnen = () => {
    const w = suche.value;
    raster.replaceChildren();
    for (const k of s.kategorien) {
      if (kategorie.value && k.name !== kategorie.value) continue;
      for (const sym of k.symbole) {
        if (!symbolTrifft(sym, w)) continue;
        const medium = s.dateien[`${variante.value}|${sym.id}`];
        if (!medium) continue;
        raster.append(el('button', {
          class: 'baukasten-teil', title: `${sym.id}: ${sym.bedeutung.join(', ')} (${k.name})`,
          onclick: () => fertig(symbolEbene(v, s, sym, variante.value)),
        }, [el('img', { src: medienUrl(medium), alt: sym.id, loading: 'lazy' }), el('small', { text: sym.bedeutung[0] || sym.id })]));
      }
    }
    if (!raster.children.length) raster.append(el('p', { class: 'mikro', text: 'Kein Symbol gefunden.' }));
  };
  for (const e of [variante, kategorie]) e.addEventListener('change', zeichnen);
  suche.addEventListener('input', zeichnen);
  zeichnen();
  return el('div', {}, [el('div', { class: 'reihe baukasten-filter' }, [variante, kategorie, suche]), raster]);
}

function bilder(b, v, fertig) {
  const teil = (x, titel) => el('button', {
    class: 'baukasten-teil breit', title: titel,
    onclick: () => fertig(bildEbene(v, x, titel)),
  }, [el('img', { src: medienUrl(x.medium), alt: titel, loading: 'lazy' }), el('small', { text: titel })]);
  return el('div', {}, [
    el('h4', { class: 'mikro', text: 'Logos' }),
    el('div', { class: 'baukasten-raster' }, b.logos.map((x) => teil(x, logoTitel(x)))),
    el('h4', { class: 'mikro', text: 'Badges' }),
    el('div', { class: 'baukasten-raster' }, b.badges.map((x) => teil(x, badgeTitel(x)))),
  ]);
}

function textrollen(b, v, fertig) {
  return el('div', { class: 'baukasten-liste' }, b.textrollen.map((r) =>
    el('button', {
      class: 'knopf', style: 'display:block;width:100%;text-align:left;padding:10px 13px;margin-bottom:6px',
      onclick: () => fertig(textrollenEbene(v, r)),
    }, [textrollenMuster(r), el('small', { style: 'color:var(--mute)', text: `${r.family} ${r.weight} · ${r.size} px` })])
  ));
}

function bausteine(b, v, fertig) {
  return el('div', {}, [...bausteinGruppen(b)].map(([name, liste]) => el('div', {}, [
    el('h4', { class: 'mikro', text: `${name} (${liste.length})` }),
    el('div', { class: 'baukasten-raster bausteine' }, liste.map((x) => el('button', {
      class: 'baukasten-teil', title: 'Aus: ' + x.quelle,
      onclick: () => fertig(bausteinEbene(v, x)),
    }, [bausteinVorschau(x), el('small', { text: x.quelle })]))),
  ])));
}

/* --- Ebenen aus den Teilen des Baukastens --- */

/** Passt das Symbol zum Suchwort (Bedeutung oder Name, Groß-/Kleinschreibung egal)? Leer: ja. */
function symbolTrifft(sym, suchwort) {
  const w = String(suchwort || '').trim().toLowerCase();
  return !w || sym.bedeutung.some((x) => x.toLowerCase().includes(w)) || sym.id.toLowerCase().includes(w);
}

const logoTitel = (x) => 'Logo ' + x.name;
const badgeTitel = (x) => `Badge ${x.name} (${x.stil})`;

/** Symbol in einer Farbkombination (Ordnername, z. B. „mit-fuellung--navy-orange“), mittig, 220 px breit. */
function symbolEbene(v, s, sym, kombi) {
  const breite = 220;
  const medium = s.dateien[`${kombi}|${sym.id}`];
  return { type: 'image', name: `Symbol ${sym.id}`, box: mittig(v, breite, (breite * s.hoehe) / s.breite), medium, symbol: sym.id, symbolVariante: kombi, fit: 'contain', editable: false };
}

/** Logo oder Badge, mittig, halbe Pixelbreite (höchstens halbe Vorlagenbreite). */
export function bildEbene(v, x, titel) {
  const breite = Math.min(x.breite / 2, v.width * 0.5);
  return { type: 'image', name: titel, box: mittig(v, breite, (breite * x.hoehe) / x.breite), medium: x.medium, fit: 'contain', editable: false };
}

/** Textfeld in einer Rolle der Typo-Skala, ausfüllbar, Farbe passend zum Hintergrund. */
function textrollenEbene(v, r) {
  const zeile = r.lineHeight || Math.round(r.size * 1.2);
  const rand = 70;
  const id = 'e' + neueId('');
  return {
    type: 'text', name: r.rolle, box: { x: rand, y: Math.round(v.height * 0.45), w: v.width - 2 * rand, h: Math.round(zeile * 2) }, text: r.rolle,
    font: { family: r.family, size: r.size, weight: r.weight, lineHeight: zeile, letterSpacing: r.letterSpacing || 0, style: r.style === 'italic' ? 'italic' : 'normal', transform: 'none' },
    color: textfarbe(v.hintergrund), align: 'start', layout: { lines: 2, nowrap: false, verticalAlign: 'top', padding: { t: 0, r: 0, b: 0, l: 0 } }, editable: true, autoFit: false, slot: id, id,
  };
}

/** Name der Rolle in ihrer Schrift (verkleinert) – Muster in der Auswahl. */
function textrollenMuster(r) {
  return el('b', { style: `display:block;font-family:"${r.family}";font-weight:${r.weight};font-size:${Math.min(r.size, 34) * 0.62}px`, text: r.rolle });
}

/** Baustein als neue, ausfüllbare Ebene mittig in der Vorlage. */
function bausteinEbene(v, x) {
  const e = JSON.parse(JSON.stringify(x.ebene));
  e.box = mittig(v, e.box.w, e.box.h);
  e.id = 'e' + neueId('');
  e.slot = e.id;
  e.editable = true;
  return e;
}

/** Bausteine nach Namen gruppiert (Map Name → Liste). */
function bausteinGruppen(b) {
  const gruppen = new Map();
  for (const x of b.bausteine) {
    if (!gruppen.has(x.name)) gruppen.set(x.name, []);
    gruppen.get(x.name).push(x);
  }
  return gruppen;
}

/** Verkleinerte Vorschau eines Bausteins (höchstens 240 × 90 px). */
const bausteinVorschau = (x) => ebenenVorschau([x.ebene], x.ebene.box.w, x.ebene.box.h);

/**
 * Verkleinerte Vorschau von Ebenen auf einer Fläche w × h (höchstens maxB × maxH px) – auch für Druckbausteine
 * am Handy, das ihre Vorschaubilder nicht mitbringt (sie zeigen Beispielfotos).
 */
function ebenenVorschau(ebenen, w, h, maxB = 240, maxH = 90) {
  const skala = Math.min(1, maxB / w, maxH / h);
  const rahmen = el('div', { class: 'baustein-buehne', style: `width:${Math.round(w * skala)}px;height:${Math.round(h * skala)}px` });
  const innen = el('div', { style: `transform:scale(${skala});transform-origin:0 0;width:${w}px;height:${h}px` });
  rahmen.append(innen);
  aufbauen(innen, { width: w, height: h, hintergrund: 'transparent', layers: ebenen }, {}, { medienUrl, platzhalter: false, beispielfotos: false, leereZeilen: 'zeigen' });
  return rahmen;
}
