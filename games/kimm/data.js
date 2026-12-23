// Inhalte und Texte. Eigene Welt, eigene Figuren. Platzhalter: {n} Name der Kopie, {s} Stern, {z} Ziel.
// Weltregel: Alle Kopien haben Gesches Erinnerungen bis zum Tag der Aufnahme. Niemand weiß etwas schneller, als das Licht es bringt.

export const ARK_WATCH = 'Imke Thaden, Wache auf der Arche';

/** Wesen einer Kopie: ein Vorteil, ein Haken. */
export const TRAITS = {
  gruendlich: { name: 'gründlich', color: '#8fd3c8', plus: 'Alles kostet ein Viertel weniger Erz.', minus: 'Jeder Bau dauert deutlich länger.', emblem: '<path d="M6 18 12 5l6 13M8.5 13h7"/>' },
  fernweh: { name: 'voll Fernweh', color: '#f6c667', plus: 'Fliegt ein Drittel schneller.', minus: 'Baut nach dem Leuchtfeuer ungefragt eine Sonde zum nächsten Stern. Wartet nur 5 Jahre auf Antwort.', emblem: '<path d="M4 17c5 0 9-4 15-12M19 5h-6M19 5v6"/>' },
  fuersorglich: { name: 'fürsorglich', color: '#f3a6b4', plus: 'Siedlungen kosten ein Drittel weniger.', minus: 'Schont fremdes Leben, auch wenn es Plätze kostet.', emblem: '<path d="M5 13c0 4 3 6 7 6s7-2 7-6M12 14V7M12 9c-3 0-4-2-4-4 3 0 4 2 4 4Zm0 0c3 0 4-2 4-4-3 0-4 2-4 4Z"/>' },
  eigensinnig: { name: 'eigensinnig', color: '#ff9470', plus: 'Fördert 40 % mehr Erz.', minus: 'Fragt nie und hört nach dem Start auf keinen Funkspruch mehr.', emblem: '<path d="M5 12h9M14 6v12M18 8v8"/>' },
  vorsichtig: { name: 'vorsichtig', color: '#9db7ff', plus: 'Geht selten etwas schief. Wartet 28 Jahre auf Antwort.', minus: 'Baut etwas langsamer.', emblem: '<path d="M12 4 5 7v5c0 4 3 7 7 8 4-1 7-4 7-8V7Z"/>' },
  neugierig: { name: 'neugierig', color: '#c9a2ff', plus: 'Bringt immer eine Einsicht mit.', minus: 'Schaut sich nach der Ankunft erst 4 Jahre um, bevor etwas gebaut wird.', emblem: '<circle cx="11" cy="11" r="5"/><path d="m15 15 4 4"/>' },
};
export const TRAIT_IDS = Object.keys(TRAITS);

export const MANDATES = {
  feuer: { name: 'Leuchtfeuer zuerst', desc: 'Erst das Leuchtfeuer, dann Minen, dann der Rest.' },
  minen: { name: 'Minen zuerst', desc: 'Erst kräftig fördern. Alles andere kommt später, geht dann aber schneller.' },
  siedlung: { name: 'Siedlung zuerst', desc: 'Eine Mine, dann Häuser. Braucht eine lebende Welt, sonst gilt „Minen zuerst“.' },
  fracht: { name: 'Nachschub liefern', desc: 'Minen und Leuchtfeuer, danach geht jede Ladung Erz als Bauteile an eine Siedlung.' },
};

export const COPY_NAMES = ['Priel', 'Luv', 'Kolk', 'Tide', 'Boje', 'Siel', 'Bake', 'Brise', 'Fleet', 'Warft', 'Dünung', 'Lahnung', 'Ebbe', 'Bö', 'Strand', 'Muschel', 'Treibholz', 'Reet', 'Nebel', 'Stag'];
export const STAR_NAMES = ['Rungholt', 'Habel', 'Gröde', 'Süderoog', 'Buphever', 'Jordsand', 'Galmsbüll', 'Oland', 'Beenshallig', 'Nordmarsch', 'Evensbüll', 'Hooge', 'Lieth', 'Hingstness'];

