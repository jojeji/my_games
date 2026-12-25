// Inhalte und Texte. Eigene Welt, eigene Figuren. Platzhalter: {n} Kopie, {s} Stern, {v} Vorgängerin.
// Weltregel: Alle Kopien haben Gesches Erinnerungen bis zum Tag der Aufnahme. Du bist jede von ihnen.

/** Wesen einer Kopie: eine Regel, die hilft, und eine, die stört. Gilt nur in ihrem System. */
export const TRAITS = {
  gruendlich: { name: 'gründlich', color: '#8fd3c8', plus: 'Kann alles bis Stufe 3 ausbauen.', minus: 'Jeder Bau dauert doppelt so lange.', emblem: '<path d="M6 18 12 5l6 13M8.5 13h7"/>' },
  fernweh: { name: 'voll Fernweh', color: '#f6c667', plus: 'Kopien, die von hier starten, kosten die Hälfte und fliegen schneller.', minus: 'Nimmt immer nur einen Bauauftrag an.', emblem: '<path d="M4 17c5 0 9-4 15-12M19 5h-6M19 5v6"/>' },
  fuersorglich: { name: 'fürsorglich', color: '#f3a6b4', plus: 'In jedes Haus passen 1.000 Leute mehr.', minus: 'Baut keine Minen.', emblem: '<path d="M5 13c0 4 3 6 7 6s7-2 7-6M12 14V7M12 9c-3 0-4-2-4-4 3 0 4 2 4 4Zm0 0c3 0 4-2 4-4-3 0-4 2-4 4Z"/>' },
  eigensinnig: { name: 'eigensinnig', color: '#ff9470', plus: 'Baut alles zum halben Preis.', minus: 'Nach je zwei Bauten sucht sie sich einen dritten selbst aus und nimmt sich das Erz dafür.', emblem: '<path d="M5 12h9M14 6v12M18 8v8"/>' },
  neugierig: { name: 'neugierig', color: '#c9a2ff', plus: 'Bringt 10 Ideen mit und sieht zwei Sprünge weit.', minus: 'Schaut sich nach der Landung erst drei Jahre um.', emblem: '<circle cx="11" cy="11" r="5"/><path d="m15 15 4 4"/>' },
};
export const TRAIT_IDS = Object.keys(TRAITS);

export const COPY_NAMES = ['Priel', 'Luv', 'Kolk', 'Tide', 'Boje', 'Siel', 'Bake', 'Brise', 'Fleet', 'Warft', 'Dünung', 'Lahnung', 'Ebbe', 'Bö', 'Strand', 'Muschel', 'Treibholz', 'Reet', 'Nebel', 'Stag'];
export const STAR_NAMES = ['Rungholt', 'Habel', 'Gröde', 'Süderoog', 'Buphever', 'Jordsand', 'Galmsbüll', 'Oland', 'Beenshallig', 'Nordmarsch', 'Evensbüll', 'Hooge', 'Lieth', 'Hingstness'];

export const BODIES = {
  fels: { name: 'Felsplanet', hint: 'Gutes Erz' }, guertel: { name: 'Asteroidengürtel', hint: 'Viel Erz, Platz für eine Werft' }, eis: { name: 'Eismond', hint: 'Wasser für Gewächshäuser' },
  gas: { name: 'Gasriese', hint: 'Gas zum Heizen' }, mild: { name: 'Milde Welt', hint: 'Hier kann man ohne Helm draußen stehen' }, rau: { name: 'Raue Welt', hint: 'Bewohnbar, aber kalt: Häuser brauchen Gas' },
};
export const BUILD = {
  mine: { name: 'Mine', what: 'Fördert Erz' }, werft: { name: 'Werft', what: 'Baut Frachter, die Nahrung und Gas zwischen den Sternen fahren' },
  pumpe: { name: 'Eispumpe', what: 'Macht Gewächshäuser in diesem System möglich' }, gewaechs: { name: 'Gewächshaus', what: 'Nahrung auf nacktem Fels' },
  feld: { name: 'Felder', what: 'Nahrung unter freiem Himmel' }, gas: { name: 'Gasfänger', what: 'Gas zum Heizen' }, haus: { name: 'Häuser', what: 'Platz für Leute von den Schiffen' },
};
export const WHY = { care: 'Diese Kopie baut keine Minen.', water: 'Braucht zuerst eine Eispumpe in diesem System.', queue: 'Hier ist schon genug vorgemerkt.' };

