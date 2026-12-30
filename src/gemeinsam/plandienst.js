/**
 * Plandienst (Postwerk 2.1.0): alle Aufrufe rund um Redaktionsplan, Tierliste, Ideen und Notizen – derselbe Dienst am
 * Rechner (src/main/plan.js) und am Handy (src/mobil/bruecke.js). Die Ablage liefert nur Lesen und Schreiben:
 *
 *   ablage: { lesen(), schreiben(dok), vorherLesen(), vorherSchreiben(stand), vorherEntfernen() }   (asynchron erlaubt)
 *   vorher: { zeit, dok } – Stand vor dem letzten Einspielen (RP20/RP21)
 *
 * Jede Änderung liest den gespeicherten Stand, ändert ihn und schreibt ihn; die Aufrufe laufen nacheinander.
 */
import * as D from './plandokument.js';

const zufallsGeraet = () => 'g' + D.neueKennung();
/** Felder der Verknüpfung setzt nur Postwerk selbst (entwurfVerknuepfen, beitraegeVerknuepfen, abgleichen). */
const ohneVerknuepfung = (felder) => Object.fromEntries(Object.entries(felder || {}).filter(([f]) => !D.NUR_HIER.includes(f)));

/** @param {object} ablage  @param {(quelle: string) => void} [beiAenderung] nach jeder gespeicherten Änderung */
export function plandienst(ablage, beiAenderung = () => {}) {
  let kette = Promise.resolve();
  const auftraege = new Map(); // geprüfte Dateien bis zum Übernehmen
  const laden = async () => D.dokumentAus(await ablage.lesen(), zufallsGeraet());

  async function standVon(dok) {
    const vorher = await ablage.vorherLesen();
    return {
      name: dok.name, jahre: D.jahreMitPlan(dok), tage: dok.privat.tage, notiz: dok.privat.notiz, vorher: vorher ? vorher.zeit : null,
      ...Object.fromEntries(D.SAMMLUNGEN.map((s) => [s, D.lesen(dok, s)])),
    };
  }

  /** fn(dok) ändert das Dokument; liefert sie false, wird nicht geschrieben. Antwort: neuer Stand + ergebnis. */
  function aendernMit(fn, quelle = 'plan') {
    const lauf = async () => {
      const dok = await laden();
      const ergebnis = await fn(dok);
      if (ergebnis !== false) {
        await ablage.schreiben(dok);
        beiAenderung(quelle);
      }
      return Object.assign(await standVon(dok), { ergebnis });
    };
    kette = kette.then(lauf, lauf);
    return kette;
  }
  const sammlungPruefen = (s) => { if (!D.SAMMLUNGEN.includes(s)) throw new Error('Unbekannte Liste: ' + s); return s; };

  /** Gelesene Datei (dateiLesen oder Excel) gegen den Stand halten und bis zum Übernehmen merken. */
  async function vergleichMerken(datei) {
    const vergleich = D.vergleichen(await laden(), datei);
    const auftrag = D.neueKennung();
    auftraege.clear();
    auftraege.set(auftrag, datei);
    return { auftrag, von: datei.von, stand: datei.stand, nichtsNeues: D.nichtsNeues(vergleich), ...vergleich };
  }

  return {
    lesen: async () => { await kette.catch(() => null); return standVon(await laden()); },
    /** Dokument selbst (für die Excel-Ausgabe und das Einlesen); Änderungen daran werden nicht gespeichert. */
    dokument: async () => { await kette.catch(() => null); return laden(); },
    aendern: (sammlung, id, felder) => aendernMit((dok) => D.aendern(dok, sammlungPruefen(sammlung), id, ohneVerknuepfung(felder))),
    anlegen: (sammlung, felder) => aendernMit((dok) => D.anlegen(dok, sammlungPruefen(sammlung), ohneVerknuepfung(felder))),
    entfernen: (sammlung, id) => aendernMit((dok) => D.entfernen(dok, sammlungPruefen(sammlung), id)),
    zurueckholen: (sammlung, id) => aendernMit((dok) => D.zurueckholen(dok, sammlungPruefen(sammlung), id)),
    jahrAnlegen: (jahr) => aendernMit((dok) => {
      if (!Number.isInteger(jahr) || jahr < 2020 || jahr > 2099) throw new Error('Ungültiges Jahr.');
      return D.jahrAnlegen(dok, jahr);
    }),
    tagesnotiz: (datum, text) => aendernMit((dok) => { D.tagesnotizSetzen(dok, datum, text); }),
    freieNotiz: (text) => aendernMit((dok) => { D.freieNotizSetzen(dok, text); }),
    nameMerken: (name) => aendernMit((dok) => D.nameSetzen(dok, name)),

    /** Austauschdatei erzeugen; der Name wird für das nächste Mal gemerkt. */
    teilen: async (name) => {
      const r = await aendernMit((dok) => {
        D.nameSetzen(dok, name);
        return { dateiname: D.dateiname(dok.name), inhalt: D.dateiErzeugen(dok) };
      });
      return r.ergebnis;
    },
    pruefen: async (text) => vergleichMerken(D.dateiLesen(text)),
    vergleichMerken,
    /** Geprüfte Datei übernehmen; vorher den Stand sichern. */
    uebernehmen: (auftrag) => aendernMit(async (dok) => {
      const datei = auftraege.get(auftrag);
      if (!datei) throw new Error('Bitte die Datei noch einmal wählen.');
      await ablage.vorherSchreiben({ zeit: new Date().toISOString(), dok: JSON.parse(JSON.stringify(dok)) });
      const v = D.vergleichen(dok, datei);
      D.uebernehmen(dok, datei);
      auftraege.delete(auftrag);
      // „geändert“ zählt Einträge, nicht Felder; ein Konflikt zählt nur, wenn die fremde Änderung gilt
      const geaendert = new Set([...v.geaendert, ...v.beide.filter((b) => b.gilt === 'dort')].map((x) => x.sammlung + x.id));
      return { neu: v.neu.length, geaendert: geaendert.size, entfernt: v.entfernt.length };
    }, 'einspielen'),
    /** Stand vor dem letzten Einspielen wiederherstellen; Privates und Verknüpfungen bleiben, wie sie jetzt sind. */
    zuruecknehmen: () => aendernMit(async (dok) => {
      const vorher = await ablage.vorherLesen();
      if (!vorher) throw new Error('Es gibt kein Einspielen, das sich zurücknehmen lässt.');
      D.standZuruecksetzen(dok, vorher.dok);
      await ablage.vorherEntfernen();
      return vorher.zeit;
    }, 'einspielen'),

    /** Entwurf aus dem Plan begonnen: verknüpfen, „Offen“ wird „In Arbeit“. */
    entwurfVerknuepfen: (eintragId, entwurfId) => aendernMit((dok) => {
      const e = D.holen(dok, 'eintraege', eintragId);
      return Boolean(e) && D.aendern(dok, 'eintraege', eintragId, Object.assign({ entwurfId }, e.status === 'Offen' ? { status: 'In Arbeit' } : {}));
    }),
    beitraegeVerknuepfen: (eintragId, ids, beitraege) => aendernMit((dok) => {
      if (!D.beitraegeVerknuepfen(dok, eintragId, ids)) return false;
      D.mitBeitraegenAbgleichen(dok, beitraege);
      return true;
    }),
    /** Status aus den Beiträgen des Planers übernehmen (nach jeder Änderung der Warteschlange). */
    abgleichen: (beitraege) => aendernMit((dok) => D.mitBeitraegenAbgleichen(dok, beitraege), 'beitraege'),
  };
}
