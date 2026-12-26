import { Kept } from "@dqix/wire/kept";
import type { Gl, Program } from "./gl.ts";
import type { Mesh, MeshDraw } from "./mesh.ts";
import { NO_CORNER } from "./mesh.ts";

// WebGL has no geometry shader. Give each invocation all the corners so both
// triangles agree on culling and far clipping, even on a bent quad.
export const MESH_VERTEX = `#version 300 es
precision highp int;
layout(location=0) in ivec4 a;
layout(location=1) in ivec4 b;
layout(location=2) in ivec4 c;
layout(location=3) in ivec4 d;
// UV, colour (-1 inherited, -2 lit), normal, corner/edge/UV flags and normal joint
layout(location=4) in ivec4 vertex;
uniform ivec4 joints[231]; // 33 * (4 clip + 3 direction)
uniform ivec4 tex[4];
uniform ivec4 material;
uniform ivec4 lights[5]; // four directions and half vectors, then four colours
uniform ivec4 shine[8];
uniform ivec4 inherited[2];
uniform ivec4 polygon; // attributes, texture mode, textured, wireframe
uniform vec4 viewport;
uniform vec3 view; // width, snap to DS pixels, w depth offset
out vec4 tint;
out vec2 dot;
out vec3 toEdges;
flat out uvec4 kind;

// Split before multiplying. The low 12 bits of three products fit together
// in a signed word. A single float dot product loses pixels at snap boundaries.
ivec4 fixedProduct(ivec3 v, ivec4 x, ivec4 y, ivec4 z) {
  ivec4 low = v.x * (x & 4095) + v.y * (y & 4095) + v.z * (z & 4095);
  return v.x * (x >> 12) + v.y * (y >> 12) + v.z * (z >> 12) + (low >> 12);
}
ivec4 project(ivec4 v) {
  int i = v.w * 7;
  return fixedProduct(v.xyz, joints[i], joints[i+1], joints[i+2]) + joints[i+3];
}
ivec3 five(int word) { return (ivec3(word) >> ivec3(0,5,10)) & 31; }
int eleven(int x) { return (x << 21) >> 21; }

ivec3 lit(ivec3 normal, int joint) {
  int j = joint * 7 + 4;
  ivec3 n = (fixedProduct(normal, joints[j], joints[j+1], joints[j+2]).xyz << 21) >> 21;
  ivec3 sum = five(material.w) << 14;
  for (int i=0; i<4; i++) {
    if ((polygon.x & (1 << i)) == 0) continue;
    ivec3 terms = (lights[i].xyz * n) >> 9;
    int level = terms.x + terms.y + terms.z;
    int gloss = 0;
    if (level > 0) {
      int mirror = eleven(level + n.z);
      int squared = ((mirror * mirror) >> 10) & 1023;
      gloss = ((squared * lights[i].w) >> 8) - 512;
      gloss = gloss < 0 ? 0 : clamp((gloss << 18) >> 18, 0, 511);
    }
    if ((material.z & 32768) != 0) {
      int packedShine = shine[gloss >> 6][(gloss >> 4) & 3];
      gloss = ((packedShine >> ((gloss & 12) * 2)) & 255) << 1;
    }
    ivec3 glow = five(lights[4][i]);
    sum += (five(material.x) * glow * eleven(max(level,0))) & 1048575;
    sum += (five(material.z) * gloss + (five(material.y) << 9)) * glow;
  }
  return min(sum >> 14, ivec3(31));
}

ivec2 coordinate(ivec3 position, ivec3 normal, int flags) {
  bool given = (flags & 128) != 0;
  ivec2 raw = given ? ivec2((vertex.x << 16) >> 16, vertex.x >> 16) : inherited[0].xy;
  int mode = polygon.y;
  if (mode == 3)
    return raw + (fixedProduct(position, tex[0], tex[1], tex[2]).xy >> 12);
  if (mode == 2 && (flags & 256) != 0)
    return raw + (fixedProduct(normal, tex[0], tex[1], tex[2]).xy >> 9);
  if (!given) return inherited[0].zw;
  if (mode == 1)
    return (raw.x * tex[0].xy + raw.y * tex[1].xy + tex[2].xy + tex[3].xy) >> 12;
  return raw;
}

// Keep the remainder through the last division, including the 0.49
// pixel sample offset, so a rounded reciprocal cannot move a texture seam.
vec2 ratio(ivec2 numerator, ivec2 denominator, int extra) {
  ivec2 q = numerator / denominator;
  ivec2 r = numerator - q * denominator;
  return vec2(q) + vec2(50*r + extra) / vec2(50*denominator);
}

void main() {
  int attr = polygon.x;
  int flags = vertex.w;
  int corner = flags & 3;
  ivec4 pa = project(a), pb = project(b), pc = project(c), pd = project(d);
  vec3 ab = vec3(pa.xyw-pb.xyw), cb = vec3(pc.xyw-pb.xyw);
  vec3 side = vec3(pb.xyw) * cross(ab, cb);
  float facing = side.x + side.y + side.z;
  if ((facing < 0.0 && (attr & 128) == 0) || (facing > 0.0 && (attr & 64) == 0) ||
      ((attr & 4096) == 0 && (pa.z > pa.w || pb.z > pb.w || pc.z > pc.w || pd.z > pd.w))) {
    gl_Position = vec4(0,0,2,1);
    return;
  }
  vec4 p = vec4(corner==0 ? pa : corner==1 ? pb : corner==2 ? pc : pd);
  ivec3 position = (corner==0 ? a : corner==1 ? b : corner==2 ? c : d).xyz;
  ivec3 normal = (ivec3(vertex.z) << ivec3(22,12,2)) >> 22;
  ivec3 colour = vertex.y == -2 ? lit(normal, flags >> 9) :
                 vertex.y == -1 ? inherited[1].xyz : five(vertex.y);
  int alpha = polygon.w != 0 ? 31 : (attr >> 16)&31;
  tint = vec4(colour * 8 + ivec3(greaterThan(colour,ivec3(0))) * 7, alpha);
  dot = vec2((coordinate(position, normal, flags) << 16) >> 16) / 16.0;
  kind = uvec4((attr >> 4)&3, (attr >> 24)&63, polygon.z | ((attr >> 14)&2),
               polygon.w != 0 ? 8 : (flags >> 2)&7);
  ivec2 size = ivec2(viewport.zw);
  ivec2 extent = ivec2(view.x,192);
  ivec2 origin = ivec2(viewport.xy)*2 - ivec2(256,192);
  ivec2 xy = ivec2(p.xy) * ivec2(1,-1);
  int w = int(p.w);
  if (view.y > 0.0 && w > 0) {
    ivec2 numerator = (w + xy) * size;
    ivec2 pixel = numerator / (2*w);
    pixel -= ivec2(lessThan(numerator, pixel * (2*w)));
    p.xy = ratio((2*pixel + origin)*w + (w/50)*49,extent,(w%50)*49) * vec2(1,-1);
  } else {
    p.xy = ratio(xy*size + (origin+size)*w,extent,0) * vec2(1,-1);
  }
  if (view.z > 0.0) p.z = p.w - view.z;
  gl_Position = p;
  int k = gl_VertexID % 3;
  toEdges = vec3(k==0,k==1,k==2) * p.w;
}`;

