/**
 * Oberfläche der Handy-Fassung: Vorlagen (Social Media) und Printmaterial nach Anlässen, Plan (planansicht.js), Entwürfe,
 * Info – und die Werkstatt (werkstatt.js). Derselbe Umfang wie am Rechner, für Finger (Entscheidung der Nutzerin 22.11.2026).
 *
 * Laden (Entscheidung 25.11.2026 „Grundstock sofort, Rest bei Bedarf“): Die Übersicht kommt aus dem Grundstock
 * (je Kachel eine Vorschau); die Vorlagen einer Kachel lädt erst das Antippen – danach bleiben sie ohne Internet
 * verfügbar. „Für unterwegs alles laden“ (Info) holt den Rest auf einmal.
 *
 * Die Logik stammt aus den Modulen der Anwendung – hier steht nur die Bedienung für Finger:
 *   anlaesse.js (Kacheln), formate.js (Satz, Vorschau-Vertreter), filterchips.js (Filter wie am Rechner),
 *   druckvorlage.js (Neue Druckvorlage), satz.js, entwurf.js, darstellung.js.
 */
import { starten } from './start.js';
import { schriftenEinrichten } from './schriften.js';
import { bildErzeugen } from './bildausgabe.js';
import { werkstattEinrichten, werkstattOeffnen, studioZeichnen } from './werkstatt.js';
import { WEITERE, einordnen, themenDerSparte } from '../gemeinsam/anlaesse.js';
import { FORMATE, SPARTEN, formatSchluessel, sparteVon, stellvertreter, satzSchluessel, fotostileOrdnen } from '../gemeinsam/formate.js';
import { zieleFuer, varianteGemeint } from '../gemeinsam/vorlagenverweise.js';
import { datumKurz } from '../gemeinsam/plantexte.js';
import { vergleichen, bewerten } from './vergleich.js';

let K; let E; let S; let D; let M; // kern, entwurf, satz, darstellung, alle Module
const $ = (s, w = document) => w.querySelector(s);
/** Kinder setzen; leere Einträge (null, false) entfallen statt als Text „null“ zu erscheinen. */
const setzen = (ziel, ...kinder) => ziel.replaceChildren(...kinder.flat().filter((k) => k != null && k !== false));
const pw = () => window.postwerk;

/**
 * Ansicht: Bereich (vorlagen = Social Media, print = Printmaterial), geöffnete Kachel, Filter wie am Rechner.
 * planId: Planeintrag, für den gerade eine Vorlage gesucht wird ('' = keiner); gezeigt wird nur, was zu ihm passt.
 */
const ansicht = { bereich: 'vorlagen', kachel: null, planId: '', variante: '', formate: new Set(), stile: new Set(), rueck: 'vorlagen' };
const entwurfsFilter = { suche: '', sparten: new Set() };

/* ------------------------------------------------------------------ */
/* Kopf, Navigation                                                     */
/* ------------------------------------------------------------------ */

function kopf({ titel, unter = '', zurueck = null, verlauf = false, austausch = null }) {
  setzen($('#titel'), K.el('span', { text: titel }), unter ? K.el('small', { text: unter }) : null);
  const z = $('#zurueck');
  z.hidden = !zurueck;
  z.onclick = zurueck;
  $('#austausch').hidden = !austausch;
  $('#austausch').onclick = austausch;
  $('#widerrufen').hidden = !verlauf;
  $('#wiederholen').hidden = !verlauf;
  if (!verlauf) K.speicherstatus('', '');
  verlaufKnoepfe();
}

function verlaufKnoepfe() {
  $('#widerrufen').disabled = !E.kannWiderrufen();
  $('#wiederholen').disabled = !E.kannWiederholen();
}

function zeigen(bereich) {
  ansicht.bereich = bereich;
  for (const b of document.querySelectorAll('#navigation button')) b.setAttribute('aria-current', String(b.dataset.ziel === bereich));
  $('#navigation').hidden = bereich === 'studio';
  $('#ansicht').scrollTop = 0;
  if (bereich === 'vorlagen' || bereich === 'print') vorlagenZeichnen();
  else if (bereich === 'plan') M.planansicht.planansichtOeffnen();
  else if (bereich === 'entwuerfe') entwuerfeZeichnen();
  else if (bereich === 'info') infoZeichnen();
  else if (bereich === 'studio') studioZeichnen();
  neuLadenWennRuhig();
}

/**
 * Neue Fassung (Entscheidung der Nutzerin 26.11.2026): Der neue Service Worker übernimmt sofort; die Seite lädt
 * sich dann neu, sobald nichts in Arbeit ist – in Vorlagen, Print, Plan oder Entwürfen ohne offenen Dialog und ohne
 * Eingabe. Im Studio und unter Info (Selbsttest, Laden für unterwegs) wartet sie, bis dorthin gewechselt wird. Entwurf
 * und Plan werden vorher gesichert.
 */
