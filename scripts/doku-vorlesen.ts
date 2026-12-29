/**
 * Vorlesen der statischen Seiten: mit einer Aufnahme, wenn der Bau eine eingebunden hat
 * (scripts/vorlesen/einbinden.ts, Entwurf 2026-12-29), sonst mit den lokalen Stimmen des
 * Browsers (Web Speech API, Entwurf 2026-10-10 §4). Reine Bausteine als Zeichenketten;
 * doku-vorlage.ts setzt sie ein.
 */

import type { Sprache } from './doku-bauen.ts';

/**
 * Satzzerlegung als Browser-Quelltext (ES5). Die Sprachausgabe bekommt Satz für Satz,
 * weil Chrome lange Äußerungen nach rund 15 s abbricht. Getrennt wird an `.`, `!`, `?`
 * (samt schließender Anführungszeichen/Klammern) vor einem Leerzeichen, wenn danach ein
 * Großbuchstabe, eine Ziffer oder ein öffnendes Zeichen folgt — nicht nach einzelnen
 * Buchstaben (z. B., d. h., e.g.), Abkürzungen der Liste und ein- bis zweistelligen
 * Zahlen (Ordnungszahlen wie „3. Oktober“). `String.raw`, damit die Backslashes der
 * regulären Ausdrücke unverändert im Browser ankommen.
 */
export const SAETZE_JS = String.raw`function saetze(text) {
  var ABKUERZUNGEN = ['bzw', 'ca', 'vgl', 'Nr', 'Dr', 'Prof', 'St', 'etc', 'usw', 'ggf', 'evtl', 'inkl', 'bspw',
    'sog', 'Abb', 'Kap', 'Jh', 'Mio', 'Mrd', 'Mr', 'Mrs', 'Ms', 'vs', 'approx', 'cf', 'Fig', 'No', 'al'];
  var t = String(text).replace(/\s+/g, ' ').trim();
  var ergebnis = [];
  var anfang = 0;
  var muster = /[.!?]+["'”“»«)\]]*(?= )/g;
  var treffer;
  while ((treffer = muster.exec(t)) !== null) {
    var ende = treffer.index + treffer[0].length;
    if (!/[A-ZÄÖÜ0-9"'„“‚«»(\[]/.test(t.charAt(ende + 1))) continue;
    if (treffer[0].charAt(0) === '.') {
      var wort = t.slice(anfang, treffer.index).split(' ').pop();
      if (/^[A-Za-zÄÖÜäöü]$/.test(wort) || /^\d{1,2}$/.test(wort) || /^[a-z]\.[a-z]$/i.test(wort) ||
        ABKUERZUNGEN.indexOf(wort) >= 0) continue;
    }
    ergebnis.push(t.slice(anfang, ende).trim());
    anfang = ende + 1;
  }
  var rest = t.slice(anfang).trim();
  if (rest) ergebnis.push(rest);
  return ergebnis;
}`;

const WOERTER: Record<Sprache, {
  knopf: string; knopfTitel: string; leiste: string; pause: string; weiter: string;
  zurueck: string; vor: string; stopp: string; tempo: string;
  teil: string; kurz: [kurz: string, lang: string]; genauer: [kurz: string, lang: string];
  anhoeren: string; weiterMit: string; laut: string; stumm: string; ton: string;
  kennung: string; fehler: string;
}> = {
  de: {
    knopf: 'Vorlesen', knopfTitel: 'Seite ab dem aktuellen Abschnitt vorlesen', leiste: 'Vorlesen',
    pause: 'Pause', weiter: 'Weiter', zurueck: 'Absatz zurück', vor: 'Absatz vor', stopp: 'Vorlesen beenden',
    tempo: 'Tempo',
    teil: 'Teil', kurz: ['Kurz', 'Kurz erklärt'], genauer: ['Genauer', 'Genauer erklärt'],
    anhoeren: 'Anhören', weiterMit: 'Weiter mit ‚Genauer erklärt‘', laut: 'Lautstärke', stumm: 'Ton aus',
    ton: 'Ton an', kennung: 'Computerstimme', fehler: 'Die Aufnahme lässt sich gerade nicht laden.',
  },
  en: {
    knopf: 'Read aloud', knopfTitel: 'Read this page aloud from the current section', leiste: 'Read aloud',
    pause: 'Pause', weiter: 'Resume', zurueck: 'Previous paragraph', vor: 'Next paragraph', stopp: 'Stop reading',
    tempo: 'Speed',
    teil: 'Part', kurz: ['In brief', 'In brief'], genauer: ['More detail', 'In more detail'],
    anhoeren: 'Listen', weiterMit: 'Continue with “In more detail”', laut: 'Volume', stumm: 'Mute',
    ton: 'Unmute', kennung: 'Computer voice', fehler: 'The recording cannot be loaded right now.',
  },
};

