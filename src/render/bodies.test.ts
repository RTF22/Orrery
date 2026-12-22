// @vitest-environment jsdom
// createBodyViews lädt selbst keine Texturen mehr — das übernimmt scene.ts
// über den KTX2-Lader (texturen.ts), der hier nicht mit aufgebaut wird.
// Geprüft werden Material, Shader-Einbau, Uniforms und setzeTextur().
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import {
  pickRadiusUnits, MIN_RADIUS_UNITS, poleAusrichtung, createBodyViews, feineKugelNoetig,
} from './bodies';
import { getBody, bodyIndex } from '../data/index';
import { SCALE_PRESETS, scaledPositionAt } from '../sim/scale';
import { kmToUnits, worldToRender } from './units';
import { poleVector } from '../sim/frames';
import { bodyLighting } from './lighting';
import type { LightingSettings } from './lighting';
import { J2000, lichtlaufzeitTage } from '../sim/time';
import { positionAt } from '../sim/orbit';
import { albedoFaktor } from './albedo';
import { TEXTUREN } from '../data/texturen';
import { erzeugeFinsternisgebiet } from './finsternisgebiet';
import { ERD_FUELLUNG, erdMaterialfaktor, erzeugeErdoberflaeche } from './erdoberflaeche';

describe('pickRadiusUnits', () => {
  it('rechnet den skalierten Radius in Render-Einheiten um', () => {
    const s = SCALE_PRESETS.realistisch;
    expect(pickRadiusUnits(getBody('earth'), s)).toBeCloseTo(kmToUnits(6371), 6);
  });

  it('wächst mit sizeScale', () => {
    const klein = pickRadiusUnits(getBody('mars'), SCALE_PRESETS.realistisch);
    const gross = pickRadiusUnits(getBody('mars'), SCALE_PRESETS.kompakt);
    expect(gross).toBeGreaterThan(klein);
  });

  it('fällt nie unter die Mindestgröße', () => {
    // Sonst verschwände ein Körper bei winzigem sizeScale völlig aus der Geometrie.
    const winzig = { sizeScale: 1e-6, distanceExponent: 1, sunDamping: 1 };
    expect(pickRadiusUnits(getBody('moon'), winzig)).toBeGreaterThanOrEqual(MIN_RADIUS_UNITS);
  });

  it('hält die Sonne größer als jeden Planeten', () => {
    for (const s of Object.values(SCALE_PRESETS)) {
      expect(pickRadiusUnits(getBody('sun'), s))
        .toBeGreaterThan(pickRadiusUnits(getBody('jupiter'), s));
    }
  });
});

describe('poleAusrichtung', () => {
  it('richtet die lokale y-Achse der Kugel auf den Pol aus', () => {
    // Die SphereGeometry von Three hat ihre Pole auf der lokalen y-Achse.
    // Nach der Ausrichtung muss diese Achse in Weltkoordinaten genau in die
    // Polrichtung zeigen — sonst stehen Ringe und Mondbahnen schief zur Kugel.
    const pol = poleVector(40.589, 83.537);
    const q = poleAusrichtung(pol);
    const achse = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    expect(achse.x).toBeCloseTo(pol.x, 10);
    expect(achse.y).toBeCloseTo(pol.y, 10);
    expect(achse.z).toBeCloseTo(pol.z, 10);
  });

  it('stellt die Kugel bei Pol = Ekliptiknormale aufrecht', () => {
    const q = poleAusrichtung({ x: 0, y: 0, z: 1 });
    const achse = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    expect(achse.z).toBeCloseTo(1, 10);
  });
});

/**
 * Der Uniform-Satz, den bodies.ts per onBeforeCompile in das Standardmaterial
 * einhängt. Object.assign kopiert die Uniform-Objekte als Referenz — was hier
 * zurückkommt, sind also genau die Objekte, die update() pro Bild beschreibt.
 */
function schattenEinbau(material: THREE.MeshStandardMaterial): {
  uniforms: Record<string, THREE.IUniform>;
  vertexShader: string;
  fragmentShader: string;
} {
  const shader = {
    uniforms: {} as Record<string, THREE.IUniform>,
    vertexShader: THREE.ShaderLib.standard!.vertexShader,
    fragmentShader: THREE.ShaderLib.standard!.fragmentShader,
  };
  material.onBeforeCompile(
    shader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer,
  );
  return shader;
}