let neueFassung = false;
async function neuLadenWennRuhig() {
  if (!neueFassung || !['vorlagen', 'print', 'plan', 'entwuerfe'].includes(ansicht.bereich) || $('#schleier').classList.contains('offen') || document.activeElement.matches('input, textarea')) return;
  neueFassung = false;
  await sichern();
  location.reload();
}

/** Entwurf und Plan sofort sichern (Eingaben sichert Postwerk sonst leicht verzögert). */
const sichern = () => Promise.all([E.jetztSpeichern(), M.plan.allesSichern()]);

/* ------------------------------------------------------------------ */
/* Miniaturen (live gesetzt, erst wenn sichtbar)                       */
/* ------------------------------------------------------------------ */

const beobachter = new IntersectionObserver((eintraege) => {
  for (const x of eintraege) {
    if (!x.isIntersecting) continue;
    beobachter.unobserve(x.target);
    x.target.zeichnen();
  }
}, { rootMargin: '400px' });

function miniatur(vorlage, inhalt, breite) {
  const s = Math.min(breite / vorlage.width, (breite * 1.4) / vorlage.height);
  const rahmen = K.el('div', { class: 'miniatur', style: `width:${Math.round(vorlage.width * s)}px;height:${Math.round(vorlage.height * s)}px` });
  rahmen.zeichnen = () => {
    const ziel = K.el('div', { style: `width:${vorlage.width}px;height:${vorlage.height}px;transform:scale(${s})` });
    rahmen.append(ziel);
    D.aufbauen(ziel, vorlage, inhalt || {}, { medienUrl: K.medienUrl, platzhalter: true, beispielfotos: false, leereZeilen: 'zeigen' });
  };
  beobachter.observe(rahmen);
  return rahmen;
}

/* ------------------------------------------------------------------ */
/* Vorlagen und Printmaterial: Anlässe → Designs                       */
/* ------------------------------------------------------------------ */

const sparte = () => (ansicht.bereich === 'print' ? 'print' : 'social');
const seiteVon = (v) => (v.karussell && v.karussell.seite) || 1;
const designName = (v) => String(v.name || v.id).split(' · ').filter((t) => !['Vollbild', 'Mittel', 'Blur-Fill'].includes(t)).join(' · ');
const kurz = (k) => (FORMATE[k] ? FORMATE[k].kurz : k);

/** Kacheln der Sparte: mitgelieferte Bereiche (Grundstock) und Kacheln eigener Vorlagen. */
async function kachelnDerSparte() {
  const bereiche = (await pw().vorlagen.bereiche()).daten || [];
  const k = new Map();
  for (const b of bereiche) {
    const v = K.zustand.vorlagen.find((x) => x.id === b.vertreter);
    if (v && sparteVon(v) === sparte()) k.set(b.kachel, { ...b, bild: v });
  }
  // Eigene Vorlagen (Neue Druckvorlage, am Handy angelegt): ihre Kachel zeigen, auch wenn sie nichts mitbringt
  for (const v of K.zustand.vorlagen) {
    if (v.archiviert || v.herkunft !== 'eigen' || sparteVon(v) !== sparte()) continue;
    const e = einordnen(v);
    if (!k.has(e.kachel)) k.set(e.kachel, { kachel: e.kachel, thema: e.thema, vorlagen: 0, designs: 0, varianten: [], bild: v, geladen: true, eigene: 0 });
    k.get(e.kachel).eigene = (k.get(e.kachel).eigene || 0) + (seiteVon(v) === 1 ? 1 : 0);
  }
  return k;
}

/** Designs einer Kachel: ein Design je Satz (alle Formate, Fotostile, Seiten); gezeigt der Vorschau-Vertreter. */
function designsDerKachel(kachel) {
  const saetze = new Map();
  for (const v of K.zustand.vorlagen) {
    if (v.archiviert || sparteVon(v) !== sparte() || einordnen(v).kachel !== kachel) continue;
    const k = satzSchluessel(v);
    if (!saetze.has(k)) saetze.set(k, []);
    saetze.get(k).push(v);
  }
  return [...saetze.values()].map((liste) => {
    const vertreter = stellvertreter(liste);
    return { liste, vertreter, variante: einordnen(vertreter).variante, seiten: new Set(liste.map(seiteVon)).size, formate: [...new Set(liste.map(formatSchluessel))], stile: [...new Set(liste.map((v) => v.fotostil).filter(Boolean))] };
  });
}

