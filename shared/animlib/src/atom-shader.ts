/** Ray-cast sphere impostors (6 vertices per atom) for WebGPU and WebGL2.
 * Tight perspective quads: Mara & McGuire 2013. Every camera blend is treated as a pinhole at distance/perspective,
 * which reduces to the engine's projection exactly (orthographic as the limit). Fragments intersect the true sphere,
 * write depth in the engine's linear depth convention, and apply soft "clay" shading. */

const shared = (lang: 'wgsl' | 'glsl') => {
  const v3 = lang === 'wgsl' ? 'vec3f' : 'vec3', f = lang === 'wgsl' ? 'f32' : 'float';
  const fn = (ret: string, name: string, args: [string, string][], body: string) => lang === 'wgsl'
    ? `fn ${name}(${args.map(([t, n]) => `${n}:${t}`).join(',')})->${ret}{${body}}`
    : `${ret} ${name}(${args.map(([t, n]) => `${t} ${n}`).join(',')}){${body}}`;
  const decl = lang === 'wgsl' ? 'let' : 'float';
  return [
    fn(f, 'hash1', [[f, 'n']], `return fract(sin(n)*43758.5453123);`),
    // Mirrors thermal.ts: three detuned sinusoid octaves, |value| <= 1.
    fn(f, 'thermalNoise', [[f, 't'], [f, 'freq'], [f, 'seed'], [f, 'ch']], `${decl} k=seed*0.6180339+ch*1.7320508;${decl} x=t*freq*(0.8+0.4*hash1(k+9.1));
      return 0.5*sin(6.2831853*fract(x+hash1(k+0.3)))+0.3*sin(6.2831853*fract(2.13*x+hash1(k+1.7)))+0.2*sin(6.2831853*fract(4.37*x+hash1(k+2.9)));`),
    fn(v3, 'rotateXYZ', [[v3, 'p'], [v3, 'r']], `${lang === 'wgsl' ? 'var' : 'vec3'} v=p;${lang === 'wgsl' ? 'var' : 'float'} c=cos(r.x);${lang === 'wgsl' ? 'var' : 'float'} s=sin(r.x);
      v=${v3}(v.x,v.y*c-v.z*s,v.y*s+v.z*c);c=cos(r.y);s=sin(r.y);v=${v3}(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);c=cos(r.z);s=sin(r.z);return ${v3}(v.x*c-v.y*s,v.x*s+v.y*c,v.z);`),
    // Spatially correlated displacement field (smooth in position) with a small per-group phase.
    fn(v3, 'wiggleOffset', [[v3, 'p'], [f, 'phase'], [f, 'amp'], [f, 'freq'], [f, 'speed'], [f, 't'], [f, 'seed']], `${lang === 'wgsl' ? 'let' : 'vec3'} q=p*freq;${decl} s=t*speed+seed;
      ${lang === 'wgsl' ? 'let' : 'vec3'} a=${v3}(sin(q.y*1.7+q.z*0.9+s*1.13+phase),sin(q.z*1.3+q.x*1.1+s*0.97+phase*1.31+1.7),sin(q.x*1.5+q.y*0.8+s*1.21+phase*0.73+3.1));
      ${lang === 'wgsl' ? 'let' : 'vec3'} b=${v3}(sin(q.z*2.9-q.x*2.1+s*2.03+phase*1.9),sin(q.x*2.6+q.y*2.3-s*1.87+phase*2.3+0.5),sin(q.y*3.1-q.z*1.9+s*2.21+phase*1.1+2.3));
      return amp*(0.62*a+0.38*b);`),
    fn(v3, 'srgbToLinear', [[v3, 'c']], lang === 'wgsl' ? `return select(pow((c+0.055)/1.055,vec3f(2.4)),c/12.92,c<=vec3f(0.04045));` : `return mix(pow((c+0.055)/1.055,vec3(2.4)),c/12.92,vec3(lessThanEqual(c,vec3(0.04045))));`),
    fn(v3, 'linearToSrgb', [[v3, 'c']], lang === 'wgsl' ? `return select(1.055*pow(c,vec3f(1./2.4))-0.055,c*12.92,c<=vec3f(0.0031308));` : `return mix(1.055*pow(c,vec3(1./2.4))-0.055,c*12.92,vec3(lessThanEqual(c,vec3(0.0031308))));`),
    // Clay: broad wrapped key light, hemisphere ambient, soft cavity toward silhouettes, faint broad specular.
    fn(v3, 'clay', [[v3, 'albedo'], [v3, 'n'], [v3, 'v'], [v3, 'lightDir'], [f, 'lightIntensity'], [f, 'ambient']], `${lang === 'wgsl' ? 'let' : 'vec3'} l=normalize(lightDir);${decl} ndl=dot(n,l);
      ${decl} diffuse=pow(max(0.,(ndl+0.5)/1.5),1.5);${decl} hemi=mix(0.30,0.62,n.y*0.5+0.5);
      ${lang === 'wgsl' ? 'let' : 'vec3'} h=normalize(l+v);${decl} spec=pow(max(dot(n,h),0.),24.)*0.08*clamp(ndl*2.+0.2,0.,1.);
      ${decl} cavity=mix(0.62,1.,sqrt(max(dot(n,v),0.)));
      return albedo*(hemi*ambient+diffuse*0.85*lightIntensity)*cavity+${v3}(spec);`),
  ].join('\n');
};

