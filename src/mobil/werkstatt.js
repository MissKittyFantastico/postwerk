/**
 * Werkstatt der Handy-Fassung (Studio): derselbe Umfang wie am Rechner, für Finger (Entscheidung der Nutzerin
 * 22.11.2026, bestätigt 25.11.2026). Reiter:
 *
 *   Texte      Angaben (Name, Telefon, Stand – einmal eingeben), Textfelder mit Hinweisen, Rechtstexte mit Warnung
 *   Fotos      Foto wählen, Ausschnitt mit dem Finger, Vereinslogo als Vorgabe
 *   Gestalten  Element antippen, ziehen, Größe am Griff; Gestaltung wie am Rechner (eigenschaften.js); Einfügen aus
 *              dem Baukasten (auch Druckbausteine), Austauschen, Einfärben, Gruppieren, Ausrichten; Fassungsfrage
 *   Seiten     verdoppeln, löschen, umsortieren (seitenleiste.js)
 *   Bild / Speichern  Social Media: Bild in Vorlagengröße; Printmaterial: Druck-PDF (exakte Größe, 300 dpi),
 *              PNG oder JPEG – jeweils nach der Markenprüfung wie am Rechner
 *
 * Die Logik stammt aus den Modulen der Anwendung; hier steht nur die Bedienung.
 */
import { bildErzeugen } from './bildausgabe.js';
import { dateiLesen } from './dateilesen.js';
import { druckErzeugen, PDF_DPI } from './druckausgabe.js';
import { FORMATE, formatSchluessel, sparteVon, druckVon } from '../gemeinsam/formate.js';
import { einordnen, istFlyer } from '../gemeinsam/anlaesse.js';
import { istFotofeld, istGrafik } from '../gemeinsam/ebenen.js';
import { FELDER, felderVon, folgtFeldern } from '../gemeinsam/felder.js';
import { nachfragenNoetig, istNurHinweis } from '../gemeinsam/gestaltung.js';
import { symbolVariante } from '../gemeinsam/symbolfarben.js';
import { ausschnittVerschieben, ausschnittAnwenden } from '../renderer/js/ausschnitt.js';
import { fanglinien, einrasten } from '../renderer/js/einrasten.js';
import { feldHinweis } from '../renderer/js/feldhinweis.js';

/** Module der Anwendung (erst nach der Brücke geladen): kern, entwurf, satz, darstellung, anordnen, baukasten,
 *  bearbeitung, eigenschaften, fassungsfrage, seitenleiste, inhaltsfelder */
let M;
let K; let E; let S; let D; let A;
const $ = (s, w = document) => w.querySelector(s);
const setzen = (ziel, ...kinder) => ziel.replaceChildren(...kinder.flat().filter((k) => k != null && k !== false));
const pw = () => window.postwerk;
const FANG_FINGER = 10; // Bildschirmpixel, ab denen eine Kante einrastet (Finger: etwas großzügiger als die Maus)
const FOTO_MAX = 2400; // längste Kante eigener Fotos in Pixeln (Ausgabe 1080 breit)

const st = {
  reiter: 'texte', wahl: null, aufbau: null, skala: 1, buehne: null, inhalt: null, griffe: null, hilfen: null, panel: null,
  zeichnenGeplant: false, baukasten: null, symbolKombi: null, mehrere: false, hilfslinien: true, ausgabe: null, kopf: null,
};
const hinweisFelder = new Map();
const angabenHilfen = new Map();

/**
 * @param {object} module  Module der Anwendung
 * @param {{ kopf: (o) => void, verlaufKnoepfe: () => void }} oberflaeche
 */
export function werkstattEinrichten(module, oberflaeche) {
  M = module;
  ({ kern: K, entwurf: E, satz: S, darstellung: D, anordnen: A } = M);
  st.kopf = oberflaeche.kopf;
  M.eigenschaften.eigenschaftenEinrichten({
    geaendert: ({ neu }) => layoutGeaendert({ neu }),
    duplizieren: (l) => { M.bearbeitung.verdoppeln(l); layoutGeaendert(); },
    loeschen: (ids) => { M.bearbeitung.loeschen(ids); layoutGeaendert(); },
    stapeln: (l, richtung) => { if (M.bearbeitung.stapeln(l, richtung)) layoutGeaendert(); },
    gruppieren: (liste) => { if (M.bearbeitung.auswahlGruppieren(liste)) layoutGeaendert(); },
    gruppeLoesen: (liste) => { if (M.bearbeitung.gruppeLoesen(liste)) layoutGeaendert(); },
    symbolFaerben: async (l, farben) => {
      if (!(await M.bearbeitung.symbolFaerben(l, farben, st.baukasten))) return;
      layoutGeaendert();
      M.fassungsfrage.zeichnen();
    },
    symbolTauschen: (l) => elementWahl(l),
    baukastenDaten: () => st.baukasten,
  });
  M.fassungsfrage.beiUebernahme(() => { if (K.zustand.entwurf) studioZeichnen(); });
}

/* ------------------------------------------------------------------ */
/* Studio                                                              */
/* ------------------------------------------------------------------ */

const designName = (v) => String(v.name || v.id).split(' · ').filter((t) => !['Vollbild', 'Mittel', 'Blur-Fill'].includes(t)).join(' · ');
const istDruck = () => sparteVon(K.zustand.entwurf.vorlage) === 'print';
const kurz = (k) => (FORMATE[k] ? FORMATE[k].kurz : k);

/** Werkstatt für einen Entwurf vorbereiten (vor dem ersten Zeichnen). */
export async function werkstattOeffnen(e) {
  K.zustand.entwurf = e;
  K.zustand.auswahl = null;
  K.zustand.markiert = null;
  E.verlaufStarten(e);
  st.reiter = 'texte';
  st.wahl = null;
  st.mehrere = false;
  st.ausgabe = null;
  M.fassungsfrage.verwerfen();
  st.baukasten = await M.baukasten.baukastenLaden();
  // Druckvorlagen: Plakat-/Urkunden- und Flyer-Bausteine (Baukasten, Druckrand) bei Bedarf laden
  if (sparteVon(e.vorlage) === 'print') await pw().bibliothek.druckLaden();
}

