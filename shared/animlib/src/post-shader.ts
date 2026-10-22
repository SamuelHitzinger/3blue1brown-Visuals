/** Cinematic post stack shaders (WGSL and GLSL ES 3.0), one fragment program per stage:
 * multi-scale hemisphere SSAO (half resolution, max over radii) → depth-aware 4×4 blur → bilateral upsample, exposure,
 * ACES fit, sRGB, fog with desaturation and signed circle of confusion → gather depth of field → FXAA + depth restore. */

// Uniform block (10 vec4): rect, size(w, h, 1/w, 1/h), cam(distance, perspective, halfHeight, aspect), ao(radius, strength, enabled),
// fogColor(rgb, enabled), fog(near, far, desaturate), dof(focus, range, maxBlurPx, enabled), tone(exposure, aces), bg(rgb),
// light(view-space key direction, form strength).
export const POST_FLOATS = 40;

const common = (lang: 'wgsl' | 'glsl') => lang === 'wgsl' ? `
fn linearDepth(z: f32) -> f32 { return z * (post.cam.x * 100. - 0.01) + 0.01; }
fn viewPos(px: vec2f, z: f32) -> vec3f {
  let uv = (px - post.rect.xy) / post.rect.zw; let ndc = vec2f(uv.x * 2. - 1., 1. - uv.y * 2.);
  let pz = post.cam.x - linearDepth(z); let div = 1. - post.cam.y * pz / post.cam.x;
  return vec3f(ndc.x * post.cam.z * post.cam.w * div, ndc.y * post.cam.z * div, pz);
}
fn toPixel(p: vec3f) -> vec2f {
  let div = max(1e-4, 1. - post.cam.y * p.z / post.cam.x); let ndc = p.xy / (vec2f(post.cam.z * post.cam.w, post.cam.z) * div);
  return post.rect.xy + vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5) * post.rect.zw;
}
fn aces(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.), vec3f(1.)); }
fn linearToSrgb(c: vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1. / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308)); }
fn halfMin() -> vec2i { return vec2i(floor(post.rect.xy * 0.5)); }
fn halfMax() -> vec2i { return vec2i(ceil((post.rect.xy + post.rect.zw) * 0.5)) - vec2i(1); }
` : `
float linearDepth(float z) { return z * (cam.x * 100. - 0.01) + 0.01; }
vec3 viewPos(vec2 px, float z) {
  vec2 uv = (px - rect.xy) / rect.zw; vec2 ndc = vec2(uv.x * 2. - 1., 1. - uv.y * 2.);
  float pz = cam.x - linearDepth(z), div = 1. - cam.y * pz / cam.x;
  return vec3(ndc.x * cam.z * cam.w * div, ndc.y * cam.z * div, pz);
}
vec2 toPixel(vec3 p) {
  float div = max(1e-4, 1. - cam.y * p.z / cam.x); vec2 ndc = p.xy / (vec2(cam.z * cam.w, cam.z) * div);
  return rect.xy + vec2(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5) * rect.zw;
}
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0., 1.); }
vec3 linearToSrgb(vec3 c) { return mix(1.055 * pow(c, vec3(1. / 2.4)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
ivec2 halfMin() { return ivec2(floor(rect.xy * 0.5)); }
ivec2 halfMax() { return ivec2(ceil((rect.xy + rect.zw) * 0.5)) - 1; }
`;

const wgslHeader = `
struct Post { rect: vec4f, size: vec4f, cam: vec4f, ao: vec4f, fogColor: vec4f, fog: vec4f, dof: vec4f, tone: vec4f, bg: vec4f, light: vec4f };
@group(0) @binding(0) var<uniform> post: Post;
@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = array<vec2f, 3>(vec2f(-1., -1.), vec2f(3., -1.), vec2f(-1., 3.)); return vec4f(p[i], 0., 1.);
}
${common('wgsl')}`;

