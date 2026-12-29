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
  anhoeren: string; liest: string; weiterMit: string; laut: string; stumm: string; ton: string;
  kennung: string; fehler: string;
}> = {
  de: {
    knopf: 'Vorlesen', knopfTitel: 'Seite ab dem aktuellen Abschnitt vorlesen', leiste: 'Vorlesen',
    pause: 'Pause', weiter: 'Weiter', zurueck: 'Absatz zurück', vor: 'Absatz vor', stopp: 'Vorlesen beenden',
    tempo: 'Tempo',
    teil: 'Teil', kurz: ['Kurz', 'Kurz erklärt'], genauer: ['Genauer', 'Genauer erklärt'],
    anhoeren: 'Anhören', liest: 'wird vorgelesen', weiterMit: 'Weiter mit ‚Genauer erklärt‘', laut: 'Lautstärke', stumm: 'Ton aus',
    ton: 'Ton an', kennung: 'Computerstimme', fehler: 'Die Aufnahme lässt sich gerade nicht laden.',
  },
  en: {
    knopf: 'Read aloud', knopfTitel: 'Read this page aloud from the current section', leiste: 'Read aloud',
    pause: 'Pause', weiter: 'Resume', zurueck: 'Previous paragraph', vor: 'Next paragraph', stopp: 'Stop reading',
    tempo: 'Speed',
    teil: 'Part', kurz: ['In brief', 'In brief'], genauer: ['More detail', 'In more detail'],
    anhoeren: 'Listen', liest: 'now reading', weiterMit: 'Continue with “In more detail”', laut: 'Volume', stumm: 'Mute',
    ton: 'Unmute', kennung: 'Computer voice', fehler: 'The recording cannot be loaded right now.',
  },
};

const zeichnung = (inhalt: string, klasse = ''): string =>
  `<svg${klasse} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ` +
  `stroke-linejoin="round" aria-hidden="true" focusable="false">${inhalt}</svg>`;

/** Zeichen der Leiste; gezeichnet statt geschrieben, weil Schriftzeichen je System verschieden groß ausfallen. */
const ZURUECK = zeichnung('<path d="M18 19 9 12l9-7z" fill="currentColor"/><path d="M6 19V5"/>');
const VOR = zeichnung('<path d="m6 5 9 7-9 7z" fill="currentColor"/><path d="M18 5v14"/>');
const PAUSE = zeichnung('<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/>' +
  '<rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/>', ' class="vl-laeuft"');
const SPIELEN = zeichnung('<path d="m8 5 11 7-11 7z" fill="currentColor"/>', ' class="vl-steht"');
const STOPP = zeichnung('<path d="m6 6 12 12M18 6 6 18"/>');

const TRICHTER = '<path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor"/>';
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

/** Zeichen für Seiten ohne eigenen Körper: kleine Sonne mit Bahn und Begleiter. */
const SONNENZEICHEN = '<svg class="vl-bild" viewBox="0 0 66 66" aria-hidden="true" focusable="false">' +
  '<defs><radialGradient id="vl-sonnenlicht" cx="36%" cy="30%" r="70%"><stop offset="0" stop-color="#fffbee"/>' +
  '<stop offset=".45" stop-color="#ffc36b"/><stop offset="1" stop-color="#b9651a"/></radialGradient></defs>' +
  '<ellipse cx="33" cy="33" rx="29" ry="12" transform="rotate(-22 33 33)" fill="none" stroke="#ffd696" stroke-opacity=".65" stroke-width="1.5"/>' +
  '<circle cx="33" cy="33" r="13" fill="url(#vl-sonnenlicht)"/><circle cx="59.9" cy="22.1" r="4" fill="#dfe5f3"/></svg>';

const PEGEL = '<span class="vl-pegel" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
const RILLE = '<span class="vl-rille" aria-hidden="true"><span class="vl-schweif"></span><span class="vl-komet"></span></span>';

/**
 * Bedienleiste: eine Kapsel, ab 900 px unter der Kopfzeile, darunter schwebend am unteren Rand; die Vorlage setzt
 * sie hinter die Kopfzeile. Namen der Knöpfe über aria-label, die Wörter der Stellen an den Überschriften stehen
 * als `data-`Angaben an der Leiste. `bild` ist das Kugelbild einer Körperseite; den Namen holt das Skript aus
 * Brotkrumenzeile oder Kopfzeile.
 */