export function studioZeichnen() {
  const e = K.zustand.entwurf;
  if (!e) return;
  const w = S.wahl(e);
  const a = S.achsen(e);
  st.kopf({
    titel: designName(e.vorlage),
    unter: [FORMATE[w.formatKey] ? FORMATE[w.formatKey].label : '', w.fotostil, a.seiten.length > 1 ? `Seite ${e.seite} von ${a.seiten.length}` : ''].filter(Boolean).join(' · '),
    zurueck: () => history.back(),
    verlauf: true,
  });
  st.buehne = K.el('div', { class: 'buehne' });
  st.inhalt = K.el('div', { class: 'inhalt' });
  st.hilfen = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  st.hilfen.setAttribute('class', 'hilfen');
  st.griffe = K.el('div', { class: 'griffe' });
  st.buehne.append(st.inhalt, st.hilfen, st.griffe);
  st.buehne.addEventListener('pointerdown', buehnenZeiger);
  st.panel = K.el('div');
  const chipReihe = (titel, werte, aktiv, text, nach) => (werte.length > 1 ? K.el('div', { class: 'chips', role: 'group', 'aria-label': titel }, werte.map((x) =>
    K.el('button', { class: 'chip', 'aria-pressed': String(x === aktiv), text: text(x), onclick: () => wechseln(nach(x)) }))) : null);
  const druck = istDruck();
  setzen($('#ansicht'),
    K.el('div', { class: 'buehnenrahmen' }, [st.buehne]),
    K.el('div', { id: 'fassungsfrage', class: 'fassungsfrage', hidden: true }),
    chipReihe('Format', a.formate, w.formatKey, kurz, (f) => ({ ...w, seite: e.seite, formatKey: f })),
    chipReihe('Fotostil', a.fotostile, w.fotostil, (s) => s, (s) => ({ ...w, seite: e.seite, fotostil: s })),
    chipReihe('Seite', a.seiten, e.seite, (n) => `Seite ${n}`, (n) => ({ ...w, seite: n })),
    druck ? K.el('div', { class: 'chips' }, [K.el('button', { class: 'chip', 'aria-pressed': String(st.hilfslinien), text: istFlyer(einordnen(e.vorlage).kachel) ? 'Druckrand · Falze' : 'Druckrand', onclick: (ev) => { st.hilfslinien = !st.hilfslinien; ev.currentTarget.setAttribute('aria-pressed', String(st.hilfslinien)); hilfslinienZeichnen(); } })]) : null,
    K.el('div', { class: 'reiter', role: 'tablist' }, [['texte', 'Texte'], ['fotos', 'Fotos'], ['gestalten', 'Gestalten'], ['seiten', 'Seiten'], ['sichern', druck ? 'Speichern' : 'Bild']].map(([k, t]) =>
      K.el('button', { role: 'tab', 'aria-selected': String(st.reiter === k), text: t, onclick: () => reiterWechseln(k) }))),
    st.panel,
  );
  buehneAufbauen();
  panelZeichnen();
  M.fassungsfrage.zeichnen();
}

function reiterWechseln(k) {
  st.reiter = k;
  st.wahl = null;
  st.ausgabe = null;
  if (k !== 'gestalten') { K.zustand.auswahl = null; K.zustand.markiert = null; }
  studioZeichnen();
}

function wechseln(w) {
  const e = K.zustand.entwurf;
  M.fassungsfrage.verwerfen();
  if (!S.wechseln(e, w)) return;
  K.zustand.auswahl = null;
  K.zustand.markiert = null;
  st.wahl = null;
  E.geaendert();
  studioZeichnen();
}

/** Bühne neu setzen (nach Text-, Foto-, Layout- und Fassungswechsel). */
function buehneAufbauen() {
  const e = K.zustand.entwurf;
  const v = e.vorlage;
  const breite = $('#ansicht').clientWidth;
  const s = Math.min(breite / v.width, (window.innerHeight * 0.52) / v.height);
  st.skala = s;
  Object.assign(st.buehne.style, { width: Math.round(v.width * s) + 'px', height: Math.round(v.height * s) + 'px' });
  Object.assign(st.inhalt.style, { width: v.width + 'px', height: v.height + 'px', transform: `scale(${s})` });
  st.inhalt.replaceChildren();
  // Leere Zeilen (Plakate: Telefon ohne Eingabe) blass wie im Studio am Rechner; im Ausdruck entfallen sie
  st.aufbau = D.aufbauen(st.inhalt, v, e.inhalt, { medienUrl: K.medienUrl, platzhalter: true, beispielfotos: false, leereZeilen: 'blass', mindestschrift: K.zustand.markenset ? K.zustand.markenset.mindestschrift : 26 });
  hilfslinienZeichnen();
  griffeZeichnen();
  st.aufbau.fertig.then(() => hinweiseAktualisieren());
}

/** Druckrand und Falze (Printmaterial) über der Bühne – dieselben Linien wie am Rechner (baukasten.druckhilfenSvg). */
function hilfslinienZeichnen() {
  const v = K.zustand.entwurf.vorlage;
  st.hilfen.setAttribute('viewBox', `0 0 ${v.width} ${v.height}`);
  st.hilfen.innerHTML = st.hilfslinien && FORMATE[formatSchluessel(v)] && FORMATE[formatSchluessel(v)].druck ? M.baukasten.druckhilfenSvg(st.baukasten, v).join('') : '';
}

/** Neu setzen höchstens einmal je Bildschirmbild (beim Ziehen und Tippen). */
function neuZeichnen() {
  if (st.zeichnenGeplant) return;
  st.zeichnenGeplant = true;
  requestAnimationFrame(() => { st.zeichnenGeplant = false; if (K.zustand.entwurf && st.buehne && st.buehne.isConnected) buehneAufbauen(); });
}

/** Layout geändert (Gestalten): sichern, Bühne neu; neu: auch das Panel. */
function layoutGeaendert({ neu = true } = {}) {
  E.geaendert({ layout: true });
  neuZeichnen();
  if (neu) panelZeichnen();
  else griffeZeichnen();
}

function griffeZeichnen(fang = null) {
  st.griffe.replaceChildren();
  const s = st.skala;
  const ebenen = gewaehlteEbenen();
  if (ebenen.length) {
    const b = A.huelle(ebenen.map((l) => l.box));
    const g = K.el('div', { class: 'griff', style: `left:${b.x * s}px;top:${b.y * s}px;width:${b.w * s}px;height:${b.h * s}px` });
    if (st.reiter === 'gestalten' && ebenen.length === 1 && !ebenen[0].gesperrt) g.append(K.el('i', { 'data-ecke': 'se', 'aria-label': 'Größe ändern' }));
    st.griffe.append(g);
  }
  if (fang) {
    for (const x of fang.x) st.griffe.append(K.el('div', { class: 'fangx', style: `left:${x * s}px` }));
    for (const y of fang.y) st.griffe.append(K.el('div', { class: 'fangy', style: `top:${y * s}px` }));
  }
}

/** Gewählte Ebenen: beim Gestalten die Auswahl samt Gruppe (bearbeitung.js), bei Fotos die Bildebenen der Gruppe. */
function gewaehlteEbenen() {
  const e = K.zustand.entwurf;
  if (!e || !K.zustand.auswahl) return [];
  const l = e.vorlage.layers.find((x) => x.id === K.zustand.auswahl);
  if (!l) return [];
  if (st.reiter === 'fotos') return e.vorlage.layers.filter((x) => istFotofeld(x) && (x.gruppe || x.id) === (l.gruppe || l.id));
  return M.bearbeitung.gewaehlte();
}

