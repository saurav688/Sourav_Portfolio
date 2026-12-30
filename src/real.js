// The realism kit: scanned textures, photographed skies, image-based light, scanned models and camera effects.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/* ---------- Loading ---------- */
const url = p => globalThis.__assets?.[p] || './assets/' + p;
let todo = 0, done = 0; const step = () => { done++; dispatchEvent(new CustomEvent('loading', { detail: done / todo })); };
const track = p => { todo++; p.then(step, e => { console.warn('Asset skipped', e); step(); }); return p; };
const images = new THREE.TextureLoader(), texCache = {};
export function texture(name, srgb) {
  return texCache[name] ??= track(images.loadAsync(url(name + '.webp')).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 6; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }));
}

/* ---------- Materials: scanned textures projected from three sides, so any shape gets real surface detail ---------- */
const flat = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const T0 = { d: flat(150, 150, 150), n: flat(128, 128, 255), a: flat(255, 200, 0) };
const AVG = { rock: .161, grass: .126, block: .401, roof: .274, marble: .357, slate: .093, wood: .036, bark: .105, concrete: .242, leather: .034, panel: .209 };
const cache = {};
export function pbr(tex, { color = 0xffffff, mono = 0, scale = .4, rough = 1, metal = 0, nrm = 1, gain = 1, windows = false, ...rest } = {}) {
  const key = JSON.stringify([tex, color, mono, scale, rough, metal, nrm, gain, windows, rest]); if (cache[key]) return cache[key];
  const m = new (rest.clearcoat || rest.sheen ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color, roughness: rough, metalness: metal, ...rest });
  const u = { tD: { value: T0.d }, tN: { value: T0.n }, tA: { value: T0.a }, tS: { value: new THREE.Vector4(scale, nrm, mono, gain) }, tAvg: { value: AVG[tex] } };
  for (const k of 'dna') texture(tex + '-' + k, k == 'd').then(t => { u['t' + k.toUpperCase()].value = t; }, () => {});
  m.defines = { ...m.defines, ...(windows ? { WINDOWS: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vN0,vA,vB,vC;varying float vId;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 sc=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));mat3 mm=normalMatrix;vId=0.;
      #ifdef USE_INSTANCING
      vec3 si=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));sc*=si;mm=normalMatrix*mat3(instanceMatrix[0].xyz/si.x,instanceMatrix[1].xyz/si.y,instanceMatrix[2].xyz/si.z);vId=fract(dot(instanceMatrix[3].xyz,vec3(.137,.731,.391)));
      #endif
      vP=position*sc;vN0=normal;vA=mm[0];vB=mm[1];vC=mm[2];`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP,vN0,vA,vB,vC;varying float vId;uniform sampler2D tD,tN,tA;uniform vec4 tS;uniform float tAvg;vec3 gW,gArm;vec2 gX,gY,gZ;float gWin,gLit;
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
      .replace('#include <map_fragment>', `gW=pow(abs(normalize(vN0)),vec3(5.));gW/=gW.x+gW.y+gW.z;vec3 q=vP*tS.x;gX=q.zy;gY=q.xz;gZ=q.xy;
      vec3 dc=texture2D(tD,gX).rgb*gW.x+texture2D(tD,gY).rgb*gW.y+texture2D(tD,gZ).rgb*gW.z;gArm=texture2D(tA,gX).rgb*gW.x+texture2D(tA,gY).rgb*gW.y+texture2D(tA,gZ).rgb*gW.z;
      diffuseColor.rgb*=mix(dc,vec3(clamp(dot(dc,vec3(.2126,.7152,.0722))/tAvg,0.,2.2)),tS.z)*tS.w;gWin=0.;gLit=0.;
      #ifdef WINDOWS
      vec3 an=abs(vN0);if(an.x<.5){vec2 w=vec2(vP.x,an.y>an.z?vP.z:vP.y)/vec2(.40,.30)+vId*7.;vec2 id=floor(w),f=fract(w);gWin=smoothstep(.16,.2,f.x)*smoothstep(.8,.76,f.x)*smoothstep(.12,.17,f.y)*smoothstep(.88,.83,f.y);
      float r=h21(id+floor(vId*91.));gLit=gWin*step(.72,r)*(.25+1.5*h21(id+3.7))*(.75+.25*f.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.015,.03),gWin);}
      #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(roughness*gArm.g,.04,1.),.08,gWin);')
      .replace('#include <normal_fragment_maps>', `{vec3 N=normalize(vN0);vec3 a=texture2D(tN,gX).xyz*2.-1.,b=texture2D(tN,gY).xyz*2.-1.,c=texture2D(tN,gZ).xyz*2.-1.;float k=tS.y*(1.-gWin);
      a=vec3(a.xy*k+N.zy,abs(a.z)*N.x);b=vec3(b.xy*k+N.xz,abs(b.z)*N.y);c=vec3(c.xy*k+N.xy,abs(c.z)*N.z);vec3 n=normalize(a.zyx*gW.x+b.xzy*gW.y+c.xyz*gW.z);normal=normalize(vA*n.x+vB*n.y+vC*n.z)*faceDirection;}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gLit*mix(vec3(1.5,.68,.22),vec3(.6,.75,1.3),step(.86,vId))*1.7;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gArm.r;reflectedLight.indirectSpecular*=gArm.r;');
  };
  m.customProgramCacheKey = () => 'tri3' + (windows ? 'w' : '');
  return cache[key] = m;
}
export const glass = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.25, transparent: true, opacity: .8, emissive: color, emissiveIntensity: .12, iridescence: .35, iridescenceIOR: 1.5, side: 2, ...o });
export const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: 1, clearcoatRoughness: .08, ...o });
export const chrome = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: .18 });

/* ---------- Shapes ---------- */
export const rbox = (w, h, d, r = Math.min(.06, w / 4, h / 4, d / 4)) => new RoundedBoxGeometry(w, h, d, 2, r);
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, sm = t => t * t * (3 - 2 * t);
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); }
export const fbm = (x, y, z, o = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f, z * f); a *= .5; f *= 2.03; } return s; };
export function islandGeometry(R, seed) { // [top, rock]
  const A = 96, edge = Array.from({ length: A }, (_, i) => { const a = i / A * Math.PI * 2; return R * (.9 + .24 * fbm(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6, seed, 4)); });
  const make = (rings, f) => { const p = [], ix = []; for (let j = 0; j <= rings; j++) for (let i = 0; i < A; i++) p.push(...f(j / rings, i / A * Math.PI * 2, edge[i])); for (let j = 0; j < rings; j++) for (let i = 0; i < A; i++) { const n = (i + 1) % A, a = j * A + i, b = j * A + n, c = a + A, d = b + A; ix.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const top = make(20, (t, a, e) => { const r = e * t * 1.045, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, (fbm(x * .9 + seed, 3, z * .9) - .47) * .42 * ss(.35, .7, t) * (1 - ss(.82, .98, t)) - .1 * ss(.9, 1, t), z]; });
  const rock = make(56, (t, a, e) => { const c = Math.cos(a), s = Math.sin(a), prof = Math.pow(1 - t, .66), n = fbm(c * 2.2 + seed, t * 4.2, s * 2.2, 5) * ss(0, .14, t) - .47 * ss(0, .14, t), st = Math.sin(t * 26 + n * 9) * .035 * ss(0, .1, t), r = Math.max(.001, e * (prof * (1 + n * .95 + st) + .04 * (1 - t))); return [c * r, -.06 - t * R * 1.25 - Math.max(0, n) * R * .5 * t * (1 - t) * 3, s * r]; });
  return [top, rock];
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { x, c }; return t; }
export const planet = (stops, bands, seed) => canvasTex(256, 128, (x, w, h) => {
  const im = x.createImageData(w, h), C = stops.map(c => new THREE.Color(c));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = j / h * Math.PI, u = i / w * Math.PI * 2, X = Math.sin(v) * Math.cos(u), Y = Math.cos(v), Z = Math.sin(v) * Math.sin(u), n = fbm(X * 2.4 + seed, Y * (bands ? 9 : 2.4), Z * 2.4 + seed, 5);
    let k = bands ? clamp((Math.sin(Y * bands + n * 5) + 1) / 2 * .75 + n * .25) : clamp((n - .25) * 2); k *= C.length - 1; const a = C[Math.min(C.length - 1, k | 0)], b = C[Math.min(C.length - 1, (k | 0) + 1)], f = k % 1, o = (j * w + i) * 4, s = .8 + .4 * noise(X * 22, Y * 22, Z * 22);
    im.data[o] = 255 * Math.pow((a.r + (b.r - a.r) * f), .4545) * s; im.data[o + 1] = 255 * Math.pow((a.g + (b.g - a.g) * f), .4545) * s; im.data[o + 2] = 255 * Math.pow((a.b + (b.b - a.b) * f), .4545) * s; im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); });

/* ---------- Scanned models ---------- */
const loader = new GLTFLoader(), glb = {};
const modelData = name => fetch(url(name + (globalThis.__jsonModels ? '-model.json' : '.glb'))).then(r => { if (!r.ok) throw Error(name); return globalThis.__jsonModels ? r.json().then(j => Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)).buffer) : r.arrayBuffer(); }); // some hosts do not serve .glb files
const load = name => glb[name] ??= track(modelData(name).then(b => new Promise((ok, no) => {
  const keep = globalThis.createImageBitmap; globalThis.createImageBitmap = undefined; // use plain images: some hosts block the bitmap route
  try { loader.parse(b, '', ok, no); } finally { globalThis.createImageBitmap = keep; } })).then(g => g.scene));
export function model(parent, name, { size = 1, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, only, ready } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); parent.add(g);
  load(name).then(src => { const m = src.clone(true); if (only) [...m.children].forEach(c => { if (!c.name.includes(only)) m.remove(c); }); m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), k = size / Math.max(s.x, s.y, s.z), c = b.getCenter(new THREE.Vector3());
    m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.alphaTest || o.material.transparent) o.castShadow = true; } });
    const w = new THREE.Group(); m.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); w.add(m); w.scale.setScalar(k); g.add(w); ready?.(m, g); dispatchEvent(new Event('redraw')); }).catch(() => {});
  return g;
}
const bakes = {};
export const baked = name => bakes[name] ??= load(name).then(src => { // one plain, centred, unit-sized shape from a scanned model
  let mesh; src.updateMatrixWorld(true); src.traverse(o => { if (o.isMesh && !mesh) mesh = o; }); const p = mesh.geometry.attributes.position, q = mesh.geometry.attributes.normal, g = new THREE.BufferGeometry(), v = new THREE.Vector3(), P = [], N = [], nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(mesh.geometry.index); g.center(); g.computeBoundingSphere(); const k = .5 / g.boundingSphere.radius; g.scale(k, k, k); return g; });
export const rockSkin = () => pbr('rock', { gain: 1.1, scale: .55, nrm: 1.5 });
export function scatter(parent, name, items) { // [x,y,z, size, rx,ry,rz]
  baked(name).then(g => { const im = new THREE.InstancedMesh(g, rockSkin(), items.length), o = new THREE.Object3D(); items.forEach((a, i) => { o.position.set(a[0], a[1], a[2]); o.scale.setScalar(a[3]); o.rotation.set(a[4] || 0, a[5] || 0, a[6] || 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; parent.add(im); dispatchEvent(new Event('redraw')); }).catch(() => {});
}

/* ---------- Skies: real photographs, graded to each universe's colour ---------- */
export const LOOK = [ // sky photo, turn, middle colour, highlight, how strongly graded, sun colour, sun strength, sun direction, light tint, light strength, sky brightness
  ['dusk', .1, 0x2c2359, 0xb489d6, .78, 0xffc9a0, 1.1, [-9, 14, 16], 0x9a86ff, 0.32, 0.5],
  ['storm', .3, 0x4f8587, 0xe2f3ea, .72, 0xfff0d4, 2.5, [-10, 15, 12], 0xbfe6e2, 0.55, 0.95],
  ['gold', .4, 0xc4663a, 0xffd9a0, .66, 0xffb066, 2.7, [-14, 9, 10], 0xffb48a, 0.55, 0.95],
  ['storm', .7, 0x6a2030, 0xf0a08c, .82, 0xffc4a4, 2.3, [-8, 13, 15], 0xff9a96, 0.5, 0.8],
  ['day', .05, 0x8fc4c6, 0xffffff, .42, 0xfff6e2, 2.2, [-10, 17, 12], 0xe2fff8, 0.5, 0.95],
  ['night', .35, 0x1d3478, 0xb8d0ff, .7, 0xbcd2ff, 1.6, [-8, 16, 12], 0x86a4ff, 0.5, 0.42],
  ['gold', .75, 0xcf9140, 0xffeebc, .62, 0xffca7c, 2.7, [-14, 11, 11], 0xffd9a0, 0.6, 0.95],
  ['storm', .1, 0x4d6d58, 0xe4f2d4, .68, 0xf6f4d2, 2.5, [-9, 16, 12], 0xcfe8c4, 0.55, 0.85],
  ['day', .6, 0x9a8cc4, 0xfff2ff, .6, 0xffeedd, 2.3, [-10, 15, 14], 0xe2d6ff, 0.55, 0.95],
  ['day', .3, 0x6fb0d8, 0xffffff, .4, 0xfff3da, 2.4, [-10, 16, 13], 0xdcefff, 0.5, 0.95],
  ['night', .55, 0x175563, 0xffc4e0, .72, 0xffe0ee, 1.5, [-8, 15, 13], 0x9ad8e0, 0.5, 0.45],
  ['dusk', .55, 0x9a3f7e, 0xffc6dc, .72, 0xffcfb4, 2.2, [-10, 13, 14], 0xffb4dc, 0.5, 0.75],
  ['night', .8, 0x1b1544, 0xc8b4ff, .74, 0xd8d0ff, 1.2, [-8, 14, 14], 0xa898ff, 0.5, 0.34],
  ['dusk', .3, 0xc96f68, 0xffe6cc, .66, 0xffcba0, 2.5, [-12, 11, 12], 0xffc0b0, 0.55, 0.95],
  ['dusk', .8, 0x2c2359, 0xe08aa8, .78, 0xffc9a0, 1.7, [-9, 14, 16], 0xa88cff, 0.45, 0.55]];
const NOISE = `float h(vec2 v){return fract(sin(dot(v,vec2(41.3,289.1)))*43758.5);}float n2(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 grade(vec3 c,vec3 mid,vec3 hi,float g){float l=dot(c,vec3(.2126,.7152,.0722));vec3 d=l<.32?mix(mid*.22,mid,l/.32):mix(mid,hi*1.15,smoothstep(.32,.85,l));return mix(c*mix(vec3(1.),mid*1.8,.4),d,g);}`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const lookU = () => ({ map: { value: T0.d }, mid: { value: new THREE.Color() }, hi: { value: new THREE.Color() }, g: { value: .7 }, rot: { value: 0 }, ex: { value: 1 } });
function setLook(u, p, i) { const L = LOOK[i]; u['mid' + p].value.set(L[2]); u['hi' + p].value.set(L[3]); u['g' + p].value = L[4]; u['ex' + p].value = L[10]; u['rot' + p].value = L[1]; const want = u['want' + p] = L[0]; texture('sky-' + L[0], true).then(t => { t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; if (u['want' + p] == want) u['map' + p].value = t; }, () => {}); }
export function makeSky(scene) {
  const u = { k: { value: 0 }, t: { value: 0 } }; for (const p of 'AB') for (const [k, v] of Object.entries(lookU())) u[k + p] = v;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform sampler2D mapA,mapB;uniform vec3 midA,midB,hiA,hiB;uniform float gA,gB,rotA,rotB,exA,exB,k;${NOISE}
    vec3 look(sampler2D m,float r,vec3 mid,vec3 hi,float g,float x,vec3 e){vec2 uv=vec2(atan(e.z,e.x)/6.28318+r,1.-acos(clamp(e.y,-1.,1.))/3.14159/.5176);uv.y=max(uv.y,.036);vec3 c=grade(texture2D(m,uv).rgb*x,mid,hi,g);float haze=exp(-abs(e.y)*7.);c=mix(c,mid,haze*.55);return mix(c,mid*mix(1.,.5,smoothstep(0.,-.5,e.y)),smoothstep(.0,-.09,e.y));}
    void main(){vec3 e=normalize(d);vec3 a=k<1.?look(mapA,rotA,midA,hiA,gA,exA,e):vec3(0.),b=k>0.?look(mapB,rotB,midB,hiB,gB,exB,e):vec3(0.);gl_FragColor=vec4(mix(a,b,k),1.);${END}}` }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const cu = { t: u.t, mid: { value: new THREE.Color() }, hi: { value: new THREE.Color() } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: cu, vertexShader: 'varying vec3 w;varying vec2 l;void main(){l=position.xy;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 w;varying vec2 l;uniform float t;uniform vec3 mid,hi;${NOISE}void main(){vec2 p=w.xz*.035;float a=fb(p+vec2(t*.012,0.)+fb(p*1.7)*.8),b=fb(p+vec2(t*.012+.06,-.05)+fb(p*1.7+.05)*.8);float s=smoothstep(.36,.66,a),lit=clamp((a-b)*5.+.5,0.,1.);vec3 c=mix(mid*.55,mix(mid,hi,.45),lit*s);float r=length(l);gl_FragColor=vec4(c,s*.9*(1.-smoothstep(70.,240.,r)));${END}}` }));
  sea.rotation.x = -Math.PI / 2; sea.renderOrder = -5; sea.frustumCulled = false; scene.add(sea);
  let A = -1, B = -1; const cA = new THREE.Color(), cB = new THREE.Color(), h = new THREE.Color();
  return { mid: new THREE.Color(), update(i, j, k, cam, t) { if (A != i) { A = i; setLook(u, 'A', i); } if (B != j) { B = j; setLook(u, 'B', j); } u.k.value = k; u.t.value = t; dome.position.copy(cam); sea.position.set(cam.x, -15, cam.z);
    this.mid.copy(cA.set(LOOK[i][2])).lerp(cB.set(LOOK[j][2]), k); cu.mid.value.copy(this.mid); cu.hi.value.set(LOOK[i][3]).lerp(h.set(LOOK[j][3]), k); } };
}
export function portalMaterial(next, rim, acc) { // looks through to the next universe's real sky, pulled into a whirlpool
  const u = { t: { value: 0 }, rim: { value: new THREE.Color(rim) }, acc: { value: new THREE.Color(acc) } }; for (const [k, v] of Object.entries(lookU())) u[k + 'A'] = v; setLook(u, 'A', next);
  return new THREE.ShaderMaterial({ uniforms: u, side: 2, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform sampler2D mapA;uniform vec3 midA,hiA,rim,acc;uniform float gA,rotA,exA,t;${NOISE}
    void main(){float r=length(p)/9.,a=atan(p.y,p.x),tw=a+2.6*pow(1.-min(r,1.),1.6)+t*.12;vec2 s=vec2(cos(tw),sin(tw))*r;
    vec2 q=vec2(rotA+.08+s.x*.12,.30+s.y*.27+.03*fb(s*4.+t*.1));vec3 c=grade(texture2D(mapA,q).rgb*exA,midA,hiA,gA)*.8;
    float ar=a+3.4*(1.-r)+t*.3;vec2 w=vec2(cos(ar),sin(ar))*r;float f=fb(w*3.2+fb(w*5.-t*.15)*1.4);float arm=smoothstep(.52,.78,f)*smoothstep(.1,.55,r);
    c=mix(c,mix(rim,acc,smoothstep(.6,.85,f))*(.35+.8*f),arm*.55);c+=mix(acc,rim,.5)*pow(smoothstep(.55,1.02,r),4.)*(.6+1.3*fb(vec2(a*5.,t*.9+r*4.)));c+=hiA*.12*exp(-r*r*16.);gl_FragColor=vec4(c,1.);${END}}` });
}

/* ---------- Light from the sky photographs ---------- */
export function makeEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), got = {}; let raw; const ready = track(fetch(url('env.json')).then(r => r.json()).then(j => { raw = j; dispatchEvent(new Event('redraw')); }));
  return i => { if (got[i] || !raw) return got[i]; const L = LOOK[i], b = Uint8Array.from(atob(raw[L[0]]), c => c.charCodeAt(0)), W = 256, H = 128, d = new Float32Array(W * H * 4), c = new THREE.Color(L[8]), off = Math.round(L[1] * W); let sum = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + (x + off) % W) * 4, o = ((H - 1 - y) * W + x) * 4, e = b[s + 3] ? 2 ** (b[s + 3] - 136) : 0, r = b[s] * e, g = b[s + 1] * e, q = b[s + 2] * e, l = r * .21 + g * .72 + q * .07; [[r, c.r], [g, c.g], [q, c.b]].forEach(([v, k], n) => { d[o + n] = Math.min(40, (v * .45 + l * .55) * (.25 + .9 * k)); }); d[o + 3] = 1; sum += Math.min(l, 4); }
    const n = L[9] / (sum / W / H); for (let k = 0; k < d.length; k++) if (k % 4 < 3) d[k] *= n; const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; got[i] = pm.fromEquirectangular(t).texture; t.dispose(); return got[i]; };
}

/* ---------- Camera effects, and automatic quality for slower laptops ---------- */
export function makeCamera(renderer, scene, camera, sun) {
  let q = globalThis.__quality ?? 2, comp, bloom, W = 1, H = 1, sum = 0, n = 0;
  const lens = { uniforms: { tDiffuse: { value: null }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;uniform float t;void main(){vec2 c=u-.5;float r=dot(c,c);vec3 a=vec3(texture2D(tDiffuse,u-c*r*.006).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u+c*r*.006).b);a*=1.-r*.55;a+=(fract(sin(dot(u+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(a,1.);}' };
  let lp; const build = () => { comp?.dispose(); comp = null; renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.1, 1.5][q])); renderer.setSize(W, H, false); if (!q) { if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } return; }
    const pr = renderer.getPixelRatio(); comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * pr, H * pr, { type: THREE.HalfFloatType, samples: q > 1 ? 4 : 0 })); comp.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .3, .5, 1.05); comp.addPass(bloom); comp.addPass(new OutputPass()); lp = new ShaderPass(lens); comp.addPass(lp); };
  return { size(w, h) { W = w; H = h; build(); }, render(t, ms) { if (comp) { lp.uniforms.t.value = t % 10; comp.render(); } else renderer.render(scene, camera);
    if (globalThis.__quality == null && ms > 0 && done >= todo) { sum += Math.min(ms, 250); if (++n >= 45) { if (sum / n > 40 && q > 0) { q--; build(); } sum = n = 0; } } } };
}
