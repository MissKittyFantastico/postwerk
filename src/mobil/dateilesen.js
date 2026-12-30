/**
 * Vom Handy gewählte Dateien lesen. Ist eine Datei gerade nicht lesbar, wird das Lesen bis zu dreimal wiederholt.
 * Zurück kommt eine Kopie im Speicher; alles Weitere hängt damit nicht mehr an der Datei selbst.
 */
const PAUSEN_MS = [250, 500, 750];

/** @param {File} datei @returns {Promise<Blob>} Kopie mit demselben Typ */
export async function dateiLesen(datei) {
  for (let versuch = 0; ; versuch += 1) {
    try {
      return new Blob([await datei.arrayBuffer()], { type: datei.type });
    } catch (err) {
      if (versuch === PAUSEN_MS.length) throw err;
      await new Promise((weiter) => setTimeout(weiter, PAUSEN_MS[versuch]));
    }
  }
}