export const postWGSL = {
  ao: `${wgslHeader}
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var normalTex: texture_2d<f32>;
@fragment fn fragment(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let full = vec2i(floor(pos.xy) * 2.);
  let z = textureLoad(depthTex, full, 0);
  if (z >= 1.) { return vec4f(0.5, 0.5, 1., 1.); }
  let P = viewPos(vec2f(full) + 0.5, z);
  let N = normalize(textureLoad(normalTex, full, 0).xyz * 2. - 1.);
  let cell = vec2u(pos.xy) % 4u; let angle = (f32(cell.x * 4u + cell.y) + 0.5) / 16. * 6.2831853;
  let seed = vec3f(cos(angle), sin(angle), 0.3);
  let T = normalize(seed - N * dot(seed, N)); let B = cross(N, T);
  var occlusion = 0.;
  for (var s = 0; s < 3; s++) {
    let radius = post.ao.x * select(select(2., 0.8, s == 1), 0.3, s == 0);
    var occ = 0.;
    for (var i = 0; i < 8; i++) {
      let fi = f32(i) + 0.5; let a = fi * 2.399963 + f32(s) * 1.7; let h = 0.15 + 0.85 * fi / 8.; let ring = sqrt(1. - h * h);
      let k = mix(0.3, 1., (fi / 8.) * (fi / 8.));
      let q = P + (T * (cos(a) * ring) + B * (sin(a) * ring) + N * h) * radius * k;
      let px = toPixel(q);
      if (any(px < post.rect.xy) || any(px >= post.rect.xy + post.rect.zw)) { continue; }
      let sz = textureLoad(depthTex, vec2i(px), 0);
      let sceneZ = post.cam.x - linearDepth(sz);
      let range = smoothstep(0., 1., radius / max(abs(P.z - sceneZ), 1e-4));
      occ += select(0., range, sz < 1. && sceneZ >= q.z + radius * 0.03);
    }
    occlusion = max(occlusion, occ / 8.);
  }
  // Macro surface normal from a wide, depth-aware plane fit: gives large molecules form under the key light.
  let rpx = abs(toPixel(P + vec3f(post.ao.x * 2.5, 0., 0.)).x - toPixel(P).x);
  var g = vec2f(0.); var gw = vec2f(1e-5);
  for (var k = 0; k < 8; k++) {
    let a = f32(k) * 0.7853982; let q = vec2f(full) + 0.5 + vec2f(cos(a), sin(a)) * rpx;
    if (any(q < post.rect.xy) || any(q >= post.rect.xy + post.rect.zw)) { continue; }
    let zq = textureLoad(depthTex, vec2i(q), 0);
    let d = viewPos(q, zq) - P;
    if (zq >= 1. || abs(d.z) > post.ao.x * 5.) { continue; }
    g += d.z * d.xy; gw += d.xy * d.xy;
  }
  return vec4f(normalize(vec3f(-g / gw, 1.)) * 0.5 + 0.5, 1. - occlusion);
}`,
  blur: `${wgslHeader}
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var aoTex: texture_2d<f32>;
@fragment fn fragment(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let h = vec2i(pos.xy); let z0 = textureLoad(depthTex, h * 2, 0);
  if (z0 >= 1.) { return vec4f(0.5, 0.5, 1., 1.); }
  let d0 = linearDepth(z0); var sum = vec4f(0.); var weight = 0.;
  for (var y = -2; y < 2; y++) { for (var x = -2; x < 2; x++) {
    let q = clamp(h + vec2i(x, y), halfMin(), halfMax()); let zq = textureLoad(depthTex, q * 2, 0);
    let w = select(0., exp(-abs(linearDepth(zq) - d0) / max(post.ao.x * 0.5, 1e-5)), zq < 1.);
    sum += textureLoad(aoTex, q, 0) * w; weight += w;
  } }
  return select(vec4f(0.5, 0.5, 1., 1.), sum / weight, weight > 0.);
}`,
  composite: `${wgslHeader}
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var colorTex: texture_2d<f32>;
@group(0) @binding(3) var aoTex: texture_2d<f32>;
@fragment fn fragment(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2i(pos.xy); let z = textureLoad(depthTex, p, 0);
  if (z >= 1.) { return vec4f(post.bg.rgb, select(0.5, 1., post.dof.w > 0.)); }
  let texelColor = textureLoad(colorTex, p, 0); var lin = texelColor.rgb; let depth = linearDepth(z);
  // Atoms write 1 - recede into alpha: recede acts as extra haze toward the fog (or background) color.
  let recede = clamp(1. - texelColor.a, 0., 1.);
  if (post.ao.z > 0.) {
    let hp = pos.xy * 0.5 - 0.5; let base = vec2i(floor(hp)); let f = fract(hp);
    var sum = vec4f(0.); var weight = 0.;
    for (var j = 0; j < 2; j++) { for (var i = 0; i < 2; i++) {
      let q = clamp(base + vec2i(i, j), halfMin(), halfMax()); let zq = textureLoad(depthTex, q * 2, 0);
      let bilinear = select(1. - f.x, f.x, i == 1) * select(1. - f.y, f.y, j == 1);
      let w = bilinear * exp(-abs(linearDepth(zq) - depth) / max(post.ao.x * 0.25, 1e-5)) + 1e-5;
      sum += textureLoad(aoTex, q, 0) * w; weight += w;
    } }
    let s = sum / weight; let form = clamp(dot(normalize(s.rgb * 2. - 1.), normalize(post.light.xyz)) * 0.5 + 0.5, 0., 1.);
    lin *= max(0., mix(1., s.a, post.ao.y)) * mix(1. - 0.55 * post.light.w, 1. + 0.2 * post.light.w, form);
  }
  lin *= post.tone.x;
  var col = linearToSrgb(select(clamp(lin, vec3f(0.), vec3f(1.)), aces(lin), post.tone.y > 0.));
  if (post.fogColor.w > 0. || recede > 0.) {
    let haze = select(0., clamp((depth - post.fog.x) / max(post.fog.y - post.fog.x, 1e-4), 0., 1.), post.fogColor.w > 0.);
    let f = 1. - (1. - haze) * (1. - 0.85 * recede);
    col = mix(col, vec3f(dot(col, vec3f(0.2126, 0.7152, 0.0722))), f * select(0.7, post.fog.z, post.fogColor.w > 0.));
    col = mix(col, select(post.bg.rgb, post.fogColor.rgb, post.fogColor.w > 0.), f * (2. - f));
  }
  var coc = 0.;
  if (post.dof.w > 0.) { let dz = depth - post.dof.x; coc = sign(dz) * clamp((abs(dz) - post.dof.y) / max(post.dof.y * 2., post.dof.x * 0.05), 0., 1.); }
  return vec4f(col, coc * 0.5 + 0.5);
}`,
  dof: `${wgslHeader}
@group(0) @binding(1) var displayTex: texture_2d<f32>;
@fragment fn fragment(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let center = textureLoad(displayTex, vec2i(pos.xy), 0); let sc = center.a * 2. - 1.; let maxPx = post.dof.z;
  var sum = center.rgb; var weight = 1.;
  let lo = post.rect.xy; let hi = post.rect.xy + post.rect.zw - 1.;
  for (var ring = 0; ring < 2; ring++) {
    let radius = select(maxPx, max(abs(sc) * maxPx, 1.), ring == 1);
    for (var i = 0; i < 16; i++) {
      let fi = f32(i) + 0.5; let a = fi * 2.399963 + f32(ring) * 0.7; let rr = sqrt(fi / 16.) * radius;
      let s = textureLoad(displayTex, vec2i(clamp(pos.xy + vec2f(cos(a), sin(a)) * rr, lo, hi)), 0); let ss = s.a * 2. - 1.;
      // Far samples behind the center cannot blur over it beyond the center's own CoC.
      let eff = select(abs(ss), min(abs(ss), abs(sc)), ss > sc);
      let w = clamp(eff * maxPx - rr + 1., 0., 1.);
      sum += s.rgb * w; weight += w;
    }
  }
  return vec4f(sum / weight, center.a);
}`,
  final: `${wgslHeader}
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var source: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.299, 0.587, 0.114)); }
// Taps stay inside this view's rectangle.
fn tap(uv: vec2f) -> vec3f { return textureSampleLevel(source, linearSampler, clamp(uv, (post.rect.xy + 0.5) * post.size.zw, (post.rect.xy + post.rect.zw - 0.5) * post.size.zw), 0.).rgb; }
struct FinalOut { @location(0) color: vec4f, @builtin(frag_depth) depth: f32 };
@fragment fn fragment(@builtin(position) pos: vec4f) -> FinalOut {
  let inv = 1. / vec2f(textureDimensions(source)); let uv = pos.xy * inv;
  let nw = tap(uv + vec2f(-1., -1.) * inv); let ne = tap(uv + vec2f(1., -1.) * inv); let sw = tap(uv + vec2f(-1., 1.) * inv); let se = tap(uv + vec2f(1., 1.) * inv); let m = tap(uv);
  let lnw = luma(nw); let lne = luma(ne); let lsw = luma(sw); let lse = luma(se); let lm = luma(m);
  let lmin = min(lm, min(min(lnw, lne), min(lsw, lse))); let lmax = max(lm, max(max(lnw, lne), max(lsw, lse)));
  var dir = vec2f(-((lnw + lne) - (lsw + lse)), (lnw + lsw) - (lne + lse));
  let reduce = max((lnw + lne + lsw + lse) * 0.03125, 1. / 128.);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), vec2f(-8.), vec2f(8.)) * inv;
  let a = 0.5 * (tap(uv + dir * (1. / 3. - 0.5)) + tap(uv + dir * (2. / 3. - 0.5)));
  let b = a * 0.5 + 0.25 * (tap(uv - dir * 0.5) + tap(uv + dir * 0.5));
  let lb = luma(b);
  return FinalOut(vec4f(select(b, a, lb < lmin || lb > lmax), 1.), textureLoad(depthTex, vec2i(pos.xy), 0));
}`,
};

