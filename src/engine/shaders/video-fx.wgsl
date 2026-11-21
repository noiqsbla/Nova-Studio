// Nova Studio — Pipeline Vidéo WebGPU (WGSL)
// Étalonnage temps réel, filtres créatifs, effets spéciaux, transitions GPU et netteté IA.

struct EffectUniforms {
  exposure: f32,
  contrast: f32,
  saturation: f32,
  temperature: f32,

  vignette: f32,
  chromaticAberration: f32,
  grain: f32,
  aiEnhance: f32,

  transitionProgress: f32,
  transitionType: f32,
  time: f32,
  filterPreset: f32,

  resolution: vec2<f32>,
  _pad: vec2<f32>,
};

@group(0) @binding(0) var videoSampler: sampler;
@group(0) @binding(1) var sourceTexA: texture_2d<f32>;
@group(0) @binding(2) var sourceTexB: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: EffectUniforms;

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vertexIndex: u32) -> VertexOutput {
  // Triangle plein écran sans vertex buffer (optimal en WebGPU)
  var pos = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -3.0),
    vec2<f32>( 3.0,  1.0),
    vec2<f32>(-1.0,  1.0)
  );
  var out: VertexOutput;
  let p = pos[vertexIndex];
  out.position = vec4<f32>(p, 0.0, 1.0);
  out.uv = vec2<f32>((p.x + 1.0) * 0.5, (1.0 - p.y) * 0.5);
  return out;
}