/** Ebene wählen (oder keine); „Mehrere wählen“: hinzufügen oder herausnehmen. */
function auswaehlen(id, { einzeln = false } = {}) {
  if (st.reiter === 'fotos') K.zustand.auswahl = id;
  else M.bearbeitung.waehlen(id, { erweitern: st.mehrere && Boolean(id), einzeln });
  if (st.wahl && st.wahl.tauschen) st.wahl = null;
  griffeZeichnen();
  panelZeichnen();
}

/** Punkt auf der Bühne in Pixeln der Vorlage. */
function punkt(ev) {
  const r = st.buehne.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / st.skala, y: (ev.clientY - r.top) / st.skala };
}

/** Oberste Ebene unter dem Finger (Fotos: nur Fotofelder). */
function treffer(p, nurFotos) {
  const ebenen = K.zustand.entwurf.vorlage.layers;
  for (let i = ebenen.length - 1; i >= 0; i--) {
    const l = ebenen[i];
    if (l.versteckt || !l.box || (nurFotos && !istFotofeld(l))) continue;
    const b = l.clip || l.box;
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return l;
  }
  return null;
}

const finger = new Map();

/** Finger auf der Bühne: Foto verschieben/zoomen (Reiter Fotos) oder Ebene ziehen (Reiter Gestalten). */
function buehnenZeiger(ev) {
  if (st.reiter !== 'fotos' && st.reiter !== 'gestalten') return;
  ev.preventDefault();
  finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  st.buehne.setPointerCapture(ev.pointerId);
  if (finger.size > 1) return; // zweiter Finger: wird im laufenden Ziehen als Zoom ausgewertet
  const e = K.zustand.entwurf;
  const p = punkt(ev);
  const ecke = ev.target.dataset && ev.target.dataset.ecke;
  let l = ecke ? e.vorlage.layers.find((x) => x.id === K.zustand.auswahl) : treffer(p, st.reiter === 'fotos');
  if (!l) { if (!st.mehrere) auswaehlen(null); return aufraeumen(); }
  const schonGewaehlt = gewaehlteEbenen().some((x) => x.id === l.id);
  if (!ecke && (!schonGewaehlt || st.mehrere)) auswaehlen(l.id);
  if (st.mehrere && st.reiter === 'gestalten') return aufraeumen(); // Mehrfachwahl: Antippen wählt nur
  const start = { mx: ev.clientX, my: ev.clientY };
  let bewegt = false;
  let bewegen;

  if (st.reiter === 'fotos') {
    const gruppe = l.gruppe || l.id;
    const foto = e.inhalt.fotos[gruppe];
    const img = foto && st.aufbau.elemente.get(l.id) && st.aufbau.elemente.get(l.id).querySelector('img');
    if (!foto || !img || !img.naturalWidth) return aufraeumen();
    const pos0 = (foto.position || l.position || [50, 50]).slice();
    const zoom0 = foto.zoom || 1;
    let abstand0 = null;
    bewegen = () => {
      const f = [...finger.values()];
      if (f.length > 1) {
        const d = Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y);
        if (abstand0 == null) abstand0 = d / zoom0;
        foto.zoom = +Math.min(4, Math.max(1, d / abstand0)).toFixed(3);
      } else {
        foto.position = ausschnittVerschieben(l, img, foto, pos0, (f[0].x - start.mx) / st.skala, (f[0].y - start.my) / st.skala);
      }
      bewegt = true;
      ausschnittAnwenden(e.vorlage, st.aufbau.elemente, foto, gruppe);
    };
  } else {
    l = e.vorlage.layers.find((x) => x.id === l.id);
    const teile = gewaehlteEbenen();
    if (teile.some((x) => x.gesperrt)) { K.meldung('Element ist gesperrt', 'Gesperrte Elemente lassen sich nicht verschieben („Position sperren“ unter „Lage und Größe“).'); return aufraeumen(); }
    const anfang = new Map(teile.map((x) => [x.id, { box: { ...x.box }, clip: x.clip ? { ...x.clip } : null }]));
    const huelle0 = A.huelle(teile.map((x) => x.box));
    const linien = fanglinien(e.vorlage, K.zustand.markenset, teile.map((x) => x.id));
    const schwelle = FANG_FINGER / st.skala;
    bewegen = () => {
      const f = finger.get(ev.pointerId) || [...finger.values()][0];
      const dx = (f.x - start.mx) / st.skala;
      const dy = (f.y - start.my) / st.skala;
      let r;
      if (ecke) {
        const a = anfang.get(l.id);
        r = einrasten(A.groesseAendern(a.box, ecke, dx, dy), linien, schwelle, ecke);
        A.boxSetzen(l, r.box, a.box, a.clip);
      } else {
        r = einrasten({ ...huelle0, x: huelle0.x + dx, y: huelle0.y + dy }, linien, schwelle);
        for (const x of teile) {
          const a = anfang.get(x.id);
          x.box = a.box;
          if (a.clip) x.clip = a.clip;
          A.verschieben(x, Math.round(r.box.x - huelle0.x), Math.round(r.box.y - huelle0.y));
        }
      }
      bewegt = true;
      neuZeichnen();
      requestAnimationFrame(() => griffeZeichnen(r.linien));
    };
  }

  const zug = (e2) => {
    if (!finger.has(e2.pointerId)) return;
    finger.set(e2.pointerId, { x: e2.clientX, y: e2.clientY });
    bewegen();
  };
  const ende = (e2) => {
    finger.delete(e2.pointerId);
    if (finger.size) return;
    st.buehne.removeEventListener('pointermove', zug);
    st.buehne.removeEventListener('pointerup', ende);
    st.buehne.removeEventListener('pointercancel', ende);
    if (bewegt) {
      E.geaendert({ layout: st.reiter === 'gestalten' });
      griffeZeichnen();
      panelZeichnen();
    }
  };
  st.buehne.addEventListener('pointermove', zug);
  st.buehne.addEventListener('pointerup', ende);
  st.buehne.addEventListener('pointercancel', ende);
  function aufraeumen() { finger.clear(); }
}

/* ------------------------------ Reiter ------------------------------ */

function panelZeichnen() {
  if (!st.panel) return;
  const scroll = $('#ansicht').scrollTop;
  hinweisFelder.clear();
  const p = { texte: textePanel, fotos: fotosPanel, gestalten: gestaltenPanel, seiten: seitenPanel, sichern: sichernPanel }[st.reiter]();
  setzen(st.panel, p);
  $('#ansicht').scrollTop = scroll;
}

/* --- Texte --------------------------------------------------------------- */