const glslHeader = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 rect; uniform vec4 size; uniform vec4 cam; uniform vec4 ao; uniform vec4 fogColor; uniform vec4 fog; uniform vec4 dof; uniform vec4 tone; uniform vec4 bg; uniform vec4 light;
out vec4 outColor;
${common('glsl')}
// Textures use GL's bottom-up rows; flip to the top-down pixel convention shared with WebGPU.
ivec2 texel(ivec2 p) { return ivec2(p.x, int(size.y) - 1 - p.y); }
ivec2 halfTexel(ivec2 p) { return ivec2(p.x, int(ceil(size.y * 0.5)) - 1 - p.y); }
vec2 pixel() { return vec2(gl_FragCoord.x, size.y - gl_FragCoord.y); }
`;
export const postGLSLVertex = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
export const postGLSL = {
  ao: `${glslHeader}
uniform sampler2D depthTex; uniform sampler2D normalTex;
void main() {
  vec2 hpix = vec2(gl_FragCoord.x, ceil(size.y * 0.5) - gl_FragCoord.y);
  ivec2 full = ivec2(floor(hpix) * 2.);
  float z = texelFetch(depthTex, texel(full), 0).r;
  if (z >= 1.) { outColor = vec4(0.5, 0.5, 1., 1.); return; }
  vec3 P = viewPos(vec2(full) + 0.5, z);
  vec3 N = normalize(texelFetch(normalTex, texel(full), 0).xyz * 2. - 1.);
  ivec2 cell = ivec2(hpix) % 4; float angle = (float(cell.x * 4 + cell.y) + 0.5) / 16. * 6.2831853;
  vec3 seed = vec3(cos(angle), sin(angle), 0.3); vec3 T = normalize(seed - N * dot(seed, N)); vec3 B = cross(N, T);
  float occlusion = 0.;
  for (int s = 0; s < 3; s++) {
    float radius = ao.x * (s == 0 ? 0.3 : s == 1 ? 0.8 : 2.), occ = 0.;
    for (int i = 0; i < 8; i++) {
      float fi = float(i) + 0.5, a = fi * 2.399963 + float(s) * 1.7, h = 0.15 + 0.85 * fi / 8., ring = sqrt(1. - h * h), k = mix(0.3, 1., (fi / 8.) * (fi / 8.));
      vec3 q = P + (T * (cos(a) * ring) + B * (sin(a) * ring) + N * h) * radius * k;
      vec2 px = toPixel(q);
      if (any(lessThan(px, rect.xy)) || any(greaterThanEqual(px, rect.xy + rect.zw))) continue;
      float sz = texelFetch(depthTex, texel(ivec2(px)), 0).r, sceneZ = cam.x - linearDepth(sz);
      float range = smoothstep(0., 1., radius / max(abs(P.z - sceneZ), 1e-4));
      occ += (sz < 1. && sceneZ >= q.z + radius * 0.03) ? range : 0.;
    }
    occlusion = max(occlusion, occ / 8.);
  }
  float rpx = abs(toPixel(P + vec3(ao.x * 2.5, 0., 0.)).x - toPixel(P).x);
  vec2 g = vec2(0.), gw = vec2(1e-5);
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.7853982; vec2 q = vec2(full) + 0.5 + vec2(cos(a), sin(a)) * rpx;
    if (any(lessThan(q, rect.xy)) || any(greaterThanEqual(q, rect.xy + rect.zw))) continue;
    float zq = texelFetch(depthTex, texel(ivec2(q)), 0).r; vec3 d = viewPos(q, zq) - P;
    if (zq >= 1. || abs(d.z) > ao.x * 5.) continue;
    g += d.z * d.xy; gw += d.xy * d.xy;
  }
  outColor = vec4(normalize(vec3(-g / gw, 1.)) * 0.5 + 0.5, 1. - occlusion);
}`,
  blur: `${glslHeader}