fn hash12(p: vec2<f32>) -> f32 {
  var p3 = fract(vec3<f32>(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn sampleWithChromatic(tex: texture_2d<f32>, uv: vec2<f32>, amount: f32) -> vec3<f32> {
  if (amount <= 0.0005) {
    return textureSample(tex, videoSampler, clamp(uv, vec2<f32>(0.0), vec2<f32>(1.0))).rgb;
  }
  let dir = uv - vec2<f32>(0.5, 0.5);
  let offset = dir * amount * 0.035;
  let r = textureSample(tex, videoSampler, clamp(uv + offset, vec2<f32>(0.0), vec2<f32>(1.0))).r;
  let g = textureSample(tex, videoSampler, clamp(uv, vec2<f32>(0.0), vec2<f32>(1.0))).g;
  let b = textureSample(tex, videoSampler, clamp(uv - offset, vec2<f32>(0.0), vec2<f32>(1.0))).b;
  return vec3<f32>(r, g, b);
}

fn applyUnsharpMask(tex: texture_2d<f32>, uv: vec2<f32>, baseColor: vec3<f32>, strength: f32) -> vec3<f32> {
  if (strength <= 0.01) {
    return baseColor;
  }
  let px = 1.0 / max(u.resolution, vec2<f32>(1.0, 1.0));
  let n = textureSample(tex, videoSampler, clamp(uv + vec2<f32>(0.0, -px.y), vec2<f32>(0.0), vec2<f32>(1.0))).rgb;
  let s = textureSample(tex, videoSampler, clamp(uv + vec2<f32>(0.0,  px.y), vec2<f32>(0.0), vec2<f32>(1.0))).rgb;
  let e = textureSample(tex, videoSampler, clamp(uv + vec2<f32>( px.x, 0.0), vec2<f32>(0.0), vec2<f32>(1.0))).rgb;
  let w = textureSample(tex, videoSampler, clamp(uv + vec2<f32>(-px.x, 0.0), vec2<f32>(0.0), vec2<f32>(1.0))).rgb;
  let blur = (n + s + e + w) * 0.25;
  let detail = baseColor - blur;
  // Accentuation douce + micro-contraste IA
  let enhanced = baseColor + detail * (strength * 1.15);
  return mix(enhanced, smoothstep(vec3<f32>(0.02), vec3<f32>(0.98), enhanced), strength * 0.28);
}

fn blendTransition(uv: vec2<f32>) -> vec3<f32> {
  let t = clamp(u.transitionProgress, 0.0, 1.0);
  let tType = i32(round(u.transitionType));

  let colA = sampleWithChromatic(sourceTexA, uv, u.chromaticAberration);

  if (t <= 0.001 || tType == 0) {
    return applyUnsharpMask(sourceTexA, uv, colA, u.aiEnhance);
  }

  let colB = sampleWithChromatic(sourceTexB, uv, u.chromaticAberration);

  // 1: Fondu enchaîné (Crossfade)
  if (tType == 1) {
    return mix(colA, colB, smoothstep(0.0, 1.0, t));
  }

  // 2: Balayage fluide (Directional Wipe)
  if (tType == 2) {
    let edge = smoothstep(t - 0.08, t + 0.08, uv.x);
    return mix(colB, colA, edge);
  }

  // 3: Zoom Dynamique
  if (tType == 3) {
    let scaleA = 1.0 - t * 0.35;
    let scaleB = 1.35 - t * 0.35;
    let uvA = (uv - vec2<f32>(0.5)) * scaleA + vec2<f32>(0.5);
    let uvB = (uv - vec2<f32>(0.5)) * scaleB + vec2<f32>(0.5);
    let zA = sampleWithChromatic(sourceTexA, uvA, u.chromaticAberration + t * 0.8);
    let zB = sampleWithChromatic(sourceTexB, uvB, u.chromaticAberration + (1.0 - t) * 0.8);
    return mix(zA, zB, smoothstep(0.15, 0.85, t));
  }

  // 4: Glitch Numérique
  let band = floor(uv.y * 18.0);
  let shift = (hash12(vec2<f32>(band, floor(u.time * 24.0))) - 0.5) * 0.14 * sin(t * 3.14159);
  let gA = sampleWithChromatic(sourceTexA, uv + vec2<f32>(shift, 0.0), 0.7);
  let gB = sampleWithChromatic(sourceTexB, uv - vec2<f32>(shift, 0.0), 0.7);
  return mix(gA, gB, step(0.5, t + shift * 2.0));
}

fn applyPreset(color: vec3<f32>, preset: i32) -> vec3<f32> {
  let luma = dot(color, vec3<f32>(0.2126, 0.7152, 0.0722));
  if (preset == 1) {
    // Cinéma Teal & Orange
    let shadows = vec3<f32>(0.02, 0.14, 0.18);
    let highlights = vec3<f32>(1.06, 0.94, 0.80);
    return mix(color * 0.92 + shadows * (1.0 - luma) * 0.45, color * highlights, luma);
  }
  if (preset == 2) {
    // Cyberpunk Néon
    let boosted = pow(max(color, vec3<f32>(0.0)), vec3<f32>(0.92, 0.98, 0.88));
    return boosted * vec3<f32>(1.14, 0.90, 1.24) + vec3<f32>(0.04, 0.0, 0.08) * (1.0 - luma);
  }
  if (preset == 3) {
    // Vintage 90s Film
    let warm = color * vec3<f32>(1.08, 1.01, 0.86) + vec3<f32>(0.04, 0.025, 0.01);
    return mix(vec3<f32>(luma), warm, 0.78);
  }
  if (preset == 4) {
    // Noir & Blanc Contrasté
    let bw = smoothstep(0.06, 0.94, luma);
    return vec3<f32>(bw);
  }
  if (preset == 5) {
    // Coucher de soleil
    return color * vec3<f32>(1.15, 0.96, 0.82) + vec3<f32>(0.05, 0.015, 0.0);
  }
  return color;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  var color = blendTransition(in.uv);

  // 1. Exposition
  color = color * exp2(u.exposure);

  // 2. Température (chaud / froid)
  color.r = color.r + u.temperature * 0.16;
  color.b = color.b - u.temperature * 0.16;

  // 3. Contraste
  color = (color - vec3<f32>(0.5)) * u.contrast + vec3<f32>(0.5);

  // 4. Saturation
  let luma = dot(color, vec3<f32>(0.2126, 0.7152, 0.0722));
  color = mix(vec3<f32>(luma), color, u.saturation);

  // 5. Filtre créatif (Preset LUT procédural)
  color = applyPreset(color, i32(round(u.filterPreset)));

  // 6. Grain pellicule
  if (u.grain > 0.005) {
    let n = (hash12(in.uv * u.resolution + vec2<f32>(u.time * 120.0, u.time * 73.0)) - 0.5);
    color += vec3<f32>(n * u.grain * 0.22);
  }

  // 7. Vignette cinématique
  if (u.vignette > 0.005) {
    let dist = distance(in.uv, vec2<f32>(0.5, 0.5));
    let vig = smoothstep(0.85, 0.25, dist * (1.0 + u.vignette * 0.65));
    color *= mix(1.0, vig, u.vignette);
  }

  return vec4<f32>(clamp(color, vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
}