function designKarte(d) {
  const unter = [d.formate.map(kurz).join(' · '), d.seiten > 1 ? `${d.seiten} Seiten` : '', d.vertreter.herkunft === 'eigen' ? 'eigene' : ''].filter(Boolean).join(' · ');
  return K.el('button', { class: 'karte', onclick: () => neuerEntwurf(d.vertreter) }, [
    K.el('div', { class: 'bild' }, [miniatur(d.vertreter, {}, 130)]),
    K.el('b', { text: designName(d.vertreter) }),
    K.el('small', { text: unter }),
  ]);
}

async function vorlagenZeichnen() {
  const main = $('#ansicht');
  const druck = sparte() === 'print';
  if (!ansicht.kachel) {
    const kacheln = await kachelnDerSparte();
    const ziele = planziele();
    if (ziele.length) for (const k of [...kacheln.keys()]) if (!ziele.some((z) => z.kachel === k)) kacheln.delete(k);
    const zahl = [...kacheln.values()].reduce((s, k) => s + k.designs + (k.eigene || 0), 0);
    kopf({ titel: druck ? 'Printmaterial' : 'Vorlagen', unter: `${zahl} Designs` });
    const bloecke = [];
    const schild = planschild(vorlagenZeichnen);
    if (schild) {
      const aktiv = K.el('div', { class: 'aktivefilter' });
      M.filterchips.aktiveFilterZeichnen(aktiv, [schild], schild.entfernen);
      bloecke.push(aktiv);
    }
    if (druck) bloecke.push(K.el('div', { class: 'zeilen', style: 'margin-bottom:4px' }, [K.el('button', { class: 'knopf haupt', text: 'Neue Druckvorlage', onclick: neueDruckvorlage })]));
    for (const t of [...themenDerSparte(sparte()).map((x) => [x.name, x.kacheln.map((k) => k.name)]), [WEITERE, [...kacheln.values()].filter((k) => k.thema === WEITERE).map((k) => k.kachel)]]) {
      const [thema, namen] = t;
      const liste = namen.filter((n) => kacheln.has(n)).map((n) => kacheln.get(n));
      if (!liste.length) continue;
      bloecke.push(K.el('h2', { class: 'mikro', text: thema }), K.el('div', { class: 'raster' }, liste.map((k) =>
        K.el('button', { class: 'karte', 'data-kachel': k.kachel, onclick: () => kachelOeffnen(k.kachel) }, [
          K.el('div', { class: 'bild' }, [miniatur(k.bild, {}, 130)]),
          K.el('b', { text: k.kachel }),
          K.el('small', { text: [`${k.designs + (k.eigene || 0)} ${k.designs + (k.eigene || 0) === 1 ? 'Design' : 'Designs'}`, k.varianten.length > 3 ? `${k.varianten.length} Varianten` : k.varianten.join(', '), k.geladen || !k.bytes ? '' : `${K.groesse(k.bytes)} laden`].filter(Boolean).join(' · ') }),
        ]))));
    }
    setzen(main, ...bloecke);
    return;
  }
  const ziele = planziele().filter((z) => z.kachel === ansicht.kachel);
  const designs = designsDerKachel(ansicht.kachel).filter((d) => !ziele.length || ziele.some((z) => varianteGemeint(z, d.variante)));
  const varianten = [...new Set(designs.map((d) => d.variante).filter(Boolean))].sort();
  // Filter wie am Rechner (filterchips.js): jeder wirksame Filter als Schild, „Alle Filter zurücksetzen“
  const passt = (d, ohne) => (ohne === 'variante' || !ansicht.variante || d.variante === ansicht.variante)
    && (ohne === 'format' || !ansicht.formate.size || d.formate.some((f) => ansicht.formate.has(f)))
    && (ohne === 'stil' || !ansicht.stile.size || d.stile.some((s) => ansicht.stile.has(s)));
  const gezeigt = designs.filter((d) => passt(d));
  const neu = () => vorlagenZeichnen();
  const formate = [...new Set(designs.flatMap((d) => d.formate))].sort((a, b) => Object.keys(FORMATE).indexOf(a) - Object.keys(FORMATE).indexOf(b));
  const stile = fotostileOrdnen([...new Set(designs.flatMap((d) => d.stile))]);
  const aktiv = K.el('div', { class: 'aktivefilter' });
  const filter = [
    planschild(neu),
    ansicht.variante ? { art: 'Variante', wert: ansicht.variante, entfernen: () => { ansicht.variante = ''; neu(); } } : null,
    ...[...ansicht.formate].map((f) => ({ art: 'Format', wert: kurz(f), entfernen: () => { ansicht.formate.delete(f); neu(); } })),
    ...[...ansicht.stile].map((s) => ({ art: 'Fotostil', wert: s, entfernen: () => { ansicht.stile.delete(s); neu(); } })),
  ].filter(Boolean);
  M.filterchips.aktiveFilterZeichnen(aktiv, filter, () => { ansicht.planId = ''; ansicht.variante = ''; ansicht.formate.clear(); ansicht.stile.clear(); neu(); });
  kopf({ titel: ansicht.kachel, unter: `${gezeigt.length} von ${designs.length} Designs`, zurueck: () => { ansicht.kachel = null; vorlagenZeichnen(); } });
  setzen(main,
    varianten.length > 1 ? K.el('div', { class: 'chips', role: 'group', 'aria-label': 'Variante' }, [['', 'Alle'], ...varianten.map((v) => [v, v])].map(([wert, text]) =>
      K.el('button', { class: 'chip', 'aria-pressed': String(ansicht.variante === wert), text, onclick: () => { ansicht.variante = wert; neu(); } }))) : null,
    formate.length > 1 ? M.filterchips.schalterReihe('Format', formate.map((f) => [f, kurz(f), designs.filter((d) => passt(d, 'format') && d.formate.includes(f)).length]), ansicht.formate, neu) : null,
    stile.length > 1 ? M.filterchips.schalterReihe('Fotostil', stile.map((s) => [s, s, designs.filter((d) => passt(d, 'stil') && d.stile.includes(s)).length]), ansicht.stile, neu) : null,
    aktiv,
    gezeigt.length ? K.el('div', { class: 'raster' }, gezeigt.map(designKarte)) : K.el('div', { class: 'leer' }, [K.el('p', { text: 'Für diese Filter gibt es kein Design.' })]),
  );
}

