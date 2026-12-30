/**
 * Anlässe für die Übersicht: Themen → Kacheln → Varianten.
 * Zuordnung freigegeben am 19.10.2026 (21 Kacheln, damals 897 mitgelieferte Vorlagen). Seit dem
 * 07.11.2026 werden 825 mitgeliefert; Kacheln ohne Vorlagen blendet die Übersicht aus, die Muster
 * bleiben für Kopien in vorhandenen Installationen.
 *
 * Paket 1 (Entscheidung der Nutzerin 23.11.2026): neue Themen „Jahreskreis & Feiertage“ und
 * „Kitten & Kastration“; Pirata, Tina, Estrella, Blanco, India und die Kombi zu den Vermittlungs-Karussells.
 * 24.11.2026: Thema „Berichte“ (Spanien-Aufenthalt, eine Kachel je Vorschlag); die neun Vorlagen der
 * Erweiterung als eigene Kacheln in den passenden Themen.
 *
 * Grundlage ist das Feld „anlass“ einer Vorlage. Erkannt wird am Teil vor dem ersten „ · “; eine
 * Endung „ Story“ ist die Story-Fassung. Die Variante kann die folgenden Teile nutzen – ohne
 * Seitenangaben („Seite 3“, „2/5 Foto“, „01 …“, „Folgeseite …“) und ohne „Story“.
 */

const roh = (anlass) => String(anlass || '').split(' · ')[0].trim();

/** Teile nach dem ersten „ · “, ohne Seitenangaben und ohne „Story“. */
const weitereTeile = (anlass) => String(anlass || '').split(' · ').slice(1).map((x) => x.trim())
  .filter((x) => x && x !== 'Story' && !/^Seite \d+$/.test(x) && !/^\d+\/\d+ /.test(x) && !/^\d{2} /.test(x) && !/^Folgeseite /.test(x));

/**
 * Kacheln mit Erkennungsmuster (auf den Anlass ohne Seitenangabe) und Variante.
 * variante(m, teile, mt) bekommt das Ergebnis von muster.exec, die weiteren Teile des Anlasses und –
 * bei Regeln mit „teil“ (Muster für den ersten weiteren Teil) – dessen Treffer.
 */
/** Jahresende: „Jahresrückblick 2026 (Mint, Karussell)“ bzw. „Jahresrückblick 2026 · Story“. */
const karussellOderStories = (m) => (m[1] ? 'Karussell' : 'Stories');