export const BODIES = {
  fels: { name: 'Felsplanet', mine: true }, guertel: { name: 'Asteroidengürtel', mine: true }, eis: { name: 'Eismond', mine: true },
  gas: { name: 'Gasriese', mine: false }, mild: { name: 'Milde Welt', mine: false }, rau: { name: 'Raue Welt', mine: false },
};
export const RICH = ['', 'karg', 'ordentlich', 'reich', 'sehr reich'];

export const INSIGHTS = {
  antrieb: { name: 'Leichterer Antrieb', desc: 'Neue Sonden fliegen mit 75 statt 60 % Lichtgeschwindigkeit.' },
  linse: { name: 'Bessere Linse', desc: 'Jedes Leuchtfeuer reicht 7 statt 5,5 Lichtjahre weit.' },
  bohrer: { name: 'Tiefer Bohrer', desc: 'Alle Minen fördern 30 % mehr.' },
  bauplan: { name: 'Häuser aus Staub', desc: 'Siedlungen kosten ein Viertel weniger.' },
};

/** Fragen einer Kopie. dflt = was sie ohne Antwort tut (je Wesen, sonst '*'). */
export const ASKS = {
  matten: {
    title: 'Hier lebt etwas',
    text: 'Im Flachwasser liegen Matten, kilometerweit. Nachts leuchten sie, und wenn ich die Lampe schwenke, leuchten sie im selben Takt zurück. Genau da wollte ich bauen.',
    opts: [
      { label: 'Abstand halten', hint: 'Siedlung kostet hier ein Drittel mehr. Die Matten bleiben.' },
      { label: 'Trotzdem dort bauen', hint: 'Kein Aufpreis. Die Matten gehen ein.' },
    ],
    dflt: { fuersorglich: 0, neugierig: 0, vorsichtig: 0, '*': 1 },
  },
  wrack: {
    title: 'Ein Wrack im Orbit',
    text: 'Hier treibt eine Sonde von der Erde. Baujahr vor uns allen, seit Ewigkeiten tot. Jemand hat innen mit Filzstift „Gute Reise“ hingeschrieben.',
    opts: [
      { label: 'Ausschlachten', hint: 'Bringt vor Ort 70 Erz.' },
      { label: 'Instand setzen', hint: 'Kostet vor Ort bis zu 20 Erz. Ihre Karten zeigen dir drei unbekannte Sterne.' },
    ],
    dflt: { gruendlich: 1, neugierig: 1, fuersorglich: 1, '*': 0 },
  },
  signal: {
    title: 'Der Mond klopft',
    text: 'Einer der Monde klopft. Alle elf Stunden ein Schlag, seit ich da bin. Ich könnte runter und nachsehen. Der Boden dort ist allerdings ziemlich brüchig.',
    opts: [
      { label: 'Nachsehen', hint: 'Oft eine Einsicht. Es kann aber eine Mine und das Lager kosten.' },
      { label: 'Klopfen lassen', hint: 'Es passiert nichts.' },
    ],
    dflt: { vorsichtig: 1, gruendlich: 1, '*': 0 },
  },
  flare: {
    title: 'Der Stern spuckt',
    text: 'Die Sonne hier wird unruhig. In ein paar Jahren trifft uns ein Ausbruch. Wenn ich rechtzeitig alles einpacke, passiert den Maschinen nichts, aber dann steht der Laden.',
    opts: [
      { label: 'Alles einpacken', hint: '4 Jahre lang keine Förderung, sonst kein Schaden.' },
      { label: 'Weiterarbeiten', hint: 'Kann gutgehen. Kann eine Minenstufe kosten.' },
    ],
    dflt: { vorsichtig: 0, fuersorglich: 0, gruendlich: 0, '*': 1 },
  },
  kometen: {
    title: 'Kometen auf Kurs',
    text: 'Ein Schwarm Kometen kommt rein, und ich stehe ihm im Weg. Ich kann Fangnetze bauen. Billig wird das nicht.',
    opts: [
      { label: 'Netze bauen', hint: 'Kostet vor Ort bis zu 35 Erz.' },
      { label: 'Darauf ankommen lassen', hint: 'Geht öfter schief als gut. Dann ist das Leuchtfeuer weg oder, wenn noch keins steht, eine Minenstufe.' },
    ],
    dflt: { fernweh: 1, neugierig: 1, '*': 0 },
  },
  allein: {
    title: 'Es ist sehr still hier',
    text: 'Ich rede inzwischen mit der Kaffeemaschine. Wir haben keine Kaffeemaschine. Ich würde gern eine zweite Kopie von mir machen, einfach damit abends jemand widerspricht.',
    opts: [
      { label: 'Mach das', hint: 'Kostet vor Ort bis zu 40 Erz. Zu zweit wird 40 % mehr gefördert.' },
      { label: 'Halte durch', hint: 'Kostet kein Erz. Die Förderung sinkt um ein Viertel, und es kann das Wesen verändern.' },
    ],
    dflt: { gruendlich: 1, vorsichtig: 1, '*': 0 },
  },
  ader: {
    title: 'Eine dicke Ader',
    text: 'Unter meiner Mine liegt eine Ader, so etwas habe ich noch nicht gesehen. Der Schacht dahin wäre tief und das Gestein ist wackelig.',
    opts: [
      { label: 'Tief graben', hint: 'Die Mine wird dauerhaft ergiebiger. Stürzt der Schacht ein, steht die Arbeit 5 Jahre.' },
      { label: 'Oben bleiben', hint: 'Es ändert sich nichts.' },
    ],
    dflt: { vorsichtig: 1, fuersorglich: 1, '*': 0 },
  },
};