/** Kachel öffnen: ihre Vorlagen laden (beim ersten Mal aus dem Netz), dann die Designs zeigen. */
async function kachelOeffnen(kachel) {
  ansicht.kachel = kachel;
  ansicht.variante = '';
  ansicht.formate.clear();
  ansicht.stile.clear();
  if (!(await bereichSichern(kachel))) {
    // ohne Internet und noch nie geladen: zurück zur Übersicht (die Meldung sagt, warum)
    ansicht.kachel = null;
    await vorlagenZeichnen();
    return;
  }
  await vorlagenZeichnen();
  $('#ansicht').scrollTop = 0;
}

/** Vorlagen einer Kachel laden; währenddessen ein Hinweis mit der Größe. false: ging nicht (offline?). */
async function bereichSichern(kachel) {
  const b = ((await pw().vorlagen.bereiche()).daten || []).find((x) => x.kachel === kachel);
  if (!b || b.geladen) return true;
  kopf({ titel: kachel, unter: 'wird geladen …' });
  setzen($('#ansicht'), K.el('div', { class: 'leer' }, [K.el('p', { text: `${kachel}: ${b.vorlagen} Vorlagen werden geladen (${K.groesse(b.bytes)}) …` }), K.el('p', { text: 'Nur beim ersten Mal – danach geht es auch ohne Internet.' })]));
  const r = await pw().vorlagen.bereichLaden(kachel);
  if (!r.ok) {
    K.schlecht('Laden ging nicht', `${kachel} braucht beim ersten Öffnen eine Internetverbindung. Bitte mit Internet noch einmal antippen.`);
    return false;
  }
  const l = await pw().vorlagen.liste();
  if (l.ok) K.zustand.vorlagen = l.daten;
  return true;
}

/** Neue Druckvorlage (druckvorlage.js, derselbe Dialog wie am Rechner): erst Druckbausteine und Vorlagen laden. */
async function neueDruckvorlage() {
  const kacheln = await kachelnDerSparte();
  setzen($('#ansicht'), K.el('div', { class: 'leer' }, [K.el('p', { text: 'Bausteine und Druckstücke werden geladen …' })]));
  const geladen = (await pw().bibliothek.druckLaden()).ok && (await Promise.all([...kacheln.keys()].map((k) => bereichSichern(k)))).every(Boolean);
  await vorlagenZeichnen();
  if (!geladen) return;
  await M.druckvorlage.neueDruckvorlage({
    vorwahl: ansicht.kachel,
    angelegt: async (gespeichert) => {
      const l = await pw().vorlagen.liste();
      if (l.ok) K.zustand.vorlagen = l.daten;
      K.gut('Druckvorlage angelegt', gespeichert.name);
      setTimeout(() => neuerEntwurf(K.zustand.vorlagen.find((v) => v.id === gespeichert.id) || gespeichert), 30);
    },
  });
}

/* ------------------------------------------------------------------ */
/* Entwürfe                                                            */
/* ------------------------------------------------------------------ */