export const atomWGSL = /* wgsl */`
struct Camera { focus: vec4f, angles: vec4f, viewport: vec4f, light: vec4f, ambient: vec4f, lens: vec4f };
@group(0) @binding(0) var<uniform> camera: Camera;
struct Instance { r0: vec4f, r1: vec4f, r2: vec4f, wiggle: vec4f, thermal: vec4f, extra: vec4f };
@group(0) @binding(1) var<storage, read> instances: array<Instance>;
@group(1) @binding(0) var<storage, read> atoms: array<vec4f>;
@group(1) @binding(1) var<storage, read> colors: array<u32>;
struct VOut {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) center: vec3f,
  @location(1) @interpolate(flat) radius: f32,
  @location(2) @interpolate(flat) color: vec4f,
  @location(3) ndc: vec2f,
  @location(4) @interpolate(flat) seed: f32,
  @location(5) @interpolate(flat) recede: f32,
};
${shared('wgsl')}
@vertex fn vertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VOut {
  var out: VOut;
  let index = vi / 6u; let corner = vi % 6u;
  let atom = atoms[index]; let inst = instances[ii]; let packed = colors[index];
  let rgb = vec3f(f32(packed & 255u), f32((packed >> 8u) & 255u), f32((packed >> 16u) & 255u)) / 255.;
  let phase = f32(packed >> 24u) / 255. * 6.2831853;
  let time = camera.focus.w; let seed = inst.extra.x;
  var local = atom.xyz;
  if (inst.wiggle.x > 0.) { local += wiggleOffset(local, phase, inst.wiggle.x, inst.wiggle.y, inst.wiggle.z, time, seed); }
  var shift = vec3f(0.);
  if (inst.thermal.x > 0. || inst.thermal.y > 0.) {
    let fq = inst.thermal.z;
    local = rotateXYZ(local, inst.thermal.y * vec3f(thermalNoise(time, fq, seed, 3.), thermalNoise(time, fq, seed, 4.), thermalNoise(time, fq, seed, 5.)));
    shift = inst.thermal.x * vec3f(thermalNoise(time, fq, seed, 0.), thermalNoise(time, fq, seed, 1.), thermalNoise(time, fq, seed, 2.));
  }
  let world = vec3f(dot(inst.r0, vec4f(local, 1.)), dot(inst.r1, vec4f(local, 1.)), dot(inst.r2, vec4f(local, 1.))) + shift;
  var p = world - camera.focus.xyz;
  let cy = cos(-camera.angles.x); let sy = sin(-camera.angles.x);
  p = vec3f(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  let cp = cos(-camera.angles.y); let sp = sin(-camera.angles.y);
  p = vec3f(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
  let d = camera.angles.z; let persp = camera.angles.w;
  if (camera.lens.z > 0.) { p = vec3f(p.xy + camera.lens.xy * ((d - p.z) / camera.lens.z - 1.), p.z); }
  let r = atom.w * inst.wiggle.w;
  let halfH = camera.viewport.z * 0.5; let aspect = camera.viewport.x / camera.viewport.y;
  var lo = vec2f(0.); var hi = vec2f(0.); var visible = inst.thermal.w > 0.;
  if (persp > 0.001) {
    let E = d / persp; let z = E - p.z; let nearZ = E - d + 0.01;
    let P = vec2f(E / (halfH * aspect), E / halfH);
    if (z <= r * 1.0001) { visible = false; }
    else if (z - r < nearZ) { lo = vec2f(-1.); hi = vec2f(1.); }
    else {
      let pzr2 = z * z - r * r; let vx = sqrt(p.x * p.x + pzr2); let vy = sqrt(p.y * p.y + pzr2);
      lo = vec2f((vx * p.x - r * z) / (vx * z + r * p.x) * P.x, (vy * p.y - r * z) / (vy * z + r * p.y) * P.y);
      hi = vec2f((vx * p.x + r * z) / (vx * z - r * p.x) * P.x, (vy * p.y + r * z) / (vy * z - r * p.y) * P.y);
    }
  } else {
    let s = vec2f(halfH * aspect, halfH) * (1. - persp * p.z / d);
    lo = (p.xy - vec2f(r * 1.02)) / s; hi = (p.xy + vec2f(r * 1.02)) / s;
  }
  var uv = vec2f(0.);
  switch corner { case 1u, 4u: { uv = vec2f(1., 0.); } case 2u, 3u: { uv = vec2f(0., 1.); } case 5u: { uv = vec2f(1., 1.); } default: {} }
  let ndc = mix(lo, hi, uv);
  out.position = select(vec4f(2., 2., 2., 1.), vec4f(ndc + inst.extra.yz * 2., 0.5, 1.), visible);
  out.center = p; out.radius = r; out.color = vec4f(rgb, inst.thermal.w); out.ndc = ndc; out.seed = seed; out.recede = inst.extra.w;
  return out;
}
fn bayer4(p: vec2u) -> f32 {
  var m = array<f32, 16>(0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return (m[(p.y % 4u) * 4u + p.x % 4u] + 0.5) / 16.;
}
struct Shaded { color: vec3f, normal: vec3f, depth: f32 };
fn shadeAtom(input: VOut) -> Shaded {
  // Stable ordered dithering replaces unsorted alpha blending for fades.
  if (input.color.a < 0.999 && input.color.a <= fract(bayer4(vec2u(input.position.xy)) + input.seed * 0.618)) { discard; }
  let halfH = camera.viewport.z * 0.5; let aspect = camera.viewport.x / camera.viewport.y;
  let d = camera.angles.z; let invE = camera.angles.w / d;
  let X = input.ndc.x * halfH * aspect; let Y = input.ndc.y * halfH;
  let c = input.center; let r = input.radius; let k = 1. - c.z * invE;
  let o = vec3f(X * k, Y * k, c.z); let dir = normalize(vec3f(X * invE, Y * invE, -1.));
  let oc = o - c; let b = dot(oc, dir); let disc = b * b - dot(oc, oc) + r * r;
  if (disc < 0.) { discard; }
  let hit = o + dir * (-b - sqrt(disc));
  let z = (d - hit.z - 0.01) / (d * 100. - 0.01);
  if (z < 0. || z > 1.) { discard; }
  let n = (hit - c) / r;
  return Shaded(clay(srgbToLinear(input.color.rgb), n, -dir, camera.light.xyz, camera.light.w, camera.ambient.x), n, z);
}
struct DirectOut { @location(0) color: vec4f, @builtin(frag_depth) depth: f32 };
@fragment fn fragmentDirect(input: VOut) -> DirectOut {
  let s = shadeAtom(input);
  return DirectOut(vec4f(linearToSrgb(clamp(s.color * 0.9 * (1. - 0.6 * input.recede), vec3f(0.), vec3f(1.))), 1.), s.depth);
}
struct CinematicOut { @location(0) color: vec4f, @location(1) normal: vec4f, @builtin(frag_depth) depth: f32 };
@fragment fn fragmentCinematic(input: VOut) -> CinematicOut {
  let s = shadeAtom(input);
  // Alpha carries 1 - recede to compositing, which treats it as extra haze (after AO, tone mapping and fog).
  return CinematicOut(vec4f(s.color, 1. - input.recede), vec4f(s.normal * 0.5 + 0.5, 1.), s.depth);
}
`;