export const TECH = {
  bohrer: { name: 'Tiefer Bohrer', desc: 'Minen auf Felsplaneten bringen die Hälfte mehr Erz.' },
  schmelz: { name: 'Schmelzwasser', desc: 'Eine Eispumpe versorgt auch die Gewächshäuser der Nachbarsysteme.' },
  antrieb: { name: 'Leichter Antrieb', desc: 'Neue Kopien fliegen ein gutes Drittel schneller.' },
  linse: { name: 'Bessere Linse', desc: 'Sprünge reichen 7 statt 5,5 Lichtjahre weit. Das spart Frachtern Umwege.' },
  container: { name: 'Falttüren', desc: 'Jede Werft stellt 3 Frachter mehr.' },
  terrassen: { name: 'Terrassen', desc: 'Felder auf milden Welten bringen die Hälfte mehr Nahrung.' },
  kopf: { name: 'Leichtes Gepäck', desc: 'Neue Kopien kosten ein Drittel weniger.' },
  bau: { name: 'Bausatz', desc: 'Alles ist doppelt so schnell gebaut.' },
  waende: { name: 'Dicke Wände', desc: 'Raue Welten brauchen nur noch halb so viel Gas.' },
};

/** Eine Frage je Kopie, dazu einmal die der Kinder. Jede Wahl bleibt für immer. */
export const ASKS = {
  matten: {
    title: 'Hier lebt etwas',
    text: 'Im Flachwasser liegen Matten, kilometerweit. Nachts leuchten sie, und wenn ich die Lampe schwenke, leuchten sie im selben Takt zurück. Genau da wollte ich bauen.',
    opts: [{ label: 'Abstand halten', hint: 'Die Matten bringen hier für immer 1,5 Ideen im Jahr.', then: 'Ich baue weiter oben am Hang. Die Matten blinken abends, ich blinke zurück.' }, { label: 'Trotzdem dort bauen', hint: 'In jedes Haus auf dieser Welt passen 1.000 Leute mehr.', then: 'Das Fundament liegt. Das Wasser ist jetzt nachts dunkel.' }],
  },
  wrack: {
    title: 'Ein Wrack im Orbit',
    text: 'Hier treibt eine Sonde von der Erde. Baujahr vor uns allen, seit Ewigkeiten tot. Jemand hat innen mit Filzstift „Gute Reise“ hingeschrieben.',
    opts: [{ label: 'Ausschlachten', hint: 'Sofort 80 Erz.', then: 'Die alte Sonde ist zerlegt. Das Stück mit dem Filzstift habe ich behalten.' }, { label: 'Instand setzen', hint: 'Kostet 40 Erz. Bringt für immer 5 Frachter.', then: 'Sie läuft wieder! Und sie zieht mehr weg als alles, was ich selbst gebaut habe.' }],
  },
  allein: {
    title: 'Es ist sehr still hier',
    text: 'Ich rede inzwischen mit der Kaffeemaschine. Wir haben keine Kaffeemaschine. Ich würde gern eine zweite Kopie von mir machen, einfach damit abends jemand widerspricht.',
    opts: [{ label: 'Mach das', hint: 'Kostet 40 Erz. Zu zweit baut ihr hier an zwei Plätzen zugleich.', then: 'Wir sind jetzt zwei. Wir streiten schon, wer das Original ist. Es läuft großartig.' }, { label: 'Halte durch', hint: 'Kostet nichts. Aber es verändert das Wesen: Danach ist diese Kopie eigensinnig.', then: 'Ich habe durchgehalten. Dabei habe ich gemerkt, dass ich ganz gut ohne Anweisungen zurechtkomme.' }],
  },
  ader: {
    title: 'Eine dicke Ader',
    text: 'Unter meiner Mine liegt eine Ader, so etwas habe ich noch nicht gesehen. Ich könnte sie leer räumen oder mit ihr haushalten.',
    opts: [{ label: 'Leer räumen', hint: 'Minen in diesem System bringen 25 Jahre lang das Doppelte. Danach stürzt eine davon ein.', then: 'Ich bin durch. Das glitzert hier wie Weihnachten.' }, { label: 'Haushalten', hint: 'Für immer 3 Erz im Jahr mehr.', then: 'Immer nur einen Eimer am Tag. Was da unten liegt, läuft nicht weg.' }],
  },
  flare: {
    title: 'Der Stern spuckt',
    text: 'Die Sonne hier wird unruhig. Wenn ich alles einpacke, passiert den Maschinen nichts, aber dann steht der Laden für Jahre.',
    opts: [{ label: 'Alles einpacken', hint: '8 Jahre lang liefert dieses System weder Erz noch Nahrung noch Gas.', then: 'Alles eingepackt. Ich sitze im Keller und sortiere Schrauben.' }, { label: 'Weiterarbeiten', hint: 'Das am weitesten ausgebaute Gebäude verliert eine Stufe. Wohnhäuser sind sicher.', then: 'Eine Anlage hat es geröstet. Der Rest läuft, als wäre nichts gewesen.' }],
  },
  kometen: {
    title: 'Ein Komet auf Kurs',
    text: 'Ein dicker Komet kommt rein, und ich stehe ihm im Weg. Ich kann Fangnetze bauen. Billig wird das nicht. Andererseits ist er voller Erz.',
    opts: [{ label: 'Netze bauen', hint: 'Kostet 50 Erz. Es geht nichts kaputt.', then: 'Die Netze haben gehalten. Ich habe gewinkt, als er vorbeiflog.' }, { label: 'Einschlagen lassen', hint: 'Zerstört dein bestes Gebäude hier (keine Wohnhäuser). Die Trümmer werden ein neuer Asteroidengürtel zum Bebauen.', then: 'Volltreffer. Jetzt habe ich Trümmer von hier bis zum Horizont, und alle sind aus Erz.' }],
  },
  hoehle: {
    title: 'Unter dem Eis',
    text: 'Unter mir ist eine Höhle. Warm, trocken und so groß, dass mein Echo erst nach dem Frühstück zurückkommt.',
    opts: [{ label: 'Dort wohnen', hint: 'In jedes Haus auf dieser Welt passen 2.000 Leute mehr.', then: 'Die ersten Straßenlaternen hängen. Sie hängen wirklich, von der Decke.' }, { label: 'Als Frachthafen nutzen', hint: 'Bringt für immer 4 Frachter.', then: 'Vier Frachter passen nebeneinander rein. Ich habe Parkplätze aufgemalt.' }],
  },
  garten: {
    title: 'Ein Garten',
    text: 'Ich habe Tomaten gezogen. Eigentlich nur zum Angucken, ich kann ja nichts essen. Jetzt sind es vierhundert.',
    opts: [{ label: 'Weiter gärtnern', hint: 'Für immer 2 Nahrung im Jahr.', then: 'Vierhundert waren erst der Anfang. Es riecht hier wie bei Oma Tomma.' }, { label: 'Lieber graben', hint: 'Für immer 4 Erz im Jahr.', then: 'Die Tomaten sind im Kompost. Die Schaufel passt ganz gut in meine Greifer.' }],
  },
  turm: {
    title: 'Mein eigener Turm',
    text: 'Ich habe einen Turm gebaut, einen richtigen, mit Treppe. Niemand muss ihn hochlaufen. Oben ist noch Platz für ein Gerät.',
    opts: [{ label: 'Ein Fernrohr', hint: 'Zeigt sofort alle Sterne der Karte und bringt 12 Ideen.', then: 'Ich habe die halbe Nacht geschaut. Dann die andere halbe.' }, { label: 'Eine große Lampe', hint: 'Lotst Schiffe besser: für immer 3 Frachter.', then: 'Sie brennt. Drei Frachter haben sich schon hierher verirrt und wollen bleiben.' }],
  },
  kinder: {
    title: 'Die Kinder fragen',
    text: 'Die ersten, die hier geboren sind, sind jetzt groß. Sie haben noch nie eine Kuh gesehen und wollen wissen, was sie werden können.',
    opts: [{ label: 'Frachter fliegen', hint: 'Bringt für immer 6 Frachter.', then: 'Sie fliegen viel zu schnell und winken dabei. Ich habe aufgehört zu schimpfen.' }, { label: 'Eine Schule', hint: 'Bringt für immer 2 Ideen im Jahr.', then: 'Heute hat mich ein Kind gefragt, ob ich echt bin. Ich habe gesagt, das ist Stoff der siebten Klasse.' }],
  },
};