async function entwuerfeZeichnen() {
  kopf({ titel: 'Entwürfe' });
  const main = $('#ansicht');
  const r = await pw().entwuerfe.liste();
  const alle = r.ok ? r.daten : [];
  if (!alle.length) {
    setzen(main, K.el('div', { class: 'leer' }, [K.el('p', { text: 'Noch keine Entwürfe.' }), K.el('p', { text: 'Unter „Vorlagen“ oder „Print“ ein Design antippen – sobald Sie etwas ändern, wird es hier als Entwurf gesichert.' })]));
    return;
  }
  const sparteDes = (e) => sparteVon(e.vorlage);
  const passt = (e, ohne) => (ohne === 'sparte' || !entwurfsFilter.sparten.size || entwurfsFilter.sparten.has(sparteDes(e)))
    && (!entwurfsFilter.suche || entwurfsFilter.suche.toLowerCase().split(/\s+/).every((w) => `${e.name} ${e.vorlageName}`.toLowerCase().includes(w)));
  const liste = alle.filter((e) => passt(e));
  const raster = K.el('div', { class: 'raster' });
  const neu = () => entwuerfeZeichnen();
  const suche = K.el('input', { type: 'search', value: entwurfsFilter.suche, placeholder: 'Entwürfe durchsuchen', 'aria-label': 'Entwürfe durchsuchen' });
  suche.addEventListener('change', () => { entwurfsFilter.suche = suche.value.trim(); neu(); });
  const aktiv = K.el('div', { class: 'aktivefilter' });
  M.filterchips.aktiveFilterZeichnen(aktiv, [
    entwurfsFilter.suche ? { art: 'Suche', wert: `„${entwurfsFilter.suche}“`, entfernen: () => { entwurfsFilter.suche = ''; neu(); } } : null,
    ...[...entwurfsFilter.sparten].map((s) => ({ art: 'Bereich', wert: SPARTEN[s], entfernen: () => { entwurfsFilter.sparten.delete(s); neu(); } })),
  ].filter(Boolean), () => { entwurfsFilter.suche = ''; entwurfsFilter.sparten.clear(); neu(); });
  setzen(raster, ...liste.map((e) => {
    const zahl = (e.seitenfolge && e.seitenfolge.length) || 1;
    return K.el('div', { class: 'karte' }, [
      K.el('button', { class: 'bild', style: 'border:0', onclick: () => entwurfOeffnen(e.id), 'aria-label': `${e.name} öffnen` }, [miniatur(e.vorlage, e.inhalt, 130)]),
      K.el('b', { text: e.name }),
      K.el('small', { text: [K.relativ(e.updatedAt), kurz(formatSchluessel(e.vorlage)), zahl > 1 ? `${zahl} Seiten` : ''].filter(Boolean).join(' · ') }),
      K.el('div', { class: 'zeilen', style: 'padding:0 6px 8px' }, [
        K.el('button', { class: 'knopf klein', text: 'Öffnen', onclick: () => entwurfOeffnen(e.id) }),
        K.el('button', { class: 'knopf klein still gefahr', text: 'Löschen', onclick: () => entwurfLoeschen(e) }),
      ]),
    ]);
  }));
  const sparten = Object.keys(SPARTEN).filter((s) => alle.some((e) => sparteDes(e) === s));
  setzen(main,
    suche,
    sparten.length > 1 ? M.filterchips.schalterReihe('Bereich', sparten.map((s) => [s, SPARTEN[s], alle.filter((e) => passt(e, 'sparte') && sparteDes(e) === s).length]), entwurfsFilter.sparten, neu) : null,
    aktiv,
    liste.length ? raster : K.el('div', { class: 'leer' }, [K.el('p', { text: 'Kein Entwurf passt zu diesen Filtern.' })]),
  );
}

async function entwurfLoeschen(e) {
  const wahl = await K.frage({ titel: 'Entwurf löschen?', text: `„${e.name}“ wird von diesem Handy entfernt. Die Vorlage bleibt.`, knoepfe: [{ text: 'Abbrechen', wert: null }, { text: 'Löschen', wert: true, art: 'haupt' }] });
  if (!wahl) return;
  K.pruefe(await pw().entwuerfe.loeschen(e.id), 'Löschen hat nicht funktioniert');
  entwuerfeZeichnen();
}

async function entwurfOeffnen(id) {
  const e = K.pruefe(await pw().entwuerfe.holen(id), 'Entwurf konnte nicht geladen werden');
  if (!e) return;
  // Alle Fassungen und Seiten des Entwurfs stehen in der Kachel seiner Vorlage
  await bereichSichern(einordnen(e.vorlage).kachel);
  await studioStarten(S.vorbereiten(e));
}

function neuerEntwurf(vorlage) {
  const e = E.ausVorlage(vorlage);
  if (ansicht.planId) e.planEintrag = ansicht.planId;
  studioStarten(e);
}

/* ------------------------------------------------------------------ */
/* Vorlagen zu einem Planeintrag                                       */
/* ------------------------------------------------------------------ */

const planeintrag = () => (ansicht.planId ? M.plan.eintragMit(ansicht.planId) : null);
/** Kacheln und Varianten zum Planeintrag; leer = keine Einschränkung. */
const planziele = () => (planeintrag() ? zieleFuer(planeintrag()) : []);