type BufferSet = {
  array: WebGLVertexArrayObject | null;
  buffer: WebGLBuffer | null;
  count: number;
  wire?: { count: number; indices: WebGLBuffer | null };
};

// Four corners of four signed shorts, then four words of vertex attributes.
const STRIDE = 48;

function upload(gl: Gl, mesh: Mesh): BufferSet {
  const { vertices, corners } = mesh;
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const data = new ArrayBuffer((corners.length / 4) * 6 * STRIDE);
  const shorts = new Int16Array(data),
    words = new Int32Array(data);

  let count = 0;
  for (let i = 0; i < corners.length; i += 4) {
    const quad = corners[i + 3] !== NO_CORNER;
    const points = [0, 1, 2, quad ? 3 : 2].map((k) => vertices[corners[i + k] ?? 0]);

    function put(corner: number, edges: number) {
      let at = count * 24;
      for (const point of points) {
        if (!point) throw Error("Missing mesh corner");
        shorts[at++] = point.x;
        shorts[at++] = point.y;
        shorts[at++] = point.z;
        shorts[at++] = point.joint;
      }
      const v = points[corner];
      if (!v) throw Error("Missing mesh vertex");
      const j = count * 12 + 8;
      words[j] = v.uv ?? 0;
      words[j + 1] = v.colour ?? (v.normal ? -2 : -1);
      words[j + 2] = v.normal?.word ?? v.mapping ?? 0;
      words[j + 3] =
        corner |
        (edges << 2) |
        (v.uv === undefined ? 0 : 128) |
        (v.mapping === undefined ? 0 : 256) |
        ((v.normal?.joint ?? 0) << 9);
      count++;
    }
    for (let k = 0; k < 3; k++) put(k, quad ? 5 : 7);

    if (quad) {
      put(0, 3);
      put(2, 3);
      put(3, 3);
    }
  }
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 0, count * STRIDE), gl.STATIC_DRAW);
  for (let i = 0; i < 5; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribIPointer(i, 4, i === 4 ? gl.INT : gl.SHORT, STRIDE, i * 8);
  }
  return { array, buffer, count };
}

