/*
 * What the landscape makes on the graphics card once, when it starts: the program, the one triangle
 * that covers the screen, and the sheet of random numbers every hill, cloud, ripple and star is built
 * from. The engine keeps what this returns so it can give it all back the moment it is done (free()).
 */
export interface Made {
  prog: WebGLProgram;
  buf: WebGLBuffer | null;
  noise: WebGLTexture | null;
}

/** Builds and binds the program, the triangle and the noise sheet (on unit 0), or says it cannot. */
export function makeProgram(gl: WebGLRenderingContext, vert: string, frag: string): Made | null {
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error("[flight] shader:", gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const vs = shader(gl.VERTEX_SHADER, vert);
  const fs = shader(gl.FRAGMENT_SHADER, frag);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error("[flight] link:", gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  /* the shaders are linked into the program; deleting them now lets it free them with it */
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const data = new Uint8Array(256 * 256);
  let seed = 20261111;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const noise = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, noise);
  const L = gl.LUMINANCE;
  gl.texImage2D(gl.TEXTURE_2D, 0, L, 256, 256, 0, L, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return { prog, buf, noise };
}

/* Giving a canvas's graphics context back at once (WEBGL_lose_context), rather than whenever the
   browser collects it: on a phone, screens come and go faster than that. It waits one turn, so a
   canvas drawn on again straight away (React running an effect twice, or again with new settings)
   keeps its context: a lost one can never draw again. */
const letting = new WeakMap<HTMLCanvasElement, ReturnType<typeof setTimeout>>();

/** Nothing draws on this canvas any more: its context goes back after this turn, unless `keepCanvas`. */
export function letCanvasGo(canvas: HTMLCanvasElement) {
  keepCanvas(canvas);
  letting.set(
    canvas,
    setTimeout(() => {
      letting.delete(canvas);
      // a canvas has only the kind of context it was first drawn with; asking for the other gives nothing
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }, 0)
  );
}

/** Something draws on this canvas again: it keeps its context. */
export function keepCanvas(canvas: HTMLCanvasElement) {
  const t = letting.get(canvas);
  if (t === undefined) return;
  clearTimeout(t);
  letting.delete(canvas);
}
