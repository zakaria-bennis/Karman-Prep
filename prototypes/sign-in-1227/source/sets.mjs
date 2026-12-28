// every picture: which place, where the eye stands (metres from our cabin's door), wide (laptop) and tall (phone)
const V = { x: .10, y: 11, z: -.9857, yaw: 0, flat: 1, village: true, extra: ["v-houses", "v-near", "v-far"] };
export const SETS = {
 two: [{ ...V, variant: "v-open" }, {
   up: { wide: { off: [[3.6, 1.9, 13], [-3.2, 2.5, 0]], fov: 40 }, tall: { off: [[4, 2.3, 32], [1.6, 1.0, 0]], fov: 47, shift: [0, .115] } } }],
 room: [{ ...V, variant: "v-shut" }, {
   in: { wide: { off: [[-.02, 1.72, -.85], [-.02, 1.62, -5.4]], fov: 42, birds: 4.6 }, tall: { off: [[-.45, 1.75, -.35], [-.50, 1.68, -5.4]], fov: 58, birds: 4.6, shift: [0, .15] } } }],
};