export function vorlesenLeiste(sprache: Sprache, bild?: string): string {
  const w = WOERTER[sprache];
  const knopf = (aktion: string, zeichen: string, text: string, klasse: string, extra = ''): string =>
    `<button type="button" class="${klasse}" data-aktion="${aktion}" aria-label="${text}" title="${text}"${extra}>${zeichen}</button>`;
  const teil = (name: 'kurz' | 'genauer'): string =>
    `<button type="button" data-teil="${name}" data-stand="${name}" data-name="${w[name][1]}" aria-pressed="false" aria-label="${w[name][1]}">` +
    `<span class="vl-name"><b>${w[name][0]}</b> <small></small></span>${RILLE}</button>`;
  const wellen = zeichnung(`${TRICHTER}<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>`, ' class="vl-an"');
  const kreuz = zeichnung(`${TRICHTER}<path d="m22 9-6 6"/><path d="m16 9 6 6"/>`, ' class="vl-aus"');
  const zeichen = bild === undefined ? SONNENZEICHEN : `<img class="vl-bild" src="${bild}" alt="" width="66" height="66" loading="lazy">`;
  return `<div class="vorlesen-leiste" id="vorlesen-leiste" role="region" aria-label="${w.leiste}" data-anhoeren="${w.anhoeren}" data-liest="${w.liest}" data-fehler="${w.fehler}" hidden>
<div class="vl-kapsel">
<span class="vl-himmel" aria-hidden="true"><span class="vl-sterne"></span></span>
<div class="vl-was">${zeichen}<div><p class="vl-titel"><span></span></p><p class="vl-stimme">${PEGEL}<span class="vl-kennung" hidden>${w.kennung}</span></p></div></div>
<p class="vl-meldung" role="status"></p>
<button type="button" class="vl-weiter" data-aktion="weiterlesen" data-text="${w.weiterMit}" hidden>${SPIELEN}<span></span></button>
<div class="vl-knoepfe">
${knopf('zurueck', ZURUECK, w.zurueck, 'vl-glas')}
<span class="vl-sonne"><span class="vl-bahn" aria-hidden="true"></span>${knopf('pause', PAUSE + SPIELEN, w.pause, 'vl-pause', ` data-pause="${w.pause}" data-weiter="${w.weiter}"`)}</span>
${knopf('vor', VOR, w.vor, 'vl-glas')}
</div>
<div class="vl-kapitel" role="group" aria-label="${w.teil}">${teil('kurz')}${teil('genauer')}<span class="vl-einzeln" data-stand="kurz" hidden><span class="vl-name"><small></small></span>${RILLE}</span></div>
<div class="vl-rechts">
${knopf('tempo', '1&#xD7;', `${w.tempo} 1×`, 'vl-glas vl-tempo', ` data-text="${w.tempo}"`)}
<div class="vl-laut">
${knopf('stumm', wellen + kreuz, w.stumm, 'vl-glas vl-stumm', ` data-stumm-text="${w.stumm}" data-ton-text="${w.ton}"`)}
<input type="range" min="0" max="100" step="5" value="100" aria-label="${w.laut}">
</div>
${knopf('stopp', STOPP, w.stopp, 'vl-glas vl-stopp')}
</div>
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
  /** Abstand des Gelesenen zur Leiste; so weit läuft ihr Verlauf aus. */
  var RAND = 16;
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
  var knoepfeGruppe = teil('.vl-knoepfe');
  var kapitelGruppe = teil('.vl-kapitel');
  var einzeln = teil('.vl-einzeln');
  var sterne = teil('.vl-sterne');
  var titel = teil('.vl-titel span');
  var kennung = teil('.vl-kennung');
  var meldung = teil('.vl-meldung');
  var laengen = [];
  var freiZuletzt = '';

  var seitenName = document.querySelector('.brotkrumen [aria-current]') || document.querySelector('.kopf-titel');
  titel.textContent = seitenName ? seitenName.textContent.trim() : document.title;
  titel.parentNode.title = titel.textContent;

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
  if (probe.volume !== 0.5) {
    teil('.vl-laut').hidden = true;
    leiste.classList.add('vl-ohne-regler');
  }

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

  /** Abschnitte eines Teils als [von, bis); ohne Teile die ganze Seite. */
  function bereich(t) {
    if (!zweiTeile) return [0, liste.length];
    return t === 'genauer' ? [grenze, liste.length] : [teilAnfang('kurz'), grenze];
  }

  function spanne(t) {
    var b = bereich(t);
    return [daten.zeiten[b[0]][0], daten.zeiten[b[1] - 1][1]];
  }

  function minuten(sekunden) {
    var s = Math.round(sekunden);
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }

  /** „ · 0:55“ für die Aufnahme eines Teils, sonst leer. */
  function dauer(t) {
    if (!daten) return '';
    var s = spanne(t);
    return ' · ' + minuten(s[1] - s[0]);
  }

  /** Zeiten gelten, solange die Aufnahme liest (nicht mehr, wenn die Browserstimme übernommen hat). */
  function mitZeiten() { return !!daten && (!laeuft || mitAufnahme); }

  function laenge(i) {
    if (laengen[i] === undefined) laengen[i] = text(liste[i]).length;
    return laengen[i];
  }

  function laengenSumme(von, bis) {
    var summe = 0;
    for (var i = von; i < bis; i += 1) summe += laenge(i);
    return summe;
  }

  /** Wie weit der laufende Teil gelesen ist, 0 bis 1. */
  function gelesen(t) {
    if (halt) return 1;
    var b = bereich(t);
    var wert;
    if (mitAufnahme) {
      var s = spanne(t);
      wert = (audio ? audio.currentTime - s[0] : 0) / (s[1] - s[0]);
    } else {
      var hier = saetzeJetzt.length ? satz / saetzeJetzt.length : 0;
      wert = (laengenSumme(b[0], index) + (index >= b[0] ? laenge(index) * hier : 0)) / laengenSumme(b[0], b[1]);
    }
    return wert > 0 ? Math.min(wert, 1) : 0;
  }

  /** Füllung und Komet der Kapitel. */
  function stand() {
    if (!laeuft) return;
    var jetzt = teilVon(index);
    var wert = gelesen(jetzt);
    Array.prototype.forEach.call(kapitelGruppe.querySelectorAll('[data-stand]'), function (el) {
      var t = el.getAttribute('data-stand');
      var neu = (t === jetzt ? wert : (t === 'kurz' && jetzt === 'genauer' ? 1 : 0)).toFixed(4);
      if (el.style.getPropertyValue('--stand') !== neu) el.style.setProperty('--stand', neu);
    });
  }

  /**
   * Nimmt die Sterne dort aus dem Himmel, wo Schrift steht (sie sähen wie Satzzeichen aus): eine Maske mit
   * Löchern an den Stellen der Wörter, neu nach jeder Änderung der Anordnung.
   */
  function himmelFreihalten() {
    var r = sterne.getBoundingClientRect();
    var b = sterne.offsetWidth;
    var h = sterne.offsetHeight;
    if (!r.width || !b) return;
    var mass = b / r.width;
    var loecher = '';
    Array.prototype.forEach.call(leiste.querySelectorAll('.vl-titel span, .vl-kennung, .vl-name, .vl-meldung'), function (el) {
      var q = el.getBoundingClientRect();
      if (!q.width || q.width < 2 || !el.textContent.trim()) return;
      loecher += '<rect x="' + Math.round((q.left - r.left) * mass - 6) + '" y="' + Math.round((q.top - r.top) * mass - 3) +
        '" width="' + Math.round(q.width * mass + 12) + '" height="' + Math.round(q.height * mass + 6) + '" rx="8"/>';
    });
    var bild = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + b + '" height="' + h +
      '"><mask id="m"><rect width="100%" height="100%" fill="#fff"/>' + loecher + '</mask><rect width="100%" height="100%" mask="url(#m)"/></svg>') + '")';
    if (bild === freiZuletzt) return;
    freiZuletzt = bild;
    sterne.style.webkitMaskImage = bild;
    sterne.style.maskImage = bild;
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

  /** Ab 900 px ist die Leiste ein Streifen oben, darunter liegt sie unten (wie im Stylesheet). */
  function breit() { return !!(window.matchMedia && window.matchMedia('(min-width: 900px)').matches); }

  /** Was am unteren Rand verdeckt ist: die feste Leiste der Nachbarn (Wissensseiten), am Handy dazu diese hier. */
  function unterkante() {
    var nachbarn = document.querySelector('nav.leiste');
    var fest = nachbarn && window.getComputedStyle(nachbarn).position === 'fixed' ? nachbarn.offsetHeight : 0;
    return fest + (breit() ? 0 : leiste.offsetHeight || 80);
  }

  /** Höhe der Leiste für das Stylesheet: Bühne, Inhaltsverzeichnis, Sprungziele und Seitenende weichen ihr aus. */
  function raumMelden() {
    var h = leiste.hidden ? 0 : leiste.offsetHeight;
    var oben = h && breit() ? h : 0;
    var stil = document.documentElement.style;
    stil.setProperty('--vl-oben', oben + 'px');
    stil.setProperty('--vl-unten', (h - oben) + 'px');
    himmelFreihalten();
  }

  /**
   * Holt ein per Tastatur erreichtes Element unter Kopfzeile oder Leiste hervor. Die Browser tun das nicht
   * verlässlich: Ragt es schon ins Fenster, rollen manche gar nicht.
   */
  function freilegen(el) {
    if (!laeuft || document.activeElement !== el || leiste.contains(el) || el.closest('header, .nav, .navknopf')) return;
    var r = el.getBoundingClientRect();
    var h = leiste.offsetHeight;
    var oben = KOPF_HOEHE + (breit() ? h : 0);
    var unten = window.innerHeight - unterkante();
    var weg = 0;
    if (r.top < oben) weg = r.top - oben - RAND;
    else if (r.bottom > unten && r.height < unten - oben - 2 * RAND) weg = r.bottom - unten + RAND;
    if (weg) window.scrollBy({ top: weg, behavior: 'instant' });
  }

  /** Der erste Text, der im Fenster frei unter Kopfzeile und Streifen steht. */
  function anker() {
    var alle = document.querySelectorAll('main h1, main h2, main h3, main h4, main p, main li, main blockquote, footer p');
    var frei = KOPF_HOEHE + (breit() ? leiste.offsetHeight || 80 : 0);
    var erster = null;
    for (var i = 0; i < alle.length; i += 1) {
      var r = alle[i].getBoundingClientRect();
      if (!r.height || r.bottom <= KOPF_HOEHE || r.top >= window.innerHeight) continue;
      if (r.top >= frei) return alle[i];
      if (!erster) erster = alle[i];
    }
    return erster;
  }

  /**
   * Blendet die Leiste ein oder aus, ohne dass der Text im Fenster wandert. Ganz oben rückt der Inhalt
   * dagegen nach unten, damit der Streifen nichts verdeckt. Der Browser gleicht währenddessen nicht selbst aus.
   */
  function ohneSprung(aendern) {
    var el = window.pageYOffset > 0 ? anker() : null;
    var vorher = el ? el.getBoundingClientRect().top : 0;
    var stil = document.documentElement.style;
    stil.overflowAnchor = 'none';
    aendern();
    raumMelden();
    var weg = el ? el.getBoundingClientRect().top - vorher : 0;
    if (weg) window.scrollBy({ top: weg, behavior: 'instant' });
    window.setTimeout(function () { stil.overflowAnchor = ''; }, 100);
  }

  /** Rollt den gelesenen Abschnitt in die Mitte der freien Fläche; passt er nicht hinein, an ihren Anfang. */
  function markieren(el) {
    var alt = main.querySelector('.vorlesen-aktiv');
    if (alt === el) return;
    if (alt) alt.classList.remove('vorlesen-aktiv');
    if (!el) return;
    el.classList.add('vorlesen-aktiv');
    var r = el.getBoundingClientRect();
    if (!r.height) return;
    var h = leiste.offsetHeight || 80;
    var oben = KOPF_HOEHE + (breit() ? h : 0) + RAND;
    var unten = window.innerHeight - unterkante() - RAND;
    if (r.top >= oben && r.bottom <= unten) return;
    var ziel = r.height > unten - oben ? oben : oben + (unten - oben - r.height) / 2;
    var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: r.top - ziel, behavior: ruhig ? 'instant' : 'smooth' });
  }

  function benennen(el, name) {
    el.setAttribute('aria-label', name);
    el.setAttribute('title', name);
  }

  function zeigen() {
    var steht = pausiert || halt;
    pauseKnopf.classList.toggle('vl-angehalten', steht);
    leiste.classList.toggle('vl-halt', halt);
    benennen(pauseKnopf, pauseKnopf.getAttribute(steht ? 'data-weiter' : 'data-pause'));
    var wert = String(tempo).replace('.', sprache === 'de' ? ',' : '.') + '×';
    tempoKnopf.textContent = wert;
    benennen(tempoKnopf, tempoKnopf.getAttribute('data-text') + ' ' + wert);

    var laut = stumm ? 0 : lautstaerke;
    var prozent = Math.round(laut * 100);
    regler.value = String(prozent);
    regler.style.setProperty('--laut', prozent + '%');
    regler.setAttribute('aria-valuetext', prozent + ' %');
    stummKnopf.classList.toggle('vl-leise', laut === 0);
    benennen(stummKnopf, stummKnopf.getAttribute(laut === 0 ? 'data-ton-text' : 'data-stumm-text'));

    var spielt = laeuft && !steht;
    leiste.classList.toggle('vl-spielt', spielt);
    var nennen = laeuft && mitAufnahme;
    kennung.hidden = !nennen;
    leiste.classList.toggle('vl-aufnahme', nennen);
    weiterKnopf.hidden = !halt;
    if (halt) {
      var wortlaut = weiterKnopf.lastChild;
      wortlaut.textContent = weiterKnopf.getAttribute('data-text');
      if (mitAufnahme) {
        var klein = document.createElement('small');
        klein.textContent = dauer('genauer').replace(' · ', '');
        wortlaut.appendChild(document.createTextNode(' '));
        wortlaut.appendChild(klein);
      }
    }
    Array.prototype.forEach.call(kapitelGruppe.querySelectorAll('button'), function (b) {
      var t = b.getAttribute('data-teil');
      b.hidden = !zweiTeile;
      if (!zweiTeile) return;
      var zeit = mitZeiten() ? dauer(t).replace(' · ', '') : '';
      var grenzen = bereich(t);
      var sp = mitZeiten() ? spanne(t) : null;
      b.style.flexGrow = String(sp ? sp[1] - sp[0] : laengenSumme(grenzen[0], grenzen[1]));
      b.querySelector('small').textContent = zeit;
      b.setAttribute('aria-label', b.getAttribute('data-name') + (zeit ? ', ' + zeit : ''));
      b.setAttribute('aria-pressed', String(laeuft && t === teilVon(index)));
    });
    einzeln.hidden = zweiTeile;
    einzeln.querySelector('small').textContent = !zweiTeile && mitZeiten() ? dauer('kurz').replace(' · ', '') : '';
    for (var t in anhoerKnoepfe) {
      var dran = laeuft && !halt && teilVon(index) === t;
      var platz = anhoerKnoepfe[t];
      var b = platz.firstChild;
      var wort = leiste.getAttribute('data-anhoeren') + dauer(t);
      if (b.lastChild.textContent !== wort) b.lastChild.textContent = wort;
      b.setAttribute('aria-label', wort + ': ' + koepfe[t].textContent);
      platz.classList.toggle('laeuft', dran);
      platz.classList.toggle('spielt', dran && !pausiert);
    }
    stand();
    if (laeuft) himmelFreihalten();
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
    stand();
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
    stand();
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
    // Was im Halt verschwindet (schmal auch Tempo und Stumm), gibt den Fokus an „Weiter mit …“.
    var fokus = document.activeElement;
    var verliertFokus = knoepfeGruppe.contains(fokus) || (!breit() && (fokus === tempoKnopf || fokus === stummKnopf));
    zeigen();
    if (verliertFokus) weiterKnopf.focus({ preventScroll: true });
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
      sperrbildschirm(true);
      // Erst die Leiste aufbauen: Das Rollen zum Abschnitt richtet sich nach ihrer Höhe.
      index = ab;
      ohneSprung(function () {
        leiste.hidden = false;
        document.body.classList.add('vorlesen-laeuft');
        zeigen();
      });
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
    ohneSprung(function () {
      leiste.hidden = true;
      document.body.classList.remove('vorlesen-laeuft');
      zeigen();
    });
    if (fokusInLeiste) ausloeser.focus({ preventScroll: true });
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
      // Knopf und Hinweis liegen übereinander, damit beim Wechsel nichts rückt.
      var platz = document.createElement('span');
      platz.className = 'anhoeren-platz';
      platz.hidden = true;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'anhoeren';
      b.innerHTML = knopf.innerHTML + '<span></span>';
      b.addEventListener('click', function () {
        if (laeuft && !halt && teilVon(index) === t) return;
        starten(teilAnfang(t), b);
        // Der Knopf weicht dem Hinweis: Der Fokus geht an Start/Pause.
        if (laeuft) pauseKnopf.focus({ preventScroll: true });
      });
      var hinweis = document.createElement('span');
      hinweis.className = 'liest';
      hinweis.innerHTML = teil('.vl-pegel').outerHTML + '<span></span>';
      hinweis.lastChild.textContent = leiste.getAttribute('data-liest');
      platz.appendChild(b);
      platz.appendChild(hinweis);
      koepfe[t].parentNode.appendChild(platz);
      anhoerKnoepfe[t] = platz;
    });
  }

  knopf.addEventListener('click', function () {
    if (laeuft) { beenden(); return; }
    starten(startIndex(), knopf);
    if (laeuft) pauseKnopf.focus({ preventScroll: true });
  });

  leiste.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if (!b || !laeuft) return;
    var wahl = b.getAttribute('data-teil');
    if (wahl) {
      if (halt || wahl !== teilVon(index)) springen(teilAnfang(wahl));
      return;
    }
    var aktion = b.getAttribute('data-aktion');
    if (aktion === 'pause') {
      umschalten();
    } else if (aktion === 'weiterlesen') {
      springen(grenze);
      pauseKnopf.focus({ preventScroll: true });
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

  document.addEventListener('focusin', function (ev) {
    var el = ev.target;
    var sichtbar = false;
    try { sichtbar = el.matches(':focus-visible'); } catch (e) { /* Auswahl unbekannt */ }
    // Erst nach dem eigenen Rollen des Browsers messen.
    if (sichtbar && window.requestAnimationFrame) window.requestAnimationFrame(function () { freilegen(el); });
  });
  window.addEventListener('resize', raumMelden);
  // Nach dem Einschweben stehen die Wörter an ihrem Platz.
  leiste.addEventListener('animationend', himmelFreihalten);
  if (window.ResizeObserver) new window.ResizeObserver(raumMelden).observe(leiste);

  stimmeWaehlen();
  zeigen();
  if (!synth) return;
  if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', stimmeWaehlen);
  else synth.onvoiceschanged = stimmeWaehlen;
})();
</script>`;

/** Fest erzeugte Sternkachel (900 × 120) als Daten-Adresse; gleicher Bau ergibt dieselbe Datei. */
function sternkachel(): string {
  let saat = 11;
  const zufall = (): number => (saat = (saat * 16807) % 2147483647) / 2147483647;
  let punkte = '';
  for (let i = 0; i < 74; i += 1) {
    const r = zufall();
    punkte += `<circle cx="${(zufall() * 900).toFixed(1)}" cy="${(zufall() * 120).toFixed(1)}" ` +
      `r="${r > 0.93 ? 1.7 : r > 0.7 ? 1.1 : 0.65}" fill="${['#fff', '#ffe4bd', '#cfdcff'][i % 3]!}" ` +
      `opacity="${(0.35 + zufall() * 0.6).toFixed(2)}"/>`;
  }
  // Nur die Zeichen maskieren, die in url("…") stören; das hält die Kachel klein.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="120">${punkte}</svg>`.replace(/"/g, "'");
  return `data:image/svg+xml,${svg.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/#/g, '%23').replace(/:/g, '%3A')}`;
}

/** Höchste Helligkeit (relative Leuchtdichte) des Nebels, damit die Schrift auch auf hellen Körpern trägt. */
const NEBEL_HELL = 0.22;

/** Farbton eines Körpers für den Nebel: helle Töne im linearen Raum abgedunkelt, Farbton und Sättigung bleiben. */
export function nebelFarbe(hex: string): string {
  const linear = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const licht = 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
  const mass = Math.min(1, NEBEL_HELL / licht);
  return `#${linear.map((c) => c * mass)
    .map((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
    .map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Ohne eigenen Körper ein warmes Gold. */
const NEBEL = 'var(--ton-nebel, #a57c46)';
const NEBELGRUND = (links: string, rechts: string): string =>
  `radial-gradient(17rem 11rem at 3% 50%, ${links}, transparent 72%), ` +
  'radial-gradient(40rem 8rem at 46% -40%, rgb(150 178 255 / .42), transparent 72%), ' +
  `radial-gradient(30rem 12rem at 97% 135%, ${rechts}, transparent 72%), ` +
  'linear-gradient(180deg, #2c3b66 0%, #1b2647 48%, #10172f 100%)';

const WOELBUNG = 'radial-gradient(circle at 50% 12%, rgb(255 255 255 / .42), rgb(255 255 255 / .1) 46%, rgb(255 255 255 / .05) 60%, rgb(6 10 28 / .3) 100%)';
const PERLE = 'radial-gradient(circle at 36% 28%, #fff, #dfe5f3 50%, #8b96b5)';
const PERLENSCHATTEN = '0 0 0 1px rgb(255 255 255 / .3), 0 3px 8px rgb(0 0 0 / .6)';
const RINNE = 'inset 0 2px 4px rgb(0 0 0 / .7), 0 1px 0 rgb(255 255 255 / .2)';

/**
 * Markierung, Leiste und Platz am Seitenende; Markierungsfarbe wie im Kontrasttest (12 %). Die Leiste ist eine
 * Nachtkapsel mit eigenen Farben, auch auf hellen Seiten. Bewegt wird nur, während gelesen wird (`vl-spielt`),
 * und nur über `transform` und `opacity`.
 */
export const VORLESEN_CSS = `.vorlesen-knopf svg { display: block; width: 1.15em; height: 1.15em; margin: auto; }
.vorlesen-aktiv {
  background: color-mix(in srgb, var(--akzent) 12%, var(--bg));
  box-shadow: 0 0 0 0.3rem color-mix(in srgb, var(--akzent) 12%, var(--bg));
  border-radius: 0.2rem;
  scroll-margin-top: 4.5rem;
}
.vorlesen-leiste, .vorlesen-leiste * { box-sizing: border-box; }
.vorlesen-leiste {
  --vl-gold: #ffc36b;
  --vl-gold-hell: #ffe3ae;
  --vl-auf-gold: #1a1206;
  --vl-schrift: #f6f1e6;
  --vl-neben: #d5dcee;
  color-scheme: dark;
  position: fixed;
  z-index: 30;
  inset: auto 0 0;
  padding: 0 .4rem calc(.4rem + env(safe-area-inset-bottom, 0px));
  color: var(--vl-schrift);
  line-height: 1.3;
  pointer-events: none;
}
.vorlesen-leiste [hidden], .vorlesen-leiste[hidden] { display: none !important; }
/* Verlauf um die Kapsel: Beim Rollen taucht der Text weich darunter weg. */
.vorlesen-leiste::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: -1.6rem 0 0;
  background: linear-gradient(transparent, color-mix(in srgb, var(--grund, var(--bg)) 94%, transparent) 55%);
}
.vl-kapsel {
  pointer-events: auto;
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px 44px;
  grid-template-areas: "tempo tasten ton zu" "kapitel kapitel regler regler";
  align-items: center;
  row-gap: .1rem;
  max-width: 76rem;
  margin: 0 auto;
  padding: .3rem .6rem .1rem;
  border: 1px solid transparent;
  border-radius: 24px;
  background: ${NEBELGRUND('rgb(214 160 90 / .4)', 'rgb(214 160 90 / .35)')};
  background: ${NEBELGRUND(`color-mix(in srgb, ${NEBEL} 48%, transparent)`, `color-mix(in srgb, ${NEBEL} 40%, transparent)`)};
  background-origin: border-box;
  box-shadow: 0 0 0 1px rgb(255 214 150 / .38), inset 0 1px 0 rgb(255 255 255 / .34), inset 0 -14px 26px rgb(4 7 20 / .5),
    0 18px 40px rgb(2 5 16 / .55), 0 0 54px color-mix(in srgb, var(--ton, #d6a05a) 26%, transparent);
  animation: vl-auf-unten .7s cubic-bezier(.2, 1.1, .3, 1) both;
}
.vorlesen-leiste p { margin: 0; }

/* Sterne und wandernder Lichtschein hinter den Bedienteilen */
.vl-himmel { position: absolute; z-index: -1; inset: 0; overflow: hidden; border-radius: inherit; }
.vl-sterne { position: absolute; inset: 0; overflow: hidden; mask-size: 100% 100%; -webkit-mask-size: 100% 100%; }
.vl-sterne::before {
  content: "";
  position: absolute;
  inset: 0 -900px 0 0;
  background: url("${sternkachel()}") 0 0 / 900px 120px repeat-x;
  opacity: .62;
  animation: vl-drift 60s linear infinite paused;
}
.vl-himmel::after {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 34%;
  background: linear-gradient(100deg, transparent, rgb(255 238 205 / .1) 50%, transparent);
  transform: translateX(-110%);
  animation: vl-schein 7s ease-in-out infinite paused;
}
.vl-spielt .vl-sterne::before, .vl-spielt .vl-himmel::after { animation-play-state: running; }

/* Wer liest was; schmal nur die Kennzeichnung der Aufnahme als Zeile am Fuß */
.vl-was { display: none; align-items: center; gap: .8rem; min-width: 0; }
.vl-aufnahme .vl-was { display: flex; grid-column: 1 / -1; grid-row: 3; justify-content: center; margin: -.1rem 0 .15rem; }
.vl-was > div { min-width: 0; }
.vl-bild {
  display: none;
  flex: none;
  width: 66px;
  height: 66px;
  margin: -8px 0 -8px -4px;
  object-fit: contain;
  filter: drop-shadow(0 0 14px color-mix(in srgb, var(--ton, #d6a05a) 55%, transparent)) drop-shadow(0 6px 8px rgb(0 0 0 / .5));
}
.vorlesen-leiste p.vl-titel {
  display: none;
  overflow: hidden;
  font-family: var(--zier, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif);
  font-size: 1.2rem;
  line-height: 1.15;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-shadow: 0 1px 8px rgb(0 0 0 / .5);
}
.vorlesen-leiste p.vl-stimme { display: flex; align-items: center; gap: .45rem; font-size: .75rem; color: var(--vl-neben); white-space: nowrap; }
.vl-pegel { display: inline-flex; flex: none; align-items: flex-end; gap: 2px; height: 13px; }
.vl-pegel i { width: 3px; height: 100%; border-radius: 2px; background: linear-gradient(var(--vl-gold-hell, currentColor), var(--vl-gold, currentColor)); transform: scaleY(.22); transform-origin: 50% 100%; }
.vl-spielt .vl-pegel i, .anhoeren-platz.spielt .vl-pegel i { animation: vl-pegel 1.1s ease-in-out infinite alternate; }
.vl-pegel i:nth-child(2) { animation-delay: -.45s !important; }
.vl-pegel i:nth-child(3) { animation-delay: -.8s !important; }
.vl-pegel i:nth-child(4) { animation-delay: -.2s !important; }
.vorlesen-leiste p.vl-meldung { grid-column: 1 / -1; grid-row: 4; padding: .2rem 0; text-align: center; font-size: .875rem; }
.vorlesen-leiste p.vl-meldung:empty { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; }

/* Bedienteile: gewölbtes Glas, gedrückt eingesenkt. Der durchsichtige Rand wird bei erzwungenen Farben sichtbar. */
.vorlesen-leiste button {
  position: relative;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 1px solid transparent;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.vorlesen-leiste :focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.vorlesen-leiste svg:not(.vl-bild) { display: block; flex: none; width: 1.3rem; height: 1.3rem; }
.vl-knoepfe { grid-area: tasten; display: flex; align-items: center; justify-content: center; gap: clamp(0px, 2vw, .6rem); }
.vorlesen-leiste .vl-glas {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: ${WOELBUNG};
  box-shadow: inset 0 1px 1px rgb(255 255 255 / .5), inset 0 -6px 10px rgb(4 8 24 / .42), 0 0 0 1px rgb(200 215 255 / .2), 0 5px 12px rgb(2 5 18 / .5);
  transition: transform .18s;
}
.vl-glas::after {
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgb(255 208 135 / .75), 0 9px 18px rgb(2 5 18 / .5), 0 0 20px rgb(255 195 107 / .45);
  opacity: 0;
  pointer-events: none;
  transition: opacity .25s;
}
.vorlesen-leiste .vl-glas:hover { transform: translateY(-2px); }
.vl-glas:hover::after { opacity: 1; }
.vorlesen-leiste .vl-glas:active { transform: translateY(1px); box-shadow: inset 0 3px 8px rgb(2 5 18 / .7), 0 0 0 1px rgb(255 208 135 / .6); }
.vorlesen-leiste .vl-tempo { grid-area: tempo; font-size: .9rem; font-weight: 600; font-variant-numeric: tabular-nums; }

/* Start/Pause: kleine Sonne mit Umlaufbahn */
.vl-sonne { position: relative; flex: none; width: 66px; height: 66px; }
.vl-sonne::before {
  content: "";
  position: absolute;
  inset: 7px;
  border-radius: 50%;
  box-shadow: 0 0 40px 4px rgb(255 185 90 / .75);
  opacity: 0;
  animation: vl-glut 3.2s ease-in-out infinite alternate paused;
}
.vorlesen-leiste .vl-pause {
  position: absolute;
  inset: 7px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: var(--vl-auf-gold);
  background: radial-gradient(circle at 36% 26%, #fffbee 0, #ffe5ab 20%, #ffc36b 50%, #ec9f3b 78%, #b9651a 100%);
  box-shadow: inset 0 -5px 10px rgb(120 50 0 / .45), inset 0 2px 3px rgb(255 255 255 / .7), 0 0 22px rgb(255 180 80 / .55), 0 6px 16px rgb(0 0 0 / .45);
  transition: transform .2s;
}
.vorlesen-leiste .vl-pause:hover { transform: scale(1.07); }
.vorlesen-leiste .vl-pause:active { transform: scale(.96); }
.vorlesen-leiste .vl-pause svg { width: 1.7rem; height: 1.7rem; }
.vorlesen-leiste .vl-pause .vl-steht, .vorlesen-leiste .vl-angehalten .vl-laeuft { display: none; }
.vorlesen-leiste .vl-angehalten .vl-steht { display: block; }
.vl-bahn { position: absolute; inset: 0; border: 1.5px solid rgb(255 214 150 / .42); border-radius: 50%; pointer-events: none; animation: vl-umlauf 6s linear infinite paused; }
.vl-bahn::after {
  content: "";
  position: absolute;
  left: 50%;
  top: -5.5px;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff, #cfd6e8 55%, #7d88a6);
  box-shadow: 0 0 9px rgb(220 230 255 / .8);
}
.vl-spielt .vl-sonne::before, .vl-spielt .vl-bahn { animation-play-state: running; }

/* Fortschritt: je Teil eine Rille, der Komet zieht über die Bahn */
.vl-kapitel { grid-area: kapitel; display: flex; gap: .7rem; min-width: 0; margin-right: .8rem; }
.vorlesen-leiste .vl-kapitel button, .vl-einzeln {
  position: relative;
  flex: 1 1 0;
  min-width: max-content;
  min-height: 48px;
  padding: 0 .1rem 1.15rem;
  text-align: left;
  font-size: .84rem;
  color: var(--vl-neben);
  white-space: nowrap;
}
.vl-einzeln { display: flex; align-items: center; min-width: 0; }
.vl-name b { font-weight: 600; }
.vl-name small { margin-left: .15rem; font-size: .74rem; font-variant-numeric: tabular-nums; }
.vorlesen-leiste .vl-kapitel button:hover, .vorlesen-leiste .vl-kapitel button[aria-pressed="true"] { color: var(--vl-schrift); }
.vl-rille {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 6px;
  height: 9px;
  container-type: inline-size;
  border-radius: 9px;
  background: rgb(4 8 26 / .62);
  box-shadow: ${RINNE};
}
.vl-kapitel button:hover .vl-rille { box-shadow: ${RINNE}, 0 0 0 1px rgb(255 208 135 / .6), 0 0 16px rgb(255 195 107 / .3); }
.vl-schweif {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, rgb(255 160 60 / .3), #ffc36b 70%, #fff2d2);
  box-shadow: 0 0 14px rgb(255 190 95 / .55);
  transform: scaleX(var(--stand, 0));
  transform-origin: 0 50%;
}
.vl-komet {
  display: none;
  position: absolute;
  left: -9.5px;
  top: 50%;
  width: 19px;
  height: 19px;
  margin-top: -9.5px;
  border: 1px solid transparent;
  border-radius: 50%;
  background: radial-gradient(circle at 36% 30%, #fff, #ffe9bd 45%, #ffc36b 80%);
  box-shadow: 0 0 0 3px rgb(255 214 150 / .22), 0 0 13px 2px rgb(255 200 115 / .85);
  transform: translateX(calc(var(--stand, 0) * 100cqw));
}
[aria-pressed="true"] .vl-komet, .vl-einzeln .vl-komet { display: block; }

/* Lautstärke, Tempo, Schließen */
.vl-rechts, .vl-laut { display: contents; }
.vorlesen-leiste .vl-stumm { grid-area: ton; }
.vorlesen-leiste .vl-stopp { grid-area: zu; justify-self: end; }
.vl-laut .vl-aus, .vl-laut .vl-leise .vl-an { display: none !important; }
.vl-laut .vl-leise .vl-aus { display: block !important; }
.vl-laut input {
  -webkit-appearance: none;
  appearance: none;
  grid-area: regler;
  justify-self: end;
  align-self: end;
  width: 5.6rem;
  height: 44px;
  margin: 0 0 -9px;
  background: none;
  cursor: pointer;
}
.vl-laut input::-webkit-slider-runnable-track { height: 9px; border-radius: 9px; background: linear-gradient(90deg, rgb(255 157 60 / .2), #ffc36b) 0 0 / var(--laut, 100%) 100% no-repeat, rgb(4 8 26 / .62); box-shadow: ${RINNE}; }
.vl-laut input::-moz-range-track { height: 9px; border-radius: 9px; background: rgb(4 8 26 / .62); box-shadow: ${RINNE}; }
.vl-laut input::-moz-range-progress { height: 9px; border-radius: 9px; background: linear-gradient(90deg, rgb(255 157 60 / .33), #ffc36b); }
.vl-laut input::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: -6.5px; border-radius: 50%; background: ${PERLE}; box-shadow: ${PERLENSCHATTEN}; }
.vl-laut input::-moz-range-thumb { width: 22px; height: 22px; border: 0; border-radius: 50%; background: ${PERLE}; box-shadow: ${PERLENSCHATTEN}; }

/* Halt nach „Kurz erklärt“: Die Sonne wächst an ihrem Platz zum Knopf */
.vorlesen-leiste .vl-weiter {
  grid-area: weiter;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .45rem;
  min-height: 52px;
  margin: .45rem .5rem .7rem 0;
  padding: 0 .8rem;
  border-radius: 99px;
  color: var(--vl-auf-gold);
  font-size: clamp(.84rem, 3.8vw, 1rem);
  font-weight: 650;
  white-space: nowrap;
  background: radial-gradient(120% 160% at 22% -10%, #fffbee 0, #ffe2a4 22%, #ffc36b 55%, #e2912f 100%);
  box-shadow: inset 0 -6px 12px rgb(120 50 0 / .35), inset 0 2px 3px rgb(255 255 255 / .75), 0 0 18px rgb(255 185 90 / .55), 0 8px 18px rgb(0 0 0 / .45);
  animation: vl-wachsen .6s cubic-bezier(.2, 1.2, .3, 1) both;
  transition: transform .2s;
}
.vl-weiter::after {
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  box-shadow: 0 0 0 5px rgb(255 200 115 / .2), 0 0 26px rgb(255 185 90 / .85);
  opacity: 0;
  pointer-events: none;
  animation: vl-rufen 2.4s ease-in-out .6s 4;
}
.vorlesen-leiste .vl-weiter:hover { transform: scale(1.03); }
.vl-weiter small { font-weight: 500; }
.vl-halt .vl-kapsel { grid-template-areas: "weiter weiter weiter zu" "kapitel kapitel regler regler"; }
.vorlesen-leiste.vl-halt .vl-knoepfe, .vorlesen-leiste.vl-halt .vl-tempo, .vorlesen-leiste.vl-halt .vl-stumm { display: none; }
/* Ohne einstellbare Lautstärke */
.vl-ohne-regler .vl-kapsel { grid-template-columns: 44px minmax(0, 1fr) 44px; grid-template-areas: "tempo tasten zu" "kapitel kapitel kapitel"; }
.vl-ohne-regler.vl-halt .vl-kapsel { grid-template-areas: "weiter weiter zu" "kapitel kapitel kapitel"; }
@media (max-width: 359px) {
  .vl-kapitel { gap: .5rem; margin-right: .4rem; }
  .vl-laut input { width: 4.4rem; }
  .vl-weiter svg { display: none !important; }
  .vorlesen-leiste { padding-inline: .25rem; }
  .vl-kapsel { padding-inline: .3rem; }
  .vl-sonne { width: 58px; height: 58px; }
  .vl-sonne::before, .vorlesen-leiste .vl-pause { inset: 6px; }
}
html { scroll-padding-bottom: var(--vl-unten, 0px); }
body.vorlesen-laeuft { padding-bottom: var(--vl-unten, 0px); }

@media (min-width: 900px) {
  .vorlesen-leiste { position: sticky; z-index: 19; top: 60px; inset: 60px auto auto; grid-column: 1 / -1; padding: .6rem clamp(.75rem, 3vw, 2rem) 0; }
  .vorlesen-leiste::before { inset: 0 0 -1.1rem; background: linear-gradient(color-mix(in srgb, var(--grund, var(--bg)) 94%, transparent) 62%, transparent); }
  .vl-kapsel, .vl-halt .vl-kapsel, .vl-ohne-regler .vl-kapsel, .vl-ohne-regler.vl-halt .vl-kapsel {
    grid-template-columns: minmax(0, 15rem) auto minmax(12rem, 1fr) auto;
    grid-template-areas: none;
    column-gap: 1.4rem;
    min-height: 84px;
    padding: .55rem 1.1rem .55rem .7rem;
    border-radius: 26px;
    background: ${NEBELGRUND(`color-mix(in srgb, ${NEBEL} 66%, transparent)`, `color-mix(in srgb, ${NEBEL} 52%, transparent)`)};
    animation-name: vl-auf;
  }
  .vl-kapsel > :is(.vl-was, .vl-weiter, .vl-knoepfe, .vl-kapitel, .vl-rechts) { grid-area: auto; grid-row: 1; }
  .vl-was, .vl-aufnahme .vl-was { display: flex; grid-column: auto; justify-content: flex-start; margin: 0; }
  .vl-bild { display: block; }
  .vorlesen-leiste p.vl-titel { display: block; }
  .vorlesen-leiste p.vl-stimme { margin-top: .2rem; font-size: .78rem; }
  .vorlesen-leiste p.vl-meldung { grid-row: 2; }
  .vl-knoepfe { gap: .55rem; }
  .vl-sonne { width: 76px; height: 76px; margin: -4px .35rem; }
  .vl-sonne::before, .vorlesen-leiste .vl-pause { inset: 9px; }
  .vl-kapitel { gap: .9rem; margin: 0; }
  .vorlesen-leiste .vl-kapitel button, .vl-einzeln { min-width: max-content; font-size: .9rem; }
  .vorlesen-leiste .vl-kapitel button { min-width: max(6.4rem, max-content); }
  .vl-name small { margin-left: .4rem; font-size: .78rem; }
  .vl-rechts, .vorlesen-leiste .vl-laut { display: flex; align-items: center; gap: .55rem; }
  .vorlesen-leiste .vl-tempo, .vorlesen-leiste .vl-stumm, .vorlesen-leiste .vl-stopp { grid-area: auto; }
  .vl-laut input { grid-area: auto; align-self: center; width: 7.2rem; margin: 0; }
  .vorlesen-leiste.vl-halt .vl-tempo, .vorlesen-leiste.vl-halt .vl-stumm { display: grid; }
  .vorlesen-leiste .vl-weiter { min-height: 56px; margin: 0; padding: 0 1.5rem 0 1.2rem; gap: .7rem; font-size: 1rem;
    box-shadow: inset 0 -6px 12px rgb(120 50 0 / .35), inset 0 2px 3px rgb(255 255 255 / .75), 0 0 30px rgb(255 185 90 / .6), 0 8px 18px rgb(0 0 0 / .45); }
  /* Sprungziele landen unter der Leiste. Am Ziel statt als Rollabstand der Seite: Der griffe auch
     beim Fokus in der haftenden Leiste und rollte die Seite dabei. */
  body.vorlesen-laeuft :is(main.inhalt :is(h2, h3, h4)[id], li.ereignis) { scroll-margin-top: calc(4.5rem + var(--vl-oben, 0px)); }
}
@media (min-width: 900px) and (max-width: 1199px) {
  .vl-kapsel, .vl-halt .vl-kapsel, .vl-ohne-regler .vl-kapsel, .vl-ohne-regler.vl-halt .vl-kapsel { grid-template-columns: minmax(0, 11rem) auto minmax(11rem, 1fr) auto; column-gap: .75rem; }
  .vl-bild { width: 48px; height: 48px; margin-block: 0; }
  .vl-was { gap: .5rem; }
  .vorlesen-leiste p.vl-titel { font-size: 1.05rem; }
  .vorlesen-leiste p.vl-stimme { gap: .3rem; font-size: .72rem; }
  .vl-knoepfe { gap: .3rem; }
  .vl-sonne { margin-inline: 0; }
  .vl-rechts, .vorlesen-leiste .vl-laut { gap: .4rem; }
  .vl-laut input { width: 4.5rem; }
  .vl-kapitel { gap: .6rem; }
  .vorlesen-leiste .vl-kapitel button { min-width: max-content; }
  .vorlesen-leiste .vl-weiter { padding: 0 1rem; gap: .5rem; font-size: .92rem; }
  .vorlesen-leiste.vl-halt .vl-was > div { display: none; }
}
@keyframes vl-auf { from { opacity: 0; transform: translateY(-1.4rem) scale(.965); } }
@keyframes vl-auf-unten { from { opacity: 0; transform: translateY(1.6rem) scale(.97); } }
@keyframes vl-drift { to { transform: translateX(-900px); } }
@keyframes vl-schein { 0% { transform: translateX(-110%); } 45%, 100% { transform: translateX(420%); } }
@keyframes vl-pegel { 0% { transform: scaleY(.25); } 35% { transform: scaleY(.95); } 65% { transform: scaleY(.45); } 100% { transform: scaleY(1); } }
@keyframes vl-umlauf { to { transform: rotate(360deg); } }
@keyframes vl-glut { to { opacity: 1; } }
@keyframes vl-wachsen { from { opacity: 0; transform: scaleX(.3); } }
@keyframes vl-rufen { 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .vorlesen-leiste, .vorlesen-leiste *, .vorlesen-leiste *::before, .vorlesen-leiste *::after, .anhoeren-platz * { animation: none !important; transition: none !important; }
}
@supports not (background: color-mix(in srgb, red 50%, blue)) {
  .vorlesen-aktiv { outline: 2px solid var(--akzent); outline-offset: 0.2rem; }
  .vorlesen-leiste::before { background: var(--grund, var(--bg)); }
}
@media (forced-colors: active) {
  .vorlesen-aktiv { outline: 2px solid Highlight; }
  .vorlesen-leiste::before, .vl-himmel, .vl-bahn, .vl-sonne::before, .vl-glas::after, .vl-weiter::after { display: none; }
  .vl-kapsel { background: Canvas; border-color: CanvasText; }
  .vorlesen-leiste button { border-color: ButtonText; }
  .vorlesen-leiste .vl-kapitel button { border-color: transparent; }
  .vorlesen-leiste .vl-kapitel button[aria-pressed="true"] { border-color: Highlight; }
  .vl-rille { outline: 1px solid CanvasText; }
  .vl-schweif, .vl-pegel i { forced-color-adjust: none; background: Highlight; }
  .vl-komet { forced-color-adjust: none; border-color: CanvasText; background: Highlight; }
  .vl-laut input { -webkit-appearance: auto; appearance: auto; }
}
@media print {
  .vorlesen-leiste { display: none; }
  .vorlesen-aktiv { background: none; box-shadow: none; }
}
`;