function standardMaterial(views: ReturnType<typeof createBodyViews>, id: string): THREE.MeshStandardMaterial {
  const material = views.meshes.get(id)!.material as THREE.MeshStandardMaterial;
  expect(material).toBeInstanceOf(THREE.MeshStandardMaterial);
  return material;
}

const LICHT: LightingSettings = {
  brightness: 1, lightFalloff: 2, nightFill: 0.25, lightCompensation: 0.7,
};

describe('createBodyViews — Schattenbaustein im Standardmaterial', () => {
  it('hängt Rechnung und Anwendung hinter lights_fragment_end in den Fragment-Shader', () => {
    const shader = schattenEinbau(standardMaterial(createBodyViews(new THREE.Scene()), 'earth'));
    expect(shader.fragmentShader).toContain('float sonnenAnteil(');
    expect(shader.fragmentShader).toContain('reflectedLight.directDiffuse *= schattenFaktor');
    expect(shader.fragmentShader).toContain('totalEmissiveRadiance *= fuellFarbe');
    // Der Baustein rechnet auf reflectedLight und totalEmissiveRadiance, die
    // erst nach dem Lichtblock ihren Endwert tragen — steht er davor, wird er
    // von den Licht-Bausteinen wieder überschrieben.
    expect(shader.fragmentShader.indexOf('reflectedLight.directDiffuse *= schattenFaktor'))
      .toBeGreaterThan(shader.fragmentShader.indexOf('#include <lights_fragment_end>'));
  });

  it('reicht die Weltposition des Fragments aus dem Vertex-Shader durch', () => {
    const shader = schattenEinbau(standardMaterial(createBodyViews(new THREE.Scene()), 'earth'));
    expect(shader.vertexShader).toContain('vSchattenPos = ');
    // `transformed` entsteht erst in den Bausteinen vor project_vertex.
    expect(shader.vertexShader.indexOf('vSchattenPos = '))
      .toBeGreaterThan(shader.vertexShader.indexOf('#include <project_vertex>'));
  });

  it('legt die Schatten-Uniforms an', () => {
    const { uniforms } = schattenEinbau(standardMaterial(createBodyViews(new THREE.Scene()), 'earth'));
    const okkluder = uniforms['uOkkluder']!.value as THREE.Vector4[];
    expect(okkluder).toHaveLength(4);
    for (const eintrag of okkluder) expect(eintrag).toBeInstanceOf(THREE.Vector4);
    expect(uniforms['uOkkluderAnzahl']!.value).toBe(0);
    expect(uniforms['uSonnenRichtung']!.value).toBeInstanceOf(THREE.Vector3);
    expect(uniforms['tRingSchatten']!.value).toBeInstanceOf(THREE.Texture);
  });

  it('lässt die Sonne ohne Schattenbaustein', () => {
    const views = createBodyViews(new THREE.Scene());
    expect(views.meshes.get('sun')!.material).toBeInstanceOf(THREE.MeshBasicMaterial);
  });
});

