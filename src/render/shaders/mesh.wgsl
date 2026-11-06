// Shader for our boxes: one colour per box plus simple lighting.
// Colours come in as sRGB (picked from the painting), so we turn them into linear first.

struct Uniforms {
  mvp: mat4x4f,     // P · V · M
  model: mat4x4f,   // M, used to turn the normal
  colour: vec4f,    // sRGB
};

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VSOut {
  @builtin(position) position: vec4f,
  @location(0) normal: vec3f,
};

@vertex
fn vs(@location(0) pos: vec3f, @location(1) n: vec3f) -> VSOut {
  var o: VSOut;
  o.position = u.mvp * vec4f(pos, 1.0);         // w = 1 because it's a point
  o.normal = (u.model * vec4f(n, 0.0)).xyz;     // w = 0 because it's a direction (fine for boxes)
  return o;
}

@fragment
fn fs(i: VSOut) -> @location(0) vec4f {
  let L = normalize(vec3f(0.45, 0.85, 0.35));    // light coming from the top right, in front
  let d = max(dot(normalize(i.normal), L), 0.0);
  let shade = 0.30 + 0.70 * d;                   // a bit of ambient + diffuse
  return toOutput(vec4f(srgbToLinear(u.colour.rgb) * shade, 1.0));
}
