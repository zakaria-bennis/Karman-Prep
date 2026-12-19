import { createContext } from "react";

/** True inside a math question: its explanations and hints draw division as stacked fractions
 *  too (math-fractions.ts). Stems and choices get it from `serializedFunctionLines`. */
export const MathFractions = createContext(false);