describe('createBodyViews.update — Okkluder je Bild', () => {
  it('setzt dem Mond die Erde als Okkluder', () => {
    const views = createBodyViews(new THREE.Scene());
    const { uniforms } = schattenEinbau(standardMaterial(views, 'moon'));
    views.update(J2000, SCALE_PRESETS.schaubild, new THREE.Vector3(0, 0, 0), {}, LICHT, true);
    expect(uniforms['uOkkluderAnzahl']!.value).toBeGreaterThanOrEqual(1);
    // w ist der dargestellte Radius des Okkluders in Render-Einheiten.
    expect((uniforms['uOkkluder']!.value as THREE.Vector4[])[0]!.w).toBeGreaterThan(0);
    const richtung = uniforms['uSonnenRichtung']!.value as THREE.Vector3;
    expect(richtung.length()).toBeCloseTo(1, 10);
    expect(uniforms['uSonnenWinkel']!.value).toBeGreaterThan(0);
  });

  it('blendet das Netz der Erde aus und lässt sie Okkluder des Mondes', () => {
    const views = createBodyViews(new THREE.Scene());
    const { uniforms } = schattenEinbau(standardMaterial(views, 'moon'));
    views.update(J2000, SCALE_PRESETS.realistisch, new THREE.Vector3(0, 0, 0), {}, LICHT, true, 'earth');
    expect(views.meshes.get('earth')!.visible).toBe(false);
    expect(views.meshes.get('moon')!.visible).toBe(true);
    expect(uniforms['uOkkluderAnzahl']!.value).toBeGreaterThanOrEqual(1);
  });

  it('schaltet bei ausgeschaltetem Schatten alle Okkluder ab', () => {
    const views = createBodyViews(new THREE.Scene());
    const { uniforms } = schattenEinbau(standardMaterial(views, 'moon'));
    views.update(J2000, SCALE_PRESETS.schaubild, new THREE.Vector3(0, 0, 0), {}, LICHT, true);
    views.update(J2000, SCALE_PRESETS.schaubild, new THREE.Vector3(0, 0, 0), {}, LICHT, false);
    expect(uniforms['uOkkluderAnzahl']!.value).toBe(0);
    expect(uniforms['uRingAktiv']!.value).toBe(0);
  });

  it('führt die Sonnenrichtung auch bei ausgeschaltetem Schatten nach', () => {
    // Die Stadtlichter der Erde hängen an ihr, nicht am Schalter.
    const views = createBodyViews(new THREE.Scene());
    const { uniforms } = schattenEinbau(standardMaterial(views, 'earth'));
    const richtung = uniforms['uSonnenRichtung']!.value as THREE.Vector3;
    views.update(J2000, SCALE_PRESETS.realistisch, new THREE.Vector3(0, 0, 0), {}, LICHT, false);
    const p = positionAt('earth', bodyIndex, J2000);
    const r = Math.hypot(p.x, p.y, p.z);
    expect(richtung.x).toBeCloseTo(-p.x / r, 9);
    expect(richtung.y).toBeCloseTo(-p.y / r, 9);
  });

  it('gibt dem Saturnmond Titan den Ring des Mutterplaneten', () => {
    const views = createBodyViews(new THREE.Scene());
    const { uniforms } = schattenEinbau(standardMaterial(views, 'titan'));
    views.update(J2000, SCALE_PRESETS.schaubild, new THREE.Vector3(0, 0, 0), {}, LICHT, true);
    expect(uniforms['uRingAktiv']!.value).toBe(1);
    // uRingEbeneA: Mitte (xyz) und Innenradius (w), uRingEbeneB: Normale und Außenradius.
    const a = uniforms['uRingEbeneA']!.value as THREE.Vector4;
    const b = uniforms['uRingEbeneB']!.value as THREE.Vector4;
    expect(b.w).toBeGreaterThan(a.w);
    expect(new THREE.Vector3(b.x, b.y, b.z).length()).toBeCloseTo(1, 10);
  });

  it('lässt einen Körper ohne Monde ohne Okkluder', () => {
    const views = createBodyViews(new THREE.Scene());
    const { uniforms } = schattenEinbau(standardMaterial(views, 'venus'));
    views.update(J2000, SCALE_PRESETS.schaubild, new THREE.Vector3(0, 0, 0), {}, LICHT, true);
    expect(uniforms['uOkkluderAnzahl']!.value).toBe(0);
    expect(uniforms['uRingAktiv']!.value).toBe(0);
  });
});

describe('createBodyViews.update — Lichtlaufzeit der Okkluder', () => {
  it('setzt den Mond als Okkluder der Erde an seine Position zur verzögerten Zeit', () => {
    const jd = J2000 + 1000;
    const kamera = new THREE.Vector3(0, 0, 0);
    const views = createBodyViews(new THREE.Scene());
    const { uniforms } = schattenEinbau(standardMaterial(views, 'earth'));
    views.update(jd, SCALE_PRESETS.realistisch, kamera, {}, LICHT, true);
    const mitte = (uniforms['uOkkluder']!.value as THREE.Vector4[])[0]!;

    const erde = positionAt('earth', bodyIndex, jd);
    const mond = positionAt('moon', bodyIndex, jd);
    const dKm = Math.hypot(mond.x - erde.x, mond.y - erde.y, mond.z - erde.z);
    const verzoegert = worldToRender(
      scaledPositionAt('moon', bodyIndex, jd - lichtlaufzeitTage(dKm), SCALE_PRESETS.realistisch), kamera,
    );
    const sofort = worldToRender(scaledPositionAt('moon', bodyIndex, jd, SCALE_PRESETS.realistisch), kamera);

    expect(Math.hypot(mitte.x - verzoegert.x, mitte.y - verzoegert.y, mitte.z - verzoegert.z)).toBeLessThan(1e-6);
    const verschiebungKm = Math.hypot(sofort.x - verzoegert.x, sofort.y - verzoegert.y, sofort.z - verzoegert.z) * 1000;
    expect(verschiebungKm).toBeGreaterThan(30);
    expect(verschiebungKm).toBeLessThan(45);
  });
});