uniform sampler2D depthTex; uniform sampler2D aoTex;
void main() {
  ivec2 h = ivec2(gl_FragCoord.x, ceil(size.y * 0.5) - gl_FragCoord.y);
  float z0 = texelFetch(depthTex, texel(h * 2), 0).r;
  if (z0 >= 1.) { outColor = vec4(0.5, 0.5, 1., 1.); return; }
  float d0 = linearDepth(z0), weight = 0.; vec4 sum = vec4(0.);
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    ivec2 q = clamp(h + ivec2(x, y), halfMin(), halfMax()); float zq = texelFetch(depthTex, texel(q * 2), 0).r;
    float w = zq < 1. ? exp(-abs(linearDepth(zq) - d0) / max(ao.x * 0.5, 1e-5)) : 0.;
    sum += texelFetch(aoTex, halfTexel(q), 0) * w; weight += w;
  }
  outColor = weight > 0. ? sum / weight : vec4(0.5, 0.5, 1., 1.);
}`,
  composite: `${glslHeader}
uniform sampler2D depthTex; uniform sampler2D colorTex; uniform sampler2D aoTex;
void main() {
  vec2 px = pixel(); ivec2 p = ivec2(px); float z = texelFetch(depthTex, texel(p), 0).r;
  if (z >= 1.) { outColor = vec4(bg.rgb, dof.w > 0. ? 1. : 0.5); return; }
  vec4 texelColor = texelFetch(colorTex, texel(p), 0); vec3 lin = texelColor.rgb; float depth = linearDepth(z);
  float recede = clamp(1. - texelColor.a, 0., 1.);
  if (ao.z > 0.) {
    vec2 hp = px * 0.5 - 0.5; ivec2 base = ivec2(floor(hp)); vec2 f = fract(hp); float weight = 0.; vec4 sum = vec4(0.);
    for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
      ivec2 q = clamp(base + ivec2(i, j), halfMin(), halfMax()); float zq = texelFetch(depthTex, texel(q * 2), 0).r;
      float w = (i == 1 ? f.x : 1. - f.x) * (j == 1 ? f.y : 1. - f.y) * exp(-abs(linearDepth(zq) - depth) / max(ao.x * 0.25, 1e-5)) + 1e-5;
      sum += texelFetch(aoTex, halfTexel(q), 0) * w; weight += w;
    }
    vec4 s = sum / weight; float form = clamp(dot(normalize(s.rgb * 2. - 1.), normalize(light.xyz)) * 0.5 + 0.5, 0., 1.);
    lin *= max(0., mix(1., s.a, ao.y)) * mix(1. - 0.55 * light.w, 1. + 0.2 * light.w, form);
  }
  lin *= tone.x;
  vec3 col = linearToSrgb(tone.y > 0. ? aces(lin) : clamp(lin, 0., 1.));
  if (fogColor.w > 0. || recede > 0.) {
    float haze = fogColor.w > 0. ? clamp((depth - fog.x) / max(fog.y - fog.x, 1e-4), 0., 1.) : 0.;
    float f = 1. - (1. - haze) * (1. - 0.85 * recede);
    col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), f * (fogColor.w > 0. ? fog.z : 0.7));
    col = mix(col, fogColor.w > 0. ? fogColor.rgb : bg.rgb, f * (2. - f));
  }
  float coc = 0.;
  if (dof.w > 0.) { float dz = depth - dof.x; coc = sign(dz) * clamp((abs(dz) - dof.y) / max(dof.y * 2., dof.x * 0.05), 0., 1.); }
  outColor = vec4(col, coc * 0.5 + 0.5);
}`,
  dof: `${glslHeader}
