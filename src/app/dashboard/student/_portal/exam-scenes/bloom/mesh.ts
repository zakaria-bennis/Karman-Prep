// Solid things on the exam card: a mesh with some numbers at each point, and a smooth-edged picture with depth to
// draw it into. (The stage itself only paints flat pictures.)
import type { Stage, Target } from "../stage";

export interface Mesh {
  /** Puts new numbers in one of its lists, made with `live`. */
  set(list: number, data: Float32Array): void;
  draw(copies?: number): void;
}

export interface List {
  data: Float32Array;
  /** Numbers to a point. */
  size: number;
  /** It changes from picture to picture. */
  live?: boolean;
  /** One set for each copy of the mesh, not for each point. */
  each?: boolean;
}

export function mesh(stage: Stage, lists: readonly List[], faces: Uint32Array): Mesh {
  const { gl } = stage;
  const whole = gl.createVertexArray();
  gl.bindVertexArray(whole);
  const buffers = lists.map(({ data, size, live, each }, i) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    if (each) gl.vertexAttribDivisor(i, 1);
    return buffer;
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {
    set(list, data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[list]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    },
    draw(copies) {
      gl.bindVertexArray(whole);
      if (copies === undefined) gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_INT, 0);
      else gl.drawElementsInstanced(gl.TRIANGLES, faces.length, gl.UNSIGNED_INT, 0, copies);
    },
  };
}

export interface Scene3D {
  /** Its color (alpha: how much of the pixel is covered), and how far from the focus it lies (one number). */
  color: Target;
  more: Target;
  /** Clears it and sends what follows into it. */
  begin(): void;
  /** Softens its edges and leaves the two pictures ready. */
  end(): void;
}

/** A picture with depth and smooth edges (`fine` samples to a pixel). Its programs write two outputs. */
export function solid(stage: Stage, w: number, h: number, fine = 4): Scene3D {
  const { gl } = stage;
  const [color, more] = [stage.target(w, h), stage.target(w, h)];
  gl.bindTexture(gl.TEXTURE_2D, more.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, more.w, more.h, 0, gl.RED, gl.HALF_FLOAT, null);
  const samples = Math.min(fine, Number(gl.getParameter(gl.MAX_SAMPLES)));
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const layer = (kind: number, at: number) => {
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, color.w, color.h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, buffer);
  };
  layer(gl.RGBA16F, gl.COLOR_ATTACHMENT0);
  layer(gl.R16F, gl.COLOR_ATTACHMENT1);
  layer(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  return {
    color,
    more,
    begin() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, color.w, color.h);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    end() {
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
      [color, more].forEach((to, i) => {
        gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
        gl.blitFramebuffer(0, 0, to.w, to.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      });
    },
  };
}

/** Lets a program that only finds what is in front run first, so the costly one paints no point twice. */
export function twice(stage: Stage, first: () => void, then: () => void) {
  const { gl } = stage;
  gl.colorMask(false, false, false, false);
  first();
  gl.colorMask(true, true, true, true);
  gl.depthFunc(gl.LEQUAL);
  then();
  gl.depthFunc(gl.LESS);
}

/** A target that can be read at any size, for pictures worked out once in code. */
export function graded(stage: Stage, w: number, h: number): Target & { ready(): void } {
  const { gl } = stage;
  const to = stage.target(w, h);
  gl.bindTexture(gl.TEXTURE_2D, to.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return {
    ...to,
    ready() {
      gl.bindTexture(gl.TEXTURE_2D, to.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    },
  };
}