describe('createBodyViews.update — Sonnenfarbe im Himmel', () => {
  it('färbt die Sonne nur mit sonneWeiss weiß und lässt sie sonst unverändert', () => {
    const views = createBodyViews(new THREE.Scene());
    const sonne = views.meshes.get('sun')!.material as THREE.MeshBasicMaterial;
    const vorher = sonne.color.clone();
    const kamera = new THREE.Vector3(0, 0, 0);
    views.update(J2000, SCALE_PRESETS.realistisch, kamera, {}, LICHT, true, 'earth', true);
    expect(sonne.color.r).toBeCloseTo(sonne.color.b, 6);
    expect(sonne.color.r).toBeGreaterThan(1);
    views.update(J2000, SCALE_PRESETS.realistisch, kamera, {}, LICHT, true, null, false);
    expect(sonne.color.equals(vorher)).toBe(true);
  });
});

describe('createBodyViews — Texturstufen', () => {
  const erzeuge = () => createBodyViews(new THREE.Scene());

  it('benennt jedes Mesh nach seiner ID', () => {
    const { meshes } = erzeuge();
    for (const [id, mesh] of meshes) expect(mesh.name).toBe(id);
  });

  it('setzt die erste Stufe als map und emissiveMap', () => {
    const views = erzeuge();
    const textur = new THREE.Texture();
    views.setzeTextur('earth', textur, 1024);
    const material = views.meshes.get('earth')!.material as THREE.MeshStandardMaterial;
    expect(material.map).toBe(textur);
    expect(material.emissiveMap).toBe(textur);
    expect(views.texturBreite('earth')).toBe(1024);
  });

  it('ersetzt eine Stufe durch eine breitere und gibt die alte frei', () => {
    const views = erzeuge();
    const alt = new THREE.Texture();
    const neu = new THREE.Texture();
    const freigabe = vi.spyOn(alt, 'dispose');
    views.setzeTextur('earth', alt, 1024);
    views.setzeTextur('earth', neu, 8192);
    expect((views.meshes.get('earth')!.material as THREE.MeshStandardMaterial).map).toBe(neu);
    expect(freigabe).toHaveBeenCalledOnce();
    expect(views.texturBreite('earth')).toBe(8192);
  });

  it('verwirft eine verspätete schmalere Stufe', () => {
    const views = erzeuge();
    const breit = new THREE.Texture();
    const spaet = new THREE.Texture();
    const freigabe = vi.spyOn(spaet, 'dispose');
    views.setzeTextur('earth', breit, 2048);
    views.setzeTextur('earth', spaet, 1024);
    expect((views.meshes.get('earth')!.material as THREE.MeshStandardMaterial).map).toBe(breit);
    expect(freigabe).toHaveBeenCalledOnce();
    expect(views.texturBreite('earth')).toBe(2048);
  });

  it('lässt Körper ohne Eintrag in TEXTUREN bei ihrer Ausweichfarbe', () => {
    const views = erzeuge();
    const textur = new THREE.Texture();
    const freigabe = vi.spyOn(textur, 'dispose');
    views.setzeTextur('deimos', textur, 1024);
    expect((views.meshes.get('deimos')!.material as THREE.MeshStandardMaterial).map).toBeNull();
    expect(freigabe).toHaveBeenCalledOnce();
    expect(views.texturBreite('deimos')).toBe(0);
  });

  it('nimmt den Albedo-Faktor aus dem Mittel der Datenliste', () => {
    const views = erzeuge();
    views.setzeTextur('earth', new THREE.Texture(), 1024);
    views.update(J2000, SCALE_PRESETS.realistisch, new THREE.Vector3(0, 0, 0), {}, LICHT, false);
    expect(views.meshes.get('earth')!.userData['albedoFaktor'])
      .toBeCloseTo(albedoFaktor(getBody('earth').physical.albedo, TEXTUREN['earth']![0]!.mittel), 12);
  });
});

