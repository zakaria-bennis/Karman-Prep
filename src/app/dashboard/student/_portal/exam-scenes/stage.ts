// What every exam scene is drawn with: programs, pictures and off-screen targets on one graphics card
// canvas (WebGL2). A scene is a function that takes the stage and gives back how to paint one picture.

/** One moment of a scene. */
export interface Moment {
  /** Seconds since the scene opened. */
  t: number;
  /** How near exam day is: 0 a week or more away, 1 on the day. */
  near: number;
}

export interface Painter {
  paint(moment: Moment): void;
}

/** Opens a scene on a stage. It resolves once its pictures are in, so its first picture is whole. */
export type OpenScene = (stage: Stage) => Promise<Painter>;

export interface Target {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  w: number;
  h: number;
}

type Value = number | readonly number[] | WebGLTexture;

export interface Program {
  use(values: Record<string, Value>): void;
}

const WHOLE = `#version 300 es
in vec2 a; out vec2 uv;
void main(){ uv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

/** Smooth value noise, for the shaders. */
export const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
  return s;
}`;

export class Stage {
  readonly gl: WebGL2RenderingContext;
  private readonly whole: WebGLVertexArrayObject;
  private readonly made: (() => void)[] = [];

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) throw new Error("no graphics card");
    if (
      !gl.getExtension("EXT_color_buffer_float") &&
      !gl.getExtension("EXT_color_buffer_half_float")
    )
      throw new Error("no half-float pictures");
    this.gl = gl;
    this.whole = gl.createVertexArray();
    gl.bindVertexArray(this.whole);
    this.fillBuffer(new Float32Array([-1, -1, 3, -1, -1, 3]), 2);
  }

  /** Width over height. */
  get shape(): number {
    return this.canvas.width / this.canvas.height;
  }

  private fillBuffer(data: Float32Array, size: number) {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
    this.made.push(() => gl.deleteBuffer(buffer));
  }

  program(paint: string, place = WHOLE, inputs: readonly string[] = ["a"]): Program {
    const { gl } = this;
    const p = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, place],
      [gl.FRAGMENT_SHADER, paint],
    ] as const) {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error("no shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    inputs.forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) ?? "link");
    this.made.push(() => gl.deleteProgram(p));
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(p, name));
      return places.get(name) ?? null;
    };
    return {
      use(values) {
        gl.useProgram(p);
        let unit = 0;
        for (const [name, value] of Object.entries(values)) {
          if (typeof value === "number") gl.uniform1f(at(name), value);
          else if (value instanceof WebGLTexture) {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, value);
            gl.uniform1i(at(name), unit++);
          } else {
            const list = value as readonly number[];
            if (list.length === 2) gl.uniform2f(at(name), list[0], list[1]);
            else if (list.length === 3) gl.uniform3f(at(name), list[0], list[1], list[2]);
            else gl.uniform4f(at(name), list[0], list[1], list[2], list[3]);
          }
        }
      },
    };
  }

  private texture(wrap: number): WebGLTexture {
    const { gl } = this;
    const tex = gl.createTexture();
    this.made.push(() => gl.deleteTexture(tex));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  /** A half-float picture to paint into. */
  target(w: number, h: number): Target {
    const { gl } = this;
    const size = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))] as const;
    const tex = this.texture(gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ...size, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    this.made.push(() => gl.deleteFramebuffer(fb));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w: size[0], h: size[1] };
  }

  /** A picture from the site. */
  async picture(src: string, wrap: "clamp" | "mirror" = "clamp"): Promise<WebGLTexture> {
    const { gl } = this;
    const image = new Image();
    image.src = src;
    await image.decode();
    const tex = this.texture(wrap === "mirror" ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  }

  /** A strip of colors worked out here: three numbers for each step. */
  strip(colors: Float32Array): WebGLTexture {
    const { gl } = this;
    const tex = this.texture(gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB16F, colors.length / 3, 1, 0, gl.RGB, gl.FLOAT, colors);
    return tex;
  }

  /** Sends what follows to a target, or to the canvas. */
  into(to: Target | null) {
    const { gl, canvas } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null);
    gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height);
  }

  /** Paints the whole picture with the program in use. */
  fill(to: Target | null) {
    this.into(to);
    this.gl.bindVertexArray(this.whole);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  /** Gives the graphics card back everything the scene took. */
  close() {
    this.made.splice(0).forEach((undo) => undo());
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
