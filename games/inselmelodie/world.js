// Die Inselkette als Daten (DOM-frei): Inseln, Inseltiere, Aufgaben, Stücke, Sätze des Begleiters.
// Platzhalter in Texten: {B} = Name des Begleiters (die Spielerin wählt ihn, im Code gibt es keinen festen Namen).
import { parseMelody, parseNote, accOf } from './music.js';
import { REPERTOIRE, RHYTHM } from './repertoire.js';

/** Inseltiere: Merkhilfe, Tonname = Anfangsbuchstabe. `where` = Lage im Notensystem, `key` = Taste auf dem Klavier. */
export const ANIMALS = {
  C4: {
    name: 'Chamäleon', img: 'tier-c-chamaeleon',
    where: 'Das C hängt unter den fünf Linien. Es hat eine eigene kleine Hilfslinie mitten durch den Bauch.',
    key: 'Das Mittel-C ist die weiße Taste links neben den zwei schwarzen Tasten in der Mitte des Klaviers.',
  },
  D4: {
    name: 'Delfin', img: 'tier-d-delfin',
    where: 'Das D hängt direkt unter der untersten Linie, wie ein Delfin unter der Wasseroberfläche.',
    key: 'Das D liegt zwischen den zwei schwarzen Tasten.',
  },
  E4: {
    name: 'Eule', img: 'tier-e-eule',
    where: 'Das E sitzt auf der untersten Linie. Die Linie geht mitten durch die Note.',
    key: 'Das E liegt rechts neben den zwei schwarzen Tasten.',
  },
  F4: {
    name: 'Flamingo', img: 'tier-f-flamingo',
    where: 'Das F steht im ersten Zwischenraum, zwischen der untersten und der zweiten Linie.',
    key: 'Das F liegt links neben den drei schwarzen Tasten.',
  },
  G4: {
    name: 'Gecko', img: 'tier-g-gecko',
    where: 'Das G klebt auf der zweiten Linie von unten. Um diese Linie dreht sich auch der Notenschlüssel.',
    key: 'Das G liegt zwischen der ersten und der zweiten der drei schwarzen Tasten.',
  },
  A4: {
    name: 'Affe', img: 'tier-a-affe',
    where: 'Das A hängt im zweiten Zwischenraum.',
    key: 'Das A liegt zwischen der zweiten und der dritten der drei schwarzen Tasten.',
  },
  H4: {
    name: 'Hummer', img: 'tier-h-hummer',
    where: 'Das H liegt auf der mittleren Linie.',
    key: 'Das H liegt rechts neben den drei schwarzen Tasten.',
  },
  C5: {
    name: 'Clownfisch', img: 'tier-c2-clownfisch',
    where: 'Das hohe C schwimmt im dritten Zwischenraum. Es ist auch ein C, nur acht Töne höher.',
    key: 'Das hohe C ist das nächste C rechts vom Mittel-C: wieder links neben zwei schwarzen Tasten.',
  },
  // Linke Hand im Bassschlüssel: dieselben Tiere (gleicher Tonname = gleiches Tier), eigene Lage. bass: nicht doppelt ins Album.
  C3: {
    name: 'Chamäleon', img: 'tier-c-chamaeleon', bass: true,
    where: 'Im Bassschlüssel wohnt das tiefe C im zweiten Zwischenraum von unten.',
    key: 'Das tiefe C ist das nächste C links vom Mittel-C, wieder links neben zwei schwarzen Tasten. Dein kleiner Finger (5) liegt darauf.',
  },
  D3: {
    name: 'Delfin', img: 'tier-d-delfin', bass: true,
    where: 'Das tiefe D liegt genau auf der mittleren Linie.',
    key: 'Das D liegt zwischen den zwei schwarzen Tasten. Hier spielt der Ringfinger (4).',
  },
  E3: {
    name: 'Eule', img: 'tier-e-eule', bass: true,
    where: 'Das tiefe E sitzt im dritten Zwischenraum, direkt über der mittleren Linie.',
    key: 'Das E liegt rechts neben den zwei schwarzen Tasten. Hier spielt der Mittelfinger (3).',
  },
  F3: {
    name: 'Flamingo', img: 'tier-f-flamingo', bass: true,
    where: 'Das tiefe F steht auf der Linie zwischen den zwei Punkten des Bassschlüssels. Darum heißt er auch F-Schlüssel.',
    key: 'Das F liegt links neben den drei schwarzen Tasten. Hier spielt der Zeigefinger (2).',
  },
  G3: {
    name: 'Gecko', img: 'tier-g-gecko', bass: true,
    where: 'Das tiefe G hängt im obersten Zwischenraum.',
    key: 'Das G liegt zwischen der ersten und zweiten der drei schwarzen Tasten. Hier spielt der Daumen (1).',
  },
  // obere Lage: dieselben Tiere wie unten (gleicher Buchstabe = gleiches Tier), nur eine Etage höher
  D5: {
    name: 'Delfin', img: 'tier-d-delfin', high: true,
    where: 'Das hohe D sitzt auf der vierten Linie von unten.',
    key: 'Das hohe D liegt zwischen den zwei schwarzen Tasten gleich rechts vom hohen C. Dein Zeigefinger (2) spielt es.',
  },
  E5: {
    name: 'Eule', img: 'tier-e-eule', high: true,
    where: 'Das hohe E wohnt im obersten Zwischenraum.',
    key: 'Das hohe E liegt rechts neben den zwei schwarzen Tasten über dem hohen C. Hier spielt der Mittelfinger (3).',
  },
  F5: {
    name: 'Flamingo', img: 'tier-f-flamingo', high: true,
    where: 'Das hohe F liegt auf der obersten Linie.',
    key: 'Das hohe F liegt links neben den drei schwarzen Tasten. Der Ringfinger (4) spielt es.',
  },
  G5: {
    name: 'Gecko', img: 'tier-g-gecko', high: true,
    where: 'Das hohe G klettert über die oberste Linie und sitzt oben drauf.',
    key: 'Das hohe G liegt zwischen der ersten und zweiten der drei schwarzen Tasten. Dein kleiner Finger (5) spielt es.',
  },
  // die ersten schwarzen Tasten
  B4: {
    name: 'Biene', img: 'tier-b-biene',
    where: 'Das B steht auf der Mittellinie wie das H, mit einem ♭ davor: eine Taste tiefer.',
    key: 'Das B ist die rechte der drei schwarzen Tasten, gleich links neben dem H. Dein Ringfinger (4) spielt es.',
  },
  Fis4: {
    name: 'Fisch', img: 'tier-fis-fisch',
    where: 'Das Fis steht im ersten Zwischenraum wie das F, mit einem ♯ davor: eine Taste höher.',
    key: 'Das Fis ist die linke der drei schwarzen Tasten, gleich rechts neben dem F. Dein Mittelfinger (3) spielt es.',
  },
};

