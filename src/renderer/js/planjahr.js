/** Jahre des Redaktionsplans: Auswahl, Vorschlagsdatum und „Jahr … anlegen“ (RP5, RP9) – am Rechner und am Handy. */
import { el, dialog } from './kern.js';
import { heute } from '../../gemeinsam/redaktionsplan.js';
import { planstand, jahrAnlegen, allesSichern } from './plan.js';

export const diesesJahr = () => Number(heute().slice(0, 4));
const jahreMitPlan = () => planstand().jahre.map(Number);

/** Jahr beim ersten Öffnen: das laufende, sonst das nächste mit Plan. */
export const erstesJahr = () => jahreMitPlan().filter((j) => j >= diesesJahr()).sort((a, b) => a - b)[0] || diesesJahr();
/** Nächstes Jahr, für das noch kein Plan angelegt ist (RP5). */
export const naechstesJahr = () => { let j = diesesJahr() + 1; while (jahreMitPlan().includes(j)) j++; return j; };
/** Jahre der Auswahlliste: alle mit Plan, dazu das laufende, das nächste und das gezeigte. */
export const jahreZurWahl = (gezeigt) => [...new Set([...jahreMitPlan(), diesesJahr(), diesesJahr() + 1, gezeigt])].sort((a, b) => a - b).map(String);
export const hatPlan = (jahr) => planstand().eintraege.some((e) => e.datum.startsWith(String(jahr)));

/** Datum für einen neuen Eintrag: heute, in einem anderen gezeigten Zeitraum („2027“ oder „2027-03“) dessen erster Tag. */
export const vorschlagsdatum = (zeitraum) => (heute().startsWith(zeitraum) ? heute() : (zeitraum + '-01-01').slice(0, 10));

const anlegenText = (jahr) => `Postwerk legt Wochenplan, Anlässe und Kampagnen mit den Terminen für ${jahr} an. Sie können danach alles ändern.`;

/** @param {number} jahr  @param {(jahr: number) => void} danach nach dem Anlegen */
export function jahrAnlegenFragen(jahr, danach) {
  dialog({
    titel: `Jahr ${jahr} anlegen`,
    rumpf: el('p', { class: 'dialogtext', text: anlegenText(jahr) }),
    knoepfe: [{ text: 'Abbrechen' }, { text: `Jahr ${jahr} anlegen`, art: 'haupt', aktion: async () => { await allesSichern(); if (!(await jahrAnlegen(jahr))) return true; danach(jahr); } }],
  });
}

/** Leerzustand eines Jahres ohne Plan. */
export const ohnePlan = (jahr, danach) => el('div', { class: 'leer' }, [
  el('h3', { text: `Für ${jahr} gibt es noch keinen Plan.` }),
  el('p', { text: anlegenText(jahr) }),
  el('button', { class: 'knopf haupt', text: `Jahr ${jahr} anlegen …`, onclick: () => jahrAnlegenFragen(jahr, danach) }),
]);
