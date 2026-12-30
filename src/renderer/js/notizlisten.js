/** Planer › Notizen und Listen (Postwerk 2.1.0): Tierliste und Ideensammlung (geteilt), freie Notizen (privat). Texte RP13–RP16. */
import { el, dialog } from './kern.js';
import { hoechstlaenge } from '../../gemeinsam/plandokument.js';
import { heute, ideeAlt, tiereSortiert } from '../../gemeinsam/redaktionsplan.js';
import { datumZahl, zuletztGezeigt } from '../../gemeinsam/plantexte.js';
import { planstand, aendern, anlegen, entfernen, allesSichern, freieNotiz, meldungRueckgaengig, setzerFuer, spaeterSichern } from './plan.js';
import { felderFuer } from './planfelder.js';
import { eintragHinzufuegen } from './planeintrag.js';

let teile = null;

export function notizenZeichnen(ziel) {
  if (!teile) {
    const notiz = el('textarea', { 'aria-label': 'Freie Notizen', maxlength: hoechstlaenge('privat', 'notiz') });
    notiz.addEventListener('input', () => spaeterSichern('notiz', () => freieNotiz(notiz.value)));
    teile = { tiere: el('ul'), ideen: el('ul'), notiz };
    ziel.replaceChildren(el('div', { class: 'notizraster' }, [
      karte('tiere', 'Tiere als Nächstes', true, [teile.tiere], [el('button', { class: 'knopf klein', text: 'Tier hinzufügen', onclick: () => hinzufuegen('tiere', { name: '', notiz: '', zuletzt: '' }) }), el('small', { text: 'Wer am längsten nicht gezeigt wurde, steht oben.' })]),
      karte('ideen', 'Ideen für Postings', true, [teile.ideen], [el('button', { class: 'knopf klein', text: 'Idee hinzufügen', onclick: () => hinzufuegen('ideen', { text: '' }) })]),
      karte('notiz', 'Freie Notizen', false, [notiz], [el('small', { text: 'Wird automatisch gesichert.' })]),
    ]));
  }
  zeichnen();
}

const karte = (art, titel, geteilt, inhalt, fuss) => el('section', { class: 'notizkarte', 'data-karte': art }, [
  el('header', {}, [el('h2', { text: titel }), el('small', { class: geteilt ? 'geteilt' : '', text: geteilt ? 'wird geteilt' : 'nur auf diesem Gerät' })]), ...inhalt, el('div', { class: 'fuss' }, fuss),
]);

function zeichnen() {
  const { tiere, ideen, notiz } = planstand();
  const offen = ideen.filter((i) => !i.erledigt);
  const leer = (text) => [el('li', { class: 'leerzeile', text })];
  teile.tiere.replaceChildren(...(tiere.length ? tiereSortiert(tiere).map(tierzeile) : leer('Noch keine Tiere in der Liste.')));
  teile.ideen.replaceChildren(...(offen.length ? offen.map(ideenzeile) : leer('Noch keine Ideen gesammelt.')));
  if (document.activeElement !== teile.notiz) teile.notiz.value = notiz;
}

const tierzeile = (t) => el('li', { 'data-id': t.id }, [
  el('button', { class: 'planinhalt', text: t.name, onclick: () => tierBearbeiten(t) }),
  t.notiz ? el('span', { class: 'neben', text: t.notiz }) : null,
  el('span', { class: 'neben' + (t.zuletzt ? '' : ' nie'), text: zuletztGezeigt(t, heute()) }),
]);

function ideenzeile(i) {
  const erledigt = () => erledigen(i);
  return el('li', { 'data-id': i.id }, [
    el('button', { class: 'planinhalt', text: i.text, onclick: () => ideeBearbeiten(i) }),
    el('span', { class: 'neben', text: [i.von, datumZahl(i.angelegt)].filter(Boolean).join(' · ') }),
    ideeAlt(i, heute()) ? el('div', { class: 'aktuell' }, [
      'Noch aktuell?',
      el('button', { class: 'knopf klein', text: 'Ja, behalten', onclick: async () => { if (await aendern('ideen', i.id, { bestaetigt: heute() })) zeichnen(); } }),
      el('button', { class: 'knopf klein', text: 'Erledigt', onclick: erledigt }),
    ]) : null,
    el('div', { class: 'reihe' }, [
      el('button', { class: 'knopf klein still', text: 'In den Plan …', onclick: () => eintragHinzufuegen({ inhalt: i.text }, zeichnen, erledigt) }),
      ideeAlt(i, heute()) ? null : el('button', { class: 'knopf klein still', text: 'Erledigt', onclick: erledigt }),
    ]),
  ]);
}

async function erledigen(i) {
  if (!(await aendern('ideen', i.id, { erledigt: '1' }))) return;
  zeichnen();
  meldungRueckgaengig('Idee erledigt', () => aendern('ideen', i.id, { erledigt: '' }), zeichnen);
}

/* ---------- Dialoge ---------- */

const tierfelder = (f) => [f.text('name', 'Name'), f.mehrzeilig('notiz', 'Notiz', 'Wird mit dem Plan geteilt.'), f.datum('zuletzt', 'Zuletzt gezeigt')];
const ideenfelder = (f) => [f.mehrzeilig('text', 'Idee', 'Wird mit dem Plan geteilt.')];
const PFLICHT = { tiere: 'name', ideen: 'text' };

function hinzufuegen(sammlung, satz) {
  const tier = sammlung === 'tiere';
  const f = felderFuer(sammlung, satz, (name, wert) => { satz[name] = wert; });
  const fehlt = el('p', { class: 'planhinweis', role: 'alert' });
  const titel = tier ? 'Tier hinzufügen' : 'Idee hinzufügen';
  dialog({
    titel,
    rumpf: el('div', {}, [...(tier ? tierfelder(f) : ideenfelder(f)), fehlt]),
    knoepfe: [{ text: 'Abbrechen' }, {
      text: titel, art: 'haupt', aktion: async () => {
        if (!satz[PFLICHT[sammlung]].trim()) { fehlt.textContent = tier ? 'Bitte einen Namen eintragen.' : 'Bitte die Idee eintragen.'; return true; }
        if (!(await anlegen(sammlung, tier ? satz : { ...satz, von: planstand().name || '', angelegt: heute(), bestaetigt: '', erledigt: '' }))) return true;
        zeichnen();
      },
    }],
  });
}

const gesichertSchliessen = async (danach) => { await allesSichern(); zeichnen(); if (danach) danach(); };

function tierBearbeiten(t) {
  let danach = null;
  dialog({
    titel: t.name,
    rumpf: el('div', {}, tierfelder(felderFuer('tiere', t, setzerFuer('tiere', t.id)))),
    knoepfe: [{ text: 'Tier entfernen', art: 'warn', aktion: () => { danach = () => entfernen('tiere', t.id, 'Tier entfernt', zeichnen); } }, { text: 'Schließen', art: 'haupt' }],
    beimSchliessen: () => gesichertSchliessen(danach),
  });
}

function ideeBearbeiten(i) {
  dialog({
    titel: 'Idee',
    rumpf: el('div', {}, ideenfelder(felderFuer('ideen', i, setzerFuer('ideen', i.id)))),
    knoepfe: [{ text: 'Schließen', art: 'haupt' }],
    beimSchliessen: () => gesichertSchliessen(),
  });
}