function textePanel() {
  const e = K.zustand.entwurf;
  const felder = felderVon(e.vorlage);
  const texte = M.inhaltsfelder.textfelderVon(e.vorlage);
  if (!texte.length && !felder.length) return K.el('p', { class: 'hinweis', text: 'Diese Seite hat keine Textfelder. Unter „Gestalten“ lässt sich eines einfügen.' });
  return [felder.length ? angabenFeld(felder) : null, ...texte.map(textFeld)];
}

/**
 * Angaben, die mehrfach vorkommen (Name, Telefonnummer, Stand – gemeinsam/felder.js): einmal eingeben,
 * Postwerk setzt sie an allen Stellen ein (Entscheidung der Nutzerin 24.11.2026).
 */
function angabenFeld(felder) {
  const e = K.zustand.entwurf;
  angabenHilfen.clear();
  return K.el('div', { class: 'angaben' }, [
    K.el('div', { class: 'angabenkopf' }, [K.el('b', { text: felder.map((id) => FELDER[id].name).join(' · ') }), K.el('small', { text: 'gilt überall' })]),
    ...felder.map((id) => {
      const f = FELDER[id];
      const eingabe = K.el('input', { type: 'text', value: (e.inhalt.felder && e.inhalt.felder[id]) || '', placeholder: f.platzhalter, 'aria-label': f.name, 'data-feld': id });
      const hilfe = K.el('small', { class: 'hilfe' });
      angabenHilfen.set(id, () => { hilfe.textContent = M.inhaltsfelder.angabenHilfe(e, id); });
      angabenHilfen.get(id)();
      eingabe.addEventListener('input', () => {
        S.feldSetzen(e, id, eingabe.value);
        // Felder, die den Angaben folgen, nachführen
        for (const l of e.vorlage.layers) {
          const h = hinweisFelder.get(l.id);
          if (h && folgtFeldern(l, e.inhalt)) h.eingabe.value = D.textFuer(l, e.inhalt);
        }
        E.geaendert();
        neuZeichnen();
      });
      return K.el('label', { class: 'feld' }, [K.el('span', { class: 'name' }, [K.el('span', { text: f.name })]), eingabe, hilfe]);
    }),
  ]);
}

function textFeld(l) {
  const e = K.zustand.entwurf;
  const wert = D.textFuer(l, e.inhalt);
  const einzeilig = l.layout && l.layout.nowrap && !wert.includes('\n');
  const eingabe = K.el(einzeilig ? 'input' : 'textarea', einzeilig ? { type: 'text', value: wert, 'aria-label': l.name || l.id } : { rows: Math.min(6, Math.max(2, (l.layout && l.layout.lines) || wert.split('\n').length)), 'aria-label': l.name || l.id });
  if (!einzeilig) eingabe.value = wert;
  const notiz = K.el('div', { class: 'warn' });
  hinweisFelder.set(l.id, { notiz, eingabe });
  const mitFeldern = Boolean(l.muster);
  const herkunft = mitFeldern ? K.el('small', { class: 'hilfe', text: folgtFeldern(l, e.inhalt) ? 'Folgt den Angaben oben.' : 'Eigener Text – folgt den Angaben nicht mehr.' }) : null;
  eingabe.addEventListener('input', () => {
    M.inhaltsfelder.rechtstextWarnen(l);
    S.textSetzen(e, l, eingabe.value);
    if (herkunft) { herkunft.textContent = 'Eigener Text – folgt den Angaben nicht mehr.'; for (const f of angabenHilfen.values()) f(); }
    E.geaendert();
    neuZeichnen();
  });
  const anzahl = M.inhaltsfelder.anzahlStellen(e.vorlage, l);
  const verknuepft = S.mehrseitig(e) ? S.textVerknuepft(e, l) : { seiten: [], geloest: false };
  const zuruecksetzen = K.el('button', {
    class: 'knopf klein still', text: mitFeldern ? 'Aus Angaben' : 'Vorgabe',
    onclick: () => { S.textVerwerfen(e, l); E.geaendert(); neuZeichnen(); panelZeichnen(); },
  });
  return K.el('label', { class: 'feld' }, [
    K.el('span', { class: 'name' }, [K.el('span', { text: (l.name || l.id) + (anzahl > 1 ? ` (${anzahl}×)` : '') }), verknuepft.seiten.length ? K.el('span', { text: `auch Seite ${verknuepft.seiten.join(', ')}` }) : null]),
    l.rechtstext ? K.el('small', { class: 'hilfe rechtstext', text: M.inhaltsfelder.rechtstextHinweis(l) }) : null,
    eingabe,
    notiz,
    herkunft,
    K.el('div', { class: 'zeilen klein' }, [
      zuruecksetzen,
      verknuepft.geloest ? K.el('button', { class: 'knopf klein still', text: 'wieder mit allen Seiten verbinden', onclick: (ev) => { ev.preventDefault(); S.loesen(e, l, false); E.geaendert(); panelZeichnen(); } }) : null,
      verknuepft.seiten.length ? K.el('button', { class: 'knopf klein still', text: 'nur hier ändern', onclick: (ev) => { ev.preventDefault(); S.loesen(e, l, true); E.geaendert(); panelZeichnen(); } }) : null,
    ]),
  ]);
}

function hinweiseAktualisieren() {
  const e = K.zustand.entwurf;
  if (!e || !st.aufbau) return;
  for (const [id, f] of hinweisFelder) {
    const l = e.vorlage.layers.find((x) => x.id === id);
    const knoten = st.aufbau.elemente.get(id);
    if (!l || !knoten) continue;
    const { satz, art } = feldHinweis(l, D.textMessen(knoten), D.textFuer(l, e.inhalt));
    f.notiz.textContent = satz;
    f.notiz.style.color = `var(--${art === 'mute' ? 'dim' : art})`;
  }
}

/* --- Fotos --------------------------------------------------------------- */