const song = (id, title, melody, extra = {}) => ({ id, kind: 'song', title, notes: parseMelody(melody), ...extra });
const learnTitle = (note) => {
  const n = note.replace(/\d$/, '');
  if (note === 'C5') return 'Neue Note: hohes C';
  if (note === 'C3') return 'Linke Hand: tiefes C';
  if (note.endsWith('3')) return 'Linke Hand: ' + n;
  if (note.endsWith('5')) return 'Hohe Note: ' + n;
  if (accOf(note)) return 'Schwarze Taste: ' + n;
  return 'Neue Note: ' + n;
};
const learn = (note) => ({ id: 'learn-' + note, kind: 'learn', note: parseNote(note), noteKey: note, acc: accOf(note), title: learnTitle(note) });
const game = (id, notes, title = 'Notenspiel') => ({ id, kind: 'game', title, pool: notes.map(parseNote), count: 16 });
/** Nachspielen nach Gehör: `rounds` Motive mit `len` Tönen aus `notes`. */
const echo = (id, title, notes, len, rounds = 6) => ({ id, kind: 'echo', title, pool: notes.map(parseNote), len, rounds });

export const ISLANDS = [
  {
    id: 'i0', name: 'Palmeninsel', img: 'insel-palme', x: 13, y: 60,
    intro: 'Hier fängt alles an. Wir suchen zusammen das Mittel-C.',
    range: [60, 72],
    tasks: [
      {
        id: 'tour', kind: 'tour', title: 'Das Klavier kennenlernen',
        cards: [
          { title: 'Weiße und schwarze Tasten', text: 'Schau dir die schwarzen Tasten an: Sie kommen immer abwechselnd zu zweit und zu dritt. Daran erkennst du jede weiße Taste.', art: 'groups' },
          { title: 'Das Mittel-C', text: 'Such die zwei schwarzen Tasten in der Mitte des Klaviers. Die weiße Taste direkt links daneben ist das Mittel-C. Von hier aus geht unsere Reise los.', art: 'middlec' },
          { title: 'Deine Finger haben Nummern', text: 'Daumen 1, Zeigefinger 2, Mittelfinger 3, Ringfinger 4, kleiner Finger 5. Über den Noten steht klein, welcher Finger dran ist.', art: 'hand' },
          { title: 'So sitzt du gut', text: 'Setz dich so weit weg, dass deine Arme locker sind. Die Finger sind leicht gebogen, als hieltest du einen kleinen Ball.', art: 'ball' },
        ],
      },
      learn('C4'),
      song('erster-ton', 'Lang und kurz', 'C4 C4 C4:2 | C4:4 | C4:2 C4 C4 | C4:4', { own: true }),
    ],
  },
  {
    id: 'i1', name: 'Wasserfallinsel', img: 'insel-wasserfall', x: 33, y: 33,
    intro: 'Auf dieser Insel wohnen der Delfin und die Eule. Mit dem C hast du dann schon drei Töne.',
    range: [60, 72],
    tasks: [
      learn('D4'),
      learn('E4'),
      game('game-cde', ['C4', 'D4', 'E4']),
      song('wellenreiten', 'Wellenreiten', 'C4 D4 E4 D4 | C4 D4 E4:2 | E4 D4 C4 D4 | C4:4', { own: true }),
      song('moewenruf', 'Möwenruf', 'E4 E4 D4 D4 | C4 C4 D4:2 | E4 D4 E4 D4 | C4:4', { own: true }),
      song('ebbe-flut', 'Ebbe und Flut', 'C4:2 D4:2 | E4:2 D4:2 | C4 D4 E4 E4 | D4 D4 C4:2', { own: true }),
    ],
  },
  {
    id: 'i2', name: 'Vulkaninsel', img: 'insel-vulkan', x: 53, y: 63,
    intro: 'Hier ist es warm. Flamingo und Gecko warten schon. Danach kannst du fünf Töne, eine ganze Hand voll.',
    range: [60, 72],
    tasks: [
      learn('F4'),
      learn('G4'),
      game('game-cg', ['C4', 'D4', 'E4', 'F4', 'G4']),
      song('haenschen', 'Hänschen klein', 'G4 E4 E4:2 | F4 D4 D4:2 | C4 D4 E4 F4 | G4 G4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4', { trad: 'Volkslied' }),
      song('ode', 'Ode an die Freude', 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4 D4 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4 C4 C4:2', { trad: 'Ludwig van Beethoven' }),
      song('jingle', 'Jingle Bells', 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4 D4 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4 | E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4 D4 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4 | G4 G4 F4 D4 | C4:4', { trad: 'James Lord Pierpont' }),
    ],
  },
  {
    id: 'i3', name: 'Leuchtturminsel', img: 'insel-leuchtturm', x: 73, y: 30,
    intro: 'Vom Leuchtturm sieht man weit. Affe, Hummer und Clownfisch bringen dir die hohen Töne bei.',
    range: [60, 72],
    tasks: [
      learn('A4'),
      learn('H4'),
      learn('C5'),
      game('game-ca', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'H4', 'C5']),
      song('entchen', 'Alle meine Entchen', 'C4 D4 E4 F4 | G4:2 G4:2 | A4 A4 A4 A4 | G4:4 | A4 A4 A4 A4 | G4:4 | F4 F4 F4 F4 | E4:2 E4:2 | D4 D4 D4 D4 | C4:4', { trad: 'Volkslied' }),
      song('weihnachtsmann', 'Morgen kommt der Weihnachtsmann', 'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2', { trad: 'Volkslied' }),
      song('wiegenlied', 'Wiegenlied', 'E4 E4 G4:2 | E4 E4 G4:2 | E4 G4 C5 H4 | A4:2 A4 G4 | D4 E4 F4 D4 | D4 E4 F4:2 | D4 F4 H4 A4 | G4 H4 C5:2', { trad: 'Johannes Brahms' }),
    ],
  },
  {
    id: 'i4', name: 'Höhleninsel', img: 'insel-hoehle', x: 0, y: 0,
    intro: 'In der Höhle klingt alles tiefer. Hier spielt deine linke Hand, im Bassschlüssel.',
    range: [48, 60],
    tasks: [
      {
        id: 'tour-bass', kind: 'tour', title: 'Die linke Hand',
        cards: [
          { title: 'Der Bassschlüssel', text: 'Tiefe Töne stehen in einer eigenen Notenzeile mit dem Bassschlüssel. Seine zwei Punkte umarmen eine Linie: das ist das F.', art: 'bass' },
          { title: 'Die linke Hand hat auch Nummern', text: 'Auch links ist der Daumen die 1 und der kleine Finger die 5. Weil die Hand gespiegelt ist, liegt der kleine Finger jetzt ganz links.', art: 'lefthand' },
          { title: 'Das tiefe C', text: 'Geh vom Mittel-C sieben weiße Tasten nach links. Da wohnt das tiefe C, wieder links neben zwei schwarzen Tasten. Darauf liegt dein kleiner Finger.', art: 'lowc' },
        ],
      },
      learn('C3'),
      learn('D3'),
      learn('E3'),
      game('game-bass-ce', ['C3', 'D3', 'E3'], 'Tiefsee-Spiel'),
      song('tropfen', 'Tropfen', 'C3 D3 E3 E3 | D3 C3 D3:2 | E3 E3 D3 D3 | C3:4', { own: true }),
      learn('F3'),
      learn('G3'),
      game('game-bass-cg', ['C3', 'D3', 'E3', 'F3', 'G3'], 'Höhlenfische'),
      song('hoehlenecho', 'Höhlenecho', 'C3 E3 G3:2 | G3 F3 E3:2 | D3 E3 F3 D3 | C3:4', { own: true }),
      song('haenschen-links', 'Hänschen klein (links)', 'G3 E3 E3:2 | F3 D3 D3:2 | C3 D3 E3 F3 | G3 G3 G3:2 | G3 E3 E3:2 | F3 D3 D3:2 | C3 E3 G3 G3 | C3:4', { trad: 'Volkslied' }),
      song('ode-links', 'Ode an die Freude (links)', 'E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | E3 D3 D3:2 | E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | D3 C3 C3:2', { trad: 'Ludwig van Beethoven' }),
    ],
  },
  {
    id: 'i5', name: 'Brückeninsel', img: 'insel-bruecke', x: 0, y: 0,
    intro: 'Über die Brücke reichen sich beide Hände die Melodie weiter. Oben spielt rechts, unten spielt links.',
    range: [48, 67],
    tasks: [
      {
        id: 'tour-grand', kind: 'tour', title: 'Zwei Zeilen, zwei Hände',
        cards: [
          { title: 'Zwei Zeilen zusammen', text: 'Beim Klavier stehen beide Notenzeilen übereinander. Oben der Violinschlüssel für die rechte Hand, unten der Bassschlüssel für die linke.', art: 'grand' },
          { title: 'Das Mittel-C wohnt dazwischen', text: 'Zwischen den beiden Zeilen hat das Mittel-C seine eigene kleine Hilfslinie. Es gehört zur rechten Hand: Dein rechter Daumen spielt es.', art: 'midc' },
          { title: 'Beide Hände liegen bereit', text: 'Die rechte Hand liegt mit dem Daumen auf dem Mittel-C, die linke mit dem kleinen Finger auf dem tiefen C. So erreichst du alle Töne, ohne zu rutschen.', art: 'hands' },
        ],
      },
      game('game-grand', ['C3', 'D3', 'E3', 'F3', 'G3', 'C4', 'D4', 'E4', 'F4', 'G4'], 'Oben oder unten?'),
      song('schaukel', 'Wellenschaukel', 'C4:2 C3:2 | E4:2 E3:2 | G4:2 G3:2 | C4:4', { own: true }),
      song('frage-antwort', 'Frage und Antwort', 'C4 D4 E4 F4 | G4:4 | G3 F3 E3 D3 | C3:4 | E4 F4 G4:2 | E3 D3 C3:2', { own: true }),
      song('haenschen-echo', 'Hänschen klein mit Echo', 'G4 E4 E4:2 | G3 E3 E3:2 | F4 D4 D4:2 | F3 D3 D3:2 | C4 E4 G4 G4 | C3 E3 G3 G3 | C4:4', { trad: 'Volkslied' }),
      song('ode-zwei', 'Ode an die Freude (zwei Hände)', 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4 D4 D4:2 | E3 E3 F3 G3 | G3 F3 E3 D3 | C3 C3 D3 E3 | D3 C3 C3:2', { trad: 'Ludwig van Beethoven' }),
    ],
  },
  {
    id: 'i6', name: 'Wolkeninsel', img: 'insel-wolken', x: 0, y: 0, pos: 'C5',
    intro: 'So hoch oben waren wir noch nie! Deine rechte Hand wandert eine Etage nach oben, zu den hohen Tönen.',
    range: [60, 79],
    tasks: [
      {
        id: 'tour-hoch', kind: 'tour', title: 'Die Hand wandert',
        cards: [
          { title: 'Eine Etage höher', text: 'Bisher lag dein Daumen auf dem Mittel-C. Jetzt rutscht die ganze Hand nach rechts: Der Daumen liegt auf dem hohen C, die anderen Finger auf D, E, F und G darüber.', art: 'shift' },
          { title: 'Hoch oben in der Notenzeile', text: 'Die neuen Noten stehen oben in der Notenzeile. Sie heißen wie die unteren: C, D, E, F, G. Darum helfen dir dieselben Tiere.', art: 'highstaff' },
        ],
      },
      learn('D5'),
      learn('E5'),
      game('game-hoch-ce', ['C5', 'D5', 'E5'], 'Wolkenspiel'),
      song('wolkenleiter', 'Wolkenleiter', 'C5 D5 E5:2 | E5 D5 C5:2 | C5 E5 D5 C5 | D5 E5 C5:2', { own: true }),
      learn('F5'),
      learn('G5'),
      game('game-hoch', ['C5', 'D5', 'E5', 'F5', 'G5'], 'Hoch über den Wolken'),
      song('gipfel', 'Bis zum Gipfel', 'C5 D5 E5 F5 | G5:4 | G5 F5 E5 D5 | C5:4 | E5 G5 E5 G5 | F5 D5 C5:2', { own: true }),
      game('game-etagen', ['C4', 'E4', 'G4', 'C5', 'E5', 'G5'], 'Unten oder oben?'),
      song('echo-oben', 'Echo vom Berg', 'C4 E4 G4:2 | C5 E5 G5:2 | G4 E4 C4:2 | G5 E5 C5:2', { own: true }),
      song('haenschen-hoch', 'Hänschen klein (oben)', 'G5 E5 E5:2 | F5 D5 D5:2 | C5 D5 E5 F5 | G5 G5 G5:2 | G5 E5 E5:2 | F5 D5 D5:2 | C5 E5 G5 G5 | C5:4', { trad: 'Volkslied' }),
      // Rhythmus vereinfacht (punktierte Achtel + Sechzehntel als zwei Viertel): nur im Wartemodus, nicht im Takt
      song('geburtstag', 'Zum Geburtstag', 'G4 G4 A4:2 G4:2 C5:2 H4:4 | G4 G4 A4:2 G4:2 D5:2 C5:4 | G4 G4 G5:2 E5:2 C5:2 H4:2 A4:2 | F5 F5 E5:2 C5:2 D5:2 C5:4', { trad: 'Mildred und Patty Hill', noTempo: true }),
    ],
  },
  {
    id: 'i7', name: 'Blumeninsel', img: 'insel-blumen', x: 0, y: 0, pos: 'F4',
    intro: 'Auf der Blumeninsel summt es überall. Die Biene zeigt dir deine erste schwarze Taste: das B.',
    range: [60, 76],
    tasks: [
      {
        id: 'tour-b', kind: 'tour', title: 'Die erste schwarze Taste',
        cards: [
          { title: 'Das B', text: 'Das B ist eine schwarze Taste: die rechte von den drei schwarzen Tasten, gleich links neben dem H.', art: 'bkey' },
          { title: 'Das ♭ macht tiefer', text: 'In den Noten steht das B auf der Linie vom H. Das kleine ♭ davor heißt „erniedrigt“: eine Taste nach links, also ein bisschen tiefer.', art: 'bstaff' },
          { title: 'Neue Handlage', text: 'Leg den Daumen auf das F. Dann liegen F, G, A, B und C unter deinen fünf Fingern. Der Ringfinger (4) spielt die schwarze Taste.', art: 'fpos' },
        ],
      },
      learn('B4'),
      game('game-b', ['F4', 'G4', 'A4', 'B4', 'C5'], 'Bienenspiel'),
      song('bienentanz', 'Bienentanz', 'F4 G4 A4 B4 | C5:4 | C5 B4 A4 G4 | F4:4 | A4 B4 C5 B4 | A4 G4 F4:2', { own: true }),
      game('game-b-h', ['G4', 'A4', 'B4', 'H4', 'C5'], 'B oder H?'),
      song('b-oder-h', 'Summen und Brummen', 'C5 H4 A4:2 | C5 B4 A4:2 | A4 H4 C5 H4 | A4 B4 A4:2', { own: true }),
      song('entchen-f', 'Alle meine Entchen (in F)', 'F4 G4 A4 B4 | C5:2 C5:2 | D5 D5 D5 D5 | C5:4 | D5 D5 D5 D5 | C5:4 | B4 B4 B4 B4 | A4:2 A4:2 | G4 G4 G4 G4 | F4:4', { trad: 'Volkslied' }),
      song('haenschen-f', 'Hänschen klein (in F)', 'C5 A4 A4:2 | B4 G4 G4:2 | F4 G4 A4 B4 | C5 C5 C5:2 | C5 A4 A4:2 | B4 G4 G4:2 | F4 A4 C5 C5 | F4:4', { trad: 'Volkslied' }),
      song('ode-f', 'Ode an die Freude (in F)', 'A4 A4 B4 C5 | C5 B4 A4 G4 | F4 F4 G4 A4 | A4 G4 G4:2 | A4 A4 B4 C5 | C5 B4 A4 G4 | F4 F4 G4 A4 | G4 F4 F4:2', { trad: 'Ludwig van Beethoven' }),
    ],
  },
  {
    id: 'i8', name: 'Korallenriff', img: 'insel-riff', x: 0, y: 0, pos: 'D4',
    intro: 'Im Korallenriff wohnt der Fisch. Er bringt dir die zweite schwarze Taste bei: das Fis.',
    range: [60, 72],
    tasks: [
      {
        id: 'tour-fis', kind: 'tour', title: 'Das Kreuz',
        cards: [
          { title: 'Das Fis', text: 'Das Fis ist die linke von den drei schwarzen Tasten, gleich rechts neben dem F.', art: 'fiskey' },
          { title: 'Das ♯ macht höher', text: 'In den Noten steht das Fis im Zwischenraum vom F. Das Kreuz ♯ davor heißt „erhöht“: eine Taste nach rechts, also ein bisschen höher.', art: 'fisstaff' },
          { title: 'Neue Handlage', text: 'Leg den Daumen auf das D. Dann liegen D, E, Fis, G und A unter deinen Fingern. Der Mittelfinger (3) spielt die schwarze Taste.', art: 'dpos' },
        ],
      },
      learn('Fis4'),
      game('game-fis', ['D4', 'E4', 'Fis4', 'G4', 'A4'], 'Fischschwarm'),
      song('fischreigen', 'Fischreigen', 'D4 E4 Fis4 G4 | A4:4 | A4 G4 Fis4 E4 | D4:4 | Fis4 A4 Fis4 D4 | E4 Fis4 D4:2', { own: true }),
      game('game-f-fis', ['D4', 'E4', 'F4', 'Fis4', 'G4', 'A4'], 'F oder Fis?'),
      song('froh-traurig', 'Fröhlich und traurig', 'D4 Fis4 A4:2 | D4 F4 A4:2 | E4 Fis4 G4:2 | E4 F4 G4:2 | A4 Fis4 E4 Fis4 | D4:4', { own: true }),
      song('haenschen-d', 'Hänschen klein (in D)', 'A4 Fis4 Fis4:2 | G4 E4 E4:2 | D4 E4 Fis4 G4 | A4 A4 A4:2 | A4 Fis4 Fis4:2 | G4 E4 E4:2 | D4 Fis4 A4 A4 | D4:4', { trad: 'Volkslied' }),
      song('ode-d', 'Ode an die Freude (in D)', 'Fis4 Fis4 G4 A4 | A4 G4 Fis4 E4 | D4 D4 E4 Fis4 | Fis4 E4 E4:2 | Fis4 Fis4 G4 A4 | A4 G4 Fis4 E4 | D4 D4 E4 Fis4 | E4 D4 D4:2', { trad: 'Ludwig van Beethoven' }),
    ],
  },  {
    id: 'i9', name: 'Sternenbucht', img: 'insel-sterne', x: 0, y: 0,
    intro: 'In der Sternenbucht kletterst du die ganze Tonleiter hinauf: acht Töne mit nur fünf Fingern. Der Daumen kennt einen Trick.',
    range: [55, 72],
    tasks: [
      {
        id: 'tour-leiter', kind: 'tour', title: 'Der Daumen-Trick',
        cards: [
          { title: 'Acht Töne, fünf Finger', text: 'Von C bis zum hohen C sind es acht Töne. Damit die Finger reichen, schlüpft nach dem E der Daumen unter den anderen Fingern durch und spielt das F.', art: 'scaleup' },
          { title: 'Und wieder zurück', text: 'Abwärts geht es andersherum: Nach dem F klettert der Mittelfinger über den Daumen hinweg und spielt das E. Die kleinen Zahlen über den Noten zeigen dir die Finger.', art: 'scaledown' },
        ],
      },
      song('leiter-auf', 'Die Leiter hinauf', 'C4^1 D4^2 E4^3 F4^1 | G4^2 A4^3 H4^4 C5:4^5', { own: true }),
      song('leiter-ab', 'Die Leiter hinab', 'C5^5 H4^4 A4^3 G4^2 | F4^1 E4^3 D4^2 C4:4^1', { own: true }),
      song('leiter-ganz', 'Auf und ab', 'C4^1 D4^2 E4^3 F4^1 | G4^2 A4^3 H4^4 C5^5 | H4^4 A4^3 G4^2 F4^1 | E4^3 D4^2 C4:2^1', { own: true }),
      song('saints', 'When the Saints', 'C4 E4 F4 G4:4 | C4 E4 F4 G4:4 | C4 E4 F4 G4:2 E4:2 | C4:2 E4:2 D4:4 | E4 E4 D4 C4:3 | C4 E4 G4:2 G4 F4:4 | E4 F4 G4:2 E4:2 | C4:2 D4:2 C4:4', { trad: 'Spiritual aus den USA', noTempo: true }),
      song('jakob', 'Bruder Jakob', 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 | G4 A4 G4 F4 E4 C4 | G4 A4 G4 F4 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2', { trad: 'Volkslied aus Frankreich', noTempo: true }),
      song('ode-ganz', 'Ode an die Freude (ganz)', 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4 D4 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4 C4 C4:2 | D4 D4 E4 C4 | D4 E4 F4 E4 C4 | D4 E4 F4 E4 D4 | C4 D4 G3:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4 C4 C4:2', { trad: 'Ludwig van Beethoven', noTempo: true }),
    ],
  },
  {
    id: 'i10', name: 'Echoinsel', img: 'insel-echo', x: 0, y: 0,
    intro: 'Auf der Echoinsel gibt es keine Noten zu lesen. Ich spiele dir etwas vor, und du spielst es nach. Hör genau hin!',
    range: [60, 72],
    tasks: [
      {
        id: 'tour-echo', kind: 'tour', title: 'Mit den Ohren spielen',
        cards: [
          { title: 'Hör zu, spiel nach', text: 'Ich spiele dir ein paar Töne vor. Danach bist du dran und spielst sie nach. Die Noten bleiben versteckt und erscheinen erst, wenn du den richtigen Ton gefunden hast.', art: 'ear' },
          { title: 'Höher oder tiefer?', text: 'Den ersten Ton verrate ich dir immer. Für die anderen frag dich: Klingt der nächste Ton höher oder tiefer? Höher liegt rechts, tiefer liegt links. Du kannst dir alles so oft anhören, wie du willst.', art: 'ear' },
        ],
      },
      echo('echo-cde', 'Echo mit drei Tönen', ['C4', 'D4', 'E4'], 3),
      echo('echo-cg', 'Echo mit fünf Tönen', ['C4', 'D4', 'E4', 'F4', 'G4'], 3),
      song('ruf-antwort', 'Ruf und Antwort', 'C4 E4 G4:2 | G4 E4 C4:2 | D4 F4 A4:2 | A4 F4 D4:2 | E4 G4 C5:2 | C5 G4 E4 C4 | D4:4 | C4:4', { own: true }),
      echo('echo-vier', 'Lange Echos', ['C4', 'D4', 'E4', 'F4', 'G4'], 4),
      echo('echo-weit', 'Weites Echo', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'H4', 'C5'], 4),
    ],
  },
  {
    id: 'i11', name: 'Sprungfelsen', img: 'insel-sprung', x: 0, y: 0,
    intro: 'Auf den Sprungfelsen hüpfen die Noten. Du lernst, Schritte und Sprünge auf einen Blick zu erkennen.',
    range: [60, 79],
    tasks: [
      {
        id: 'tour-sprung', kind: 'tour', title: 'Schritt und Sprung',
        cards: [
          { title: 'Ein Schritt', text: 'Geht die Note von einer Linie in den nächsten Zwischenraum, ist das ein Schritt: die Nachbartaste. Bei einem Sprung von Linie zu Linie wird eine Taste übersprungen.', art: 'steps' },
          { title: 'Große Sprünge', text: 'Je weiter zwei Noten im Bild auseinander stehen, desto weiter springt deine Hand. Vom C zum G sind es vier Tasten, vom C zum hohen C sogar acht.', art: 'leaps' },
        ],
      },
      game('game-spruenge', ['C4', 'E4', 'G4', 'C5', 'E5', 'G5'], 'Sprungspiel'),
      song('froschhuepfer', 'Froschhüpfer', 'C4 E4 D4 F4 | E4 G4 F4 A4 | G4 H4 A4 C5 | C5:4 | C5 A4 H4 G4 | A4 F4 G4 E4 | F4 D4 E4 C4 | C4:4', { own: true }),
      song('quintenhuepfer', 'Quintenhüpfer', 'C4 G4 C4 G4 | D4 A4 D4 A4 | E4 H4 E4 H4 | C4:2 G4:2 | C5:4', { own: true }),
      game('game-weit', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'H4', 'C5', 'D5', 'E5', 'F5', 'G5'], 'Großes Notenspiel'),
      song('oktavrakete', 'Oktavrakete', 'C4 C5 C4 C5 | D4 D5 E4 E5 | F4 F5 G4 G5 | C5:4', { own: true }),
      song('sternschnuppe', 'Sternschnuppe', 'G5 E5 C5 G4 | E4 C4:2 C4 | E4 G4 C5 E5 | G5:4 | F5 D5 H4 G4 | F4 D4 C4:2', { own: true }),
    ],
  },
  // ---- Rhythmusmeer: ab hier zählt die Zeit. Jedes Stück erst Noten (Wartemodus), dann „Im Takt langsam“ (Pflicht) ----
  {
    id: 'i12', name: 'Stille Lagune', img: 'insel-lagune', x: 0, y: 0, tempoGate: true,
    intro: 'In der Stillen Lagune lernst du, dass auch Stille zur Musik gehört. Hier spielst du jedes Stück auch im Takt.',
    range: [55, 79],
    tasks: [
      {
        id: 'tour-pause', kind: 'tour', title: 'Pausen',
        cards: [
          { title: 'Die Pause', text: 'Eine Pause ist ein Zeichen für Stille. Du spielst nichts, aber du zählst weiter. Die Viertelpause sieht aus wie ein kleiner Blitz und dauert so lange wie eine Viertelnote.', art: 'rests' },
          { title: 'Weiterzählen!', text: 'Auch in der Stille läuft der Takt weiter: 1, 2, 3, 4. Im Takt-Modus leuchtet die Pause, und du wartest, bis die nächste Note dran ist. Die halbe Pause liegt wie ein Hut auf der Mittellinie.', art: 'rests2' },
        ],
      },
      song('atem', 'Atem holen', 'C4 D4 E4 P | E4 D4 C4 P | C4 E4 G4 P | G4:2 C4 P', { own: true }),
      song('lauschen', 'Klopfen und lauschen', 'G4 P G4 P | G4 G4 G4 P | E4 P E4 P | C4:2 P:2', { own: true }),
      song('halbe-stille', 'Halbe Stille', 'C4 D4 E4:2 | P:2 E4 D4 | C4:2 P:2 | G4 F4 E4 D4 | C4:2 P:2', { own: true }),
      song('echo-pause', 'Ruf in die Lagune', 'C4 E4 G4 P | P:2 G4 P | A4 G4 E4 P | P:2 C4 P | D4 E4 F4 G4 | C4:2 P:2', { own: true }),
    ],
  },
  {
    id: 'i13', name: 'Kolibriinsel', img: 'insel-kolibri', x: 0, y: 0, tempoGate: true,
    intro: 'Auf der Kolibriinsel geht es flink zu: Achtelnoten sind doppelt so schnell wie Viertel.',
    range: [55, 79],
    tasks: [
      {
        id: 'tour-achtel', kind: 'tour', title: 'Achtelnoten',
        cards: [
          { title: 'Schnelle Noten', text: 'Eine Achtelnote hat ein Fähnchen am Hals. Zwei Achtel dauern so lange wie eine Viertel. Zähl dazu: 1 und 2 und 3 und 4 und.', art: 'eighths' },
          { title: 'Lang und schnell gemischt', text: 'Viertel und Achtel wechseln sich ab. Lass dich vom Licht im Takt-Modus führen: Bei Achteln springt es doppelt so schnell weiter.', art: 'eighths2' },
        ],
      },
      song('kolibri', 'Kolibriflügel', 'C4:0.5 C4:0.5 D4 E4:0.5 E4:0.5 F4 | G4:0.5 G4:0.5 G4 G4:2 | G4:0.5 F4:0.5 E4 D4:0.5 E4:0.5 C4 | C4:4', { own: true }),
      song('trippel', 'Trippelschritte', 'C4 D4:0.5 D4:0.5 E4 F4:0.5 F4:0.5 | G4:2 G4:2 | A4:0.5 G4:0.5 F4:0.5 E4:0.5 D4:0.5 E4:0.5 F4:0.5 D4:0.5 | C4:4', { own: true }),
      song('lang-schnell', 'Lang und schnell', 'E4:2 D4:0.5 C4:0.5 D4 | E4 E4 E4:2 | D4:0.5 D4:0.5 D4 E4:0.5 G4:0.5 G4 | E4:0.5 D4:0.5 C4 C4:2', { own: true }),
    ],
  },
  {
    id: 'i14', name: 'Walzerinsel', img: 'insel-walzer', x: 0, y: 0, tempoGate: true,
    intro: 'Auf der Walzerinsel dreht sich alles im Dreiertakt: eins, zwei, drei. Und manche Lieder fangen schon vor der Eins an.',
    range: [55, 79],
    tasks: [
      {
        id: 'tour-walzer', kind: 'tour', title: 'Dreiertakt und Auftakt',
        cards: [
          { title: 'Eins, zwei, drei', text: 'Im Walzer hat jeder Takt nur drei Schläge. Zähl: eins, zwei, drei – eins, zwei, drei. Die Eins ist ein bisschen betonter. Die punktierte Halbe füllt einen ganzen Dreiertakt.', art: 'waltz' },
          { title: 'Der Auftakt', text: 'Manche Lieder beginnen vor der Eins, mit einem kurzen Anlauf. Das ist der Auftakt: Die ersten Noten stehen vor dem ersten Taktstrich.', art: 'pickup' },
        ],
      },
      song('wiegewalzer', 'Wiegewalzer', 'C4 E4 G4 | G4:2 E4 | F4 A4 F4 | E4:3 | D4 F4 D4 | C4 E4 G4 | G4 F4 D4 | C4:3', { own: true }),
      song('karussell', 'Karussell', 'C4:2 E4 | G4:2 E4 | F4:2 D4 | E4:3 | E4:2 G4 | C5:2 G4 | F4 E4 D4 | C4:3', { own: true }),
      song('anlauf', 'Anlauf', 'G4 | C5:2 G4 | A4:2 G4 | F4:2 E4 | D4:3 | G4:2 G4 | A4:2 H4 | C5:2', { own: true }),
    ],
  },
  {
    id: 'i15', name: 'Trommelinsel', img: 'insel-trommel', x: 0, y: 0, tempoGate: true,
    intro: 'Auf der Trommelinsel hüpft der Rhythmus: Der Punkt hinter einer Note macht sie länger, die nächste wird dafür kurz.',
    range: [55, 79],
    tasks: [
      {
        id: 'tour-punkt', kind: 'tour', title: 'Der Punkt',
        cards: [
          { title: 'Punktierte Viertel', text: 'Ein Punkt hinter der Note verlängert sie um die Hälfte. Eine punktierte Viertel dauert eineinhalb Schläge, danach kommt meist eine schnelle Achtel: lang – kurz, wie ein hüpfender Ball.', art: 'dotted' },
          { title: 'Zählen mit dem Punkt', text: 'Zähl: 1 – und – 2 und. Die punktierte Viertel hält über das erste „und“, die Achtel kommt auf dem zweiten „und“ direkt vor der 2.', art: 'dotted' },
        ],
      },
      song('ball', 'Hüpfender Ball', 'C4:1.5 D4:0.5 E4:1.5 F4:0.5 | G4:2 G4:2 | A4:1.5 G4:0.5 F4:1.5 E4:0.5 | D4:2 C4:2', { own: true }),
      song('galopp', 'Galopp', 'G4:1.5 G4:0.5 E4 E4 | F4:1.5 F4:0.5 D4:2 | C4:1.5 D4:0.5 E4 F4 | G4:1.5 E4:0.5 C4:2', { own: true }),
      song('marsch', 'Trommelmarsch', 'C4 C4:1.5 D4:0.5 E4 | E4:1.5 F4:0.5 G4:2 | G4:1.5 F4:0.5 E4:1.5 D4:0.5 | C4:4', { own: true }),
    ],
  },
  // ---- Beide Hände GLEICHZEITIG. 'E4+C3:4' = rechts E, links zugleich ein langes C. Nie Paare im Abstand einer Oktave oder
  // Duodezime (C3+C4, C3+G4 …): die kann das Mikrofon nicht unterscheiden (duo.js `related`, Test). Darum steht unter C4 und
  // G4 oft das E3. Noch nicht im Takt-Modus (`noTempo`). ----
  {
    id: 'i16', name: 'Zwillingsinsel', img: 'insel-zwilling', x: 0, y: 0,
    intro: 'Auf der Zwillingsinsel machen die Otter alles zusammen. Hier spielen deine beiden Hände zum ersten Mal gleichzeitig!',
    range: [48, 72],
    tasks: [
      {
        id: 'tour-zusammen', kind: 'tour', title: 'Beide Hände zusammen',
        cards: [
          { title: 'Zwei Noten übereinander', text: 'Stehen zwei Noten genau übereinander, spielst du sie gleichzeitig: oben die rechte Hand, unten die linke. Drück beide Tasten im selben Moment.', art: 'together' },
          { title: 'Links klingt es lange', text: 'Die linke Hand bekommt lange Noten. Lass die Taste einfach unten, während die rechte Hand weiterspielt. So begleitest du dich selbst.', art: 'longbass' },
          { title: 'Erst hinlegen, dann drücken', text: 'Such beide Tasten in Ruhe und leg die Finger schon darauf. Erst wenn beide Finger liegen, drückst du sie zusammen. Ich warte so lange.', art: 'hands' },
        ],
      },
      song('otterpaar', 'Zwei Otter', 'E4:2+C3:2 E4:2+C3:2 | D4:2+G3:2 D4:2+G3:2 | E4:4+C3:4 | D4:2+G3:2 F4:2+G3:2 | E4:4+C3:4', { own: true, noTempo: true }),
      song('wellenwiege', 'Wellenwiege', 'E4+C3:4 D4 E4:2 | F4+D3:4 E4 F4:2 | E4+C3:4 F4 G4:2 | F4+G3:4 E4 D4:2 | E4:4+C3:4', { own: true, noTempo: true }),
      song('haenschen-beide', 'Hänschen klein (beide Hände)', 'G4+E3:4 E4 E4:2 | F4+G3:4 D4 D4:2 | C4+E3:4 D4 E4 F4 | G4+E3:4 G4 G4:2 | G4+E3:4 E4 E4:2 | F4+G3:4 D4 D4:2 | C4+E3:4 E4 G4 G4 | C4:4+E3:4', { trad: 'Volkslied', noTempo: true }),
      song('entchen-beide', 'Alle meine Entchen (beide Hände)', 'C4+E3:4 D4 E4 F4 | G4:2+E3:4 G4:2 | A4+F3:4 A4 A4 A4 | G4:4+E3:4 | A4+F3:4 A4 A4 A4 | G4:4+E3:4 | F4+G3:4 F4 F4 F4 | E4:2+C3:4 E4:2 | D4+G3:4 D4 D4 D4 | C4:4+E3:4', { trad: 'Volkslied', noTempo: true }),
      song('ode-beide', 'Ode an die Freude (beide Hände)', 'E4+C3:4 E4 F4 G4 | G4+E3:4 F4 E4 D4 | C4+E3:4 C4 D4 E4 | E4+C3:2 D4 D4:2+G3:2 | E4+C3:4 E4 F4 G4 | G4+E3:4 F4 E4 D4 | C4+E3:4 C4 D4 E4 | D4+G3:2 C4 C4:2+E3:2', { trad: 'Ludwig van Beethoven', noTempo: true }),
      song('ottertanz', 'Ottertanz', 'E4+C3:2 G4 E4+G3:2 C4 | F4+D3:2 A4 F4+G3:2 D4 | E4+C3:2 F4 G4+E3:2 E4 | D4:2+G3:2 F4:2+G3:2 | E4+C3:2 G4 E4+G3:2 C4 | F4+D3:2 A4 F4+G3:2 D4 | E4+C3:2 D4 C4:2+E3:2', { own: true, noTempo: true }),
    ],
  },
];

// Buchten: Zusatzlieder je Insel (aus repertoire.js), keine Pflicht für das Weiterkommen
for (const isl of ISLANDS) {
  isl.bucht = REPERTOIRE.filter((r) => r.island === isl.id).map((r) => song(r.id, r.title, r.melody, { trad: r.trad, noTempo: r.noTempo, bucht: true, source: r.source }));
  // Rhythmusmeer: bekannte Lieder im echten Rhythmus, die ersten (kürzesten) als Aufgaben, der Rest in die Bucht
  const rh = RHYTHM.filter((r) => r.island === isl.id).map((r) => song(r.id, r.title, r.melody, { trad: r.trad, source: r.source, rhythm: true }));
  isl.tasks.push(...rh.slice(0, 4));
  isl.bucht.push(...rh.slice(4).map((t) => ({ ...t, bucht: true })));
}
export const BUCHT = ISLANDS.flatMap((i) => i.bucht);

export const islandById = (id) => ISLANDS.find((i) => i.id === id);
export function findTask(id) {
  for (const isl of ISLANDS) for (const t of isl.tasks) if (t.id === id) return { island: isl, task: t };
  for (const isl of ISLANDS) for (const t of isl.bucht) if (t.id === id) return { island: isl, task: t };
  return null;
}

/**
 * Weihnachtsheft (Liederbuch): Lieder, die schon irgendwo auf den Inseln oder in den Buchten stehen, hier ohne Freischaltung.
 * `leicht` nach Schwierigkeit (wenige, tiefe Noten zuerst), `rhythmus` = dieselben Lieder im echten Rhythmus.
 */
export const WEIHNACHTSHEFT = {
  leicht: ['jingle', 'weihnachtsmann', 'r-schneeflockchen-weissrockchen', 'r-alle-jahre-wieder', 'r-o-du-frohliche', 'r-leise-rieselt-der-schnee', 'r-morgen-kinder-wird-s-was-geben', 'r-o-tannenbaum', 'r-ihr-kinderlein-kommet'],
  rhythmus: ['rh-schneeflockchen-weissrockchen', 'rh-alle-jahre-wieder', 'rh-o-du-frohliche', 'rh-ihr-kinderlein-kommet'],
};
/** Von Mitte November bis Dreikönig steht das Heft im Liederbuch ganz oben, sonst unten. */
export const heftSaison = (d = new Date()) => { const k = (d.getMonth() + 1) * 100 + d.getDate(); return k >= 1115 || k <= 106; };

/** Sätze des Begleiters. Kurz, du, ein Gedanke pro Satz. */
export const SAY = {
  hello: 'Hallo! Ich bin dein Papagei und segle mit dir über die Inseln. Wie soll ich heißen?',
  named: 'Super, ab jetzt heiße ich {B}. Komm, wir fahren zur ersten Insel!',
  renamed: 'Gefällt mir! Ab jetzt heiße ich {B}.',
  mapHint: 'Tipp eine Insel an, oder nimm einfach „Weiter üben“.',
  learnPlay: 'Spiel jetzt das {N} auf dem Klavier.',
  learnDone: 'Genau das war es! Das {N} kennst du jetzt.',
  songStart: 'Spiel die Noten von links nach rechts. Ich warte immer, bis der richtige Ton kommt.',
  duoStart: 'Stehen zwei Noten übereinander, drück beide Tasten zusammen. Ich warte auf dich.',
  duoPart: 'Das {H} habe ich gehört! Jetzt das {N} gleichzeitig dazu.',
  duoNone: 'Das habe ich nicht gut gehört. Spiel etwas kräftiger.',
  wrong: 'Fast! Schau, wo dein Ton war, und such das {N}.',
  stars3: 'Wow, ohne einen einzigen Fehlgriff!',
  stars2: 'Richtig gut gespielt!',
  stars1: 'Geschafft! Nochmal spielen bringt mehr Sterne.',
  gameStart: 'Die Noten schwimmen heran! Spiel jede, sobald du sie erkennst. Diesmal ohne Namen.',
  islandDone: 'Diese Insel hast du geschafft! Die nächste wartet schon.',
  soon: 'Hier kommen wir später hin. Erst lernen wir die Töne der anderen Inseln.',
  doneToday: 'Für heute hast du richtig viel geschafft. Du darfst aber gern weiterspielen.',
};
/** Abwechselnde Sätze (eine Variante je Anlass, reihum, damit es nicht leiert). {N} = gesuchte Note. */
export const LINES = {
  perfect: ['Wow, ohne einen einzigen Fehlgriff!', 'Fehlerfrei! Das klang richtig schön.', 'Alles getroffen. Ich bin baff!'],
  almost: ['Fast perfekt, nur ein kleiner Wackler!', 'Fast fehlerfrei, super!'],
  good: ['Richtig gut gespielt!', 'Das wird immer sicherer!', 'Schön! Mit etwas Übung holst du alle Sterne.'],
  ok: ['Geschafft! Nochmal spielen bringt mehr Sterne.', 'Du hast durchgehalten, das zählt! Probier es gleich nochmal.'],
  wrong: ['Fast! Schau, wo dein Ton war, und such das {N}.', 'Knapp daneben. Das {N} ist gesucht.', 'Hoppla! Wo wohnt das {N}?', 'Nicht ganz. Such das {N} auf der Tastatur.'],
  gameWrong: ['Knapp daneben! Schau genau: Linie oder Zwischenraum?', 'Nicht ganz. Die richtige Taste leuchtet jetzt.', 'Hoppla! Lies die Note noch einmal.'],
  welcome: ['Schön, dass du wieder da bist!', 'Da bist du ja! Wollen wir weiter?', 'Ahoi! Die Inseln haben auf dich gewartet.'],
};

/** Lob bei Serien (wechselt, damit es nicht leiert). */
export const PRAISE = ['Super!', 'Weiter so!', 'Klasse!', 'Du bist richtig drin!', 'Wow!', 'Spitze!', 'So schön!', 'Ganz sicher!'];

/** Sätze auf der Karte. */
export const MAP_SAY = {
  start: 'Unsere erste Insel! Tipp drauf, dann legen wir an.',
  sail: 'Leinen los! Auf zur {I}!',
  arrived: 'Land in Sicht! Die {I} gehört jetzt dir. Tipp auf „Weiter üben“!',
  locked: 'Da kommen wir noch hin. Erst schaffen wir die {I}.',
  lockedStars: 'Gleich! Hol zuerst auf der {I} bei jedem Stück {S} Sterne.',
  mastery: 'Fast bei der nächsten Insel! Auf der {I} fehlen noch Sterne. Spiel „{T}“ noch einmal.',
  here: 'Tipp auf die {I}, dann geht es weiter.',
  sailTip: 'Leinen los! Auf zur {I}! Tipp aufs Wasser, dann segeln wir schneller.',
  finale: 'Jetzt spielst du mit beiden Händen gleichzeitig! Bald kommen neue Inseln. Bis dahin kannst du überall Sterne sammeln.',
  allDone: 'Alle Inseln geschafft! Hol dir noch fehlende Sterne.',
};

export const NAME_IDEAS = ['Kiki', 'Coco', 'Pepe', 'Lori', 'Mango'];

export const say = (key, vars = {}) => SAY[key].replace(/\{(\w)\}/g, (_, k) => vars[k] ?? '');