const zeichnung = (inhalt: string, klasse = ''): string =>
  `<svg${klasse} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ` +
  `stroke-linejoin="round" aria-hidden="true" focusable="false">${inhalt}</svg>`;

const TRICHTER = '<path d="M11 5 6 9H2v6h4l5 4V5z"/>';
/** Lautsprecher in Textfarbe; folgt so Farbschema und `aria-pressed`. */
const LAUTSPRECHER = zeichnung(`${TRICHTER}<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>`);

/**
 * Kopfknopf mit Symbol, Name über aria-label; bleibt verborgen, bis das Skript eine Aufnahme oder
 * eine lokale Stimme der Seitensprache findet.
 */
export function vorlesenKnopf(sprache: Sprache): string {
  const w = WOERTER[sprache];
  return (
    `<button type="button" class="kopf-knopf vorlesen-knopf" id="vorlesen-knopf" hidden aria-pressed="false" ` +
    `aria-label="${w.knopf}" title="${w.knopfTitel}">${LAUTSPRECHER}</button>`
  );
}

/**
 * Bedienleiste unten; Zeichen mit Textdarstellung (U+FE0E), Namen über aria-label. Die Wörter
 * der Knöpfe an den Überschriften stehen als `data-`Angaben an der Leiste.
 */
export function vorlesenLeiste(sprache: Sprache): string {
  const w = WOERTER[sprache];
  const knopf = (aktion: string, zeichen: string, text: string, extra = ''): string =>
    `<button type="button" data-aktion="${aktion}" aria-label="${text}" title="${text}"${extra}>${zeichen}</button>`;
  const teil = (name: 'kurz' | 'genauer'): string =>
    `<button type="button" data-teil="${name}" aria-pressed="false" aria-label="${w[name][1]}">${w[name][0]}</button>`;
  const wellen = zeichnung(`${TRICHTER}<path d="M15.5 8.5a5 5 0 0 1 0 7"/>`, ' class="vl-an"');
  const kreuz = zeichnung(`${TRICHTER}<path d="m22 9-6 6"/><path d="m16 9 6 6"/>`, ' class="vl-aus"');
  return `<div class="vorlesen-leiste" id="vorlesen-leiste" role="region" aria-label="${w.leiste}" data-anhoeren="${w.anhoeren}" data-fehler="${w.fehler}" hidden>
<p class="vl-kennung" hidden>${w.kennung}</p>
<p class="vl-meldung" role="status"></p>
<button type="button" class="vl-weiter" data-aktion="weiterlesen" data-text="${w.weiterMit}" hidden></button>
<div class="vl-teile" role="group" aria-label="${w.teil}" hidden>${teil('kurz')}${teil('genauer')}</div>
<div class="vl-knoepfe">
${knopf('zurueck', '&#x23EE;&#xFE0E;', w.zurueck)}
${knopf('pause', '&#x23F8;&#xFE0E;', w.pause, ` data-pause="${w.pause}" data-weiter="${w.weiter}"`)}
${knopf('vor', '&#x23ED;&#xFE0E;', w.vor)}
${knopf('tempo', '1&#xD7;', `${w.tempo} 1×`, ` data-text="${w.tempo}"`)}
${knopf('stopp', '&#x23F9;&#xFE0E;', w.stopp)}
</div>
<div class="vl-laut">
${knopf('stumm', wellen + kreuz, w.stumm, ` data-stumm-text="${w.stumm}" data-ton-text="${w.ton}"`)}
<label><span>${w.laut}</span><input type="range" min="0" max="100" step="5" value="100"></label>
</div>
</div>`;
}