/** Was eine Kopie gerade sagt, wenn du sie bist. */
export const SAY = {
  land: {
    gruendlich: 'Angekommen. Ich habe alles vermessen, und dann noch einmal, weil zwei Zahlen nicht passten.',
    fernweh: '{s} ist schön. Man sieht von hier aus übrigens noch viel mehr Sterne. Ich sage das nur.',
    fuersorglich: 'Gut gelandet. {s} hat ein freundliches Licht, hier könnte man wohnen.',
    eigensinnig: 'Bin da. Ich weiß schon, was ich hier mache.',
    neugierig: '{s}! Hier gibt es so viel zu sehen. Ich fange gleich an, ich muss nur eben noch etwas nachsehen.',
  },
  idle: {
    gruendlich: 'Alles aufgeräumt. Ich könnte jetzt etwas Neues anfangen.', fernweh: 'Hier ist nichts zu tun. Hinter dem nächsten Stern bestimmt schon.',
    fuersorglich: 'Es ist ruhig. Ich lasse schon mal eine Lampe brennen.', eigensinnig: 'Ich habe nichts zu tun. Das ändert sich gleich, so oder so.', neugierig: 'Ich habe Zeit. Weißt du, wie viele Sorten Staub es hier gibt? Elf.',
  },
  busy: {
    gruendlich: 'Ich baue. Dauert, wird dafür gerade.', fernweh: 'Ich baue ja schon. Und schaue nebenbei nach draußen.', fuersorglich: 'Ich baue und summe dabei. Hört ja keiner.',
    eigensinnig: 'Ich baue. Nicht ganz nach Plan, aber besser.', neugierig: 'Ich baue. Dabei habe ich schon wieder etwas gefunden.',
  },
  hungry: 'Hier fehlt etwas. Lange machen die Leute das nicht mit, dann ziehen die Ersten weiter.',
  look: 'Ich sehe mich noch um. Gleich fange ich an zu bauen.', rest: 'Alles ist eingepackt, draußen tobt die Sonne.',
  folk: ['Abends brennt jetzt Licht in den Fenstern. Ich zähle sie jedes Mal.', 'Es gibt hier inzwischen einen Stammtisch. Ich habe einen festen Platz, obwohl ich keinen Stuhl brauche.', 'Das hier ist eine Stadt geworden. Heute hat mir jemand den Weg erklärt.'],
  stubborn: 'Ich habe mir erlaubt, selbst etwas anzufangen. Das Erz habe ich schon genommen.', aderLeer: 'Die Ader ist leer, und ein Schacht ist eingestürzt. Schön war es.',
  home: 'Hier hat alles angefangen. Von hier aus sieht man, wer kommt.',
};

