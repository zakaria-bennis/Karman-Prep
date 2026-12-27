// The renderer: one card, standing or turning, drawn in its own metal. reliefOf() is in stage.js.
const tri = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, tri);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
const triV = gl.createVertexArray();
gl.bindVertexArray(triV);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
function prog(fs, vs = VS, names = ["a"]) {
  const p = gl.createProgram();
  for (const [t, s] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const h = gl.createShader(t);
    gl.shaderSource(h, s);
    gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  names.forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  return { p, u: (n) => (u[n] ??= gl.getUniformLocation(p, n)) };
}
const progs = {};
function tex(d, w = W, h = H) {
  const t = gl.createTexture(),
    b = d instanceof Uint8Array;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    b ? gl.RGBA8 : gl.RGBA16F,
    w,
    h,
    0,
    gl.RGBA,
    b ? gl.UNSIGNED_BYTE : gl.FLOAT,
    d
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
const kindOf = (rank) => (rank === 4 ? "A4c" : "A" + rank);
const setU = (g, c, ch, time) => {
  gl.uniform2f(g.u("uRes"), canvas.width, ch);
  gl.uniform2f(g.u("uAt"), c.x, ch - c.y);
  const f = {
    uSize: c.h,
    uDist: c.dist ?? 5.4,
    uTime: time,
    uYaw: c.yaw || 0,
    uPitch: c.pitch || 0,
    uRoll: c.roll || 0,
    uRise: c.rise || 0,
    uHeat: c.heat || 0,
    uShade: c.shade ?? 1,
    uInk: c.ink ?? 1,
    uFire: c.fire ?? 9,
    uFireAmt: c.fireAmt || 0,
    uEmber: c.ember || 0,
    uDull: c.dull || 0,
    uFloor: ch - (c.floor || 0),
    uMirror: +(c.mirror || 0),
    uSweep: c.sweep ?? (c.kind === "A2" ? 1.5 : 0),
  };
  for (const k in f) gl.uniform1f(g.u(k), f[k]);
  gl.uniform3fv(g.u("uTint"), c.tint || [1, 1, 1]);
};
const bind = (g, [a, b]) => {
  [a, b].forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(g.u(["uA", "uB"][i]), i);
  });
};
function drawCard(c, time) {
  // c: skill, kind, x, y (middle, from the top left), h (height), yaw, pitch, roll and whatever a scene does to it
  const ch = canvas.height;
  let skill = c.skill,
    yaw = c.yaw || 0;
  if (Math.cos(yaw) < 0) {
    yaw -= Math.PI * Math.sign(Math.sin(yaw) || 1);
    skill = "back";
    c = { ...c, yaw, fireAmt: 0, ember: 0 };
  }
  const kind = c.kind,
    key = kind,
    cen = SKILLS[c.skill].c,
    g = (progs[key] ??= prog(fragOf(kind, [cen[0] / 1040, (cen[1] / 1456) * 1.4]))),
    f = reliefOf(skill, kind);
  if (!f) return;
  gl.useProgram(g.p);
  gl.bindVertexArray(triV);
  gl.uniform1f(g.u("uTW"), f.tw);
  gl.uniform2f(g.u("CEN"), cen[0] / 1040, (cen[1] / 1456) * 1.4);
  const y = ch - c.y;
  gl.enable(gl.SCISSOR_TEST);
  if (c.mirror) gl.scissor(0, 0, canvas.width, Math.max(1, ch - c.floor));
  else
    gl.scissor(
      Math.max(0, Math.floor(c.x - c.h * 0.75)),
      Math.max(0, Math.floor(y - c.h * 0.75)),
      Math.ceil(c.h * 1.5),
      Math.ceil(c.h * 1.5)
    );
  setU(g, c, ch, time);
  bind(g, f);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.SCISSOR_TEST);
}
function begin(w, h) {
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  gl.disable(gl.SCISSOR_TEST);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.bindVertexArray(triV);
}
