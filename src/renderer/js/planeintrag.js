/** Dialoge zu Planeinträgen und Kampagnen (RP10, RP11). Änderungen sichert Postwerk sofort, wie bei den Entwürfen. */
import { $, el, pw, dialog, dialogZu } from './kern.js';
import { ARTEN, STATUS, anlassTage, heute, hinweisFuer, tiereSortiert, uhrzeitenFuer } from '../../gemeinsam/redaktionsplan.js';
import { datumKurz, datumLang, uhrzeiten } from '../../gemeinsam/plantexte.js';
import { planstand, eintragMit, setzerFuer, aendern, anlegen, entfernen, allesSichern } from './plan.js';
import { felderFuer } from './planfelder.js';

/** Wechsel in andere Ansichten übernimmt app.js: gestalten(eintrag, vorlagenname?), beitragAnsehen(eintrag). */
let aktionen = { gestalten: () => {}, beitragAnsehen: () => {} };
export function planAktionenMerken(a) { aktionen = a; }

const kampagnennamen = () => [...new Set(planstand().kampagnen.map((k) => k.name))].sort((a, b) => a.localeCompare(b, 'de'));
const STATUSHILFE = pw.mobil ? 'Nach dem Posten hier „Veröffentlicht“ wählen.' : 'Postwerk setzt den Status selbst, sobald der Beitrag eingeplant oder veröffentlicht ist.';
const tierwahl = () => [['', '–'], ...tiereSortiert(planstand().tiere).map((t) => [t.id, t.name])];

const terminzeile = (f) => el('div', { class: 'zeile' }, [f.datum('datum', 'Datum'), f.zeit('zeitIg', 'Uhrzeit Instagram'), f.zeit('zeitFb', 'Uhrzeit Facebook')]);

/** Am Handy zeigt ein vorhandener Eintrag zuerst, was man unterwegs braucht; Termin und Inhalt sind aufklappbar (RP44). */
function kurzfelder(e, setzen) {
  const f = felderFuer('eintraege', e, setzen);
  return [
    f.auswahl('status', 'Status', STATUS, STATUSHILFE),
    f.text('verantwortlich', 'Verantwortlich'),
    f.auswahl('tier', 'Tier', tierwahl()),
    f.mehrzeilig('notiz', 'Notiz', 'Wird mit dem Plan geteilt.'),
    el('details', { class: 'weitere-angaben' }, [el('summary', { text: 'Weitere Angaben' }), terminzeile(f), f.text('inhalt', 'Inhalt')]),
    e.vorlagen.length ? el('p', { class: 'dialogtext', text: `Vorlage: ${e.vorlagen.join('; ')}` }) : null,
  ];
}

function eintragsfelder(e, setzen, vorlageOeffnen) {
  const f = felderFuer('eintraege', e, setzen);
  const kampagnen = [...new Set([...kampagnennamen(), e.kampagne].filter(Boolean))];
  return [
    terminzeile(f),
    el('div', { class: 'zeile' }, [f.auswahl('art', 'Art', ARTEN), f.auswahl('kampagne', 'Kampagne', [['', '–'], ...kampagnen])]),
    f.text('inhalt', 'Inhalt'),
    f.vorlagen('Vorlage', vorlageOeffnen),
    el('div', { class: 'zeile' }, [
      f.auswahl('status', 'Status', STATUS, STATUSHILFE),
      f.auswahl('tier', 'Tier', tierwahl(), 'Aus der Tierliste. Beim Status „Veröffentlicht“ trägt Postwerk dort das Datum ein.'),
    ]),
    f.text('verantwortlich', 'Verantwortlich'),
    f.mehrzeilig('notiz', 'Notiz', 'Wird mit dem Plan geteilt.'),
  ];
}

/** Uhrzeiten zu einem neuen Datum: Wer die üblichen Zeiten nicht geändert hat, bekommt die üblichen des neuen Tages. */
const zeitenNachDatum = (e, datum) => {
  const bisher = uhrzeitenFuer(e.datum);
  return e.zeitIg === bisher.zeitIg && e.zeitFb === bisher.zeitFb ? uhrzeitenFuer(datum) : {};
};
const zeitenZeigen = (zeiten) => { for (const [f, w] of Object.entries(zeiten)) $(`#dialog-rumpf [data-feld="${f}"]`).value = w; };
const unterzeile = (e) => `${datumLang(e.datum)} · ${uhrzeiten(e)} (Instagram / Facebook) · ${e.art}`;

