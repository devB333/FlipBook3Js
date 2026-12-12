// Draws the ordered poem, one glyph per occupied cell. Adapted from the poem
// heart's screen shader: the output is ink with coverage (premultiplied), so
// the page canvas can lay it over paper or over a dark plate.
struct Settings { grid: vec2u, resolution: vec2f, angles: vec2f, zoom: f32, beat: f32, mode: u32, pan: vec2f, ink: vec3f, dark: f32 }
@group(0) @binding(0) var<uniform> s: Settings;
@group(0) @binding(1) var heart: texture_2d<f32>;
@group(0) @binding(2) var atlas: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<storage, read> letters: array<u32>;
// Below 1 darkens the faint letters; 1 leaves them as the lighting gives them.
const PAPER_GAMMA=0.8;
// Upper edge of the stroke for the darkest letters; lower is bolder (.55 is plain).
const PAPER_BOLD=0.3;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
  return vec4f(p[i],0,1);
}
fn sampleCell(p: vec2i) -> vec4f { return textureLoad(heart, clamp(p,vec2i(0),vec2i(s.grid)-1),0); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let xy=p.xy/s.resolution*vec2f(s.grid);
  let cell=min(vec2u(xy),s.grid-1u);
  let anatomy=sampleCell(vec2i(cell));
  let code=letters[cell.y*s.grid.x+cell.x];
  if(anatomy.a<.4 || code<=32u) { return vec4f(0); }
  let index=code-32u;
  let uv=(vec2f(f32(index%16u),f32(index/16u))+fract(xy))/vec2f(16,6);
  let ink=textureSampleLevel(atlas,linearSampler,uv,0).a;
  // Keep shadowed words legible, retain a broad grayscale range for volume.
  // Quantize the softened shading, never the character identity.
  let tone=clamp((anatomy.r-.10)/0.75,0.0,1.0);
  let contrast=smoothstep(.53,.73,tone);
  let contourAccent=select(0.0,-0.40,anatomy.a>.65);
  let luminance=clamp(.23+.60*contrast+contourAccent,0.0,.98);
  // The brightness of a letter becomes the strength of its ink. A dark plate
  // keeps the original's tones and stroke weight.
  if(s.dark>.5) { return vec4f(s.ink,1)*smoothstep(.06,.55,ink)*luminance; }
  // On paper the lit letters print at full strength with a heavier stroke,
  // and the curve lifts the faint ones a little so they do not wash out.
  let strength=pow(clamp(luminance/.83,0.0,1.0),PAPER_GAMMA);
  let weight=smoothstep(.06,mix(.55,PAPER_BOLD,strength),ink);
  let coverage=weight*strength;
  return vec4f(s.ink*coverage,coverage);
}
