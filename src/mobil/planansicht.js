/**
 * Reiter „Plan“ der Handy-Fassung (RP22): Redaktionsplan nach Wochen, Tierliste, Ideen und freie Notizen. Listen,
 * Dialoge und Austausch sind die Module des Rechners; hier stehen nur die Ansicht für Finger und der Kopf.
 */
import { el, $, dialog } from '../renderer/js/kern.js';
import { planstand, planLaden, tiername, allesSichern } from '../renderer/js/plan.js';
import { erstesJahr, jahreZurWahl, hatPlan, vorschlagsdatum, ohnePlan } from '../renderer/js/planjahr.js';
import { auswahlliste } from '../renderer/js/planfelder.js';
import { eintragBearbeiten, eintragHinzufuegen } from '../renderer/js/planeintrag.js';
import { notizenZeichnen } from '../renderer/js/notizlisten.js';
import { planTeilen, planEinspielen, einspielenZuruecknehmen } from '../renderer/js/planaustausch.js';
import { anlassTage, gefiltert, heute, hinweisFuer, nachWochen, tageSpaeter } from '../gemeinsam/redaktionsplan.js';
import { wochentagKurz, wocheAb } from '../gemeinsam/plantexte.js';

const TEILE = [['plan', 'Plan'], ['tiere', 'Tiere'], ['ideen', 'Ideen'], ['notiz', 'Notiz']];
const FILTER = [['alle', 'Alle', {}], ['offen', 'Ohne Verantwortliche', { ohneVerantwortliche: true }], ['anlass', 'Anlässe', { art: 'Anlass' }]];

const stand = { teil: 'plan', filter: 'alle', jahr: null };
const listen = el('div', { class: 'planlisten' }); // bleibt erhalten, notizlisten.js zeichnet darin weiter
let kopf = () => {};

/** @param {(k: object) => void} kopfSetzen zeichnet den Seitenkopf (oberflaeche.js) */
export function planansichtEinrichten(kopfSetzen) { kopf = kopfSetzen; }

/** Reiter öffnen: Stand laden und zur laufenden Woche springen. */
export async function planansichtOeffnen() {
  if (!(await planLaden())) return;
  if (!stand.jahr) stand.jahr = erstesJahr();
  zeichnen();
  zurWoche();
}

function zeichnen() {
  kopf({ titel: 'Plan', unter: `Redaktionsplan ${stand.jahr}`, austausch: austauschZeigen });
  const reiter = el('div', { class: 'reiter', role: 'tablist', 'aria-label': 'Plan' }, TEILE.map(([wert, text]) => el('button', {
    role: 'tab', 'data-teil': wert, 'aria-selected': String(stand.teil === wert), text, onclick: () => teilWaehlen(wert),
  })));
  if (stand.teil !== 'plan') {
    listen.dataset.teil = stand.teil;
    notizenZeichnen(listen);
  }
  const plan = stand.teil === 'plan';
  $('#ansicht').replaceChildren(el('div', { class: 'planleiste' }, [reiter, plan && hatPlan(stand.jahr) ? filterschalter() : null]), ...(plan ? planteile() : [listen]));
}

async function teilWaehlen(teil) {
  await allesSichern();
  stand.teil = teil;
  zeichnen();
  $('#ansicht').scrollTop = 0;
  if (teil === 'plan') zurWoche();
  $(`#ansicht [data-teil="${teil}"]`).focus({ preventScroll: true });
}

/* ---------- Plan ---------- */

const filterschalter = () => el('div', { class: 'chips umbruch', role: 'group', 'aria-label': 'Filter' }, FILTER.map(([wert, text]) => el('button', {
  class: 'chip', 'data-fokus': 'filter-' + wert, 'aria-pressed': String(stand.filter === wert), text, onclick: () => filterWaehlen(wert),
})));

function planteile() {
  const jahr = auswahlliste(jahreZurWahl(stand.jahr), String(stand.jahr), { 'aria-label': 'Jahr' });
  jahr.addEventListener('change', () => { stand.jahr = Number(jahr.value); zeichnen(); zurWoche(); });
  const werkzeuge = el('div', { class: 'planwerkzeuge' }, [
    jahr, el('button', { class: 'knopf', text: 'Eintrag hinzufügen', onclick: () => eintragHinzufuegen({ datum: vorschlagsdatum(String(stand.jahr)) }, zeichnen) }),
  ]);
  if (!hatPlan(stand.jahr)) return [werkzeuge, ohnePlan(stand.jahr, () => { zeichnen(); zurWoche(); })];

  const [, , bedingung] = FILTER.find(([wert]) => wert === stand.filter);
  const wochen = nachWochen(gefiltert(planstand().eintraege, { jahr: stand.jahr, ...bedingung }));
  const tage = anlassTage(planstand().eintraege);
  return [
    werkzeuge,
    ...(wochen.length ? wochen.flatMap((w) => [el('h2', { class: 'mikro', 'data-woche': w.beginn, text: wocheAb(w.beginn) }), ...w.eintraege.map((e) => zeile(e, tage))])
      : [el('div', { class: 'leer' }, [el('p', { text: 'Kein Eintrag passt zu den Filtern.' })])]),
  ];
}

function filterWaehlen(wert) {
  stand.filter = wert;
  zeichnen();
  zurWoche();
  $(`#ansicht [data-fokus="filter-${wert}"]`).focus({ preventScroll: true });
}

const zusatz = (klasse, text) => (text ? el('span', { class: klasse, text }) : null);

function zeile(e, tage) {
  return el('button', { class: 'planeintrag' + (e.art === 'Anlass' ? ' anlass' : ''), 'data-id': e.id, onclick: () => eintragBearbeiten(e.id, zeichnen) }, [
    el('span', { class: 'tag' }, [el('b', { text: String(Number(e.datum.slice(8))) }), wochentagKurz(e.datum)]),
    el('span', { class: 'inhalt' }, [
      el('b', { text: e.inhalt }),
      el('span', { class: 'neben' }, [el('span', { class: 'planstatus', 'data-status': e.status, text: e.status }), ' · ' + [e.verantwortlich || 'noch niemand', tiername(e.tier)].filter(Boolean).join(' · ')]),
      zusatz('neben', e.notiz), zusatz('hinweistext', hinweisFuer(e, tage)),
    ]),
  ]);
}

/** Zur Woche von heute rollen (Reiter und Filter bleiben darüber stehen); in einem anderen Jahr oben bleiben. */
function zurWoche() {
  const main = $('#ansicht');
  const ziel = heute().startsWith(String(stand.jahr)) && [...main.querySelectorAll('[data-woche]')].find((h) => tageSpaeter(h.dataset.woche, 6) >= heute());
  main.scrollTop = 0;
  if (ziel) main.scrollTop = ziel.getBoundingClientRect().top - main.querySelector('.planleiste').getBoundingClientRect().bottom;
}

/* ---------- Austausch ---------- */

async function austauschZeigen() {
  await allesSichern();
  let danach = null;
  const punkt = (text, aktion, art = '') => ({ text, art, aktion: () => { danach = aktion; } });
  dialog({
    titel: 'Austausch',
    unter: 'Plan und gemeinsame Listen mit anderen abgleichen',
    knoepfe: [
      { text: 'Schließen', art: 'still' },
      planstand().vorher ? punkt('Letztes Einspielen zurücknehmen', () => einspielenZuruecknehmen(zeichnen)) : null,
      punkt('Plan einspielen …', () => planEinspielen(zeichnen)),
      punkt('Plan teilen …', planTeilen, 'haupt'),
    ].filter(Boolean),
    beimSchliessen: () => { if (danach) danach(); },
  });
}