/** Eintrag bearbeiten; neu() zeichnet danach die Ansicht darunter. */
export function eintragBearbeiten(id, neu) {
  const e = eintragMit(id);
  if (!e) return;
  let danach = null;
  const hinweis = el('p', { class: 'planhinweis' });
  const auffrischen = () => {
    const jetzt = eintragMit(id);
    if (!jetzt) return;
    $('#dialog-titel').textContent = jetzt.inhalt;
    $('#dialog-unter').textContent = unterzeile(jetzt);
    hinweis.textContent = hinweisFuer(jetzt, anlassTage(planstand().eintraege));
  };
  const sichern = setzerFuer('eintraege', id);
  const setzen = async (feld, wert, sofort) => {
    if (feld === 'datum') {
      if (!wert) return;
      const zeiten = zeitenNachDatum(eintragMit(id), wert);
      if (await aendern('eintraege', id, Object.assign({ datum: wert }, zeiten))) zeitenZeigen(zeiten);
    } else await sichern(feld, wert, sofort);
    auffrischen();
  };
  const verknuepft = (e.beitragIds || []).length > 0;
  dialog({
    titel: e.inhalt,
    unter: unterzeile(e),
    breite: '640px',
    rumpf: el('div', {}, [hinweis, ...(pw.mobil ? kurzfelder(e, setzen) : eintragsfelder(e, setzen, (name) => { danach = () => aktionen.gestalten(eintragMit(id), name); dialogZu(); }))]),
    knoepfe: [
      { text: 'Eintrag entfernen', art: 'warn', aktion: () => { danach = () => entfernen('eintraege', id, 'Eintrag entfernt', neu); } },
      { text: 'Schließen' },
      { text: verknuepft ? 'Beitrag ansehen' : 'Gestalten', art: 'haupt', aktion: () => { danach = () => (verknuepft ? aktionen.beitragAnsehen : aktionen.gestalten)(eintragMit(id)); } },
    ],
    beimSchliessen: async () => { await allesSichern(); await neu(); if (danach) await danach(); },
  });
  auffrischen();
}

/** Neuer Eintrag; vorgabe: { datum, inhalt … }. Liefert über fertig(id) die Kennung des angelegten Eintrags. */
export function eintragHinzufuegen(vorgabe, neu, fertig = () => {}) {
  const datum = vorgabe.datum || heute();
  const e = Object.assign({ datum, ...uhrzeitenFuer(datum), art: 'Anlass', inhalt: '', vorlagen: [], kampagne: '', tier: '', status: 'Offen', verantwortlich: '', notiz: '' }, vorgabe);
  const fehlt = el('p', { class: 'planhinweis', role: 'alert' });
  const setzen = (feld, wert) => {
    if (feld === 'datum' && wert && e.datum) { const zeiten = zeitenNachDatum(e, wert); Object.assign(e, zeiten); zeitenZeigen(zeiten); }
    e[feld] = wert;
  };
  dialog({
    titel: 'Eintrag hinzufügen',
    breite: '640px',
    rumpf: el('div', {}, [...eintragsfelder(e, setzen), fehlt]),
    knoepfe: [
      { text: 'Abbrechen' },
      {
        text: 'Eintrag hinzufügen', art: 'haupt', aktion: async () => {
          const leer = !e.datum ? 'datum' : !e.inhalt.trim() ? 'inhalt' : '';
          if (leer) {
            fehlt.textContent = leer === 'datum' ? 'Bitte ein Datum wählen.' : 'Bitte einen Inhalt eintragen.';
            $(`#dialog-rumpf [data-feld="${leer}"]`).focus();
            return true;
          }
          const d = await anlegen('eintraege', e);
          if (!d) return true;
          fertig(d.ergebnis);
          await neu();
        },
      },
    ],
  });
}

/* ---------- Kampagnen ---------- */

export function kampagneBearbeiten(id, neu) {
  const k = planstand().kampagnen.find((x) => x.id === id);
  const f = felderFuer('kampagnen', k, setzerFuer('kampagnen', id));
  dialog({
    titel: `Kampagne ${k.name}`,
    unter: `${datumLang(k.start)} – ${datumLang(k.ende)}`,
    breite: '640px',
    rumpf: el('div', {}, [
      el('div', { class: 'zeile' }, [f.datum('start', 'Start'), f.datum('ende', 'Ende')]),
      el('div', { class: 'zeile' }, [f.text('ziel', 'Ziel'), f.text('ergebnis', 'Ergebnis')]),
      f.mehrzeilig('worum', 'Worum es geht'), f.mehrzeilig('ablauf', 'Ablauf'), f.vorlagen('Vorlage'),
    ]),
    knoepfe: [{ text: 'Schließen', art: 'haupt' }],
    beimSchliessen: async () => { await allesSichern(); await neu(); },
  });
}

/** Alle Kampagnen eines Jahres – auch vergangene, damit sich ihr Ergebnis eintragen lässt. */
export function kampagnenListe(jahr, neu) {
  let gewaehlt = null;
  const liste = planstand().kampagnen.filter((k) => k.start.startsWith(String(jahr))).sort((a, b) => a.start.localeCompare(b.start));
  dialog({
    titel: `Kampagnen ${jahr}`,
    rumpf: el('ul', { class: 'planliste' }, liste.map((k) => el('li', {}, [el('button', {
      class: 'planzeile', onclick: () => { gewaehlt = k.id; dialogZu(); },
    }, [
      el('b', { text: k.name }),
      el('span', { class: 'neben', text: [`${datumKurz(k.start)} – ${datumKurz(k.ende)}`, k.ziel && `Ziel ${k.ziel}`, k.ergebnis && `Ergebnis ${k.ergebnis}`].filter(Boolean).join(' · ') }),
    ])]))),
    knoepfe: [{ text: 'Schließen' }],
    beimSchliessen: () => { if (gewaehlt) kampagneBearbeiten(gewaehlt, neu); },
  });
}