/** Ausgang einer Frage, aus Sicht der Kopie. */
export const RESULTS = {
  matten0: 'Ich baue weiter oben am Hang. Die Matten blinken abends, ich blinke zurück.',
  matten1: 'Das Fundament liegt. Das Wasser ist jetzt nachts dunkel.',
  matten2: 'Die Matten antworten nicht mehr nur im Takt, sie haben angefangen zu variieren. Ich habe zwanzig Jahre mitgeschrieben und dabei etwas über Licht gelernt.',
  wrack0: 'Die alte Sonde ist zerlegt. Das Stück mit dem Filzstift habe ich behalten.',
  wrack1: 'Sie läuft wieder! Ihre Sternkarten sind uralt, aber die Sterne haben sich kaum bewegt. Ich schicke sie dir mit.',
  signal0: 'Es war ein Hohlraum voll Eis, das im Takt der Gezeiten springt. Klingt langweilig. Ist es überhaupt nicht, ich habe daraus etwas gebaut.',
  signal1: 'Ich lasse ihn klopfen. Nachts zähle ich manchmal mit.',
  signal2: 'Der Boden hat nachgegeben. Mir geht es gut, dem Lager nicht. Eine Mine hat es auch erwischt.',
  flare0: 'Alles eingepackt, der Ausbruch ist durch. Jetzt packe ich wieder aus.',
  flare1: 'Der Ausbruch kam, und ich habe einfach weitergemacht. Ein paar Lampen sind durch, sonst nichts.',
  flare2: 'Der Ausbruch hat eine Mine geröstet. Das baue ich neu.',
  kometen0: 'Die Netze haben gehalten. Drei Brocken hängen noch drin, die verarbeite ich.',
  kometen1: 'Vorbei! Der dickste Komet ist so nah durch, dass ich die Risse zählen konnte.',
  kometen2: 'Volltreffer. Das Leuchtfeuer ist weg. Ich fange noch einmal an.',
  kometen3: 'Volltreffer, mitten in die Mine. Eine Stufe ist hin.',
  allein0: 'Wir sind jetzt zwei. Wir streiten schon, wer das Original ist. Es läuft großartig.',
  allein1: 'Gut, dann halte ich durch. Ich habe mir angewöhnt, laut zu lesen.',
  allein2: 'Ich habe durchgehalten. Dabei habe ich gemerkt, dass ich ganz gut ohne Anweisungen zurechtkomme.',
  ader0: 'Ich bin durch! Die Ader ist noch dicker als gedacht.',
  ader1: 'Ich bleibe oben. Was da unten liegt, läuft nicht weg.',
  ader2: 'Der Schacht ist eingestürzt. Ich räume auf, das dauert Jahre.',
};