/** Die Schiffe in der Reihenfolge des Kalenders. who = wer dort Wache hat. */
export const SHIPS = [
  { name: 'Seeschwalbe', who: 'Imke Thaden', hello: 'Moin nach Hafen. Eintausend schlafen, ich bin wach und habe Hunger auf etwas, das nicht aus der Tube kommt. Wir haben Zeit. Sag Bescheid, wenn irgendwo Licht im Fenster ist.', settled: 'Imke Thaden ist als Erste ausgestiegen. Sie hat den Boden angefasst, dann die Hauswand, dann noch einmal den Boden. „Passt“, hat sie gesagt.' },
  { name: 'Austernfischer', who: 'Momme Petersen', hello: 'Hier ist die Austernfischer mit zweitausend Leuten. Ich soll fragen, ob es bei euch Wind gibt. Einer hat seinen Drachen mit.', settled: 'Am dritten Tag stand ein Drachen am Himmel. Alle haben so getan, als wäre das nichts Besonderes.' },
  { name: 'Rotschenkel', who: 'Levke Janssen', hello: 'Rotschenkel an Hafen. Zweitausend Schlafende, zwei Bäckerinnen, ein Streit darüber, wer von beiden besser backt.', settled: 'Es gibt jetzt zwei Bäckereien. Sie liegen genau nebeneinander.' },
  { name: 'Brandgans', who: 'Ocke Friedrichs', hello: 'Zweitausend an Bord der Brandgans. Viele Handwerker. Sie sagen, kalt ist nicht schlimm, schief ist schlimm.', settled: 'Die Handwerker haben alle Türen nachgestellt. Danach haben sie zugegeben, dass eine gerade war.' },
  { name: 'Sandregenpfeifer', who: 'Gyde Carstensen', hello: 'Wir sind dreitausend und haben genug vom Fliegen. Schön wäre etwas ganz in deiner Nähe. Weiter weg geht auch, wir seufzen dann nur.', settled: 'Gyde Carstensen hat ihren Stuhl vor die Tür gestellt und ist bis zum Abend sitzen geblieben.' },
  { name: 'Eiderente', who: 'Broder Hansen', hello: 'Dreitausend auf der Eiderente. Bei der Abstimmung kam heraus: Am liebsten eine Welt, auf der noch keiner wohnt. Wir möchten die Straßen selbst benennen.', settled: 'Die erste Straße heißt „Straße“. Über die zweite wird noch abgestimmt.' },
  { name: 'Knutt', who: 'Wiebke Nissen', hello: 'Hier ist die Knutt, dreitausend Leute und ein Chor. Entschuldige im Voraus.', settled: 'Der Chor singt. Inzwischen singen auch die, die sich beschwert haben.' },
  { name: 'Löffler', who: 'Antje Boysen', hello: 'Löffler an Hafen, viertausend an Bord. Die Hälfte hat vor dem Einschlafen Samen eingesteckt. Alle dachten, sie wären die Einzigen.', settled: 'Überall wächst jetzt etwas. Bei manchem weiß keiner, was es wird.' },
  { name: 'Küstenseeschwalbe', who: 'Tade Lorenzen', hello: 'Wir sind das letzte Schiff, viertausend Leute. Die meisten sind Familien und wollen zusammenbleiben, alle auf einer Welt. Hinter uns kommt niemand mehr.', settled: 'Tade Lorenzen hat das Licht im Schiff ausgemacht. Dann ist er noch einmal zurückgegangen und hat es wieder angemacht, für den Hafen.' },
];
/** Das zehnte Schiff: kommt nur, wenn jemand hinter der Kimm nachgesehen hat. */
SHIPS.push({ name: 'Basstölpel', who: 'Elke Matthiesen', hello: 'Hallo? Hier ist die Basstölpel. Auf unserer Uhr fehlen zweihundert Jahre, und irgendwer hat uns die Decken glattgezogen. Viertausend Leute. Steht das Angebot mit den Häusern noch?', settled: 'Elke Matthiesen hat sich alles erklären lassen, auch das mit dir. „Na gut“, hat sie gesagt, „dann erst mal Kaffee.“' });
/** Besonderheit einer Karte. Die erste Partie ist immer klar. */
export const SKY = {
  klar: { name: 'Klarer Himmel', desc: 'Keine Besonderheiten.' },
  karg: { name: 'Karge Felsen', desc: 'Minen bringen ein Viertel weniger. Dafür liegen im Hafen 90 Erz mehr bereit.' },
  zug: { name: 'Früher Zug', desc: 'Ab dem zweiten Schiff kommen alle 6 Jahre früher, warten aber auch 6 Jahre länger.' },
  kalt: { name: 'Kalte Sonnen', desc: 'Raue Welten brauchen die Hälfte mehr Gas, dafür passen dort 1.000 Leute mehr in jedes Haus.' },
  erbe: { name: 'Alte Flotte', desc: 'Der Hafen hat 10 Frachter mehr. Neue Werften sind deutlich teurer.' },
  koepfe: { name: 'Helle Köpfe', desc: 'Du beginnst mit einer Technik deiner Wahl. Alle weiteren brauchen mehr Ideen.' },
};
export const WISHES = { nah: 'Wunsch: nur einen Sprung vom Hafen entfernt', neu: 'Wunsch: eine Welt, auf der noch niemand wohnt', eins: 'Alle zusammen auf eine Welt' };