/** Planeintrag gestalten: seinen Entwurf öffnen, sonst die passenden Vorlagen zeigen (eine Kachel gleich geöffnet). */
async function planGestalten(eintrag) {
  if (eintrag.entwurfId && K.pruefe(await pw().entwuerfe.holen(eintrag.entwurfId))) { await entwurfOeffnen(eintrag.entwurfId); return; }
  ansicht.planId = eintrag.id;
  ansicht.kachel = null;
  const kacheln = new Set(planziele().map((z) => z.kachel));
  zeigen('vorlagen');
  if (kacheln.size === 1) await kachelOeffnen([...kacheln][0]);
}

/** Schild mit dem Planeintrag über den Vorlagen; „×“ zeigt wieder alle. */
function planschild(neu) {
  const e = planeintrag();
  return e ? { art: 'Redaktionsplan', wert: `${datumKurz(e.datum)} · ${e.inhalt}`, entfernen: () => { ansicht.planId = ''; neu(); } } : null;
}

/* ------------------------------------------------------------------ */
/* Werkstatt öffnen und verlassen                                      */
/* ------------------------------------------------------------------ */

async function studioStarten(e) {
  if (ansicht.bereich !== 'studio') ansicht.rueck = ansicht.bereich;
  await werkstattOeffnen(e);
  history.pushState({ studio: true }, '');
  zeigen('studio');
}

async function studioVerlassen() {
  if (!(await E.vorWechsel())) return false;
  K.zustand.entwurf = null;
  zeigen(ansicht.rueck || 'vorlagen');
  return true;
}

/* ------------------------------------------------------------------ */
/* Info                                                                */
/* ------------------------------------------------------------------ */

/** Vom Service Worker: welche Dateien bei Bedarf schon auf dem Handy liegen. */
function vorratAbfragen() {
  return new Promise((ok) => {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw) return ok(null);
    const antwort = (ev) => { if (ev.data && ev.data.art === 'vorrat') { navigator.serviceWorker.removeEventListener('message', antwort); ok(ev.data); } };
    navigator.serviceWorker.addEventListener('message', antwort);
    sw.postMessage({ art: 'vorrat' });
    setTimeout(() => ok(null), 3000);
  });
}

async function allesLaden(knopf, stand) {
  const v = await vorratAbfragen();
  if (!v) return K.meldung('Nicht möglich', 'Der Zwischenspeicher des Browsers ist noch nicht bereit. Bitte die Seite einmal neu laden.');
  knopf.disabled = true;
  let n = 0;
  const fehler = [];
  for (const rel of v.fehlt) {
    try { const r = await fetch(new URL(rel, document.baseURI)); if (!r.ok) fehler.push(rel); await r.arrayBuffer(); } catch { fehler.push(rel); }
    stand.textContent = `${++n} von ${v.fehlt.length} Dateien geladen …`;
  }
  knopf.disabled = false;
  if (fehler.length) K.schlecht('Nicht alles geladen', `${fehler.length} Dateien fehlen noch – bitte mit Internet noch einmal versuchen.`);
  else K.gut('Alles geladen', 'Postwerk funktioniert jetzt vollständig ohne Internet.');
  infoZeichnen();
}