function fotosPanel() {
  const e = K.zustand.entwurf;
  const gruppen = M.inhaltsfelder.fotogruppenVon(e.vorlage);
  if (!gruppen.length) return K.el('p', { class: 'hinweis', text: 'Diese Seite hat keine Fotofelder. Unter „Gestalten“ lässt sich eines einfügen.' });
  const teile = [K.el('p', { class: 'hinweis', text: 'Foto antippen, dann auf der Vorschau mit einem Finger den Ausschnitt verschieben und mit zwei Fingern vergrößern.' })];
  for (const { gruppe, ebene: l } of gruppen) {
    const foto = e.inhalt.fotos[gruppe];
    const datei = K.el('input', { type: 'file', accept: 'image/*', hidden: true });
    datei.addEventListener('change', async () => {
      if (!datei.files[0]) return;
      await fotoUebernehmen(gruppe, datei.files[0], Boolean(l.vorgabe));
      datei.value = ''; // sonst meldet der Browser dasselbe Foto beim nächsten Mal nicht als neue Auswahl
    });
    const zoom = K.el('input', { type: 'range', min: '1', max: '4', step: '0.01', value: String((foto && foto.zoom) || 1), 'aria-label': 'Ausschnitt vergrößern' });
    zoom.addEventListener('input', () => {
      foto.zoom = parseFloat(zoom.value);
      ausschnittAnwenden(e.vorlage, st.aufbau.elemente, foto, gruppe);
    });
    zoom.addEventListener('change', () => E.geaendert());
    const gewaehlt = K.zustand.auswahl && fotogruppeVon(K.zustand.auswahl) === gruppe;
    // Flyer: Feld mit Vorgabe (Vereinslogo) – zeigen, was ohne eigenes Bild gedruckt wird
    const bild = foto ? K.medienUrl(foto.medium) : l.vorgabe ? K.medienUrl(l.vorgabe) : '';
    teile.push(K.el('div', { class: 'fotofeld' + (gewaehlt ? ' gewaehlt' : '') }, [
      K.el('div', { class: 'vorschau' + (l.vorgabe && !foto ? ' logo' : ''), style: bild ? `background-image:url("${bild}")` : '' }),
      K.el('div', { class: 'rechts' }, [
        K.el('b', { text: l.name || 'Foto' }),
        !foto && l.vorgabe ? K.el('small', { class: 'hilfe', text: 'Vereinslogo (Standard). Ein eigenes Bild ersetzt es an allen Stellen dieser Seite – am besten PNG mit transparentem Hintergrund.' }) : null,
        K.el('div', { class: 'zeile' }, [
          datei,
          K.el('button', { class: 'knopf klein ' + (foto || l.vorgabe ? '' : 'haupt'), text: foto ? 'Anderes Foto' : l.vorgabe ? 'Anderes Logo' : 'Foto wählen', onclick: () => datei.click() }),
          foto ? K.el('button', { class: 'knopf klein still', text: 'Ausschnitt', onclick: () => { K.zustand.auswahl = l.id; griffeZeichnen(); panelZeichnen(); } }) : null,
          foto ? K.el('button', { class: 'knopf klein still', text: 'Zurücksetzen', onclick: () => { foto.position = null; foto.zoom = 1; E.geaendert(); buehneAufbauen(); panelZeichnen(); } }) : null,
          foto ? K.el('button', { class: 'knopf klein still gefahr', text: l.vorgabe ? 'Zurück zum Vereinslogo' : 'Entfernen', onclick: () => { delete e.inhalt.fotos[gruppe]; E.geaendert(); buehneAufbauen(); panelZeichnen(); } }) : null,
        ]),
        foto ? K.el('label', { class: 'feld', style: 'margin:8px 0 0' }, [K.el('span', { class: 'name', text: 'Vergrößern' }), zoom]) : null,
      ]),
    ]));
  }
  return teile;
}

const fotogruppeVon = (id) => {
  const l = K.zustand.entwurf.vorlage.layers.find((x) => x.id === id);
  return l ? l.gruppe || l.id : null;
};

/** Foto vom Handy übernehmen: aufrecht drehen, auf FOTO_MAX verkleinern; Logos als PNG (Transparenz), Fotos als JPEG. */
async function fotoUebernehmen(gruppe, datei, logo = false) {
  try {
    const png = logo && /png|svg|webp/.test(datei.type);
    const blob = await fotoVorbereiten(await dateiLesen(datei), png);
    const r = await pw().medien.ausDaten(blob, png ? 'png' : 'jpg', datei.name);
    if (!K.pruefe(r, 'Foto konnte nicht übernommen werden')) return;
    const e = K.zustand.entwurf;
    const weitere = S.fotoSetzen(e, gruppe, { medium: r.daten.medium, name: datei.name, position: null, zoom: 1 });
    E.geaendert();
    buehneAufbauen();
    panelZeichnen();
    if (weitere) K.gut('Foto übernommen', `Auch auf ${weitere === 1 ? 'einer weiteren Seite' : `${weitere} weiteren Seiten`} eingesetzt.`);
  } catch (err) {
    K.schlecht('Foto konnte nicht gelesen werden', String(err.message || err));
  }
}

async function fotoVorbereiten(datei, png) {
  let bild;
  try {
    bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(datei);
    bild = new Image();
    bild.src = url;
    await bild.decode();
    URL.revokeObjectURL(url);
  }
  const w = bild.width || bild.naturalWidth;
  const h = bild.height || bild.naturalHeight;
  const s = Math.min(1, FOTO_MAX / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s);
  c.height = Math.round(h * s);
  c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
  return new Promise((ok, fehler) => c.toBlob((b) => (b ? ok(b) : fehler(new Error('Umwandeln fehlgeschlagen'))), png ? 'image/png' : 'image/jpeg', 0.92));
}

/* --- Gestalten ------------------------------------------------------------ */