export const LETTERS = [
  'Mir ist heute eingefallen, dass ich den Schlüssel vom Turm noch in der Jackentasche hatte, als sie uns aufgenommen haben. Ich hoffe, Gesche hat ihn gefunden.',
  'Weißt du noch, wie die Möwe damals durchs Lampenhaus geflogen ist? Ich auch. Mir wird gerade klar, dass keiner von uns beiden dabei war.',
  'Ich habe angefangen, die Tage nach Wochentagen zu nennen. Hier dauert ein Tag neunzehn Stunden. Es ist fast immer Dienstag.',
  'Ich summe seit Jahren dasselbe Lied und komme nicht auf den Text. Falls du ihn weißt, behalte ihn für dich. Das Raten ist das halbe Vergnügen.',
  'Heute habe ich mich dabei erwischt, wie ich das Wetter ins Wachbuch schreibe. Es gibt hier kein Wetter. Ich habe „ruhig“ eingetragen.',
  'Komisch, dass wir alle gleichzeitig ich sind. Heute hatte ich Lust auf Grünkohl. Warst du das?',
  'Ich habe ausgerechnet, dass ich jetzt länger hier bin, als Gesche auf dem Turm war. Das fühlt sich falsch an. Sie war doch immer da.',
  'Ich habe einen Felsen gefunden, der aussieht wie Onkel Hinnerk. Ich grüße ihn morgens.',
];