describe('Finsternisgebiet im Erd-Shader', () => {
  it('nur die Erde hat Cacheschlüssel schatten-erde, Shader und Uniforms', () => {
    const gebiet = erzeugeFinsternisgebiet(bodyIndex);
    const views = createBodyViews(new THREE.Scene(), undefined, gebiet.uniforms);
    const erde = standardMaterial(views, 'earth');
    const mars = standardMaterial(views, 'mars');
    expect(erde.customProgramCacheKey()).toBe('schatten-erde');
    expect(mars.customProgramCacheKey()).toBe('schatten');
    const e = schattenEinbau(erde);
    const m = schattenEinbau(mars);
    expect(e.fragmentShader).toContain('tFinsternisGebiet');
    expect(e.fragmentShader).toContain('uRandFarbe');
    expect(e.fragmentShader).toContain('gebietKante');
    expect(e.fragmentShader).toContain('outgoingLight = mix(');
    expect(m.fragmentShader).not.toContain('tFinsternisGebiet');
    expect(m.fragmentShader).not.toContain('uRandFarbe');
    expect(m.fragmentShader).not.toContain('gebietKante');
    expect(m.fragmentShader).not.toContain('outgoingLight = mix(');
    expect(e.uniforms['tFinsternisGebiet']).toBe(gebiet.uniforms.tFinsternisGebiet);
    expect(e.uniforms['uGebietAktiv']).toBe(gebiet.uniforms.uGebietAktiv);
    expect(e.uniforms['uRandFarbe']).toBe(gebiet.uniforms.uRandFarbe);
    expect(m.uniforms['uGebietAktiv']).toBeUndefined();
    gebiet.dispose();
  });

  it('ohne Gebietsuniforms bleibt auch die Erde beim Schlüssel schatten', () => {
    const erde = standardMaterial(createBodyViews(new THREE.Scene()), 'earth');
    expect(erde.customProgramCacheKey()).toBe('schatten');
    expect(schattenEinbau(erde).fragmentShader).not.toContain('tFinsternisGebiet');
  });
});

describe('Erdoberfläche im Erd-Shader', () => {
  const aufbau = () => {
    const erde = erzeugeErdoberflaeche({ lade: () => new Promise(() => {}), freigeben: () => {} });
    const gebiet = erzeugeFinsternisgebiet(bodyIndex);
    const views = createBodyViews(new THREE.Scene(), undefined, gebiet.uniforms, erde.uniforms);
    return { erde, views, shader: schattenEinbau(standardMaterial(views, 'earth')) };
  };

  it('nur die Erde bekommt Karte, Uniforms und ein eigenes Programm', () => {
    const { erde, views, shader } = aufbau();
    expect(shader.uniforms['tErdZusatz']).toBe(erde.uniforms.tErdZusatz);
    expect(shader.uniforms['uWolken']).toBe(erde.uniforms.uWolken);
    const mars = standardMaterial(views, 'mars');
    expect(schattenEinbau(mars).fragmentShader).not.toContain('tErdZusatz');
    expect(standardMaterial(views, 'earth').customProgramCacheKey()).not.toBe(mars.customProgramCacheKey());
  });

  it('mischt die Wolken vor dem Licht, begrenzt den Glanz vor dem Schatten und legt Lichter zuletzt auf', () => {
    const f = aufbau().shader.fragmentShader;
    const orte = [
      '#include <map_fragment>', 'erdZusatz = texture2D(tErdZusatz', '#include <roughnessmap_fragment>',
      'roughnessFactor = mix(', '#include <emissivemap_fragment>', 'totalEmissiveRadiance = mix(',
      '#include <lights_fragment_end>', 'vec3 erdRaum', 'reflectedLight.directSpecular *= schattenFaktor',
      'reflectedLight.directSpecular *= gebietDunkel', 'vec3 outgoingLight', 'outgoingLight += uStadtlicht',
      'outgoingLight = mix(outgoingLight, uRandFarbe', '#include <opaque_fragment>',
    ].map((s) => f.indexOf(s));
    expect(orte.every((o) => o >= 0)).toBe(true);
    expect(orte).toEqual([...orte].sort((a, b) => a - b));
  });

  it('der Albedofaktor folgt der Wolkenblende, sobald die Tageskarte sitzt', () => {
    const { erde, views } = aufbau();
    const faktor = (): number => {
      views.update(J2000, SCALE_PRESETS.realistisch, new THREE.Vector3(0, 0, 0), {}, LICHT, false);
      return views.meshes.get('earth')!.userData['albedoFaktor'] as number;
    };
    const ohneKarte = faktor();
    erde.uniforms.uWolken.value = 1;
    expect(faktor()).toBe(ohneKarte);
    views.setzeTextur('earth', new THREE.Texture(), 1024);
    expect(faktor()).toBeCloseTo(erdMaterialfaktor(1), 12);
    erde.uniforms.uWolken.value = 0.3;
    expect(faktor()).toBeCloseTo(erdMaterialfaktor(0.3), 12);
  });
});