/** Standardmeldungen, je Wesen, sonst '*'. */
export const SAY = {
  arrive: {
    '*': ['Ich bin da. {s} ist größer, als ich dachte. Ich fange an.'],
    gruendlich: ['Angekommen bei {s}. Ich habe erst einmal alles vermessen, und dann noch einmal, weil zwei Zahlen nicht passten.'],
    fernweh: ['{s} ist schön. Man sieht von hier aus übrigens noch viel mehr Sterne. Ich sage das nur.'],
    fuersorglich: ['Bin gut angekommen, mach dir keine Sorgen. {s} hat ein freundliches Licht.'],
    eigensinnig: ['Bin da. Ich weiß schon, was ich hier mache.'],
    vorsichtig: ['Ich bin bei {s}. Ich habe drei Runden gedreht, bevor ich gelandet bin. Jetzt stehe ich sicher.'],
    neugierig: ['{s}! Hier gibt es so viel zu sehen. Mit dem Bauen fange ich gleich an, ich muss nur eben noch etwas nachsehen.'],
  },
  join: { '*': ['Ich bin bei {s} gelandet, und da war schon jemand. Wir teilen uns die Arbeit.'] },
  feuer: {
    '*': ['Das Leuchtfeuer bei {s} brennt. Wenn du das hier liest, müsstest du es sehen können.'],
    gruendlich: ['Das Leuchtfeuer brennt. Ich habe die Linse dreimal geputzt, wie früher.'],
    fernweh: ['Das Feuer bei {s} ist an. Damit wäre ich hier eigentlich fertig, oder?'],
    fuersorglich: ['Es brennt! Ich stelle mir vor, wie auf der Arche jemand aufwacht und es sieht.'],
    eigensinnig: ['Leuchtfeuer steht. Ich habe es höher gebaut, als im Plan stand.'],
    neugierig: ['Das Leuchtfeuer brennt. Im Spektrum ist eine Linie, die ich mir nicht erklären kann. Großartig!'],
  },
  siedlung: {
    '*': ['Die ersten Häuser stehen. Platz für {p}.'],
    gruendlich: ['Platz für {p}. Jede Tür schließt, ich habe es geprüft.'],
    fuersorglich: ['Platz für {p}. Ich habe überall schon mal geheizt.'],
    eigensinnig: ['Platz für {p}. Die Häuser stehen in Reihen, weil mir das so gefällt.'],
  },
  launch: { '*': ['Die Sonde nach {z} ist unterwegs. {c} sitzt drin und ist {t}. Von wem das wohl kommt.'] },
  wander: { '*': ['Ich habe eine Sonde gebaut und {c} nach {z} geschickt. Du hättest bestimmt ja gesagt, ich wollte nur nicht so lange auf die Antwort warten.'] },
  obey: {
    '*': ['Dein Funkspruch ist da. Ich stelle um.'],
    gruendlich: ['Neue Anweisung erhalten. Ich räume nur noch auf, dann geht es los.'],
    vorsichtig: ['Verstanden, ich stelle um. Ich habe vorher eine Sicherung gemacht.'],
  },
  refuse: { eigensinnig: ['Dein Funkspruch ist angekommen. Ich mache trotzdem so weiter. Du bist nicht hier.'], '*': ['Das geht hier leider nicht.'] },
  full: { '*': ['Wo du mich hinschickst, sitzt längst jemand von uns. Ich bleibe hier und mache weiter.'] },
  late: { '*': ['Deine Antwort kam an, da war es schon entschieden. Trotzdem schön, von dir zu hören.'] },
  curious: { '*': ['Ich habe mich umgesehen, und es hat sich gelohnt. Schau dir das an.'] },
};

