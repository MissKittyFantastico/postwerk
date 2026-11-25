/**
 * Neue Druckvorlage (Printmaterial) – gemeinsam für die Übersicht am Rechner (bibliothek.js) und die
 * Handy-Fassung: Grundgerüste der Bereiche, fertige Flyer-Druckstücke, Dialog und Anlegen.
 */
import { el, pw, zustand, pruefe, meldung, dialog, neueId, feld } from './kern.js';
import { FORMATE, formatSchluessel } from '../../gemeinsam/formate.js';
import { einordnen, themenDerSparte, istFlyer } from '../../gemeinsam/anlaesse.js';
import { baukastenLaden, druckbausteinEbenen, bausteinSatz } from './baukasten.js';

/**
 * Neue Druckvorlage (Printmaterial, Entscheidung der Nutzerin 24.11.2026: beides möglich; Plakate und Urkunden
 * 24.11.2026 abends) – leeres Blatt in der Seitenfarbe einer Farbwelt oder Grundgerüst aus den Bausteinen des
 * Bereichs an ihrer Stelle. Weitere Bausteine über den Baukasten. Grundgerüst Plakat wie das Beispiel der
 * Lieferung (beispiel-pflegestelle-…, ohne Abreißstreifen); Urkunde aus den Urkunden-Bausteinen.
 * Flyer (Entscheidung 24.11.2026): leeres Format der Lieferung (Außen- und Innenseite mit den Feldern zwischen den
 * Falzen) oder Kopie eines fertigen Druckstücks – beides zwei Seiten in einem Entwurf.
 * stile: Fotostil → Teil der Baustein-Kennung („{stil}“).
 */
const GRUNDGERUESTE = {
  'Aushang Katzenvermittlung': {
    teile: ['kopfband', 'foto-{stil}', 'name', 'kurztext', 'abreissstreifen'],
    text: 'Kopfband, Foto, Name, Kurztext und Abreißstreifen an ihrer Stelle im Aushang',
    stile: { Vollbild: 'vollbild', Mittel: 'mittel', 'Blur-Fill': 'blur-fill' },
    formate: ['a4_hoch'],
  },
  Plakate: {
    teile: ['kopfband', 'foto-quer-{stil}', 'dachzeile-pflegestelle', 'ueberschrift-mit-schild', 'unterzeile-pflegestelle', 'aufforderung-pflegestelle', 'impressum'],
    text: 'Kopfband, Foto, Dachzeile, Überschrift, Unterzeile, Aufforderung mit QR-Code und Impressum an ihrer Stelle im Plakat',
    stile: { Vollbild: 'vollbild', Mittel: 'mittel', 'Blur-Fill': 'blur-fill', '2 Fotos nebeneinander': 'zwei-fotos', '3 Fotos nebeneinander': 'drei-fotos' },
    formate: ['a4_hoch', 'a3_hoch', 'a2_hoch'],
  },
  Urkunden: {
    teile: ['urkunde-rahmen', 'urkunde-logo', 'urkunde-titel', 'urkunde-widmung', 'foto-rund-{stil}', 'urkunde-text', 'urkunde-unterschrift-eine', 'urkunde-fusszeile'],
    text: 'Rahmen, Logo, Titel, Widmung, rundes Foto, Text, Unterschrift und Fußzeile an ihrer Stelle in der Urkunde',
    stile: { Vollbild: 'vollbild', Mittel: 'mittel', 'Blur-Fill': 'blur-fill' },
    formate: ['a4_hoch', 'a3_hoch', 'a2_hoch'],
  },
  // Flyer: Formate aus den leeren Formaten der Lieferung (baukasten.flyerformate)
  Flyer: { flyer: true, formate: ['dinlang_8s', 'dinlang_6s', 'a5_hoch', 'a4_hoch'] },
};

/** Grundgerüst eines Bereichs (alle Flyer-Kacheln teilen eines). */
const grundgeruestVon = (bereich) => GRUNDGERUESTE[istFlyer(bereich) ? 'Flyer' : bereich];

/** Fertige Flyer-Druckstücke einer Fassung (Kachel) und Größe (Seite 1 je Satz), für „Kopie eines Druckstücks“. */
function flyerDruckstuecke(kachel, formatKey) {
  return zustand.vorlagen.filter((v) => !v.archiviert && v.karussell && v.karussell.seite === 1 && formatSchluessel(v) === formatKey && einordnen(v).kachel === kachel && v.herkunft !== 'eigen');
}

/**
 * Dialog „Neue Druckvorlage“ (am Rechner aus der Übersicht Printmaterial, am Handy ebenso).
 * @param {{ vorwahl?: string, angelegt: (gespeichert: object) => Promise<void> }} a
 *   vorwahl: Bereich (Kachel), der vorgewählt wird; angelegt: nach dem Speichern (Liste neu laden, öffnen)
 */