function gestaltenPanel() {
  if (st.wahl) return wahlPanel();
  const e = K.zustand.entwurf;
  const ebenen = gewaehlteEbenen();
  const teile = [];
  teile.push(K.el('div', { class: 'zeilen einfuegen', role: 'group', 'aria-label': 'Einfügen' }, [
    K.el('button', { class: 'knopf klein', text: '+ Text', onclick: () => neuEinfuegen('text') }),
    K.el('button', { class: 'knopf klein', text: '+ Foto', onclick: () => neuEinfuegen('image') }),
    K.el('button', { class: 'knopf klein', text: '+ Fläche', onclick: () => neuEinfuegen('shape') }),
    K.el('button', { class: 'knopf klein', text: '+ Baukasten …', onclick: () => elementWahl(null) }),
  ]));
  const auswahl = K.el('select', { class: 'knopf', style: 'flex:1;min-width:0', 'aria-label': 'Element wählen' }, [K.el('option', { value: '', text: 'Element wählen …' }),
    ...e.vorlage.layers.slice().reverse().map((l) => K.el('option', { value: l.id, text: (l.versteckt ? '○ ' : '') + (l.name || l.id) + (l.verbund ? ' · Gruppe' : ''), selected: l.id === K.zustand.auswahl }))]);
  auswahl.addEventListener('change', () => auswaehlen(auswahl.value || null, { einzeln: true }));
  const mehrere = K.el('button', { class: 'chip', 'aria-pressed': String(st.mehrere), text: 'Mehrere wählen', onclick: () => { st.mehrere = !st.mehrere; panelZeichnen(); } });
  teile.push(K.el('div', { class: 'zeilen', style: 'margin-top:10px;align-items:center' }, [auswahl, mehrere]));
  teile.push(K.el('p', { class: 'hinweis', text: st.mehrere
    ? 'Mehrere wählen: Elemente auf der Vorschau nacheinander antippen; noch einmal tippen nimmt sie heraus. Dann ausrichten, verteilen oder gruppieren.'
    : 'Element auf der Vorschau antippen und ziehen; der runde Griff ändert die Größe. Kanten rasten an Rändern, Mitte und anderen Elementen ein (rosa Linien).' }));
  if (ebenen.length) {
    const b = A.huelle(ebenen.map((l) => l.box));
    let schritt = 2;
    const schieben = (dx, dy) => {
      const beweglich = ebenen.filter((l) => !l.gesperrt);
      if (!beweglich.length) return K.meldung('Element ist gesperrt', '');
      for (const l of beweglich) A.verschieben(l, dx * schritt, dy * schritt);
      layoutGeaendert();
    };
    const t = (text, dx, dy) => K.el('button', { class: 'knopf', text, 'aria-label': text, onclick: () => schieben(dx, dy) });
    const weite = K.el('button', { class: 'chip', 'aria-pressed': 'false', text: '20 px' });
    weite.onclick = () => { schritt = schritt === 2 ? 20 : 2; weite.setAttribute('aria-pressed', String(schritt === 20)); };
    teile.push(
      K.el('p', { class: 'mass', text: `x ${Math.round(b.x)} · y ${Math.round(b.y)} · ${Math.round(b.w)} × ${Math.round(b.h)} px` }),
      K.el('div', { class: 'tasten' }, [K.el('span'), t('↑', 0, -1), K.el('span'), t('←', -1, 0), weite, t('→', 1, 0), K.el('span'), t('↓', 0, 1), K.el('span')]),
    );
  }
  // Gestaltung wie am Rechner (eigenschaften.js): Seite, ein Element, mehrere Elemente
  const spalte = K.el('div', { class: 'eigenschaften' });
  M.eigenschaften.eigenschaftenZeichnen(spalte, ebenen);
  // Logo oder Badge austauschen (Entscheidung der Nutzerin 07.11.2026: am Handy Tauschen und Einfügen) – Symbole
  // tauscht die Gestaltung selbst („Anderes Symbol …“)
  if (ebenen.length === 1 && istGrafik(ebenen[0]) && !ebenen[0].symbol) spalte.prepend(K.el('div', { class: 'zeilen', style: 'margin-bottom:10px' }, [K.el('button', { class: 'knopf', text: 'Andere Grafik …', onclick: () => elementWahl(ebenen[0]) })]));
  teile.push(spalte);
  const offen = e.layoutGeaendert || S.weitereLayouts(e).length;
  teile.push(K.el('div', { class: 'zeilen', style: 'margin-top:12px' }, [
    K.el('button', { class: 'knopf', text: 'In Vorlage speichern', disabled: !offen, onclick: async () => {
      const r = await E.inVorlageSpeichern();
      if (r === true) {
        const l = await pw().vorlagen.liste();
        if (l.ok) K.zustand.vorlagen = l.daten;
        K.gut('Vorlage gespeichert', 'Das Layout gilt jetzt für neue Entwürfe aus dieser Vorlage (nur auf diesem Handy).');
        panelZeichnen();
      } else K.schlecht('Nicht gespeichert', String(r));
    } }),
  ]));
  return teile;
}

/** Neues Element (Text, Foto, Fläche) einfügen; ein Textfeld gleich unter „Texte“ beschreibbar. */
function neuEinfuegen(typ) {
  const neu = M.bearbeitung.neueEbene(typ);
  M.bearbeitung.einfuegen(neu);
  layoutGeaendert();
  K.gut('Eingefügt', typ === 'text' ? 'In der Mitte – den Text unter „Texte“ eintragen, verschieben hier auf der Vorschau.' : typ === 'image' ? 'Das Foto unter „Fotos“ wählen.' : 'Farbe und Form unten unter „Fläche“.');
}

/* ------------------------- Baukasten ------------------------- */

/**
 * Auswahl des Baukastens öffnen (dieselben Bereiche wie am Rechner: baukasten.baukastenBereiche): neues Element
 * einfügen oder – mit alt – die gewählte Grafik austauschen. Beim Austauschen eines Symbols ist seine
 * Farbkombination vorgewählt (Entscheidung der Nutzerin 07.11.2026), beim Einfügen die zuletzt genutzte.
 */
function elementWahl(alt) {
  const e = K.zustand.entwurf;
  const l = alt && e.vorlage.layers.find((x) => x.id === alt.id);
  const kombi = (l && symbolVariante(l, st.baukasten) && symbolVariante(l, st.baukasten).nr) || st.symbolKombi;
  // Logos und Badges: gleich deren Bereich zeigen
  st.wahl = { tauschen: l ? l.id : null, kombi, bereich: l && !l.symbol ? 'Logos & Badges' : null };
  panelZeichnen();
  $('#ansicht').scrollTop = st.panel.offsetTop - 60;
}

function wahlPanel() {
  const w = st.wahl;
  const v = K.zustand.entwurf.vorlage;
  const fertig = (neu) => elementSetzen(neu);
  const { bereiche, erster } = M.baukasten.baukastenBereiche(st.baukasten, v, fertig, { symbolKombi: w.kombi });
  const namen = Object.keys(bereiche).filter((n) => !w.tauschen || n === 'Symbole' || n === 'Logos & Badges');
  if (!w.bereich || !namen.includes(w.bereich)) w.bereich = w.tauschen ? 'Symbole' : erster;
  return [
    K.el('div', { class: 'wahlkopf' }, [
      K.el('b', { text: w.tauschen ? 'Austauschen gegen …' : 'Aus dem Baukasten einfügen' }),
      K.el('button', { class: 'knopf klein still', text: 'Abbrechen', onclick: () => { st.wahl = null; panelZeichnen(); } }),
    ]),
    K.el('div', { class: 'chips' }, namen.map((k) => K.el('button', { class: 'chip', 'aria-pressed': String(w.bereich === k), text: k, onclick: () => { w.bereich = k; panelZeichnen(); } }))),
    K.el('div', { class: 'baukasten-inhalt' }, [bereiche[w.bereich]()]),
  ];
}

/** Gewähltes Element einsetzen: die Grafik austauschen oder als neue Ebene(n) oben einfügen. */
function elementSetzen(neu) {
  const e = K.zustand.entwurf;
  const w = st.wahl;
  const liste = Array.isArray(neu) ? neu : [neu];
  if (liste[0] && liste[0].symbolVariante) st.symbolKombi = liste[0].symbolVariante;
  st.wahl = null;
  if (w.tauschen) {
    const alt = e.vorlage.layers.find((x) => x.id === w.tauschen);
    if (!alt || !M.bearbeitung.symbolErsetzen(alt, liste[0])) { K.meldung('Element nicht mehr vorhanden', 'Bitte die Grafik noch einmal antippen.'); return panelZeichnen(); }
    layoutGeaendert();
    M.fassungsfrage.zeichnen();
    K.gut('Ausgetauscht', 'An derselben Stelle in derselben Größe. ↶ macht es rückgängig.');
  } else {
    M.bearbeitung.einfuegen(neu);
    layoutGeaendert();
    K.gut('Eingefügt', liste.length > 1 ? 'Der Baustein steht an seiner Stelle im Druckstück – zum Verschieben auf der Vorschau ziehen.' : liste[0].type === 'text' ? 'In der Mitte – zum Verschieben ziehen, den Text unter „Texte“ eintragen.' : 'In der Mitte – zum Verschieben auf der Vorschau ziehen.');
  }
  $('#ansicht').scrollTop = 0; // Ergebnis auf der Vorschau zeigen
}

