import * as THREE from 'three';

/** Values shared by every shader in the game. */
export const U = {
  time: { value: 0 },
  rim: { value: new THREE.Color(0x5f7fc4) },
  wind: { value: 1 },
  player: { value: new THREE.Vector3() },
};

const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

interface Opts { rough?: number; rim?: number; grain?: number; scale?: number; ripple?: number; sway?: number; fill?: number; up?: boolean; metal?: number; double?: boolean }

/** Standard PBR plus a moonlit rim and hand-painted grain. */
export function paint(o: Opts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: o.rough ?? 0.78, metalness: o.metal ?? 0,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  const rim = o.rim ?? 0.5, grain = o.grain ?? 0.16, scale = o.scale ?? 9, ripple = o.ripple ?? 0, sway = o.sway ?? 0, fill = o.fill ?? 0;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.time, uRim: U.rim, uWind: U.wind, uPlayer: U.player });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uTime,uWind;uniform vec3 uPlayer;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        wp=modelMatrix*wp; vW=wp.xyz;
        ${sway ? `
          float sw=${sway.toFixed(3)}*transformed.y*uWind;
          transformed.x+=sin(uTime*1.7+wp.x*.35+wp.z*.2)*sw+sin(uTime*4.1+wp.x*1.3)*sw*.3;
          transformed.z+=cos(uTime*1.3+wp.z*.4)*sw*.6;` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform vec3 uRim;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb*=1.+${grain.toFixed(3)}*(n3(vW*${scale.toFixed(2)})+.6*n3(vW*${(scale * 3.1).toFixed(2)})-.8);
        ${ripple ? `float rp=sin(vW.x*2.2+vW.z*5.+n3(vW*.35)*9.);diffuseColor.rgb*=1.+${ripple.toFixed(3)}*rp;` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${o.up ? '\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        vec3 wn=inverseTransformDirection(normal,viewMatrix);
        totalEmissiveRadiance+=uRim*fr*${rim.toFixed(3)}*smoothstep(-.5,.7,wn.y)+diffuseColor.rgb*vec3(1.,.9,.8)*${fill.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => JSON.stringify([rim, grain, scale, ripple, sway, fill, !!o.up]);
  return m;
}

export const MAT = {
  figure: paint({ rough: 0.72, rim: 0.4, grain: 0.1, scale: 14, fill: 0.17 }),
  wool: paint({ rough: 0.95, rim: 0.5, grain: 0.2, scale: 18, fill: 0.1 }),
  ground: paint({ rough: 0.97, rim: 0.05, grain: 0.42, scale: 1.4 }),
  dune: paint({ rough: 0.95, rim: 0.12, grain: 0.14, scale: 1.1, ripple: 0.05 }),
  prop: paint({ rough: 0.88, rim: 0.32, grain: 0.3, scale: 5 }),
  leaf: paint({ rough: 0.85, rim: 0.4, grain: 0.35, scale: 7, sway: 0.012 }),
  grass: paint({ rough: 0.95, rim: 0.12, grain: 0.2, scale: 2, sway: 0.28, double: true, up: true }),
  gold: paint({ rough: 0.28, rim: 0.6, grain: 0.05, metal: 0.85 }),
  eye: new THREE.MeshStandardMaterial({ color: 0x120a08, roughness: 0.12 }),
};
/** Soft warm light, bright enough to bloom. */
export const glow = (color: THREE.ColorRepresentation, power = 2.5) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: true });