/**
 * Vorleseskript (ES5). Ohne Aufnahme nur Stimmen mit `localService` und passender Sprache, sonst
 * bleiben die Knöpfe verborgen (kein Text an fremde Server). `lauf` zählt jeden Neuansatz;
 * Ereignisse älterer Äußerungen und Abspielversuche laufen ins Leere. Nach cancel() wird per
 * setTimeout neu angesetzt, weil manche Browser ein sofortiges speak() nach cancel() verschlucken.
 *
 * Aufnahme: Die Zeiten der Abschnitte stehen als JSON in der Seite, geladen wird die Datei erst
 * beim ersten Klick. Gibt es „Kurz erklärt“ und „Genauer erklärt“, hält die Wiedergabe nach dem
 * ersten Teil an, kurz hinter dessen letztem Wort und vor dem nächsten (Pause in der Aufnahme).
 */
export const VORLESEN_SKRIPT = String.raw`<script>
(function () {
  var knopf = document.getElementById('vorlesen-knopf');
  var leiste = document.getElementById('vorlesen-leiste');
  var main = document.querySelector('main');
  if (!knopf || !leiste || !main) return;
  var synth = window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null;
  var sprache = (document.documentElement.lang || 'en').toLowerCase().slice(0, 2);
  var TEMPI = [0.8, 1, 1.25];
  var BLOECKE = 'h1, h2, h3, h4, p, li, blockquote';
  var KOPF_HOEHE = 60;
  var SPEICHER = 'orrery.vorlesen.v1';
  /** So weit hinter dem letzten Wort von „Kurz erklärt“ wird angehalten (Sekunden). */
  var NACHLAUF = 0.2;
  /** So weit vor einem Abschnitt beginnt die Aufnahme und wechselt die Hervorhebung. */
  var VORLAUF = 0.1;
  function teil(wahl) { return leiste.querySelector(wahl); }
  var pauseKnopf = teil('[data-aktion="pause"]');
  var tempoKnopf = teil('[data-aktion="tempo"]');
  var stummKnopf = teil('[data-aktion="stumm"]');
  var regler = teil('input[type="range"]');
  var weiterKnopf = teil('.vl-weiter');
  var teileGruppe = teil('.vl-teile');
  var kennung = teil('.vl-kennung');
  var meldung = teil('.vl-meldung');

  var stimme = null;
  var liste = bloecke();
  var index = 0;
  var saetzeJetzt = [];
  var satz = 0;
  var laeuft = false;
  var pausiert = false;
  var halt = false;
  var tempo = 1;
  var lautstaerke = 1;
  var stumm = false;
  var lauf = 0;
  var audio = null;
  var mitAufnahme = false;
  var ausloeser = knopf;
  var bild = 0;
  // Chrome verliert onend, wenn die Äußerung vorher vom Speicherbereiniger eingesammelt wird.
  var aeusserung = null;

  ${SAETZE_JS}

  var daten = null;
  try {
    var angabe = document.getElementById('vorlesen-aufnahme');
    if (angabe) daten = JSON.parse(angabe.textContent);
  } catch (e) { daten = null; }
  if (daten && (!daten.zeiten || daten.zeiten.length !== liste.length)) daten = null;

  // „Kurz erklärt“ und „Genauer erklärt“ gibt es nur auf Seiten mit beiden Überschriften.
  var koepfe = { kurz: main.querySelector('.teil-kopf > #kurz'), genauer: main.querySelector('.teil-kopf > #genauer') };
  var grenze = koepfe.genauer ? liste.indexOf(koepfe.genauer) : -1;
  var zweiTeile = !!koepfe.kurz && grenze > 0;
  var anhoerKnoepfe = {};

  try {
    var gemerkt = JSON.parse(window.localStorage.getItem(SPEICHER));
    if (typeof gemerkt.lautstaerke === 'number' && gemerkt.lautstaerke >= 0 && gemerkt.lautstaerke <= 1) lautstaerke = gemerkt.lautstaerke;
    if (TEMPI.indexOf(gemerkt.tempo) >= 0) tempo = gemerkt.tempo;
  } catch (e) { /* gesperrt, leer oder unlesbar: Vorgaben */ }

  function merken() {
    try {
      window.localStorage.setItem(SPEICHER, JSON.stringify({ lautstaerke: lautstaerke, tempo: tempo }));
    } catch (e) { /* gesperrter Speicher: gilt nur für diese Seite */ }
  }

  // Manche Geräte (iPhone, iPad) lassen die Lautstärke nicht ändern: dann ohne Regler.
  var probe = document.createElement('audio');
  try { probe.volume = 0.5; } catch (e) { /* nur lesbar */ }
  if (probe.volume !== 0.5) teil('.vl-laut').hidden = true;

  function verfuegbar() { return !!daten || !!stimme; }

  function stimmeWaehlen() {
    var passend = synth ? synth.getVoices().filter(function (v) {
      return v.localService === true && String(v.lang).toLowerCase().indexOf(sprache) === 0;
    }) : [];
    stimme = passend.filter(function (v) { return v.default; })[0] || passend[0] || null;
    knopf.hidden = !verfuegbar();
    for (var t in anhoerKnoepfe) anhoerKnoepfe[t].hidden = !verfuegbar();
    if (!stimme && laeuft && !mitAufnahme) beenden();
  }

  /** Text eines Blocks ohne verschachtelte Listen, Tabellen und Code (die liest ihr eigener Block bzw. niemand). */
  function text(el) {
    var kopie = el.cloneNode(true);
    Array.prototype.forEach.call(kopie.querySelectorAll('ul, ol, table, pre'), function (k) {
      k.parentNode.removeChild(k);
    });
    return kopie.textContent.replace(/\s+/g, ' ').trim();
  }

  function bloecke() {
    return Array.prototype.filter.call(main.querySelectorAll(BLOECKE), function (el) {
      if (el.closest('[data-stumm], table, pre, nav')) return false;
      if (el.tagName === 'BLOCKQUOTE' && el.querySelector('p, li')) return false;
      if (el.tagName === 'P' && el.closest('li')) return false;
      return text(el) !== '';
    });
  }

  function teilVon(i) { return zweiTeile && i >= grenze ? 'genauer' : 'kurz'; }

  function teilAnfang(t) { return t === 'genauer' ? grenze : liste.indexOf(koepfe.kurz); }

  /** „ · 0:55“ für die Aufnahme eines Teils, sonst leer. */
  function dauer(t) {
    if (!daten) return '';
    var ende = daten.zeiten[t === 'kurz' ? grenze - 1 : liste.length - 1][1];
    var s = Math.round(ende - daten.zeiten[teilAnfang(t)][0]);
    return ' · ' + Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }

  function startIndex() {
    if (zweiTeile) {
      var oben = koepfe.genauer.getBoundingClientRect().top;
      return window.pageYOffset > 0 && oben < window.innerHeight / 2 ? grenze : 0;
    }
    var aktiv = document.querySelector('.toc a[aria-current="location"]');
    var ziel = aktiv ? document.getElementById(aktiv.getAttribute('href').slice(1)) : null;
    var i = ziel ? liste.indexOf(ziel) : -1;
    return i >= 0 ? i : 0;
  }

  function markieren(el) {
    var alt = main.querySelector('.vorlesen-aktiv');
    if (alt === el) return;
    if (alt) alt.classList.remove('vorlesen-aktiv');
    if (!el) return;
    el.classList.add('vorlesen-aktiv');
    var r = el.getBoundingClientRect();
    var unten = window.innerHeight - (leiste.offsetHeight || 80) - 16;
    if ((r.top < KOPF_HOEHE || r.bottom > unten) && el.scrollIntoView) {
      var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: r.height > unten - KOPF_HOEHE ? 'start' : 'center', behavior: ruhig ? 'auto' : 'smooth' });
    }
  }

  function benennen(el, name) {
    el.setAttribute('aria-label', name);
    el.setAttribute('title', name);
  }

  function zeigen() {
    var steht = pausiert || halt;
    pauseKnopf.innerHTML = steht ? '&#x25B6;&#xFE0E;' : '&#x23F8;&#xFE0E;';
    benennen(pauseKnopf, pauseKnopf.getAttribute(steht ? 'data-weiter' : 'data-pause'));
    var wert = String(tempo).replace('.', sprache === 'de' ? ',' : '.') + '×';
    tempoKnopf.textContent = wert;
    benennen(tempoKnopf, tempoKnopf.getAttribute('data-text') + ' ' + wert);

    var laut = stumm ? 0 : lautstaerke;
    var prozent = Math.round(laut * 100);
    regler.value = String(prozent);
    regler.setAttribute('aria-valuetext', prozent + ' %');
    stummKnopf.classList.toggle('vl-leise', laut === 0);
    benennen(stummKnopf, stummKnopf.getAttribute(laut === 0 ? 'data-ton-text' : 'data-stumm-text'));

    kennung.hidden = !(laeuft && mitAufnahme);
    teileGruppe.hidden = !zweiTeile || halt;
    weiterKnopf.hidden = !halt;
    if (halt) weiterKnopf.textContent = weiterKnopf.getAttribute('data-text') + dauer('genauer');
    Array.prototype.forEach.call(teileGruppe.querySelectorAll('button'), function (b) {
      b.setAttribute('aria-pressed', String(laeuft && b.getAttribute('data-teil') === teilVon(index)));
    });
    for (var t in anhoerKnoepfe) {
      var dran = laeuft && !halt && teilVon(index) === t;
      var wort = dran ? pauseKnopf.getAttribute(pausiert ? 'data-weiter' : 'data-pause') : leiste.getAttribute('data-anhoeren') + dauer(t);
      var b = anhoerKnoepfe[t];
      if (b.lastChild.textContent !== wort) b.lastChild.textContent = wort;
      b.setAttribute('aria-label', wort + ': ' + koepfe[t].textContent);
      b.classList.toggle('laeuft', dran);
    }
    if (window.navigator.mediaSession && laeuft && mitAufnahme) {
      window.navigator.mediaSession.playbackState = steht ? 'paused' : 'playing';
    }
  }

  function sagen(t) { meldung.textContent = t; }

  // ---------------------------------------------------------------- Browserstimme

  function blockLaden() {
    while (index < liste.length) {
      saetzeJetzt = saetze(text(liste[index]));
      if (saetzeJetzt.length) {
        markieren(liste[index]);
        return true;
      }
      index += 1;
    }
    return false;
  }

  function sprechen() {
    if (!laeuft || pausiert || mitAufnahme) return;
    if (!stimme) { beenden(); return; }
    if (satz >= saetzeJetzt.length) {
      if (zweiTeile && index === grenze - 1) { anhalten(); return; }
      index += 1;
      satz = 0;
      if (!blockLaden()) { beenden(); return; }
      zeigen();
    }
    var meinLauf = lauf;
    var u = new SpeechSynthesisUtterance(saetzeJetzt[satz]);
    u.voice = stimme;
    u.lang = stimme.lang;
    u.rate = tempo;
    u.volume = stumm ? 0 : lautstaerke;
    u.onend = function () {
      if (meinLauf !== lauf) return;
      satz += 1;
      sprechen();
    };
    u.onerror = function (e) {
      if (meinLauf !== lauf) return;
      if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
      beenden();
    };
    aeusserung = u;
    synth.speak(u);
  }

  function neuAnsetzen() {
    lauf += 1;
    synth.cancel();
    var l = lauf;
    setTimeout(function () { if (l === lauf) sprechen(); }, 0);
  }

  // ---------------------------------------------------------------- Aufnahme

  function abschnittBei(t) {
    var i = 0;
    while (i + 1 < liste.length && daten.zeiten[i + 1][0] - VORLAUF <= t) i += 1;
    return i;
  }

  /** Hervorhebung und Halt nach „Kurz erklärt“ folgen der Stelle in der Aufnahme. */
  function verfolgen() {
    if (!laeuft || pausiert || !mitAufnahme) return;
    var t = audio.currentTime;
    if (zweiTeile && index < grenze && t >= daten.zeiten[grenze - 1][1] + NACHLAUF) {
      index = grenze - 1;
      anhalten();
      return;
    }
    var i = abschnittBei(t);
    // Der Vorlauf eines Sprungs zählt noch nicht zum Abschnitt davor.
    if (i > index) {
      index = i;
      markieren(liste[index]);
      zeigen();
    }
  }

  // timeupdate kommt nur wenige Male je Sekunde; sichtbar wird zusätzlich je Bild geprüft.
  function takt() {
    bild = 0;
    verfolgen();
    if (laeuft && !pausiert && mitAufnahme && window.requestAnimationFrame) bild = window.requestAnimationFrame(takt);
  }

  function anlegen() {
    audio = document.createElement('audio');
    audio.preload = 'none';
    audio.src = daten.datei;
    audio.preservesPitch = true;
    audio.addEventListener('timeupdate', verfolgen);
    audio.addEventListener('ended', function () {
      if (!laeuft || !mitAufnahme) return;
      if (zweiTeile && index < grenze) { index = grenze - 1; anhalten(); }
      else beenden();
    });
    audio.addEventListener('error', ausfall);
    // Hält das System an (Anruf, Kopfhörer gezogen), folgt die Leiste.
    audio.addEventListener('pause', function () {
      if (!laeuft || pausiert || !mitAufnahme || !audio.paused || audio.ended || audio.error) return;
      pausiert = true;
      zeigen();
    });
    document.body.appendChild(audio);
  }

  function abspielen(stelle) {
    if (!audio) anlegen();
    else if (audio.error) audio.load();
    audio.defaultPlaybackRate = tempo;
    audio.playbackRate = tempo;
    audio.volume = lautstaerke;
    audio.muted = stumm;
    if (stelle !== undefined) audio.currentTime = stelle;
    var meinLauf = lauf;
    var versprechen = audio.play();
    if (versprechen && versprechen.then) {
      versprechen.then(null, function (e) {
        if (meinLauf === lauf && !(e && e.name === 'AbortError')) ausfall();
      });
    }
    if (!bild) takt();
  }

  /** Die Aufnahme lässt sich nicht laden: Die Browserstimme übernimmt beim selben Abschnitt. */
  function ausfall() {
    if (!laeuft || !mitAufnahme) return;
    lauf += 1;
    audio.pause();
    if (stimme) {
      mitAufnahme = false;
      satz = 0;
      if (!blockLaden()) { beenden(); return; }
      zeigen();
      if (!pausiert) neuAnsetzen();
    } else {
      pausiert = true;
      sagen(leiste.getAttribute('data-fehler'));
      zeigen();
    }
  }

  // ---------------------------------------------------------------- Steuerung

  function anhalten() {
    halt = true;
    pausiert = true;
    lauf += 1;
    if (mitAufnahme) audio.pause();
    else synth.cancel();
    markieren(null);
    var verliertFokus = teileGruppe.contains(document.activeElement);
    zeigen();
    if (verliertFokus) weiterKnopf.focus();
  }

  function springen(neu) {
    index = Math.max(0, Math.min(neu, liste.length - 1));
    satz = 0;
    pausiert = false;
    halt = false;
    sagen('');
    if (mitAufnahme) {
      lauf += 1;
      markieren(liste[index]);
      zeigen();
      abspielen(Math.max(0, daten.zeiten[index][0] - VORLAUF));
      return;
    }
    if (!blockLaden()) { beenden(); return; }
    zeigen();
    neuAnsetzen();
  }

  function umschalten() {
    if (halt) { springen(grenze); return; }
    if (pausiert) {
      // Nach einem Ladefehler ohne Ersatzstimme: noch einmal versuchen.
      if (mitAufnahme && (meldung.textContent || audio.ended)) { springen(index); return; }
      pausiert = false;
      zeigen();
      if (mitAufnahme) {
        lauf += 1;
        abspielen();
      } else neuAnsetzen();
    } else {
      pausiert = true;
      lauf += 1;
      if (mitAufnahme) audio.pause();
      else synth.cancel();
      zeigen();
    }
  }

  function starten(ab, von) {
    if (!liste.length || !verfuegbar()) return;
    ausloeser = von;
    if (!laeuft) {
      laeuft = true;
      mitAufnahme = !!daten;
      knopf.setAttribute('aria-pressed', 'true');
      leiste.hidden = false;
      document.body.classList.add('vorlesen-laeuft');
      sperrbildschirm(true);
      // Erst die Leiste aufbauen: Das Rollen zum Abschnitt richtet sich nach ihrer Höhe.
      index = ab;
      zeigen();
    }
    springen(ab);
  }

  function beenden() {
    lauf += 1;
    laeuft = false;
    pausiert = false;
    halt = false;
    if (synth) synth.cancel();
    if (audio) audio.pause();
    sperrbildschirm(false);
    sagen('');
    markieren(null);
    // Lag der Fokus in der Leiste, geht er an den Auslöser zurück (die Leiste verschwindet).
    var fokusInLeiste = leiste.contains(document.activeElement);
    knopf.setAttribute('aria-pressed', 'false');
    leiste.hidden = true;
    if (fokusInLeiste) ausloeser.focus();
    document.body.classList.remove('vorlesen-laeuft');
    zeigen();
  }

  /** Bedienung über Sperrbildschirm und Medientasten, wo der Browser das kennt. */
  function sperrbildschirm(an) {
    var sitzung = window.navigator.mediaSession;
    if (!sitzung || !daten) return;
    var griffe = {
      play: function () { if (laeuft && pausiert) umschalten(); },
      pause: function () { if (laeuft && !pausiert) umschalten(); },
      previoustrack: function () { if (laeuft) springen(index - 1); },
      nexttrack: function () { if (laeuft) vor(); },
      stop: function () { if (laeuft) beenden(); }
    };
    Object.keys(griffe).forEach(function (name) {
      try { sitzung.setActionHandler(name, an ? griffe[name] : null); } catch (e) { /* Aktion unbekannt */ }
    });
    var titel = main.querySelector('h1');
    if (window.MediaMetadata) sitzung.metadata = an ? new window.MediaMetadata({ title: titel ? titel.textContent : document.title, artist: 'Orrery' }) : null;
    if (!an) sitzung.playbackState = 'none';
  }

  function vor() {
    if (halt) springen(grenze);
    else if (index + 1 < liste.length) springen(index + 1);
    else beenden();
  }

  /** Neue Lautstärke an die Aufnahme; die Browserstimme übernimmt sie mit dem nächsten Ansatz. */
  function lautAnwenden() {
    if (audio) {
      audio.volume = lautstaerke;
      audio.muted = stumm;
    }
    zeigen();
  }

  function stimmeNeuAnsetzen() {
    if (laeuft && !mitAufnahme && !pausiert) neuAnsetzen();
  }

  if (zweiTeile) {
    ['kurz', 'genauer'].forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'anhoeren';
      b.hidden = true;
      b.innerHTML = knopf.innerHTML + '<span></span>';
      b.addEventListener('click', function () {
        if (laeuft && !halt && teilVon(index) === t) umschalten();
        else starten(teilAnfang(t), b);
      });
      koepfe[t].parentNode.appendChild(b);
      anhoerKnoepfe[t] = b;
    });
  }

  knopf.addEventListener('click', function () {
    if (laeuft) { beenden(); return; }
    starten(startIndex(), knopf);
    if (laeuft) pauseKnopf.focus();
  });

  leiste.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if (!b || !laeuft) return;
    var wahl = b.getAttribute('data-teil');
    if (wahl) {
      if (wahl !== teilVon(index)) springen(teilAnfang(wahl));
      return;
    }
    var aktion = b.getAttribute('data-aktion');
    if (aktion === 'pause') {
      umschalten();
    } else if (aktion === 'weiterlesen') {
      springen(grenze);
      pauseKnopf.focus();
    } else if (aktion === 'zurueck') {
      springen(halt ? index : index - 1);
    } else if (aktion === 'vor') {
      vor();
    } else if (aktion === 'tempo') {
      tempo = TEMPI[(TEMPI.indexOf(tempo) + 1) % TEMPI.length];
      merken();
      if (audio) {
        audio.defaultPlaybackRate = tempo;
        audio.playbackRate = tempo;
      }
      zeigen();
      stimmeNeuAnsetzen();
    } else if (aktion === 'stumm') {
      var leise = stumm || lautstaerke === 0;
      stumm = !leise;
      if (leise && lautstaerke === 0) {
        lautstaerke = 1;
        merken();
      }
      lautAnwenden();
      stimmeNeuAnsetzen();
    } else if (aktion === 'stopp') {
      beenden();
    }
  });

  regler.addEventListener('input', function () {
    lautstaerke = Number(regler.value) / 100;
    stumm = false;
    merken();
    lautAnwenden();
  });
  // Erst nach dem Loslassen, sonst setzte der laufende Satz bei jeder Bewegung neu an.
  regler.addEventListener('change', stimmeNeuAnsetzen);

  document.addEventListener('click', function (ev) {
    if (!laeuft) return;
    var a = ev.target && ev.target.closest ? ev.target.closest('.toc a[href^="#"]') : null;
    if (!a) return;
    var i = liste.indexOf(document.getElementById(a.getAttribute('href').slice(1)));
    if (i >= 0) springen(i);
  });

  // Erfassungsphase: läuft vor dem Escape-Hörer der Navigation, der die Schublade schließt.
  window.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' || !laeuft) return;
    if (document.querySelector('.nav[data-offen="true"]')) return;
    beenden();
  }, true);

  window.addEventListener('pagehide', function () {
    if (laeuft) beenden();
  });

  stimmeWaehlen();
  zeigen();
  if (!synth) return;
  if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', stimmeWaehlen);
  else synth.onvoiceschanged = stimmeWaehlen;
})();
</script>`;