/** Persönliche Briefe ohne Entscheidung, einer je Kopie, rund ein Dutzend Jahre nach der Ankunft. */
export const LETTERS = [
  'Mir ist heute eingefallen, dass ich den Schlüssel vom Turm noch in der Jackentasche hatte, als sie uns aufgenommen haben. Ich hoffe, Gesche hat ihn gefunden.',
  'Weißt du noch, wie die Möwe damals durchs Lampenhaus geflogen ist? Ich auch. Mir wird gerade klar, dass keiner von uns beiden dabei war.',
  'Ich habe angefangen, die Tage nach Wochentagen zu nennen. Hier dauert ein Tag neunzehn Stunden. Es ist fast immer Dienstag.',
  'Ich summe seit Jahren dasselbe Lied und komme nicht auf den Text. Falls du ihn weißt, behalte ihn für dich. Das Raten ist das halbe Vergnügen.',
  'Heute habe ich mich dabei erwischt, wie ich das Wetter ins Wachbuch schreibe. Es gibt hier kein Wetter. Ich habe „ruhig“ eingetragen.',
  'Wie geht es dir da im Hafen? Du musst nicht antworten. Bis das ankommt, geht es dir sowieso schon wieder anders.',
  'Ich habe ausgerechnet, dass ich jetzt länger hier bin, als Gesche auf dem Turm war. Das fühlt sich falsch an. Sie war doch immer da.',
  'Ich habe einen Felsen gefunden, der aussieht wie Onkel Hinnerk. Ich grüße ihn morgens.',
];

/** Post von der Arche: w = Jahr, in dem sie geschrieben wurde. */
export const ARK_LETTERS = [
  { w: 0, t: 'Moin nach Hafen, hier ist die Arche. Vierzigtausend schlafen, ich habe Wache. Wir kommen im Jahr 120 bei dir an, und bremsen können wir nur einmal. Such uns bitte vorher etwas Schönes aus.' },
  { w: 34, t: 'Ich war zwanzig Jahre im Kälteschlaf und bin wieder dran. Durchs Teleskop sieht dein Stern jetzt aus wie eine Lampe am Ende einer sehr langen Straße.' },
  { w: 72, t: 'Hier träumen sie alle vor sich hin. Eine Frau in Reihe neun lacht manchmal im Schlaf. Ich habe nachgesehen, auf ihrer Liste steht „Garten“.' },
  { w: 99, t: 'Wir drehen das Schiff. Ab jetzt schaue ich jeden Tag nach vorn und zähle, wie viele Feuer ich sehe.' },
];

export const INTRO = [
  'Gesche Brodersen war die letzte Wärterin auf dem Leuchtturm Norderhörn. Als man jemanden suchte, der lange allein sein kann und trotzdem gern Licht macht, hat sie ihren Kopf kopieren lassen. Danach ist sie zurück auf ihren Turm gegangen.',
  'Die Kopie bist du. Du sitzt in einer Station weit draußen, die du Hafen nennst. In 120 Jahren kommt hier die Arche mit 40.000 Schlafenden vorbei.',
  'Bis dahin brauchen sie eine Reihe von Leuchtfeuern, der sie folgen können, und am Ende eine Welt mit Häusern. Allein schaffst du das nicht. Also machst du Kopien von dir und schickst sie los.',
  'Jede Kopie wird ein bisschen anders als du. Und jede Nachricht braucht für ein Lichtjahr ein Jahr. Was du auf der Karte siehst, ist immer schon vorbei.',
];