uniform sampler2D displayTex;
void main() {
  vec2 px = pixel(); vec4 center = texelFetch(displayTex, texel(ivec2(px)), 0); float sc = center.a * 2. - 1., maxPx = dof.z;
  vec3 sum = center.rgb; float weight = 1.; vec2 lo = rect.xy, hi = rect.xy + rect.zw - 1.;
  for (int ring = 0; ring < 2; ring++) {
    float radius = ring == 1 ? max(abs(sc) * maxPx, 1.) : maxPx;
    for (int i = 0; i < 16; i++) {
      float fi = float(i) + 0.5, a = fi * 2.399963 + float(ring) * 0.7, rr = sqrt(fi / 16.) * radius;
      vec4 s = texelFetch(displayTex, texel(ivec2(clamp(px + vec2(cos(a), sin(a)) * rr, lo, hi))), 0); float ss = s.a * 2. - 1.;
      float eff = ss > sc ? min(abs(ss), abs(sc)) : abs(ss), w = clamp(eff * maxPx - rr + 1., 0., 1.);
      sum += s.rgb * w; weight += w;
    }
  }
  outColor = vec4(sum / weight, center.a);
}`,
  final: `${glslHeader}
uniform sampler2D depthTex; uniform sampler2D source;
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 tap(vec2 uv) { vec2 lo = vec2(rect.x + 0.5, size.y - rect.y - rect.w + 0.5) * size.zw, hi = vec2(rect.x + rect.z - 0.5, size.y - rect.y - 0.5) * size.zw; return textureLod(source, clamp(uv, lo, hi), 0.).rgb; }
void main() {
  vec2 inv = 1. / size.xy, uv = gl_FragCoord.xy * inv;
  vec3 nw = tap(uv + vec2(-1., -1.) * inv), ne = tap(uv + vec2(1., -1.) * inv), sw = tap(uv + vec2(-1., 1.) * inv), se = tap(uv + vec2(1., 1.) * inv), m = tap(uv);
  float lnw = luma(nw), lne = luma(ne), lsw = luma(sw), lse = luma(se), lm = luma(m);
  float lmin = min(lm, min(min(lnw, lne), min(lsw, lse))), lmax = max(lm, max(max(lnw, lne), max(lsw, lse)));
  vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), (lnw + lsw) - (lne + lse));
  float reduce = max((lnw + lne + lsw + lse) * 0.03125, 1. / 128.);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), -8., 8.) * inv;
  vec3 a = 0.5 * (tap(uv + dir * (1. / 3. - 0.5)) + tap(uv + dir * (2. / 3. - 0.5)));
  vec3 b = a * 0.5 + 0.25 * (tap(uv - dir * 0.5) + tap(uv + dir * 0.5));
  float lb = luma(b);
  outColor = vec4(lb < lmin || lb > lmax ? a : b, 1.);
  gl_FragDepth = texelFetch(depthTex, ivec2(gl_FragCoord.xy), 0).r;
}`,
};
