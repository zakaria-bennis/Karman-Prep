// Runs in the browser build.mjs opens: draws one frame on the graphics card and hands back its pixels.
window.hero = (() => {
  let g,
    P = {},
    T = {},
    size = "";
  const FS = `#version 300 es
in vec2 q;out vec2 v;void main(){v=q;gl_Position=vec4(q,0,1);}`;
  function prog(vs, fs, name) {
    const p = g.createProgram();
    for (const [t, s] of [
      [g.VERTEX_SHADER, vs],
      [g.FRAGMENT_SHADER, fs],
    ]) {
      const h = g.createShader(t);
      g.shaderSource(h, s);
      g.compileShader(h);
      if (!g.getShaderParameter(h, g.COMPILE_STATUS))
        throw new Error(name + ": " + g.getShaderInfoLog(h));
      g.attachShader(p, h);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS))
      throw new Error(name + ": " + g.getProgramInfoLog(p));
    return p;
  }
  function tex(w, h, f) {
    const t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t);
    g.texStorage2D(g.TEXTURE_2D, 1, f, w, h);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
    return t;
  }
  function init(src) {
    const c = document.createElement("canvas");
    g = c.getContext("webgl2", { alpha: true, antialias: false, preserveDrawingBuffer: true });
    g.getExtension("EXT_color_buffer_float");
    P.g = prog(FS, src.gbuf, "gbuf");
    P.s = prog(FS, src.shade, "shade");
    P.c = prog(src.cv, src.cf, "cape");
    P.d = prog(FS, src.down, "down");
    const b = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    T.quad = b;
    return true;
  }
  const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  function setU(p, u) {
    for (const k in u) {
      const l = g.getUniformLocation(p, k);
      if (!l) continue;
      const x = u[k];
      if (typeof x === "number") g.uniform1f(l, x);
      else if (x.m3) g.uniformMatrix3fv(l, false, x.m3);
      else if (x.v3) g.uniform3fv(l, x.v3);
      else if (x.v4) g.uniform4fv(l, x.v4);
      else if (x.v2) g.uniform2fv(l, x.v2);
    }
  }
  function quad(p) {
    g.bindBuffer(g.ARRAY_BUFFER, T.quad);
    const l = g.getAttribLocation(p, "q");
    for (let i = 0; i < 4; i++) g.disableVertexAttribArray(i);
    g.enableVertexAttribArray(l);
    g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
  }
  function render({ u, sheets, w, h, ss }) {
    const W = w * ss,
      Hh = h * ss;
    const key = W + "x" + Hh;
    if (size !== key) {
      size = key;
      T.a = tex(W, Hh, g.RGBA32F);
      T.b = tex(W, Hh, g.RGBA32F);
      T.c = tex(W, Hh, g.RGBA8);
      T.o = tex(w, h, g.RGBA8);
      const d = g.createRenderbuffer();
      g.bindRenderbuffer(g.RENDERBUFFER, d);
      g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT32F, W, Hh);
      T.f1 = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, T.f1);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, T.a, 0);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT1, g.TEXTURE_2D, T.b, 0);
      g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, d);
      T.f2 = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, T.f2);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, T.c, 0);
      T.f3 = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, T.f3);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, T.o, 0);
    }
    g.disable(g.BLEND);
    g.disable(g.CULL_FACE);
    g.bindFramebuffer(g.FRAMEBUFFER, T.f1);
    g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]);
    g.viewport(0, 0, W, Hh);
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LESS);
    g.clearBufferfv(g.COLOR, 0, [0, 0, 0, 99]);
    g.clearBufferfv(g.COLOR, 1, [0, 0, 0, 0]);
    g.clearBufferfv(g.DEPTH, 0, [1]);
    g.useProgram(P.c);
    setU(P.c, u);
    for (const s of sheets) {
      const ix = bytes(s.i);
      g.uniform2f(g.getUniformLocation(P.c, "uIds"), s.ids[0], s.ids[1]);
      const vb = g.createBuffer(),
        ib = g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER, vb);
      g.bufferData(g.ARRAY_BUFFER, bytes(s.v), g.STREAM_DRAW);
      for (let i = 0; i < 4; i++) g.disableVertexAttribArray(i);
      [
        [0, 3, 0],
        [1, 3, 12],
        [2, 2, 24],
      ].forEach(([l, n, o]) => {
        g.enableVertexAttribArray(l);
        g.vertexAttribPointer(l, n, g.FLOAT, false, 32, o);
      });
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);
      g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STREAM_DRAW);
      g.drawElements(g.TRIANGLES, ix.length / 4, g.UNSIGNED_INT, 0);
      g.deleteBuffer(vb);
      g.deleteBuffer(ib);
    }
    g.useProgram(P.g);
    setU(P.g, u);
    quad(P.g);
    g.enable(g.SCISSOR_TEST);
    const ts = 512;
    for (let y = 0; y < Hh; y += ts)
      for (let x = 0; x < W; x += ts) {
        g.scissor(x, y, ts, ts);
        g.drawArrays(g.TRIANGLES, 0, 3);
        g.flush();
      }
    g.disable(g.DEPTH_TEST);
    g.bindFramebuffer(g.FRAMEBUFFER, T.f2);
    g.useProgram(P.s);
    setU(P.s, u);
    g.uniform2f(g.getUniformLocation(P.s, "uRes"), W, Hh);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, T.a);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, T.b);
    g.uniform1i(g.getUniformLocation(P.s, "g0"), 0);
    g.uniform1i(g.getUniformLocation(P.s, "g1"), 1);
    g.uniform1f(g.getUniformLocation(P.s, "uLine"), (u.line * W) / (2 * u.uCam.v4[2]));
    quad(P.s);
    for (let y = 0; y < Hh; y += ts)
      for (let x = 0; x < W; x += ts) {
        g.scissor(x, y, ts, ts);
        g.drawArrays(g.TRIANGLES, 0, 3);
        g.flush();
      }
    g.disable(g.SCISSOR_TEST);
    g.bindFramebuffer(g.FRAMEBUFFER, T.f3);
    g.viewport(0, 0, w, h);
    g.useProgram(P.d);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, T.c);
    g.uniform1i(g.getUniformLocation(P.d, "t"), 0);
    g.uniform1i(g.getUniformLocation(P.d, "ss"), ss);
    quad(P.d);
    g.drawArrays(g.TRIANGLES, 0, 3);
    const px = new Uint8Array(w * h * 4);
    g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
    const e = g.getError();
    if (e) throw new Error("gl " + e);
    let s = "";
    for (let i = 0; i < px.length; i += 32768)
      s += String.fromCharCode.apply(null, px.subarray(i, i + 32768));
    return btoa(s);
  }
  return { init, render };
})();
