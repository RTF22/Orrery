/**
 * Finsternisse 2026 bis 2035 als feste Ereignisliste (Sonnenfinsternisse aller
 * Arten, Mondfinsternisse nur total und partiell, keine Halbschattenfinsternisse).
 *
 * Quelle: Fred Espenak, NASA GSFC, Eclipse Web Site: Dekadentabellen
 * https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2021.html und .../SEdecade2031.html
 * sowie .../LEdecade/LEdecade2021.html und .../LEdecade2031.html (Datum und
 * Terrestrische Zeit der größten Finsternis, Art) und die Kataloge
 * https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html und
 * https://eclipse.gsfc.nasa.gov/LEcat5/LE2001-2100.html (ΔT in Sekunden).
 * Die Sichtbarkeitssätze sind eine eigene knappe Zusammenfassung der
 * Regionenangaben der Tabellen.
 *
 * Namensnennung, wie von der Quelle verlangt:
 * "Eclipse Predictions by Fred Espenak, NASA's GSFC"
 *
 * Importfrei, damit scripts/ereignisse-bauen.ts die Datei unter Node laden kann.
 * Die Zeit UTC ergibt sich aus der Terrestrischen Zeit des Kanons minus dessen ΔT.
 */

export type EreignisArt =
  | 'sonne-total' | 'sonne-ringfoermig' | 'sonne-hybrid' | 'sonne-partiell'
  | 'mond-total' | 'mond-partiell';

export interface Ereignis {
  /** `sofi-JJJJ-MM-TT` bzw. `mofi-JJJJ-MM-TT` (Datum der größten Finsternis in TD). */
  readonly kennung: string;
  readonly art: EreignisArt;
  /** Größte Finsternis laut Kanon, Terrestrische Zeit, ISO ohne Zone: `2027-08-02T10:07:50`. */
  readonly maximumTd: string;
  /** ΔT des Kanons in Sekunden für dieses Ereignis. */
  readonly deltaTSek: number;
  /** Ein kurzer Satz, wo die Finsternis zu sehen ist. */
  readonly sichtbar: { readonly de: string; readonly en: string };
}

