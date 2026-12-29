// A net of corners laid over a square, for things that are bent: across it from 0 to 1, and up it from `low` to 1.
import type { Stage } from "../stage";

export function mesh(stage: Stage, across: number, up: number, low: 0 | -1): () => void {
  const { gl } = stage;
  const corners: number[] = [];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) corners.push(i / across, low + (j / up) * (1 - low));
  const order: number[] = [];
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      order.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const net = gl.createVertexArray();
  gl.bindVertexArray(net);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
  return () => {
    gl.bindVertexArray(net);
    gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
  };
}