const THEMEN = [
  {
    name: 'Vermittlung',
    kacheln: [
      { name: 'Katze sucht ein Zuhause', muster: /^Katze sucht ein Zuhause \((hell|dunkel)\)$/, variante: (m) => m[1] },
      { name: 'Katzen-Duo sucht ein Zuhause', muster: /^Katzen-Duo sucht ein Zuhause \((hell|dunkel)\)$/, variante: (m) => m[1] },
      {
        name: 'Vermittlungs-Karussells', muster: /^Vermittlung (.+) \((Creme|Navy)\)$/, variante: (m) => `${m[1]} · ${m[2]}`,
        // weitere Muster derselben Kachel: Story-Fassung der Kombi; Tier im zweiten Teil („Vermittlung · Pirata (Navy)“)
        auch: [
          { muster: /^Story (Kombi .+) \((Creme|Navy)\)$/, variante: (m) => `${m[1]} · ${m[2]}` },
          { muster: /^Vermittlung$/, variante: (m, t) => (t[0] || '').replace(/^(.+) \((Creme|Navy)\)$/, '$1 · $2') },
        ],
      },
      { name: 'Tier sucht ein Zuhause', muster: /^Tier sucht ein Zuhause$/ },
      { name: 'Infopost Adoption', muster: /^Infopost Adoption$/ },
    ],
  },
  {
    name: 'Spenden & Notfälle',
    kacheln: [
      { name: 'Spendenaufruf', muster: /^Spendenaufruf(?: (Creme|Mint) ([A-C]))?$/, variante: (m) => (m[1] ? `${m[1]} ${m[2]}` : 'klassisch') },
      { name: 'Notfall', muster: /^Notfall$/ },
      { name: 'Notfälle Spanien', muster: /^Notfälle Spanien( Story)?$/, variante: (m) => (m[1] ? 'Story' : 'Feed') },
      { name: 'Notfälle Erinnerungs-Stories', muster: /^Notfälle Erinnerungs-Stories$/ },
      { name: 'Spendenziel', muster: /^Spendenziel$/ },
      { name: 'Wunschliste Sachspenden', muster: /^Wunschliste Sachspenden$/ },
      { name: 'Collab feed a dog', muster: /^Collab feed a dog(?::|$)/ },
    ],
  },
  {
    name: 'Pflegestelle & Patenschaft',
    kacheln: [
      { name: 'Pflegestelle', muster: /^Pflegestelle(?: gesucht ([AB]))?$/, variante: (m) => (m[1] ? 'gesucht ' + m[1] : 'klassisch') },
      { name: 'Patenschaft', muster: /^Patenschaft$/ },
      { name: 'Mitglied werden', muster: /^Mitglied werden$/ },
      { name: 'Ehrenamt gesucht', muster: /^Ehrenamt gesucht$/ },
      { name: 'Stimme eines Mitglieds', muster: /^Stimme eines Mitglieds V(\d) \((\w+)/, variante: (m) => `V${m[1]} · ${m[2]}` },
      { name: 'Danke an neue Mitglieder', muster: /^Danke an neue Mitglieder V(\d) \((\w+)/, variante: (m) => `V${m[1]} · ${m[2]}` },
    ],
  },
  {
    name: 'Termine, Aktuelles & Info',
    kacheln: [
      { name: 'Termin', muster: /^Termin$/ },
      { name: 'Aktuelles', muster: /^Aktuelles$/ },
      { name: 'Info', muster: /^Info$/ },
      { name: 'Ankündigung Neuer Look', muster: /^Ankündigung Neuer Look( Story)?$/, variante: (m) => (m[1] ? 'Story' : 'Feed') },
      { name: 'Welttierschutztag', muster: /^Welttierschutztag$/ },
      { name: 'Das Team', muster: /^(Wer macht was\?|Das sind wir!|Team auf einen Blick) V\d \(/, variante: (m) => m[1] },
    ],
  },
  {
    name: 'Rückblick & Happy End',
    kacheln: [
      { name: 'Rückblick vermittelte Katzen', muster: /^Rückblick vermittelte Katzen$/ },
      { name: 'Happy End', muster: /^Happy End$/ },
      { name: 'Erfolgsgeschichte', muster: /^Erfolgsgeschichte$/ },
      { name: 'Vorher – Nachher', muster: /^Vorher – Nachher$/ },
      { name: 'Stimme einer Adoptivfamilie', muster: /^Stimme einer Adoptivfamilie$/ },
      { name: 'Update zu einem Tier', muster: /^Update zu einem Tier$/ },
      { name: 'Endlich angekommen', muster: /^Endlich angekommen$/ },
    ],
  },
  {
    name: 'Berichte',
    kacheln: [
      { name: 'Reisetagebuch', muster: /^Spanien$/, teil: /^Reisetagebuch \((\w+)\)$/, variante: (m, t, mt) => mt[1] },
      { name: 'Einsatzbericht', muster: /^Spanien$/, teil: /^Einsatzbericht \((\w+)\)$/, variante: (m, t, mt) => mt[1] },
      { name: 'Postkarte mit Polaroids', muster: /^Spanien$/, teil: /^Postkarte mit Polaroids \((\w+)\)$/, variante: (m, t, mt) => mt[1] },
      { name: 'Spanien Ende Oktober 2026', muster: /^Spanien Ende Oktober 2026(?: \(|$)/ },
    ],
  },
  {
    name: 'Jahreskreis & Feiertage',
    kacheln: [
      { name: 'Jahreskreis', muster: /^Jahreskreis$/, variante: (m, t) => t[0] || '' },
      { name: 'Weihnachten', muster: /^Weihnachten$/, variante: (m, t) => t[0] || '' },
      { name: 'Weihnachtszeit-Karussells', muster: /^Weihnachtszeit$/, variante: (m, t) => t.slice(0, 2).join(' · ') },
      { name: 'Tag des Ehrenamts', muster: /^Tag des Ehrenamts V(\d) \((\w+)/, variante: (m) => `V${m[1]} · ${m[2]}` },
    ],
  },
  {
    name: 'Kitten & Kastration',
    kacheln: [
      { name: 'Kitten', muster: /^Kitten$/, variante: (m, t) => t[0] || '' },
      { name: 'Kastration ist Tierschutz', muster: /^Kastration ist Tierschutz$/ },
    ],
  },
  {
    // Lieferungen vom 13. und 17.12.2026, Einordnung freigegeben am 18.12.2026
    name: 'Jahresende & Spendenkampagne',
    kacheln: [
      {
        name: 'Wunschzettel der Fellnasen', muster: /^Wunschzettel der Fellnasen \((\w+)/, variante: (m) => m[1],
        auch: [{ muster: /^Wunschzettel$/, variante: () => 'Story' }, { muster: /^Wünsche 1–4$/, variante: () => 'Wünsche 1–4' }],
      },
      {
        name: 'Noch 3 Tage bis Heiligabend', muster: /^Noch 3 Tage bis Heiligabend \(/, variante: () => 'Karussell',
        auch: [{ muster: /^Countdown, Danke, Spendenstand, Heiligabend$/, variante: () => 'Endspurt-Stories' }],
      },
      { name: 'Jahresrückblick 2026', muster: /^Jahresrückblick 2026(?: (\()|$)/, variante: karussellOderStories },
      { name: 'Zwischen den Jahren', muster: /^Zwischen den Jahren(?: (\()|$)/, variante: karussellOderStories },
      { name: 'Hallo 2027', muster: /^Hallo 2027(?: (\()|$)/, variante: karussellOderStories },
      { name: 'Winterhilfe', muster: /^Winterhilfe(?: (\()|$)/, variante: karussellOderStories },
    ],
  },
  {
    name: 'Stories & Reels',
    kacheln: [
      { name: 'Reel-Cover, Hook und Endkarten', muster: /^Reel-Cover, Hook und Endkarten$/, variante: (m, t) => t[0] || '' },
      { name: 'Stories mit Stickern', muster: /^Stories mit Stickern$/, variante: (m, t) => t[0] || '' },
    ],
  },
  { name: 'Gedenken', kacheln: [{ name: 'Regenbogenbrücke', muster: /^Regenbogenbr(ü|ue)cke$/ }] },
  { name: 'Ratgeber', kacheln: [{ name: 'Ratgeber', muster: /^Ratgeber$/ }, { name: 'Mythen und Fakten', muster: /^Mythen und Fakten$/ }, { name: 'Neue Zahlen aus Spanien', muster: /^Neue Zahlen aus Spanien V(\d) \((\w+)/, variante: (m) => `V${m[1]} · ${m[2]}` }] },
  // Printmaterial (Auftrag der Nutzerin 24.11.2026): Aushang, Plakate, Urkunden, Flyer (Kacheln mit „folgt: true“
  // zeigen „Vorlagen folgen“, solange es keine Vorlagen gibt). Variante beim Aushang = Farbwelt („1 · Creme · Navy · Orange“).
  {
    name: 'Printmaterial',
    sparte: 'print',
    kacheln: [
      {
        name: 'Aushang Katzenvermittlung', muster: /^Aushang „sucht dich“$/, variante: (m, t) => t.join(' · '),
        auch: [{ muster: /^Aushang Katzenvermittlung$/, variante: (m, t) => t.join(' · ') }],
      },
      // Plakate und Urkunden (Paket 24.11.2026; eigene Kachel „Urkunden“ – Entscheidung der Nutzerin 24.11.2026 abends).
      // Variante = Titel des Plakats in „…“ der Quelle bzw. die Art der Urkunde; eigene Vorlagen („Plakat“, „Urkunde“) wie beim Aushang.
      { name: 'Plakate', muster: /^Plakate?(?: „([^“]+)“.*)?$/, variante: (m, t) => m[1] || t.join(' · ') },
      { name: 'Urkunden', muster: /^Patenurkunde$/, variante: (m, t) => t.join(' · '), auch: [{ muster: /^Urkunden?$/, variante: (m, t) => t.join(' · ') }] },
      // Flyer (Pakete 24.11.2026): je Fassung eine Kachel (Entscheidung der Nutzerin 24.11.2026); Variante = Druckstück · Anrede
      { name: 'Flyer Hund & Katze', muster: /^Flyer Hund & Katze$/, variante: (m, t) => t.join(' · '), flyer: true },
      { name: 'Flyer Katzen', muster: /^Flyer Katzen$/, variante: (m, t) => t.join(' · '), flyer: true },
      { name: 'Flyer Katzen-Stickerbogen', muster: /^Flyer Katzen-Stickerbogen$/, variante: (m, t) => t.join(' · '), flyer: true },
      { name: 'Flyer Katzen-Etikettenband', muster: /^Flyer Katzen-Etikettenband$/, variante: (m, t) => t.join(' · '), flyer: true },
    ],
  },
];

/** Ist die Kachel eine Flyer-Kachel (eine je Fassung)? */
export const istFlyer = (kachel) => THEMEN.some((t) => t.kacheln.some((k) => k.flyer && k.name === kachel));

/** Themen einer Sparte (social: alle ohne Angabe). */
export const themenDerSparte = (sparte) => THEMEN.filter((t) => (t.sparte || 'social') === sparte);

export const WEITERE = 'Weitere Anlässe';
const EIGENE = 'Eigene Vorlagen';

/**
 * Einordnung einer Vorlage: { thema, kachel, variante }.
 * Unbekannter Anlass → eigene Kachel unter „Weitere Anlässe“; ohne Anlass → „Eigene Vorlagen“.
 */
export function einordnen(vorlage) {
  const a = roh(vorlage.anlass);
  if (!a) return { thema: WEITERE, kachel: EIGENE, variante: '' };
  for (const t of THEMEN) {
    for (const k of t.kacheln) {
      for (const r of [k, ...(k.auch || [])]) {
        const m = r.muster.exec(a);
        if (!m) continue;
        const teile = weitereTeile(vorlage.anlass);
        const mt = r.teil ? r.teil.exec(teile[0] || '') : null;
        if (r.teil && !mt) continue;
        return { thema: t.name, kachel: k.name, variante: r.variante ? r.variante(m, teile, mt) : '' };
      }
    }
  }
  return { thema: WEITERE, kachel: a, variante: '' };
}
