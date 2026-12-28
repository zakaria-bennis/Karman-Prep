// every picture: which place, where the eye stands (metres from our cabin's door), wide (laptop) and tall (phone)
const V = { x: .10, y: 11, z: -.9857, yaw: 0, flat: 1, village: true, extra: ["v-houses", "v-near", "v-far"] };
export const SETS = {
 one: [{ ...V, variant: "v-shut" }, {
   in: { wide: { off: [[8.5, 3, 22], [9, 4.0, 0]], fov: 40 }, tall: { off: [[5, 3.2, 36], [2.4, 1.2, 0]], fov: 47, shift: [0, .115] } },
   up: { wide: { off: [[17, 7.5, 74], [-14, 7, 0]], fov: 38 }, tall: { off: [[14, 8, 70], [4, 1, 0]], fov: 44, shift: [0, .13] } } }],
 two: [{ ...V, variant: "v-open" }, {
   up: { wide: { off: [[3.6, 1.9, 13], [-3.2, 2.5, 0]], fov: 40 }, tall: { off: [[4, 2.3, 32], [1.6, 1.0, 0]], fov: 47, shift: [0, .115] } } }],
 room: [{ ...V, variant: "v-shut", extra: [...V.extra, "inside"], room: 1, turn: -.30, up: 1.3 }, {
   in: { wide: { turned: [[-.35, 1.92, 4.1], [.55, 1.80, 0]], flakes: 0, fov: 42 }, tall: { turned: [[-.55, 1.95, 7.6], [-.55, 1.6, 0]], flakes: 0, fov: 58, shift: [0, .15] } } }],
 three: [{ ...V, variant: "v-shut" }, {
   in: { wide: { off: [[-30, 15, 40], [27, 2.5, -40]], fov: 40 }, tall: { off: [[-18, 17, 52], [7, -1, -30]], fov: 46, shift: [0, .185] } },
   up: { wide: { off: [[26, 46, 190], [-24, 16, -60]], fov: 38 }, tall: { off: [[20, 40, 175], [8, 0, -40]], fov: 40, shift: [0, .13] } } }],
};