async function infoZeichnen() {
  kopf({ titel: 'Info' });
  let platz = '';
  if (navigator.storage && navigator.storage.estimate) {
    const s = await navigator.storage.estimate();
    platz = `${K.groesse(s.usage || 0)} belegt`;
  }
  const dauerhaft = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
  const speicherstand = [platz, dauerhaft ? 'dauerhaft gesichert' : ''].filter(Boolean).join(' · '); // leer: Browser macht keine Angabe
  const { version } = K.pruefe(await pw().hilfe.info());
  const v = await vorratAbfragen();
  const stand = K.el('p', { class: 'hinweis', text: v ? (v.fehlt.length ? `Auf dem Handy: ${v.gesamt - v.fehlt.length} von ${v.gesamt} Dateien, die bei Bedarf geladen werden. Der Rest kommt beim ersten Öffnen – oder jetzt auf einmal.` : 'Alles ist auf dem Handy – Postwerk funktioniert vollständig ohne Internet.') : 'Der Stand des Zwischenspeichers ist noch nicht bekannt.' });
  const knopf = K.el('button', { class: 'knopf', text: 'Für unterwegs alles laden', disabled: !v || !v.fehlt.length, onclick: (ev) => allesLaden(ev.currentTarget, stand) });
  setzen($('#ansicht'),
    K.el('h2', { class: 'mikro', text: 'Postwerk für das Handy' }),
    K.el('p', { class: 'hinweis', text: 'Vorlagen und Printmaterial des Vereins ausfüllen, gestalten, Fotos einsetzen und das Ergebnis sichern, teilen oder als Druck-PDF speichern. Entwürfe und Fotos bleiben nur auf diesem Handy – nichts wird hochgeladen. Den Redaktionsplan geben Sie nur weiter, wenn Sie „Plan teilen …“ antippen.' }),
    K.el('h2', { class: 'mikro', text: 'Als App auf den Home-Bildschirm' }),
    K.el('p', { class: 'hinweis', text: 'iPhone: in Safari unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“. Android: im Chrome-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“. Danach startet Postwerk wie eine App.' }),
    K.el('h2', { class: 'mikro', text: 'Ohne Internet' }),
    stand,
    K.el('div', { class: 'zeilen' }, [knopf]),
    speicherstand ? [K.el('h2', { class: 'mikro', text: 'Speicher' }), K.el('p', { class: 'hinweis', text: speicherstand })] : null,
    K.el('h2', { class: 'mikro', text: 'Selbsttest' }),
    K.el('p', { class: 'hinweis', text: 'Prüft, ob dieses Handy die Vorlagen genauso zeichnet wie Postwerk am Rechner: vier Vorlagen werden hier erzeugt und Pixel für Pixel mit Bildern vom Rechner verglichen.' }),
    K.el('button', { class: 'knopf haupt', text: 'Selbsttest starten', onclick: (ev) => selbsttest(ev.currentTarget) }),
    K.el('div', { id: 'selbsttest' }),
    K.el('h2', { class: 'mikro', text: 'Fassung' }),
    K.el('p', { class: 'hinweis', text: `Postwerk ${version} · Handy-Fassung` }),
  );
}

/** Bild (data:/blob:-Adresse) als RGBA-Daten in Vorlagengröße. */
async function pixel(url, breite, hoehe) {
  const i = new Image();
  i.src = url;
  await i.decode();
  const c = document.createElement('canvas');
  c.width = breite;
  c.height = hoehe;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(i, 0, 0, breite, hoehe);
  return x.getImageData(0, 0, breite, hoehe).data;
}