/* --- Seiten --------------------------------------------------------------- */

function seitenPanel() {
  const e = K.zustand.entwurf;
  const ziel = K.el('div', { class: 'seitenleiste' });
  M.seitenleiste.seitenleisteZeichnen(ziel, {
    waehlen: (n) => wechseln({ ...S.wahl(e), seite: n }),
    geaendert: (text) => { E.geaendert({ layout: true }); studioZeichnen(); K.gut('Seiten', text); },
  });
  return [
    K.el('p', { class: 'hinweis', text: `Seite antippen zeigt sie. ◀ ▶ verschieben, ⧉ verdoppelt (die Kopie hat eigene Inhalte, z. B. für ein weiteres Tier), ✕ löscht – ↶ oben holt alles zurück. Höchstens ${S.SEITEN_MAX} Seiten.` }),
    ziel,
  ];
}

/* --- Bild / Speichern ------------------------------------------------------ */

const DRUCKARTEN = [['pdf', 'Druck-PDF'], ['png', 'PNG'], ['jpeg', 'JPEG']];

function sichernPanel() {
  return istDruck() ? druckPanel() : bildPanel();
}

/** Fehlende Fotos der gezeigten Seite (Vorgabe-Logos zählen nicht). */
function fehlendeFotos() {
  const e = K.zustand.entwurf;
  return M.inhaltsfelder.fotogruppenVon(e.vorlage).filter(({ gruppe, ebene }) => !ebene.vorgabe && !e.inhalt.fotos[gruppe]).map(({ ebene }) => ebene.name || 'Foto');
}

function bildPanel() {
  const e = K.zustand.entwurf;
  const w = S.wahl(e);
  const seiten = S.mitglieder(e).filter((m) => m.formatKey === w.formatKey && m.fotostil === w.fotostil).sort((a, b) => a.seite - b.seite);
  const fehlend = fehlendeFotos();
  const ausgabe = K.el('div', { class: 'ergebnis' });
  return [
    fehlend.length ? K.el('p', { class: 'hinweis', style: 'color:var(--signal)', text: `Noch ohne Foto: ${fehlend.join(', ')}. Leere Fotofelder bleiben im Bild leer.` }) : null,
    K.el('div', { class: 'zeilen' }, [
      K.el('button', { class: 'knopf haupt', text: 'Bild erzeugen', onclick: () => bilderErzeugen([seiten.find((m) => m.seite === e.seite) || { key: S.aktuellerSchluessel(e), seite: e.seite }], ausgabe) }),
      seiten.length > 1 ? K.el('button', { class: 'knopf', text: `Alle ${seiten.length} Seiten`, onclick: () => bilderErzeugen(seiten, ausgabe) }) : null,
    ]),
    ausgabe,
  ];
}

/** Befunde der Markenprüfung zeigen und fragen, ob trotzdem ausgegeben wird (wie am Rechner). */
async function befundeBestaetigen(befunde, was) {
  if (!nachfragenNoetig(befunde)) return true;
  const liste = (titel, eintraege, art) => (eintraege.length ? K.el('div', { class: 'befunde ' + art }, [K.el('b', { text: titel }), K.el('ul', {}, eintraege.map((b) => K.el('li', { text: b.text })))]) : null);
  const fehler = befunde.filter((b) => b.stufe === 'fehler');
  const warnungen = befunde.filter((b) => b.stufe === 'warnung' && !istNurHinweis(b));
  const hinweise = befunde.filter((b) => b.stufe === 'warnung' && istNurHinweis(b));
  let ok = false;
  await new Promise((fertig) => K.dialog({
    titel: fehler.length ? `Vor dem ${was} bitte prüfen` : 'Hinweise zu den Markenregeln',
    unter: `Gemessen im fertig gesetzten Dokument. ${was === 'Speichern' ? 'Speichern' : 'Das Bild'} ist trotzdem möglich.`,
    rumpf: K.el('div', {}, [
      liste(`${fehler.length} Fehler`, fehler, 'fehler'),
      liste(`${warnungen.length} Hinweise zu Markenregeln`, warnungen, 'warn'),
      liste(`${hinweise.length} Abweichungen vom Designset (Schrift, Farbe) – nur zur Info`, hinweise, ''),
    ]),
    knoepfe: [{ text: 'Zurück zum Entwurf' }, { text: was === 'Speichern' ? 'Trotzdem speichern' : 'Trotzdem erzeugen', art: 'haupt', aktion: async () => { ok = true; } }],
    beimSchliessen: fertig,
  }));
  return ok;
}

async function bilderErzeugen(mitglieder, ausgabe) {
  const e = K.zustand.entwurf;
  await E.jetztSpeichern();
  setzen(ausgabe, K.el('p', { class: 'hinweis', text: 'Bild wird erzeugt …' }));
  const dateien = [];
  try {
    const ergebnisse = [];
    for (const m of mitglieder) {
      const vorlage = m.key === S.aktuellerSchluessel(e) ? e.vorlage : S.vorlageFuer(e, m);
      const inhalt = m.key === S.aktuellerSchluessel(e) ? e.inhalt : S.inhaltFuer(e, m);
      const r = await bildErzeugen({ vorlage, inhalt, medienUrl: K.medienUrl, platzhalter: false, markenset: K.zustand.markenset });
      ergebnisse.push({ r, vorlage, m });
    }
    const befunde = ergebnisse.flatMap(({ r, m }) => (mitglieder.length > 1 ? r.befunde.map((b) => ({ ...b, text: `Seite ${m.seite}: ${b.text}` })) : r.befunde));
    if (!(await befundeBestaetigen(befunde, 'Bild'))) { setzen(ausgabe); return; }
    for (const { r, vorlage, m } of ergebnisse) {
      const name = K.dateinameBauen(e.name, vorlage) + (mitglieder.length > 1 ? `_seite-${m.seite}` : '') + '.jpg';
      dateien.push(new File([r.blob], name, { type: 'image/jpeg' }));
    }
  } catch (err) {
    setzen(ausgabe, K.el('p', { class: 'hinweis', style: 'color:var(--gefahr)', text: 'Das Bild ließ sich nicht erzeugen: ' + (err.message || err) }));
    return;
  }
  ergebnisZeigen(ausgabe, dateien, true);
}

