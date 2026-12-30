/** Austausch des Redaktionsplans per Datei und Excel (RP17–RP21, RP24). Vor jeder Ausgabe wird Ausstehendes gesichert. */
import { el, pw, pruefe, dialog, feld, frage, gut, meldung, warnung } from './kern.js';
import { hoechstlaenge } from '../../gemeinsam/plandokument.js';
import { heute } from '../../gemeinsam/redaktionsplan.js';
import { dateiherkunft, uebernommenText, vergleichsabschnitte, zeitpunktLang } from '../../gemeinsam/plantexte.js';
import { planstand, planLaden, tiername, allesSichern, uebernehmen, zuruecknehmen } from './plan.js';

const absatz = (text, klasse = '') => el('p', { class: 'dialogtext ' + klasse, text });

function gespeichertMelden(titel, pfad) {
  const m = gut(titel, pfad);
  m.append(el('div', { style: 'margin-top:5px' }, [el('a', { href: '#', text: 'Ordner öffnen', onclick: (ev) => { ev.preventDefault(); pw.export.imOrdnerZeigen(pfad); } })]));
}

export function planTeilen() {
  const name = el('input', { type: 'text', value: planstand().name || '', maxlength: hoechstlaenge('privat', 'name') });
  dialog({
    titel: 'Plan teilen',
    rumpf: el('div', {}, [
      feld('Ihr Name oder Kürzel', name, 'Steht im Dateinamen und bei Ihren Ideen.'),
      absatz('Das geht mit: alle Planeinträge mit Status, Verantwortlich, Tier und Notiz, dazu Tierliste und Ideen.'),
      absatz('Das bleibt auf Ihrem Gerät: freie Notizen, Notizen an Tagen, Entwürfe und Fotos.'),
      absatz('Bitte keine Telefonnummern, Adressen oder Namen von Interessenten in geteilte Notizen schreiben.', 'wichtig'),
    ]),
    knoepfe: [{ text: 'Abbrechen' }, {
      text: pw.mobil ? 'Teilen …' : 'Datei speichern …', art: 'haupt', aktion: async () => {
        await allesSichern();
        const r = pruefe(await pw.plan.teilen(name.value.trim()), 'Die Datei konnte nicht gespeichert werden');
        await planLaden(); // der Name gilt ab jetzt auch für neue Ideen und das nächste Teilen
        if (!r || r.abgebrochen) return true;
        if (r.pfad) gespeichertMelden('Plan gespeichert', r.pfad);
        else if (r.geladen) gut('Plan gespeichert', r.geladen); // Handy ohne Teilen-Menü: Download
      },
    }],
  });
}

/** Unterschiede einer Datei zum eigenen Stand (RP20). */
function vergleichsliste(v) {
  const seite = (s) => el('div', { class: s.gilt ? 'gilt' : '' }, [el('b', { text: s.kopf }), s.text]);
  return vergleichsabschnitte(v, tiername).flatMap((a) => [
    el('h3', { text: a.titel }),
    el('ul', { class: 'planliste' }, a.zeilen.map((z) => el('li', {}, [z.text, z.neben ? el('small', { text: z.neben }) : null, z.hier ? el('div', { class: 'vergleich' }, [seite(z.hier), seite(z.dort)]) : null]))),
  ]);
}

function uebersicht(titel, v, hinweise, neu) {
  if (v.nichtsNeues) {
    meldung('Nichts Neues: Ihr Plan ist schon auf diesem Stand.', hinweise.join(' '), 'gut');
    return;
  }
  dialog({
    titel,
    unter: [v.dateiname, dateiherkunft(v)].filter(Boolean).join(' · '),
    breite: '680px',
    rumpf: el('div', { class: 'einspielen' }, [
      ...hinweise.map((h) => absatz(h, 'wichtig')),
      ...vergleichsliste(v),
      absatz('Ihre freien Notizen, Notizen an Tagen und Entwürfe bleiben unverändert. Postwerk sichert vorher Ihren Stand. Mit „Letztes Einspielen zurücknehmen“ kommen Sie dorthin zurück.', 'kasten'),
    ]),
    knoepfe: [{ text: 'Abbrechen' }, {
      text: 'Änderungen übernehmen', art: 'haupt', aktion: async () => {
        const d = await uebernehmen(v.auftrag);
        if (!d) return true;
        gut(uebernommenText(d.ergebnis));
        neu();
      },
    }],
  });
}

const DATEIFEHLER = 'Die Datei konnte nicht eingelesen werden';

export async function planEinspielen(neu) {
  await allesSichern();
  const v = pruefe(await pw.plan.einspielen(), DATEIFEHLER);
  if (v && !v.abgebrochen) uebersicht('Plan einspielen', v, [], neu);
}

export async function excelEinlesen(neu) {
  await allesSichern();
  const v = pruefe(await pw.plan.excelEinlesen(), DATEIFEHLER);
  if (!v || v.abgebrochen) return;
  const hinweise = [];
  if (v.unbekannt.length) hinweise.push(`Keine Kachel gefunden für: ${v.unbekannt.join(', ')}. Bitte die Vorlage im Eintrag selbst wählen.`);
  if (v.ohneDatum) hinweise.push(`${v.ohneDatum} ${v.ohneDatum === 1 ? 'Zeile' : 'Zeilen'} ohne gültiges Datum übersprungen.`);
  uebersicht('Excel-Jahresvorlage einlesen', v, hinweise, neu);
}

export async function excelAusgeben(jahr) {
  await allesSichern();
  const r = pruefe(await pw.plan.excelAusgeben(jahr, heute()), 'Die Datei konnte nicht gespeichert werden');
  if (r && !r.abgebrochen) gespeichertMelden('Excel-Datei gespeichert', r.pfad);
}

export async function einspielenZuruecknehmen(neu) {
  const zeit = zeitpunktLang(planstand().vorher);
  const ja = await frage({
    titel: 'Letztes Einspielen zurücknehmen',
    text: `Es gilt danach wieder Ihr Stand vom ${zeit}. Änderungen am Plan seit dem Einspielen gehen verloren.`,
    knoepfe: [{ text: 'Abbrechen', wert: false }, { text: 'Zurücknehmen', art: 'warn', wert: true }],
  });
  if (!ja) return;
  await allesSichern();
  if (!(await zuruecknehmen())) return;
  warnung(`Zurückgenommen. Es gilt wieder Ihr Stand vom ${zeit}.`);
  neu();
}
