/**
 * Vorlagennamen des Redaktionsplans → Kachel und Variante der Übersicht (freigegeben am 28.12.2026:
 * ZUORDNUNG-VORLAGENNAMEN-2026-12-28.md; neue Schreibweise „Kachel · Variante“: RP26).
 *
 * Je Zeile: [Name in der Excel-Datei und im Leitfaden, Name in Postwerk, [[Kachel, Anfänge der Varianten …] …]].
 * Ohne Variantenangabe gehört die ganze Kachel dazu.
 */
const KARUSSELL = 'Weihnachtszeit-Karussells';
const jahreskreis = (alt, variante) => [`Jahreskreis ${alt}`, `Jahreskreis · ${variante}`, [['Jahreskreis', variante]]];

const VERWEISE = [
  ['Paket 13a Vermittlung (Creme)', 'Katze sucht ein Zuhause · hell', [['Katze sucht ein Zuhause', 'hell']]],
  ['Paket 13b Vermittlung (Navy)', 'Katze sucht ein Zuhause · dunkel', [['Katze sucht ein Zuhause', 'dunkel']]],
  ['Paket 14a Paar (Creme)', 'Katzen-Duo sucht ein Zuhause · hell', [['Katzen-Duo sucht ein Zuhause', 'hell']]],
  ['Paket 14b Paar (Navy)', 'Katzen-Duo sucht ein Zuhause · dunkel', [['Katzen-Duo sucht ein Zuhause', 'dunkel']]],
  ['Kombi „Wer passt zu dir?“ (Karussell + Story)', 'Vermittlungs-Karussells · Kombi', [['Vermittlungs-Karussells', 'Kombi']]],
  ['Paket 15b Notfall', 'Notfall', [['Notfall']]],
  ['Spendenaufruf 22a–c (Creme)', 'Spendenaufruf · Creme A–C', [['Spendenaufruf', 'Creme']]],
  ['Spendenaufruf 23a–c (Mint)', 'Spendenaufruf · Mint A–C', [['Spendenaufruf', 'Mint']]],
  ['Spendenziel mit Fortschrittsbalken', 'Spendenziel', [['Spendenziel']]],
  ['Notfälle Spanien (Feed + Story)', 'Notfälle Spanien', [['Notfälle Spanien']]],
  ['Wunschliste Sachspenden', 'Wunschliste Sachspenden', [['Wunschliste Sachspenden']]],
  ['Pflegestelle 26a/26b', 'Pflegestelle · gesucht A und B', [['Pflegestelle', 'gesucht']]],
  ['Pflegestelle werden 26d', 'Info · Pflegestelle werden', [['Info']]],
  ['Patenschaft 27c', 'Patenschaft', [['Patenschaft']]],
  ['Patenschaft verschenken', 'Weihnachten · Patenschaft verschenken', [['Weihnachten', 'Patenschaft verschenken']]],
  ['Mitglied werden', 'Mitglied werden', [['Mitglied werden']]],
  ['Ehrenamt gesucht', 'Ehrenamt gesucht', [['Ehrenamt gesucht']]],
  ['Stimme eines Mitglieds', 'Stimme eines Mitglieds', [['Stimme eines Mitglieds']]],
  ['Danke neue Mitglieder', 'Danke an neue Mitglieder', [['Danke an neue Mitglieder']]],
  ['Welttierschutztag WT1/WT2', 'Welttierschutztag', [['Welttierschutztag']]],
  ['Wer macht was? (Team)', 'Das Team', [['Das Team']]],
  ['Happy End 24a', 'Happy End', [['Happy End']]],
  ['Paket 13c Rückblick (Mint)', 'Rückblick vermittelte Katzen', [['Rückblick vermittelte Katzen']]],
  ['Vorher · Nachher', 'Vorher – Nachher', [['Vorher – Nachher']]],
  ['Stimme einer Adoptivfamilie', 'Stimme einer Adoptivfamilie', [['Stimme einer Adoptivfamilie']]],
  ['Update zu einem Tier', 'Update zu einem Tier', [['Update zu einem Tier']]],
  ['Endlich angekommen', 'Endlich angekommen', [['Endlich angekommen']]],
  ['Spanien-Aufenthalt A „Reisetagebuch“', 'Reisetagebuch', [['Reisetagebuch']]],
  ['Spanien-Aufenthalt B „Einsatzbericht“', 'Einsatzbericht', [['Einsatzbericht']]],
  ['Spanien-Aufenthalt C „Postkarte“', 'Postkarte mit Polaroids', [['Postkarte mit Polaroids']]],
  jahreskreis('Neujahr', 'Neujahr'), jahreskreis('Welt-Galgo-Tag', 'Galgo-Tag'), jahreskreis('Fasching', 'Fasching'),
  jahreskreis('Valentinstag', 'Valentinstag'), jahreskreis('Nicht ins Osternest', 'Osternest'), jahreskreis('Frohe Ostern', 'Ostern'),
  jahreskreis('Weltstreunertag', 'Weltstreunertag'), jahreskreis('Kittenzeit/Pflegestellen', 'Kittenzeit'), jahreskreis('Hitze', 'Hitze'),
  jahreskreis('Urlaub', 'Urlaub'), jahreskreis('Weltkatzentag', 'Weltkatzentag'), jahreskreis('Welthundetag', 'Welthundetag'),
  jahreskreis('Halloween', 'Halloween'),
  ['Advent 1.–4. (Karussell)', 'Weihnachtszeit-Karussells · 1.–4. Advent', [[KARUSSELL, '1. Advent', '2. Advent', '3. Advent', '4. Advent']]],
  ['Weihnachtswunsch A/B', 'Weihnachtszeit-Karussells · Weihnachtswunsch', [[KARUSSELL, 'Weihnachtswunsch']]],
  ['Frohe Weihnachten A/B', 'Weihnachtszeit-Karussells · Frohe Weihnachten', [[KARUSSELL, 'Frohe Weihnachten']]],
  ['Neujahr A/B (Karussell)', 'Weihnachtszeit-Karussells · Neujahr', [[KARUSSELL, 'Neujahr']]],
  ['Ein Tier ist kein Geschenk', 'Weihnachten · Ein Tier ist kein Geschenk', [['Weihnachten', 'Ein Tier ist kein Geschenk'], [KARUSSELL, 'Ein Tier ist kein Geschenk']]],
  ['Silvester: Tiere schützen', 'Weihnachten · Silvester: Tiere schützen', [['Weihnachten', 'Silvester'], [KARUSSELL, 'Silvester']]],
  ['Ehrenamt-Danke (Story)', 'Tag des Ehrenamts', [['Tag des Ehrenamts']]],
  ['Kitten gefunden?', 'Kitten · Kitten gefunden?', [['Kitten', 'Kitten gefunden?']]],
  ['Kitten adoptieren?', 'Kitten · Kitten adoptieren?', [['Kitten', 'Kitten adoptieren?']]],
  ['Kittenzeit – warum Kastration hilft', 'Kitten · Kittenzeit und Kastration', [['Kitten', 'Kittenzeit und Kastration']]],
  ['Doppelt glücklich', 'Kitten · Doppelt glücklich', [['Kitten', 'Fotoposts']]],
  ['Kastration ist Tierschutz', 'Kastration ist Tierschutz', [['Kastration ist Tierschutz']]],
  ['Mythen und Fakten', 'Mythen und Fakten', [['Mythen und Fakten']]],
  ['Neue Zahlen aus Spanien', 'Neue Zahlen aus Spanien', [['Neue Zahlen aus Spanien']]],
  ['Reel-Cover + Endkarte', 'Reel-Cover, Hook und Endkarten', [['Reel-Cover, Hook und Endkarten']]],
  // nur im Leitfaden genannt
  ['Termin 25a Infostand', 'Termin · Infostand', [['Termin']]],
  ['Termin 25b Flohmarkt', 'Termin · Flohmarkt', [['Termin']]],
  ['Termin 25c Mitgliederversammlung', 'Termin · Mitgliederversammlung', [['Termin']]],
  ['Termin 25d Ankunft Transport', 'Termin · Ankunft Transport', [['Termin']]],
  ['Erinnerungs-Stories', 'Notfälle Erinnerungs-Stories', [['Notfälle Erinnerungs-Stories']]],
  ['Fragen-Sticker-Story', 'Stories mit Stickern', [['Stories mit Stickern']]],
];