/** Markierung, Leiste und Platz am Seitenende; Markierungsfarbe wie im Kontrasttest (12 %). */
export const VORLESEN_CSS = `.vorlesen-knopf svg { display: block; width: 1.15em; height: 1.15em; margin: auto; }
.vorlesen-aktiv {
  background: color-mix(in srgb, var(--akzent) 12%, var(--bg));
  box-shadow: 0 0 0 0.3rem color-mix(in srgb, var(--akzent) 12%, var(--bg));
  border-radius: 0.2rem;
  scroll-margin-top: 4.5rem;
}
.vorlesen-leiste {
  position: fixed;
  z-index: 30;
  left: 0.5rem;
  right: 0.5rem;
  bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
  max-width: 24rem;
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.35rem;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--rand);
  border-radius: 0.75rem;
  box-shadow: 0 0.25rem 1rem rgba(0, 0, 0, 0.3);
  line-height: 1.3;
}
.vorlesen-leiste [hidden], .vorlesen-leiste[hidden] { display: none; }
.vorlesen-leiste p { flex: 1 0 100%; margin: 0; text-align: center; font-size: 0.75rem; color: var(--text-gedaempft); }
.vorlesen-leiste p.vl-meldung { font-size: 0.875rem; color: var(--text); }
.vorlesen-leiste p.vl-meldung:empty { position: absolute; width: 1px; height: 1px; overflow: hidden; }
.vorlesen-leiste button {
  min-width: 44px;
  min-height: 44px;
  padding: 0 0.5rem;
  background: transparent;
  color: var(--text);
  border: 1px solid var(--rand);
  border-radius: 0.5rem;
  font: inherit;
  cursor: pointer;
}
.vorlesen-leiste .vl-weiter { flex: 1 0 100%; border-color: var(--akzent); color: var(--akzent); }
.vl-teile { display: flex; font-size: 0.875rem; }
.vl-teile button:first-child { border-radius: 0.5rem 0 0 0.5rem; }
.vl-teile button:last-child { border-radius: 0 0.5rem 0.5rem 0; border-left: 0; }
.vorlesen-leiste .vl-teile button[aria-pressed="true"] { background: var(--akzent); border-color: var(--akzent); color: var(--bg); font-weight: 600; }
.vl-knoepfe { order: 1; display: flex; flex: 1 0 100%; justify-content: center; gap: 0.35rem; }
.vl-laut { display: flex; flex: 1 1 8rem; align-items: center; gap: 0.35rem; min-width: 0; }
.vl-laut svg { display: block; width: 1.25rem; height: 1.25rem; margin: auto; }
.vl-laut .vl-aus, .vl-laut .vl-leise .vl-an { display: none; }
.vl-laut .vl-leise .vl-aus { display: block; }
.vl-laut label { position: relative; display: block; flex: 1; min-width: 0; }
.vl-laut label span { position: absolute; top: 0; left: 0; font-size: 0.6875rem; color: var(--text-gedaempft); pointer-events: none; }
.vl-laut input { display: block; width: 100%; height: 44px; margin: 0; accent-color: var(--akzent); cursor: pointer; }
@media (min-width: 900px) {
  .vorlesen-leiste { width: max-content; max-width: calc(100% - 1rem); flex-wrap: nowrap; gap: 0.6rem; padding: 0.4rem 0.6rem; }
  .vorlesen-leiste p, .vorlesen-leiste .vl-weiter { flex: none; }
  .vl-knoepfe { order: 0; flex: none; }
  .vl-laut { flex: 0 0 12rem; }
}
@supports not (background: color-mix(in srgb, red 50%, blue)) {
  .vorlesen-aktiv { outline: 2px solid var(--akzent); outline-offset: 0.2rem; }
}
@media (forced-colors: active) {
  .vorlesen-aktiv { outline: 2px solid Highlight; }
  .vorlesen-leiste .vl-teile button[aria-pressed="true"] { outline: 2px solid Highlight; outline-offset: -4px; }
}
@media print {
  .vorlesen-leiste { display: none; }
  .vorlesen-aktiv { background: none; box-shadow: none; }
}
body.vorlesen-laeuft { padding-bottom: 11rem; }
@media (min-width: 900px) { body.vorlesen-laeuft { padding-bottom: 5rem; } }
`;