/** Selbsttest: Muster am Gerät erzeugen und mit den Referenzbildern vom Rechner vergleichen. */
async function selbsttest(knopf) {
  const ziel = $('#selbsttest');
  knopf.disabled = true;
  setzen(ziel, K.el('p', { class: 'hinweis', text: 'Läuft …' }));
  const bericht = { geraet: navigator.userAgent, bildschirm: `${screen.width}×${screen.height} @${devicePixelRatio}`, muster: [], pfeil: {} };
  try {
    const { muster } = await (await fetch('selbsttest.json')).json();
    const zeilen = [];
    for (const m of muster) {
      // Muster stehen in Kacheln, die erst bei Bedarf laden (selbsttest.json nennt die Kachel)
      if (m.kachel) await pw().vorlagen.bereichLaden(m.kachel);
      const v = ((await pw().vorlagen.liste()).daten || []).find((x) => x.id === m.id);
      if (!v) { zeilen.push(K.el('p', { class: 'hinweis', text: `${m.name}: Vorlage fehlt` })); continue; }
      const t0 = performance.now();
      const r = await bildErzeugen({ vorlage: v, inhalt: {}, medienUrl: K.medienUrl, platzhalter: false });
      const url = URL.createObjectURL(r.blob);
      const ergebnis = vergleichen(await pixel(m.bild, v.width, v.height), await pixel(url, v.width, v.height), v.width, v.height);
      const urteil = bewerten(ergebnis);
      bericht.muster.push({ id: m.id, ...ergebnis, urteil, ms: Math.round(performance.now() - t0) });
      zeilen.push(K.el('div', { class: 'fotofeld', style: 'align-items:flex-start' }, [
        K.el('div', { style: 'display:flex;gap:4px' }, [K.el('img', { src: m.bild, alt: 'Rechner', style: 'width:56px;border-radius:4px' }), K.el('img', { src: url, alt: 'Handy', style: 'width:56px;border-radius:4px' })]),
        K.el('div', { class: 'rechts' }, [
          K.el('b', { text: { gleich: '✓ stimmt überein', leicht: '≈ kleine Unterschiede', abweichend: '✗ weicht ab' }[urteil], style: `color:var(--${urteil === 'gleich' ? 'ok' : urteil === 'leicht' ? 'signal' : 'gefahr'})` }),
          K.el('div', { style: 'font-size:13px;color:var(--dim)', text: `${designName(v)} – prüft ${m.prueft}` }),
          K.el('div', { style: 'font-size:12px;color:var(--mute)', text: `Abweichung ${String(ergebnis.mittel).replace('.', ',')} · grob ${String(ergebnis.grobProzent).replace('.', ',')} %` }),
        ]),
      ]));
      setzen(ziel, zeilen);
    }
    // Pfeil „→“: Teilschnitte aus dem Arial des Geräts geladen?
    for (const f of document.fonts) {
      if (f.unicodeRange !== 'U+2192') continue;
      try { await f.load(); } catch { /* Status zählt */ }
      bericht.pfeil[`${f.weight} ${f.style}`] = f.status;
    }
    const fett = bericht.pfeil['800 normal'];
    zeilen.push(K.el('p', { class: 'hinweis', text: fett === 'loaded' ? '✓ Pfeil „→“ wird wie am Rechner mit Arial gezeichnet.' : '≈ Arial für den Pfeil „→“ ist auf diesem Gerät nicht vorhanden – er wird mit der Schrift des Geräts gezeichnet.' }));
    zeilen.push(K.el('button', { class: 'knopf', text: 'Ergebnis kopieren', onclick: async () => {
      try { await navigator.clipboard.writeText(JSON.stringify(bericht, null, 1)); K.gut('Kopiert', 'Das Ergebnis kann jetzt z. B. in eine Nachricht eingefügt werden.'); } catch { K.schlecht('Kopieren ging nicht', ''); }
    } }));
    setzen(ziel, zeilen);
  } catch (err) {
    setzen(ziel, K.el('p', { class: 'hinweis', style: 'color:var(--gefahr)', text: 'Selbsttest fehlgeschlagen: ' + (err.message || err) }));
  }
  window.selbsttestBericht = bericht;
  knopf.disabled = false;
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */

async function los() {
  try {
    const m = await starten();
    K = m.kern; E = m.entwurf; S = m.satz; D = m.darstellung;
    // Module, die window.postwerk beim Laden lesen: erst nach der Brücke
    const [anordnen, baukasten, bearbeitung, eigenschaften, fassungsfrage, seitenleiste, inhaltsfelder, druckvorlage, filterchips, plan, planeintrag, planansicht] = await Promise.all([
      import('../renderer/js/anordnen.js'), import('../renderer/js/baukasten.js'), import('../renderer/js/bearbeitung.js'),
      import('../renderer/js/eigenschaften.js'), import('../renderer/js/fassungsfrage.js'), import('../renderer/js/seitenleiste.js'),
      import('../renderer/js/inhaltsfelder.js'), import('../renderer/js/druckvorlage.js'), import('../renderer/js/filterchips.js'),
      import('../renderer/js/plan.js'), import('../renderer/js/planeintrag.js'), import('./planansicht.js'),
    ]);
    M = { ...m, anordnen, baukasten, bearbeitung, eigenschaften, fassungsfrage, seitenleiste, inhaltsfelder, druckvorlage, filterchips, plan, planeintrag, planansicht };
    werkstattEinrichten(M, { kopf });
    planansicht.planansichtEinrichten(kopf);
    planeintrag.planAktionenMerken({ gestalten: planGestalten });
    E.beiNeuemEntwurf((e) => { if (e.planEintrag) plan.entwurfVerknuepfen(e.planEintrag, e.id); });
    await schriftenEinrichten();
    E.beiVerlaufGeaendert(({ wiederhergestellt }) => {
      verlaufKnoepfe();
      if (wiederhergestellt && ansicht.bereich === 'studio') studioZeichnen();
    });
    $('#widerrufen').onclick = () => E.widerrufen();
    $('#wiederholen').onclick = () => E.wiederholen();
    for (const b of document.querySelectorAll('#navigation button')) b.onclick = () => { if (b.dataset.ziel === 'vorlagen' || b.dataset.ziel === 'print') { ansicht.kachel = null; ansicht.planId = ''; } zeigen(b.dataset.ziel); };
    window.addEventListener('popstate', async () => {
      if (ansicht.bereich !== 'studio') return;
      if (!(await studioVerlassen())) history.pushState({ studio: true }, '');
    });
    window.addEventListener('pagehide', sichern);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sichern(); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    // Offline: Dateien im Browser ablegen (nur über https oder localhost möglich). Neue Fassung: siehe neuLadenWennRuhig
    if ('serviceWorker' in navigator) {
      let fassung = navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        const vorher = fassung;
        fassung = navigator.serviceWorker.controller;
        if (vorher) { neueFassung = true; neuLadenWennRuhig(); } // erster Besuch: nichts neu zu laden
      });
      navigator.serviceWorker.register('sw.js').then((reg) => {
        // Zurück aus dem Hintergrund (App vom Home-Bildschirm startet dann nicht neu): nach neuer Fassung sehen
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      }).catch(() => {});
    }
    zeigen('vorlagen');
    $('#laden').hidden = true;
    window.postwerkBereit = true;
  } catch (err) {
    $('#laden-text').textContent = 'Postwerk konnte nicht starten: ' + (err.message || err);
    throw err;
  }
}

los();