/** Fertige Dateien: Teilen (wo das Handy es kann) und Herunterladen; Bilder als Vorschau. */
function ergebnisZeigen(ausgabe, dateien, bilder) {
  const urls = dateien.map((d) => URL.createObjectURL(d));
  const teilen = navigator.canShare && navigator.canShare({ files: dateien });
  setzen(ausgabe,
    K.el('div', { class: 'zeilen' }, [
      teilen ? K.el('button', { class: 'knopf haupt', text: bilder ? 'Teilen / In Fotos sichern' : 'Teilen / Sichern', onclick: async () => {
        try { await navigator.share({ files: dateien }); } catch (err) { if (err.name !== 'AbortError') K.schlecht('Teilen ging nicht', String(err.message || err)); }
      } }) : null,
      ...dateien.map((d, i) => K.el('a', { class: 'knopf', href: urls[i], download: d.name, text: dateien.length > 1 ? `${d.name.split('.').pop().toUpperCase()} ${i + 1} laden` : 'Herunterladen' })),
    ]),
    K.el('p', { class: 'mass', text: dateien.map((d) => `${d.name} · ${K.groesse(d.size)}`).join('\n') }),
    ...(bilder ? urls.filter((_u, i) => /^image\//.test(dateien[i].type)).map((u) => K.el('img', { src: u, alt: 'Erzeugtes Bild' })) : []),
  );
}

/**
 * Druckvorlage speichern (Printmaterial, Entscheidung der Nutzerin 25.11.2026): Druck-PDF in exakter Größe mit
 * 300-dpi-Bild, PNG oder JPEG (Vorlagengröße, dpi des Formats); Flyer wahlweise mit 3 mm Beschnitt.
 */
function druckPanel() {
  const e = K.zustand.entwurf;
  const d = druckVon(e.vorlage);
  const f = FORMATE[formatSchluessel(e.vorlage)];
  const w = S.wahl(e);
  const seiten = S.mehrseitig(e) ? S.achsen(e).seiten.map((n) => S.finden(e, { ...w, seite: n })).filter(Boolean) : null;
  const zahl = seiten ? seiten.length : 1;
  const flyer = istFlyer(einordnen(e.vorlage).kachel);
  const art = st.druckart || 'pdf';
  const ausgabe = K.el('div', { class: 'ergebnis' });
  // Bild im PDF: Vorlagenpixel im Maßstab 300 dpi / dpi des Formats (druckausgabe.js)
  const pdfPx = (px) => Math.round((px * PDF_DPI) / d.dpi);
  const text = {
    pdf: `${d.breiteMm} × ${d.hoeheMm} mm, Inhalt als Bild mit ${PDF_DPI} dpi (${pdfPx(f.w)} × ${pdfPx(f.h)} px)${zahl > 1 ? ` · ${zahl} Seiten in einer Datei` : ''}`,
    png: `${f.w} × ${f.h} px (${d.dpi} dpi) – verlustfrei${zahl > 1 ? ` · ${zahl} Dateien (-01, -02 …)` : ''}`,
    jpeg: `${f.w} × ${f.h} px (${d.dpi} dpi) – kleinere Datei${zahl > 1 ? ` · ${zahl} Dateien (-01, -02 …)` : ''}`,
  };
  const fehlend = fehlendeFotos();
  return [
    fehlend.length ? K.el('p', { class: 'hinweis', style: 'color:var(--signal)', text: `Noch ohne Foto: ${fehlend.join(', ')}. Leere Fotofelder bleiben im Druck leer.` }) : null,
    K.el('div', { class: 'auswahlliste', role: 'radiogroup', 'aria-label': 'Speichern als' }, DRUCKARTEN.map(([wert, name]) => K.el('label', { class: 'schalter' }, [
      K.el('input', { type: 'radio', name: 'druckart', value: wert, checked: wert === art, onchange: () => { st.druckart = wert; panelZeichnen(); } }),
      K.el('span', { class: 'txt' }, [name, K.el('small', { text: text[wert] })]),
    ]))),
    flyer && art === 'pdf' ? K.el('label', { class: 'schalter' }, [
      K.el('input', { type: 'checkbox', name: 'beschnitt', checked: Boolean(st.beschnitt), onchange: (ev) => { st.beschnitt = ev.currentTarget.checked; } }),
      K.el('span', { class: 'txt' }, ['Druck-PDF mit 3 mm Beschnitt', K.el('small', { text: `Für die Druckerei: Seite ${d.breiteMm + 6} × ${d.hoeheMm + 6} mm, randabfallende Flächen 3 mm über den Rand gezogen. Farben bleiben RGB – für den Offsetdruck die druckfertigen PDFs der Lieferung (CMYK) bevorzugen.` })]),
    ]) : null,
    K.el('div', { class: 'zeilen', style: 'margin-top:10px' }, [K.el('button', { class: 'knopf haupt', text: 'Speichern …', onclick: () => druckSpeichern(ausgabe, seiten) })]),
    ausgabe,
  ];
}

async function druckSpeichern(ausgabe, mitglieder) {
  const e = K.zustand.entwurf;
  const art = st.druckart || 'pdf';
  const flyer = istFlyer(einordnen(e.vorlage).kachel);
  const beschnitt = art === 'pdf' && flyer && Boolean(st.beschnitt);
  await E.jetztSpeichern();
  const f = FORMATE[formatSchluessel(e.vorlage)];
  const seiten = mitglieder
    ? mitglieder.map((m) => (m.key === S.aktuellerSchluessel(e) ? { vorlage: e.vorlage, inhalt: e.inhalt } : { vorlage: S.vorlageFuer(e, m), inhalt: S.inhaltFuer(e, m) }))
    : [{ vorlage: e.vorlage, inhalt: e.inhalt }];
  const dateiname = K.dateinameBauen(e.name, e.vorlage).replace(/_\d+x\d+$/, '_' + f.kurz.replace(/\s+/g, '-')) + (beschnitt ? '_Beschnitt' : '');
  const stand = K.el('p', { class: 'hinweis', text: 'Wird gesetzt …' });
  setzen(ausgabe, stand);
  try {
    const r = await druckErzeugen({ seiten, art, beschnitt, dateiname, medienUrl: K.medienUrl, markenset: K.zustand.markenset, mindestschrift: K.zustand.markenset ? K.zustand.markenset.mindestschrift : 26 },
      (text) => { stand.textContent = `Wird gezeichnet … ${text}`; });
    if (!(await befundeBestaetigen(r.befunde, 'Speichern'))) { setzen(ausgabe); return; }
    ergebnisZeigen(ausgabe, r.dateien, art !== 'pdf');
    K.gut(`${DRUCKARTEN.find((x) => x[0] === art)[1]} fertig`, art === 'pdf' ? `${r.druck.breiteMm} × ${r.druck.hoeheMm} mm` : `${r.breite} × ${r.hoehe} px`);
  } catch (err) {
    setzen(ausgabe, K.el('p', { class: 'hinweis', style: 'color:var(--gefahr)', text: 'Das Speichern ist fehlgeschlagen: ' + (err.message || err) }));
  }
}