const NACH_NAME = new Map(VERWEISE.flatMap((v) => [[v[0], v], [v[1], v]]));

/** Name wie in Postwerk (aus alter oder neuer Schreibweise); unbekannte Namen bleiben, wie sie sind. */
export const nameInPostwerk = (name) => (NACH_NAME.has(name) ? NACH_NAME.get(name)[1] : name);
export const nameBekannt = (name) => NACH_NAME.has(name);
/** Alle Namen in Postwerk-Schreibweise (Auswahl im Eintrag). */
export const VORLAGENNAMEN = VERWEISE.map((v) => v[1]);

/**
 * Ziele der Vorlagennamen eines Eintrags: [{ name, kachel, varianten }], jede Kachel mit gleichen Varianten einmal.
 * „1.–4. Advent“ meint den Advent, der im Inhalt des Eintrags steht („2. Advent“). nur: nur diese eine Vorlage.
 */
export function zieleFuer(eintrag, nur = '') {
  const ziele = [];
  for (const n of nur ? [nur] : eintrag.vorlagen || []) {
    const v = NACH_NAME.get(n);
    if (!v) continue;
    for (const [kachel, ...varianten] of v[2]) {
      const advent = /^(\d\. Advent)/.exec(eintrag.inhalt || '');
      const passend = advent && varianten.includes(advent[1]) ? [advent[1]] : varianten;
      if (!ziele.some((z) => z.kachel === kachel && z.varianten.join() === passend.join())) ziele.push({ name: v[1], kachel, varianten: passend });
    }
  }
  return ziele;
}

/** Gehört eine Variante der Kachel zum Ziel? */
export const varianteGemeint = (ziel, variante) => !ziel.varianten.length || ziel.varianten.some((v) => (variante || '').startsWith(v));
