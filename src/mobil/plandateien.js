/**
 * Redaktionsplan am Handy: Ablage im Browser und Austausch per Datei (RP17–RP21). Gerechnet wird im gemeinsamen
 * Plandienst (src/gemeinsam/plandienst.js); die Aufrufe heißen wie am Rechner (src/main/preload.js, „plan“).
 *
 * Der Plan liegt im Bereich „einstellungen“ der Datenbank unter eigenen Schlüsseln. Ein neuer Bereich würde die
 * Datenbank anheben, und das scheitert, solange noch ein Fenster mit der alten Fassung offen ist.
 */
import * as speicher from './speicher.js';
import { dateiLesen } from './dateilesen.js';
import { plandienst } from '../gemeinsam/plandienst.js';
import { DATEIFEHLER, DATEI_MAX } from '../gemeinsam/plandokument.js';

const BEREICH = 'einstellungen';
const PLAN = 'plan';
const VORHER = 'planVorEinspielen';

const dienst = plandienst({
  lesen: async () => (await speicher.holen(BEREICH, PLAN)) || null,
  schreiben: (dok) => speicher.setzen(BEREICH, PLAN, dok),
  vorherLesen: async () => (await speicher.holen(BEREICH, VORHER)) || null,
  vorherSchreiben: (stand) => speicher.setzen(BEREICH, VORHER, stand),
  vorherEntfernen: () => speicher.entfernen(BEREICH, VORHER),
});

/** Datei über das Teilen-Menü weitergeben; Geräte ohne dieses Menü laden sie herunter. */
async function weitergeben(dateiname, inhalt) {
  const datei = new File([inhalt], dateiname, { type: 'text/plain' });
  if (navigator.canShare && navigator.canShare({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] });
      return { geteilt: true };
    } catch (err) {
      if (err.name === 'AbortError') return { abgebrochen: true };
      // Teilen vom Gerät abgelehnt: die Datei stattdessen herunterladen
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(datei);
  a.download = dateiname;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return { geladen: dateiname };
}

/** Datei wählen; null = abgebrochen. Muss direkt aus einem Antippen heraus aufgerufen werden. */
function waehlen() {
  return new Promise((fertig) => {
    const feld = document.createElement('input');
    feld.type = 'file';
    feld.accept = '.txt,text/plain';
    feld.hidden = true;
    const antworten = (datei) => { feld.remove(); fertig(datei); };
    feld.addEventListener('change', () => antworten(feld.files[0] || null));
    feld.addEventListener('cancel', () => antworten(null));
    document.body.append(feld);
    feld.click();
  });
}

export const planaufrufe = {
  ...Object.fromEntries(['lesen', 'aendern', 'anlegen', 'entfernen', 'zurueckholen', 'jahrAnlegen', 'freieNotiz', 'uebernehmen', 'zuruecknehmen', 'entwurfVerknuepfen'].map((name) => [name, dienst[name]])),
  async teilen(name) {
    const { dateiname, inhalt } = await dienst.teilen(name);
    return weitergeben(dateiname, inhalt);
  },
  async einspielen() {
    const datei = await waehlen();
    if (!datei) return { abgebrochen: true };
    if (datei.size > DATEI_MAX) throw new Error(DATEIFEHLER.fremd);
    return Object.assign({ dateiname: datei.name }, await dienst.pruefen(await (await dateiLesen(datei)).text()));
  },
};