describe('Fülllicht der Nachtseite', () => {
  it('ist bei der Erde um ERD_FUELLUNG schwächer als bei den übrigen Körpern', () => {
    const views = createBodyViews(new THREE.Scene());
    views.update(J2000, SCALE_PRESETS.realistisch, new THREE.Vector3(0, 0, 0), {}, LICHT, false);
    // Fülllicht je Tagniveau: Emissiv mal π gegen Farbverstärkung mal Bestrahlung.
    const anteil = (id: string): number => {
      const mesh = views.meshes.get(id)!;
      const p = positionAt(id, bodyIndex, J2000);
      const l = bodyLighting(Math.hypot(p.x, p.y, p.z), LICHT);
      return (standardMaterial(views, id).emissiveIntensity * Math.PI)
        / (l.dayLevel * (mesh.userData['albedoFaktor'] as number));
    };
    expect(anteil('mars')).toBeCloseTo(LICHT.nightFill, 10);
    expect(anteil('moon')).toBeCloseTo(LICHT.nightFill, 10);
    expect(anteil('earth')).toBeCloseTo(LICHT.nightFill * ERD_FUELLUNG, 10);
  });
});

describe('Feinere Kugel für große Scheiben', () => {
  it('schaltet ab 150 px Radius ein und erst unter 120 px zurück', () => {
    expect(feineKugelNoetig(149, false)).toBe(false);
    expect(feineKugelNoetig(150, false)).toBe(true);
    expect(feineKugelNoetig(130, true)).toBe(true);
    expect(feineKugelNoetig(119, true)).toBe(false);
  });

  it('tauscht nur die Geometrie, mit Polen auf der y-Achse und gleicher Texturlage', () => {
    const views = createBodyViews(new THREE.Scene());
    const erde = views.meshes.get('earth')!;
    const mars = views.meshes.get('mars')!;
    const grob = erde.geometry;
    expect(mars.geometry).toBe(grob);
    for (const m of views.meshes.values()) { m.scale.setScalar(1); m.position.set(0, 0, -1000); }
    erde.position.set(0, 0, -4);
    views.passeFeinheitAn(50, 1000);
    expect(erde.geometry).not.toBe(grob);
    expect(mars.geometry).toBe(grob);
    expect(erde.scale.x).toBe(1);

    const p = erde.geometry.getAttribute('position'), uv = erde.geometry.getAttribute('uv');
    expect(p.getY(0)).toBeCloseTo(1, 12);
    expect(p.getY(p.count - 1)).toBeCloseTo(-1, 12);
    // +x (Nullmeridian) liegt wie bei der groben Kugel auf der Texturmitte.
    const pg = grob.getAttribute('position'), uvg = grob.getAttribute('uv');
    const uBeiX = (q: typeof p, t: typeof uv): number => {
      for (let i = 0; i < q.count; i++) if (q.getX(i) > 1 - 1e-6) return t.getX(i);
      return NaN;
    };
    expect(uBeiX(p, uv)).toBeCloseTo(0.5, 6);
    expect(uBeiX(pg, uvg)).toBeCloseTo(0.5, 6);

    erde.position.set(0, 0, -1000);
    views.passeFeinheitAn(50, 1000);
    expect(erde.geometry).toBe(grob);
  });

  it('gibt beide Kugeln beim Abbau frei', () => {
    const views = createBodyViews(new THREE.Scene());
    const erde = views.meshes.get('earth')!;
    const grob = vi.fn(), fein = vi.fn();
    erde.geometry.addEventListener('dispose', grob);
    erde.position.set(0, 0, -4);
    views.passeFeinheitAn(50, 1000);
    erde.geometry.addEventListener('dispose', fein);
    views.dispose();
    expect(grob).toHaveBeenCalledOnce();
    expect(fein).toHaveBeenCalledOnce();
  });
});