// The two triangles of a quad share a diagonal which is never a wire.
function wireframe(gl: Gl, { corners }: Mesh) {
  const lines: number[] = [];
  let start = 0;
  for (let i = 3; i < corners.length; i += 4) {
    const quad = corners[i] !== NO_CORNER;
    lines.push(start, start + 1, start + 1, start + 2, start + 2);
    if (quad) lines.push(start + 5, start + 5);
    lines.push(start);
    start += quad ? 6 : 3;
  }
  const indices = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint32Array.from(lines), gl.STATIC_DRAW);
  return { indices, count: lines.length };
}

export class MeshBuffers {
  // Reserve two possible wire indices per vertex. A floor also caps the
  // number of VAOs for tiny props at 1024.
  private readonly cache = new Kept<Mesh, BufferSet>(
    4 << 20,
    ({ count }) => Math.max(4096, count * (STRIDE + 8)),
    ({ array, buffer, wire }) => {
      this.gl.deleteVertexArray(array);
      this.gl.deleteBuffer(buffer);
      if (wire) this.gl.deleteBuffer(wire.indices);
    },
  );
  private lights?: Int32Array;
  private shine?: Int32Array;
  private viewport?: MeshDraw["viewport"];
  constructor(
    private readonly gl: Gl,
    private readonly program: Program,
  ) {}

  bind(draw: MeshDraw, textured: boolean, lines: boolean) {
    const { gl } = this;
    const gpu = this.cache.get(draw.mesh, () => upload(gl, draw.mesh));
    gl.bindVertexArray(gpu.array);
    const { at } = this.program;
    gl.uniform4iv(at("joints"), draw.matrices);
    gl.uniform4iv(at("inherited"), draw.inherited);
    gl.uniform4iv(at("material"), draw.material);
    if (this.lights !== draw.lights) {
      this.lights = draw.lights;
      gl.uniform4iv(at("lights"), draw.lights);
    }
    if ((draw.material[2] ?? 0) & 0x8000 && this.shine !== draw.shine) {
      this.shine = draw.shine;
      gl.uniform4iv(at("shine"), draw.shine);
    }
    if (draw.image >>> 30) gl.uniform4iv(at("tex"), draw.texture);
    gl.uniform4i(at("polygon"), draw.attributes, draw.image >>> 30, +textured, +lines);
    if (this.viewport !== draw.viewport) {
      this.viewport = draw.viewport;
      gl.uniform4f(at("viewport"), ...draw.viewport);
    }
    if (!lines) return gpu.count;
    gpu.wire ??= wireframe(gl, draw.mesh);
    return gpu.wire.count;
  }
}