export const EREIGNISSE: readonly Ereignis[] = [
  { kennung: 'sofi-2026-02-17', art: 'sonne-ringfoermig', maximumTd: '2026-02-17T12:13:05', deltaTSek: 75,
    sichtbar: { de: 'Ringförmig nur über der Antarktis; partiell in Südargentinien, Südchile, im südlichen Afrika.',
      en: 'Annular over Antarctica only; partial in southern Argentina and Chile, southern Africa.' } },
  { kennung: 'mofi-2026-03-03', art: 'mond-total', maximumTd: '2026-03-03T11:34:52', deltaTSek: 75,
    sichtbar: { de: 'Ostasien, Australien, Pazifik und Amerika.',
      en: 'East Asia, Australia, the Pacific and the Americas.' } },
  { kennung: 'sofi-2026-08-12', art: 'sonne-total', maximumTd: '2026-08-12T17:47:05', deltaTSek: 75,
    sichtbar: { de: 'Totalität über Arktis, Grönland, Island und Spanien; partiell in Europa, Westafrika, Nordamerika.',
      en: 'Totality over the Arctic, Greenland, Iceland and Spain; partial in Europe, West Africa, North America.' } },
  { kennung: 'mofi-2026-08-28', art: 'mond-partiell', maximumTd: '2026-08-28T04:14:04', deltaTSek: 75,
    sichtbar: { de: 'Ostpazifik, Amerika, Europa und Afrika.',
      en: 'The eastern Pacific, the Americas, Europe and Africa.' } },
  { kennung: 'sofi-2027-02-06', art: 'sonne-ringfoermig', maximumTd: '2027-02-06T16:00:47', deltaTSek: 76,
    sichtbar: { de: 'Ringförmig über Chile, Argentinien und dem Atlantik; partiell in Südamerika, Antarktis, Südwestafrika.',
      en: 'Annular over Chile, Argentina and the Atlantic; partial in South America, Antarctica, southwest Africa.' } },
  { kennung: 'sofi-2027-08-02', art: 'sonne-total', maximumTd: '2027-08-02T10:07:49', deltaTSek: 76,
    sichtbar: { de: 'Totalität von Marokko und Spanien über Ägypten bis Somalia; partiell in Afrika, Europa, Westasien.',
      en: 'Totality from Morocco and Spain across Egypt to Somalia; partial in Africa, Europe, western Asia.' } },
  { kennung: 'mofi-2028-01-12', art: 'mond-partiell', maximumTd: '2028-01-12T04:14:13', deltaTSek: 76,
    sichtbar: { de: 'Amerika, Europa und Afrika.',
      en: 'The Americas, Europe and Africa.' } },
  { kennung: 'sofi-2028-01-26', art: 'sonne-ringfoermig', maximumTd: '2028-01-26T15:08:58', deltaTSek: 76,
    sichtbar: { de: 'Ringförmig über Ecuador, Peru, Brasilien, Spanien und Portugal; partiell in Amerika, Westeuropa.',
      en: 'Annular over Ecuador, Peru, Brazil, Spain and Portugal; partial in the Americas, western Europe.' } },
  { kennung: 'mofi-2028-07-06', art: 'mond-partiell', maximumTd: '2028-07-06T18:20:57', deltaTSek: 77,
    sichtbar: { de: 'Europa, Afrika, Asien und Australien.',
      en: 'Europe, Africa, Asia and Australia.' } },
  { kennung: 'sofi-2028-07-22', art: 'sonne-total', maximumTd: '2028-07-22T02:56:39', deltaTSek: 77,
    sichtbar: { de: 'Totalität über Australien und Neuseeland; partiell in Südostasien und Indonesien.',
      en: 'Totality over Australia and New Zealand; partial in Southeast Asia and the East Indies.' } },
  { kennung: 'mofi-2028-12-31', art: 'mond-total', maximumTd: '2028-12-31T16:53:15', deltaTSek: 77,
    sichtbar: { de: 'Europa, Afrika, Asien, Australien und Pazifik.',
      en: 'Europe, Africa, Asia, Australia and the Pacific.' } },
  { kennung: 'sofi-2029-01-14', art: 'sonne-partiell', maximumTd: '2029-01-14T17:13:47', deltaTSek: 77,
    sichtbar: { de: 'Partiell in Nord- und Mittelamerika.',
      en: 'Partial in North and Central America.' } },
  { kennung: 'sofi-2029-06-12', art: 'sonne-partiell', maximumTd: '2029-06-12T04:06:13', deltaTSek: 77,
    sichtbar: { de: 'Partiell in der Arktis, Skandinavien, Alaska, Nordasien und Nordkanada.',
      en: 'Partial in the Arctic, Scandinavia, Alaska, northern Asia and northern Canada.' } },
  { kennung: 'mofi-2029-06-26', art: 'mond-total', maximumTd: '2029-06-26T03:23:22', deltaTSek: 77,
    sichtbar: { de: 'Amerika, Europa, Afrika und Naher Osten.',
      en: 'The Americas, Europe, Africa and the Middle East.' } },
  { kennung: 'sofi-2029-07-11', art: 'sonne-partiell', maximumTd: '2029-07-11T15:37:18', deltaTSek: 77,
    sichtbar: { de: 'Partiell nur im südlichen Chile und Argentinien.',
      en: 'Partial only in southern Chile and Argentina.' } },
  { kennung: 'sofi-2029-12-05', art: 'sonne-partiell', maximumTd: '2029-12-05T15:03:57', deltaTSek: 77,
    sichtbar: { de: 'Partiell in Südargentinien, Südchile und der Antarktis.',
      en: 'Partial in southern Argentina, southern Chile and Antarctica.' } },
  { kennung: 'mofi-2029-12-20', art: 'mond-total', maximumTd: '2029-12-20T22:43:12', deltaTSek: 78,
    sichtbar: { de: 'Amerika, Europa, Afrika und Asien.',
      en: 'The Americas, Europe, Africa and Asia.' } },
  { kennung: 'sofi-2030-06-01', art: 'sonne-ringfoermig', maximumTd: '2030-06-01T06:29:13', deltaTSek: 78,
    sichtbar: { de: 'Ringförmig von Algerien über Griechenland und die Türkei bis Japan; partiell in Europa, Asien, Arktis.',
      en: 'Annular from Algeria across Greece and Turkey to Japan; partial in Europe, Asia, the Arctic.' } },
  { kennung: 'mofi-2030-06-15', art: 'mond-partiell', maximumTd: '2030-06-15T18:34:34', deltaTSek: 78,
    sichtbar: { de: 'Europa, Afrika, Asien und Australien.',
      en: 'Europe, Africa, Asia and Australia.' } },
  { kennung: 'sofi-2030-11-25', art: 'sonne-total', maximumTd: '2030-11-25T06:51:37', deltaTSek: 78,
    sichtbar: { de: 'Totalität über Botswana, Südafrika und Australien; partiell im südlichen Afrika, Indischen Ozean, Antarktis.',
      en: 'Totality over Botswana, South Africa and Australia; partial in southern Africa, the Indian Ocean, Antarctica.' } },
  { kennung: 'sofi-2031-05-21', art: 'sonne-ringfoermig', maximumTd: '2031-05-21T07:16:04', deltaTSek: 78,
    sichtbar: { de: 'Ringförmig von Angola über Südindien bis Indonesien; partiell in Afrika, Südasien, Australien.',
      en: 'Annular from Angola across southern India to Indonesia; partial in Africa, southern Asia, Australia.' } },
  { kennung: 'sofi-2031-11-14', art: 'sonne-hybrid', maximumTd: '2031-11-14T21:07:30', deltaTSek: 79,
    sichtbar: { de: 'Ringförmig und total über dem Pazifik bis Panama; partiell im Süden der USA, Mittelamerika.',
      en: 'Annular and total over the Pacific to Panama; partial in the southern US and Central America.' } },
  { kennung: 'mofi-2032-04-25', art: 'mond-total', maximumTd: '2032-04-25T15:14:51', deltaTSek: 79,
    sichtbar: { de: 'Ostafrika, Asien, Australien und Pazifik.',
      en: 'East Africa, Asia, Australia and the Pacific.' } },
  { kennung: 'sofi-2032-05-09', art: 'sonne-ringfoermig', maximumTd: '2032-05-09T13:26:42', deltaTSek: 79,
    sichtbar: { de: 'Ringförmig nur über dem Südatlantik; partiell im südlichen Südamerika und im südlichen Afrika.',
      en: 'Annular over the South Atlantic only; partial in southern South America and southern Africa.' } },
  { kennung: 'mofi-2032-10-18', art: 'mond-total', maximumTd: '2032-10-18T19:03:40', deltaTSek: 79,
    sichtbar: { de: 'Afrika, Europa, Asien und Australien.',
      en: 'Africa, Europe, Asia and Australia.' } },
  { kennung: 'sofi-2032-11-03', art: 'sonne-partiell', maximumTd: '2032-11-03T05:34:12', deltaTSek: 79,
    sichtbar: { de: 'Partiell in Asien.',
      en: 'Partial in Asia.' } },
  { kennung: 'sofi-2033-03-30', art: 'sonne-total', maximumTd: '2033-03-30T18:02:35', deltaTSek: 80,
    sichtbar: { de: 'Totalität über Ostrussland und Alaska; partiell in Nordamerika.',
      en: 'Totality over eastern Russia and Alaska; partial in North America.' } },
  { kennung: 'mofi-2033-04-14', art: 'mond-total', maximumTd: '2033-04-14T19:13:51', deltaTSek: 80,
    sichtbar: { de: 'Europa, Afrika, Asien und Australien.',
      en: 'Europe, Africa, Asia and Australia.' } },
  { kennung: 'sofi-2033-09-23', art: 'sonne-partiell', maximumTd: '2033-09-23T13:54:31', deltaTSek: 80,
    sichtbar: { de: 'Partiell im südlichen Südamerika und in der Antarktis.',
      en: 'Partial in southern South America and Antarctica.' } },
  { kennung: 'mofi-2033-10-08', art: 'mond-total', maximumTd: '2033-10-08T10:56:23', deltaTSek: 80,
    sichtbar: { de: 'Asien, Australien, Pazifik und Amerika.',
      en: 'Asia, Australia, the Pacific and the Americas.' } },
  { kennung: 'sofi-2034-03-20', art: 'sonne-total', maximumTd: '2034-03-20T10:18:45', deltaTSek: 80,
    sichtbar: { de: 'Totalität von Nigeria über Ägypten und Saudi-Arabien bis China; partiell in Afrika, Europa, Westasien.',
      en: 'Totality from Nigeria across Egypt and Saudi Arabia to China; partial in Africa, Europe, western Asia.' } },
  { kennung: 'sofi-2034-09-12', art: 'sonne-ringfoermig', maximumTd: '2034-09-12T16:19:27', deltaTSek: 81,
    sichtbar: { de: 'Ringförmig über Chile, Bolivien, Argentinien, Paraguay und Brasilien; partiell in Mittel- und Südamerika.',
      en: 'Annular over Chile, Bolivia, Argentina, Paraguay and Brazil; partial in Central and South America.' } },
  { kennung: 'mofi-2034-09-28', art: 'mond-partiell', maximumTd: '2034-09-28T02:47:37', deltaTSek: 81,
    sichtbar: { de: 'Amerika, Europa und Afrika.',
      en: 'The Americas, Europe and Africa.' } },
  { kennung: 'sofi-2035-03-09', art: 'sonne-ringfoermig', maximumTd: '2035-03-09T23:05:53', deltaTSek: 81,
    sichtbar: { de: 'Ringförmig über Neuseeland und dem Pazifik; partiell in Australien, Südpazifik, Antarktis, Mexiko.',
      en: 'Annular over New Zealand and the Pacific; partial in Australia, the South Pacific, Antarctica, Mexico.' } },
  { kennung: 'mofi-2035-08-19', art: 'mond-partiell', maximumTd: '2035-08-19T01:12:15', deltaTSek: 81,
    sichtbar: { de: 'Amerika, Europa, Afrika und Naher Osten.',
      en: 'The Americas, Europe, Africa and the Middle East.' } },
  { kennung: 'sofi-2035-09-02', art: 'sonne-total', maximumTd: '2035-09-02T01:56:46', deltaTSek: 81,
    sichtbar: { de: 'Totalität über China, Korea, Japan und dem Pazifik; partiell in Ostasien.',
      en: 'Totality over China, Korea, Japan and the Pacific; partial in East Asia.' } },
];

export function ereignisZuKennung(kennung: string): Ereignis | undefined {
  return EREIGNISSE.find((e) => e.kennung === kennung);
}

/** Größte Finsternis in UTC als Unix-Millisekunden: TD − ΔT des Kanons. */
export function maximumUtcMs(e: Ereignis): number {
  return Date.parse(`${e.maximumTd}Z`) - e.deltaTSek * 1000;
}

/** Fragment eines Ereignislinks, etwa `#event=sofi-2027-08-02&lang=de`. */
export function ereignisFragment(kennung: string, sprache: 'de' | 'en'): string {
  return `#event=${kennung}&lang=${sprache}`;
}

export function istSonnenfinsternis(e: Ereignis): boolean {
  return e.art.startsWith('sonne-');
}
