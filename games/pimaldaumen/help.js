// Pi mal Daumen: die Anleitung (Seite im Spiel, auch über das Menü während des Spiels).
import { h } from '../../engine/ui/dom.js';
import { createScale, poleLabels } from './scale.js';
import { TUNE } from './tune.js';

function example(dims, pairs, state) {
  const sc = createScale({ dims });
  sc.update(state);
  return h('figure', { class: 'help-fig' }, poleLabels(dims, pairs, sc.el));
}

const step = (n, title, ...body) => h('li', { class: 'help-step' }, h('span', { class: 'help-num', text: String(n) }), h('div', {}, h('h3', { text: title }), ...body));
const p = (text) => h('p', { text });

export function helpContent() {
  const kh = [{ links: 'kalt', rechts: 'heiß' }];
  const z = TUNE.zones1;
  return h('div', { class: 'help' },
    h('section', { class: 'panel help-intro' },
      h('h2', { text: 'Worum geht es?' }),
      p('Zwischen zwei Gegensätzen liegt eine Skala, zum Beispiel von „kalt“ bis „heiß“. Eine Person weiß, wo auf der Skala das Ziel liegt, und sagt dazu einen einzigen Begriff. Alle anderen schätzen, wo dieser Begriff liegt: Pi mal Daumen.'),
      p('Das Spiel passiert am Tisch: Ihr redet, streitet und lacht. Das Handy hält nur die Geheimnisse, gibt den Takt vor und zählt die Punkte.')),

    h('section', { class: 'panel' },
      h('h2', { text: 'Was ihr braucht' }),
      h('ul', { class: 'help-list' },
        h('li', { text: '3 bis 19 Leute, jede Person mit eigenem Handy.' }),
        h('li', { text: 'Internet auf allen Handys.' }),
        h('li', { text: 'Optional einen Fernseher oder ein Tablet als große Anzeige für alle.' }))),

    h('section', { class: 'panel' },
      h('h2', { text: 'So startet ihr' }),
      h('ol', { class: 'help-steps' },
        step(1, 'Raum erstellen', p('Eine Person (Gastgeber) tippt auf „Raum erstellen“. Ihr Handy rechnet das Spiel, sie spielt aber ganz normal mit.')),
        step(2, 'Beitreten', p('Alle anderen scannen den QR-Code mit der Handy-Kamera oder geben den 5-stelligen Raumcode ein, dann ihren Namen.')),
        step(3, 'Losspielen', p('Der Gastgeber wählt die Spielform und tippt auf „Spiel starten“. Die Reihenfolge in der Lobby ist die Reihenfolge, in der ihr Hinweise gebt.')))),

    h('section', { class: 'panel' },
      h('h2', { text: 'Ein Zug in vier Schritten' }),
      h('ol', { class: 'help-steps' },
        step(1, 'Der Hinweis',
          p('Wer dran ist, sieht auf dem eigenen Handy das Ziel, hier ziemlich weit Richtung „heiß“. Die grünen Streifen zeigen, wie genau man treffen muss.'),
          example(1, kh, { target: 82, zones: true, zoneLabels: true }),
          p('Jetzt sagt diese Person laut EINEN Begriff, der für sie genau dort liegt, zum Beispiel „Sauna“. Dann tippt sie auf „Hinweis gesagt“.')),
        step(2, 'Der Geheimtipp',
          p('Alle anderen tippen auf ihrem Handy dorthin, wo sie „Sauna“ vermuten, und dann auf „Fest“. Niemand sieht die Tipps der anderen, und niemand verrät etwas.'),
          example(1, kh, { mine: 74, mineColor: '#2e86de' })),
        step(3, 'Punktwolke und Diskussion',
          p('Sobald alle fest sind, sehen alle, wo die anderen getippt haben. Jetzt wird geredet: „Sauna ist doch viel heißer!“ – „Nicht bei ihm, er hat immer kalte Füße.“'),
          example(1, kh, { cloud: [{ name: 'Anna', color: '#e4572e', v: 74 }, { name: 'Ben', color: '#2e86de', v: 90 }, { name: 'Cleo', color: '#17a589', v: 58 }], shared: 77 }),
          p('Gemeinsam: Eine Person (der Sprecher, wechselt jeden Zug) schiebt den Regler „Wir“ dorthin, worauf ihr euch einigt, und tippt auf „Festlegen“. Wer den Hinweis gegeben hat, schweigt jetzt.'),
          p('Jeder gegen jeden: Jede Person darf ihren Tipp einmal verschieben oder standhaft bleiben.')),
        step(4, 'Die Auflösung',
          p('Das Ziel erscheint. Je näher, desto mehr Punkte. Dann ist die nächste Person mit dem Hinweis dran.'),
          example(1, kh, { target: 82, zones: true, zoneLabels: true, shared: 77, cloud: [{ name: 'Anna', color: '#e4572e', v: 74 }, { name: 'Ben', color: '#2e86de', v: 90 }, { name: 'Cleo', color: '#17a589', v: 58 }] }),
          h('table', { class: 'help-table' },
            h('thead', {}, h('tr', {}, h('th', { text: 'Abstand zum Ziel' }), h('th', { text: 'Punkte' }))),
            h('tbody', {}, z.map(([d, pts], i) => h('tr', {}, h('td', { text: i === 0 ? `bis ${d}` : `bis ${d}` }), h('td', { text: String(pts) }))), h('tr', {}, h('td', { text: 'weiter weg' }), h('td', { text: '0' })))),
          h('p', { class: 'hint', text: 'Die Skala geht von 0 bis 100. Zahlen sieht man im Spiel nicht, die grünen Streifen zeigen die Zonen.' })))),

    h('section', { class: 'panel' },
      h('h2', { text: 'Regeln für den Hinweis' }),
      h('ul', { class: 'help-list' },
        h('li', { text: 'Ein Begriff: ein Wort, ein Name oder ein kurzer Ausdruck („Sauna“, „Omas Kaffee“, „Sushi vom Discounter“).' }),
        h('li', { text: 'Keine Zahlen und keine Prozente.' }),
        h('li', { text: 'Keine Wörter von der Skala und keine Teile davon, also bei kalt ↔ heiß nicht „lauwarm“ oder „ziemlich heiß“.' }),
        h('li', { text: 'Nach dem Hinweis schweigt die Person, auch keine Grimassen.' })),
      p('Hält sich jemand nicht daran, tippt die Person mit dem Hinweis oder der Gastgeber auf „Zug ungültig“. Dann gibt es keine Punkte, das Ziel wird trotzdem gezeigt.'),
      p('Passt das Paar gar nicht zum Ziel? Vor dem Hinweis kann man einmal pro Zug „Anderes Paar“ wählen.')),

    h('section', { class: 'panel' },
      h('h2', { text: 'Spielformen' }),
      h('h3', { text: 'Gemeinsam (Standard)' }),
      p('Ihr spielt zusammen gegen die Skala. Es zählt nur der gemeinsame Tipp. Euer Rekord ist der Schnitt an Punkten pro Zug, so könnt ihr Runden mit verschieden vielen Leuten vergleichen. Am Ende gibt es Auszeichnungen: Gedankenleser (Geheimtipps am nächsten dran), Bester Hinweisgeber und Einzelgänger.'),
      h('h3', { text: 'Jeder gegen jeden' }),
      p(`Jede Person bekommt die Punkte ihres eigenen Tipps. Wer nach der Punktwolke NICHT nachjustiert und trotzdem mindestens ${TUNE.standhaftAt} Punkte holt, bekommt +1 („standhaft“). Die Person mit dem Hinweis bekommt den Schnitt der anderen, aufgerundet: Ein guter Hinweis lohnt sich also.`)),

    h('section', { class: 'panel' },
      h('h2', { text: 'Linie, Feld und Gemischt' }),
      p('Linie: eine Skala, wie oben.'),
      p('Feld: zwei Skalen über Kreuz. Das Ziel ist ein Punkt, und der Hinweis muss beide Richtungen treffen. Bei „billig ↔ teuer“ und „ungesund ↔ gesund“ könnte „Sushi vom Discounter“ passen. Schwerer, aber oft sehr lustig.'),
      example(2, [{ links: 'billig', rechts: 'teuer' }, { links: 'ungesund', rechts: 'gesund' }], { target: [22, 64], zones: true, mine: [30, 55], mineColor: '#2e86de' }),
      p('Gemischt: Jeder dritte Zug ist ein Feld.')),

    h('section', { class: 'panel' },
      h('h2', { text: 'Tipps für gute Hinweise' }),
      h('ul', { class: 'help-list' },
        h('li', { text: 'Nimm Dinge, die alle am Tisch kennen. Gemeinsame Erlebnisse sind Gold wert.' }),
        h('li', { text: 'Die Mitte ist am schwersten. Bei 50 % zwischen kalt und heiß vielleicht: „Badewasser von gestern“.' }),
        h('li', { text: 'Es geht um DEIN Gefühl. Ob Pizza „gesund“ ist, darf jede Person anders sehen. Genau darüber diskutiert ihr dann.' }))),

    h('section', { class: 'panel' },
      h('h2', { text: 'Gut zu wissen' }),
      h('ul', { class: 'help-list' },
        h('li', { text: 'Bildschirm anlassen: Ein gesperrtes Handy verliert die Verbindung und kommt beim Entsperren zurück.' }),
        h('li', { text: 'Wer rausfliegt oder neu lädt, öffnet den Link wieder und tippt auf den eigenen Namen.' }),
        h('li', { text: 'Wer später kommt, kann mitten im Spiel beitreten, rät sofort mit und gibt ab der nächsten Runde Hinweise.' }),
        h('li', { text: 'Das Handy des Gastgebers muss das Spiel offen lassen. Lädt es neu, geht es an derselben Stelle weiter.' }),
        h('li', { text: 'Die Uhren geben nur den Takt vor. Beim Hinweis und bei der Diskussion läuft sie nur ab, niemand wird unterbrochen. Nur der Geheimtipp und das Nachjustieren enden von selbst.' }))),
  );
}