export async function neueDruckvorlage({ vorwahl = null, angelegt }) {
  const b = await baukastenLaden();
  // Bausteinsatz eines Bereichs in einem Format (dieselbe Auswahl wie im Baukasten)
  const satzVon = (bereich, formatKey) => bausteinSatz(b, { formatKey, anlass: bereich, layers: [] });
  const moeglich = (bereich, k) => (grundgeruestVon(bereich).flyer ? Boolean(b.flyerformate && b.flyerformate[k]) : Boolean(satzVon(bereich, k)));
  const bereiche = themenDerSparte('print').flatMap((t) => t.kacheln).filter((k) => k.folgt || (grundgeruestVon(k.name) && grundgeruestVon(k.name).formate.some((f) => moeglich(k.name, f))));
  if (!bereiche.some((k) => !k.folgt)) return meldung('Keine Druckbausteine', 'Die mitgelieferte Bibliothek enthält keine Bausteine für Printmaterial.', 'warn');
  const feldName = el('input', { type: 'text', value: '' });
  const feldBereich = el('select', { 'aria-label': 'Bereich' }, bereiche.map((k) => el('option', { value: k.name, text: k.folgt ? `${k.name} (Vorlagen folgen)` : k.name, disabled: Boolean(k.folgt) })));
  // Vorwahl: Bereich der geöffneten Kachel, sonst der erste
  const offen = vorwahl && bereiche.find((k) => k.name === vorwahl && !k.folgt);
  feldBereich.value = offen ? offen.name : bereiche.find((k) => !k.folgt).name;
  const feldGroesse = el('select', { 'aria-label': 'Größe' });
  const feldFarbwelt = el('select', { 'aria-label': 'Farbwelt' });
  const feldStil = el('select', { 'aria-label': 'Fotostil' });
  const feldStueck = el('select', { 'aria-label': 'Druckstück' });
  const hilfeLeer = el('small');
  const hilfeGeruest = el('small');
  const hilfeKopie = el('small');
  const radios = {};
  const zusatz = () => {
    const w = rumpf.querySelector('input[name="druck-beginn"]:checked').value;
    feldStil.disabled = w !== 'geruest';
    feldStueck.disabled = w !== 'kopie';
  };
  const art = (wert, text, hilfe) => {
    const r = el('input', { type: 'radio', name: 'druck-beginn', value: wert, checked: wert === 'leer' });
    r.addEventListener('change', zusatz);
    radios[wert] = el('label', { class: 'schalter' }, [r, el('span', { class: 'txt' }, [text, hilfe])]);
    return radios[wert];
  };
  const gr = () => grundgeruestVon(feldBereich.value);
  const satz = () => (gr().flyer ? b.flyerbausteine : satzVon(feldBereich.value, feldGroesse.value));
  const beschriften = () => {
    const f = FORMATE[feldGroesse.value];
    const flyer = gr().flyer;
    hilfeLeer.textContent = flyer
      ? `${f.label}, ${f.druck.breiteMm} × ${f.druck.hoeheMm} mm – Außen- und Innenseite mit den Feldern zwischen den Falzen; Bausteine über „+ Baukasten …“ einfügen`
      : `${f.label}, ${f.druck.breiteMm} × ${f.druck.hoeheMm} mm (${f.w} × ${f.h} px, ${f.druck.dpi} dpi) – Bausteine über „+ Baukasten …“ einfügen`;
    hilfeGeruest.textContent = gr().text || '';
    hilfeKopie.textContent = 'Beide Seiten eines fertigen Druckstücks als eigene Vorlage – Texte und Bausteine danach frei ändern';
    if (flyer) optionen(feldStueck, flyerDruckstuecke(feldBereich.value, feldGroesse.value).map((v) => [v.id, einordnen(v).variante || v.name]));
    radios.kopie.hidden = !flyer;
    radios.geruest.hidden = flyer;
    feldStil.closest('label').hidden = flyer;
    feldStueck.closest('label').hidden = !flyer;
    feldFarbwelt.closest('label').hidden = flyer;
    const gewaehlt = rumpf.querySelector('input[name="druck-beginn"]:checked');
    if (gewaehlt && gewaehlt.closest('label').hidden) rumpf.querySelector('input[value="leer"]').checked = true;
    zusatz();
  };
  const optionen = (sel, liste) => {
    const alt = sel.value;
    sel.replaceChildren(...liste.map(([wert, text]) => el('option', { value: wert, text })));
    if (liste.some(([w]) => w === alt)) sel.value = alt;
  };
  const rumpf = el('div', {}, [
    feld('Name', feldName),
    el('div', { class: 'zeile' }, [feld('Bereich', feldBereich), feld('Größe', feldGroesse)]),
    feld('Farbwelt', feldFarbwelt, 'Seitenfarbe und vorgewählte Farbwelt im Baukasten'),
    el('div', { class: 'feld' }, [
      el('span', { class: 'name' }, ['Beginnen mit']),
      art('leer', 'Leerem Blatt', hilfeLeer),
      art('geruest', 'Grundgerüst aus Bausteinen', hilfeGeruest),
      art('kopie', 'Kopie eines Druckstücks', hilfeKopie),
    ]),
    feld('Fotostil des Grundgerüsts', feldStil),
    feld('Druckstück', feldStueck),
  ]);
  const bereichGewechselt = () => {
    optionen(feldGroesse, gr().formate.filter((k) => moeglich(feldBereich.value, k)).map((k) => [k, `${gr().flyer && k === 'a4_hoch' ? 'Antragsblatt A4' : FORMATE[k].kurz} · ${FORMATE[k].druck.breiteMm} × ${FORMATE[k].druck.hoeheMm} mm`]));
    optionen(feldFarbwelt, satz().farbwelten.map((x) => [x.nr, x.name]));
    optionen(feldStil, Object.keys(gr().stile || {}).map((x) => [x, x]));
    beschriften();
  };
  feldBereich.addEventListener('change', bereichGewechselt);
  feldGroesse.addEventListener('change', beschriften);
  bereichGewechselt();
  dialog({
    titel: 'Neue Druckvorlage',
    unter: 'Bereich, Größe und Farbwelt wählen. Alles Weitere direkt im Studio.',
    rumpf,
    knoepfe: [
      { text: 'Abbrechen' },
      {
        text: 'Anlegen und öffnen',
        art: 'haupt',
        aktion: async () => {
          if (!feldName.value.trim()) { meldung('Name fehlt', 'Bitte einen Namen angeben.', 'warn'); return true; }
          const beginn = rumpf.querySelector('input[name="druck-beginn"]:checked').value;
          const gespeichert = gr().flyer ? await flyerAnlegen(b, feldName.value.trim(), feldBereich.value, feldGroesse.value, beginn === 'kopie' ? feldStueck.value : null) : await druckvorlageAnlegen();
          if (!gespeichert) return true;
          await angelegt(gespeichert);
        },
      },
    ],
  });

  async function druckvorlageAnlegen() {
    const d = satz();
    const f = FORMATE[feldGroesse.value];
    const fw = d.farbwelten.find((x) => x.nr === feldFarbwelt.value);
    const vorlage = {
      format: 'postwerk-vorlage/2',
      id: 'vl' + neueId(''),
      name: feldName.value.trim(),
      anlass: `${feldBereich.value} · ${fw.name}`,
      thema: '',
      fotostil: rumpf.querySelector('input[value="geruest"]').checked ? feldStil.value : '',
      gruppe: '',
      platforms: [],
      formatKey: feldGroesse.value,
      width: f.w,
      height: f.h,
      hintergrund: fw.seitenfarbe,
      farbwelt: fw.nr,
      version: 1,
      herkunft: 'eigen',
      layers: [],
      standardText: '',
      hashtags: [],
    };
    if (rumpf.querySelector('input[value="geruest"]').checked) {
      for (const id of gr().teile.map((x) => x.replace('{stil}', gr().stile[feldStil.value]))) {
        const x = d.elemente.find((e) => e.id === id);
        if (x) vorlage.layers.push(...druckbausteinEbenen(vorlage, x, fw.nr));
      }
    }
    return pruefe(await pw.vorlagen.speichern(vorlage, 'Neu angelegt'));
  }
}

