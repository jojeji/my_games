// Flunkerbecher: Anleitung.
import { h } from '../../engine/ui/dom.js';
import { die } from './dice.js';

const step = (n, title, ...body) => h('li', { class: 'help-step' }, h('span', { class: 'help-num', text: String(n) }), h('div', {}, h('h3', { text: title }), ...body));
const p = (text) => h('p', { text });

export function helpContent() {
  return h('div', { class: 'help' },
    h('section', { class: 'panel' }, h('h2', { text: 'Worum es geht' }), p('Alle würfeln verdeckt. Dann bietet ihr reihum, wie viele Würfel einer Augenzahl wohl unter allen Bechern zusammen liegen. Flunkern ist erlaubt. Wer erwischt wird oder zu Unrecht zweifelt, verliert Würfel. Wer als Letzter noch Würfel hat, gewinnt.')),
    h('section', { class: 'panel' }, h('h2', { text: 'Eine Runde' }), h('ol', { class: 'help-steps' },
      step(1, 'Schütteln', p('Schüttle dein Handy und leg es ruhig hin, dann fallen die Würfel. Ohne Sensor: Becher gedrückt halten und loslassen.')),
      step(2, 'Heimlich nachsehen', p('Finger auf den Becher halten. Oder das Handy flach auf den Tisch legen und zu dir ankippen; liegt es wieder flach, ist der Becher zu.')),
      step(3, 'Bieten', h('div', { class: 'help-bid' }, h('b', { text: '4 ×' }), die(5)), p('heißt: „Unter allen Bechern liegen mindestens vier Fünfen.“ Wer danach dran ist, bietet höher: mehr Würfel mit beliebiger Augenzahl, oder gleich viele mit höherer Augenzahl. Nach 3 × Fünf geht also auch 4 × Zwei. Tippst du eine Augenzahl an, stellt sich die kleinste mögliche Anzahl von selbst ein.')),
      step(4, 'Anzweifeln', p('Glaubst du das letzte Gebot nicht, tippst du, wenn du dran bist, auf „Geflunkert!“. Alle Becher gehen hoch und es wird gezählt. Liegen genug Würfel da, verlierst du, sonst verliert, wer geboten hat.')))),
    h('section', { class: 'panel' }, h('h2', { text: 'Joker' }), h('div', { class: 'help-bid' }, die(1)), p('Mit Joker zählt jede Eins für jede Augenzahl mit.'), p('Du kannst auch auf die Joker selbst bieten, sogar als Erster. Dann zählen nur echte Joker. Ein Joker ist so viel wert wie zwei andere Würfel: 3 × Joker liegt direkt über 6 × Sechs, danach geht es mit 7 × Zwei weiter.')),
    h('section', { class: 'panel' }, h('h2', { text: 'Die Zutaten' }), p('Alle einzeln in der Lobby an- und ausschaltbar.'),
      h('h3', { text: '👂 Flüsterwürfel' }), p('Einmal pro Runde verrät dir dein Handy einen zufälligen fremden Würfel: So oft es brummt, so viele Augen hat er. Alle sehen, dass du gelauscht hast, aber nicht, was. Nimm das Handy in die Hand, auf dem Tisch hört man das Brummen.'),
      h('h3', { text: '♥ Herzklopfen' }), p('Je unwahrscheinlicher ein Gebot, desto schneller pochen alle Handys. Das Herz rechnet nur mit der Zahl der Würfel, nicht mit dem, was wirklich unter den Bechern liegt.'),
      h('h3', { text: '🟣 Verfluchter Würfel' }), p('In jeder Runde ist ein Würfel verflucht. Nur wer ihn hat, sieht das (er ist lila). Beim Aufdecken springt er auf eine andere Zahl um, und erst dann wird gezählt.'),
      h('h3', { text: '🎯 Punktlandung' }), p('Bist du dran und glaubst, das letzte Gebot trifft die Zahl genau, sagst du „Stimmt genau!“. Liegst du richtig, bekommst du einen Würfel zurück, aber nie mehr als am Anfang. Liegt auch nur einer zu viel oder zu wenig da, verlierst du einen.'),
      h('h3', { text: '👻 Geister' }), p('Wer keine Würfel mehr hat, spukt weiter. Einmal pro Runde darfst du jemanden erschrecken, und einmal tippst du, ob das Gebot stimmt, bei dem am Ende aufgedeckt wird. Nach zwei richtigen Tipps (ab sechs Spielern nach drei) kommst du mit einem Würfel zurück, aber nur einmal pro Spiel. Ein Geist schaut niemandem unter den Becher!'),
      p('Alles zusammen geht auch: Der Flüsterwürfel kann den verfluchten Würfel verraten, und dann stimmt der Tipp am Ende nicht mehr.')),
    h('section', { class: 'panel' }, h('h2', { text: 'Vibration' }), p('Android-Handys vibrieren im Browser (Chrome). iPhones lassen das für Webseiten nicht zu: Dort gibt es Ton, und der Flüsterwürfel blinkt statt zu brummen. Spürst du auf Android nichts, sieh nach, ob Vibration in den Einstellungen des Handys an ist.')));
}