/** Atom data width (texels per row) for WebGL2 data textures; instances use 6 texels each, 256 per row. */
export const GL_ATOM_WIDTH = 2048, GL_INSTANCES_PER_ROW = 256;
export const atomGLSLVertex = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D atomData; uniform sampler2D atomColor; uniform sampler2D instanceData;
uniform int instanceBase;
uniform vec4 focus; uniform vec4 angles; uniform vec4 viewport; uniform vec4 lens;
flat out vec3 vCenter; flat out float vRadius; flat out vec4 vColor; out vec2 vNdc; flat out float vSeed; flat out float vRecede;
${shared('glsl')}
vec4 instanceTexel(int i, int j) { return texelFetch(instanceData, ivec2(6 * (i % ${GL_INSTANCES_PER_ROW}) + j, i / ${GL_INSTANCES_PER_ROW}), 0); }
void main() {
  int index = gl_VertexID / 6; int corner = gl_VertexID - index * 6; int ii = instanceBase + gl_InstanceID;
  ivec2 at = ivec2(index % ${GL_ATOM_WIDTH}, index / ${GL_ATOM_WIDTH});
  vec4 atom = texelFetch(atomData, at, 0); vec4 packed = texelFetch(atomColor, at, 0);
  vec4 r0 = instanceTexel(ii, 0), r1 = instanceTexel(ii, 1), r2 = instanceTexel(ii, 2), wig = instanceTexel(ii, 3), th = instanceTexel(ii, 4), extra = instanceTexel(ii, 5);
  float phase = packed.a * 6.2831853, time = focus.w, seed = extra.x;
  vec3 local = atom.xyz;
  if (wig.x > 0.) local += wiggleOffset(local, phase, wig.x, wig.y, wig.z, time, seed);
  vec3 shift = vec3(0.);
  if (th.x > 0. || th.y > 0.) {
    local = rotateXYZ(local, th.y * vec3(thermalNoise(time, th.z, seed, 3.), thermalNoise(time, th.z, seed, 4.), thermalNoise(time, th.z, seed, 5.)));
    shift = th.x * vec3(thermalNoise(time, th.z, seed, 0.), thermalNoise(time, th.z, seed, 1.), thermalNoise(time, th.z, seed, 2.));
  }
  vec3 p = vec3(dot(r0, vec4(local, 1.)), dot(r1, vec4(local, 1.)), dot(r2, vec4(local, 1.))) + shift - focus.xyz;
  float cy = cos(-angles.x), sy = sin(-angles.x); p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  float cp = cos(-angles.y), sp = sin(-angles.y); p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
  float d = angles.z, persp = angles.w;
  if (lens.z > 0.) p.xy += lens.xy * ((d - p.z) / lens.z - 1.);
  float r = atom.w * wig.w, halfH = viewport.z * 0.5, aspect = viewport.x / viewport.y;
  vec2 lo = vec2(0.), hi = vec2(0.); bool visible = th.w > 0.;
  if (persp > 0.001) {
    float E = d / persp, z = E - p.z, nearZ = E - d + 0.01;
    vec2 P = vec2(E / (halfH * aspect), E / halfH);
    if (z <= r * 1.0001) visible = false;
    else if (z - r < nearZ) { lo = vec2(-1.); hi = vec2(1.); }
    else {
      float pzr2 = z * z - r * r, vx = sqrt(p.x * p.x + pzr2), vy = sqrt(p.y * p.y + pzr2);
      lo = vec2((vx * p.x - r * z) / (vx * z + r * p.x) * P.x, (vy * p.y - r * z) / (vy * z + r * p.y) * P.y);
      hi = vec2((vx * p.x + r * z) / (vx * z - r * p.x) * P.x, (vy * p.y + r * z) / (vy * z - r * p.y) * P.y);
    }
  } else {
    vec2 s = vec2(halfH * aspect, halfH) * (1. - persp * p.z / d);
    lo = (p.xy - vec2(r * 1.02)) / s; hi = (p.xy + vec2(r * 1.02)) / s;
  }
  vec2 uv = corner == 1 || corner == 4 ? vec2(1., 0.) : corner == 2 || corner == 3 ? vec2(0., 1.) : corner == 5 ? vec2(1.) : vec2(0.);
  vec2 ndc = mix(lo, hi, uv);
  gl_Position = visible ? vec4(ndc + extra.yz * 2., 0., 1.) : vec4(2., 2., 2., 1.);
  vCenter = p; vRadius = r; vColor = vec4(packed.rgb, th.w); vNdc = ndc; vSeed = seed; vRecede = extra.w;
}`;
export const atomGLSLFragment = (cinematic: boolean) => `#version 300 es
precision highp float; precision highp int;
uniform vec4 angles; uniform vec4 viewport; uniform vec4 light; uniform vec4 ambient;
flat in vec3 vCenter; flat in float vRadius; flat in vec4 vColor; in vec2 vNdc; flat in float vSeed; flat in float vRecede;
layout(location=0) out vec4 outColor;
${cinematic ? 'layout(location=1) out vec4 outNormal;' : ''}
${shared('glsl')}
float bayer4(ivec2 p) {
  int i = (p.y % 4) * 4 + p.x % 4;
  float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return (m[i] + 0.5) / 16.;
}
void main() {
  if (vColor.a < 0.999 && vColor.a <= fract(bayer4(ivec2(gl_FragCoord.xy)) + vSeed * 0.618)) discard;
  float halfH = viewport.z * 0.5, aspect = viewport.x / viewport.y, d = angles.z, invE = angles.w / d;
  float X = vNdc.x * halfH * aspect, Y = vNdc.y * halfH, r = vRadius, k = 1. - vCenter.z * invE;
  vec3 o = vec3(X * k, Y * k, vCenter.z), dir = normalize(vec3(X * invE, Y * invE, -1.)), oc = o - vCenter;
  float b = dot(oc, dir), disc = b * b - dot(oc, oc) + r * r;
  if (disc < 0.) discard;
  vec3 hit = o + dir * (-b - sqrt(disc));
  float z = (d - hit.z - 0.01) / (d * 100. - 0.01);
  if (z < 0. || z > 1.) discard;
  vec3 n = (hit - vCenter) / r;
  vec3 lit = clay(srgbToLinear(vColor.rgb), n, -dir, light.xyz, light.w, ambient.x);
  gl_FragDepth = z;
  ${cinematic ? 'outColor = vec4(lit, 1. - vRecede); outNormal = vec4(n * 0.5 + 0.5, 1.);' : 'outColor = vec4(linearToSrgb(clamp(lit * 0.9 * (1. - 0.6 * vRecede), vec3(0.), vec3(1.))), 1.);'}
}`;