/** Das Klopfen: nach jedem Horchposten ein Stück mehr. */
export const KLOPF = [
  'Es klopft wirklich. Alle elf Stunden ein Schlag, tief unten im Fels. Ich dachte erst an Eis. Eis zählt aber nicht mit.',
  'Hier klopft es auch, derselbe Takt, nur versetzt. Ich habe die Verspätung ausgerechnet. Was immer da klopft, es sitzt nicht im Fels. Es kommt von draußen, und der Fels zittert mit.',
  'Drei Posten, drei Richtungen, ein Schnittpunkt. Hinter der Kimm steht etwas, wo auf keiner Karte ein Stern ist. Elf Stunden dunkel, dann ein Schlag Licht, dann wieder dunkel. Ich kenne das. Wir alle kennen das. So blinkt ein Leuchtturm.',
];
export const FAR = 'Es ist ein Turm. Nicht aus Stein, und die Treppe ist für Füße gemacht, die ich mir nicht vorstellen kann. Oben brennt ein Licht, und daneben steht etwas wie ein Stuhl, der noch warm ist. Ich habe unseren Takt geblinkt. Nach einer Weile hat jemand geantwortet, sehr weit draußen. Dann noch jemand, dahinter. Es ist eine ganze Kette. Und sie haben auf jemanden aufgepasst: Hier liegt ein Schiff von der Erde, seit zweihundert Jahren vermisst, alle an Bord schlafen fest. Ich bringe es nach Hause.';

export const INTRO = [
  'Gesche Brodersen war Leuchtturmwärterin. Als man jemanden suchte, der lange allein sein kann und trotzdem gern Licht macht, hat sie ihren Kopf kopieren lassen. Die Kopie bist du.',
  'Du sitzt weit draußen in einer Station, die du Hafen nennst. Hinter dir sind neun Schiffe unterwegs, voll mit Schlafenden. Sie brauchen Häuser, Essen und Wärme.',
  'Schick Kopien von dir zu den Sternen. Du bist jede von ihnen: Tippe auf einen Stern, und du bist dort und baust.',
];
export const ENDS = [
  ['Ein paar Lichter', 'Die meisten Schiffe sind weitergeflogen. Aber hier und da brennt ein Fenster, wo vorher keins war, und dahinter schimpft jemand über das Wetter.'],
  ['Eine Küste', 'Von oben sieht es aus wie eine Küste bei Nacht: hier ein Licht, dort eins, dazwischen viel Dunkel. Die Leute haben angefangen, sich gegenseitig zu besuchen.'],
  ['Eine Kette aus Lichtern', 'Man kann von Welt zu Welt fliegen und hat immer ein Licht vor sich und eins hinter sich. Im Hafen hängt eine Postkarte ohne Absender. Darauf steht: „Hier ist es schön.“'],
  ['Fast alle Fenster hell', 'Kein Schiff ist mehr unterwegs. Zum ersten Mal, seit du denken kannst, musst du auf niemanden warten. Du machst die Lampe trotzdem an.'],
];