/**
 * Eigener Flyer mit zwei Seiten: leeres Format der Lieferung oder Kopie eines fertigen Druckstücks (beide Seiten).
 * Die Seiten gehören über gruppe/karussell zusammen wie die mitgelieferten Druckstücke. Liefert Seite 1.
 */
async function flyerAnlegen(b, name, bereich, formatKey, kopieVon) {
  const tief = (x) => JSON.parse(JSON.stringify(x));
  let seiten;
  let anlass;
  if (kopieVon) {
    const erste = zustand.vorlagen.find((v) => v.id === kopieVon);
    seiten = zustand.vorlagen.filter((v) => v.gruppe === erste.gruppe && v.karussell && !v.archiviert).sort((x, y) => x.karussell.seite - y.karussell.seite).map(tief);
    anlass = erste.anlass;
  } else {
    seiten = b.flyerformate[formatKey].map(tief);
    anlass = `${bereich} · Eigener Flyer`;
  }
  const gruppe = 'eigen-' + neueId('');
  const ids = seiten.map(() => 'vl' + neueId(''));
  let erste = null;
  for (const [i, s] of seiten.entries()) {
    const vorlage = Object.assign(s, {
      id: ids[i], name: `${name} · Seite ${i + 1}`, anlass, gruppe, herkunft: 'eigen', version: 1,
      karussell: { satz: gruppe, seite: i + 1, seiten: seiten.length }, vorschau: '',
    });
    delete vorlage.ursprung;
    delete vorlage.versionen;
    const r = pruefe(await pw.vorlagen.speichern(vorlage, kopieVon ? 'Kopie eines Druckstücks' : 'Neu angelegt'));
    if (!r) return null;
    if (i === 0) erste = r;
  }
  return erste;
}
