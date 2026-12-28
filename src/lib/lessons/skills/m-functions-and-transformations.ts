import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-functions-and-transformations",
  spot: "The rule of a function is given, often with a root, a fraction or a cube, and a value like $f(3)$ or $f(g(2))$ is asked. Or one value of the function is given, and a constant in the rule is missing.",
  rules: [
    "$f(3)$: put 3 in for every $x$",
    "$f(g(x))$: find $g$ first",
    "$f(5) = 7$: 5 goes in, 7 comes out",
    "A fraction is 0 when its top is 0",
  ],
  figure: {
    kind: "machine",
    rule: "$g(x) = 2x + 1$",
    pairs: [
      ["0", "1"],
      ["1", "3"],
      ["2", "5"],
    ],
    then: {
      rule: "$f(x) = x^2 - 3$",
      pairs: [
        ["1", "-2"],
        ["3", "6"],
        ["5", "22"],
      ],
    },
  },
  strategy: {
    name: "Inside out",
    steps: [
      "Start inside the parentheses: that is the input.",
      "Replace every $x$ in the rule with that input, in parentheses, and simplify.",
      "Carry the output out to the next function.",
      "A constant is missing? Put the known input and output into the rule and solve for the constant.",
    ],
  },
  tries: [
    {
      text: "Let $f(x) = x^2 + 1$ and $g(x) = 3x - 2$. What is the value of $f(g(2))$?",
      choices: ["$17$", "$13$", "$20$", "$4$"],
      right: 0,
      why: "Start inside: $g(2) = 3(2) - 2 = 4$. Then carry the 4 out: $f(4) = 4^2 + 1 = 17$. 13 is the **Outside first** trap: it works out $g(f(2))$ instead.",
      twin: {
        text: "Let $f(x) = x^2 - 5$ and $g(x) = x + 4$. What is the value of $f(g(1))$?",
        choices: ["$0$", "$-20$", "$20$", "$5$"],
        right: 2,
        why: "Start inside: $g(1) = 1 + 4 = 5$. Then carry the 5 out: $f(5) = 5^2 - 5 = 20$. 0 is the **Outside first** trap: it works out $g(f(1)) = g(-4)$ instead.",
      },
    },
    {
      text: "The function $f$ is defined by $f(x) = \\frac{x^2 + 5}{x - 1}$. What is the value of $f(4)$?",
      choices: ["$\\frac{13}{3}$", "$\\frac{21}{4}$", "$7$", "$21$"],
      right: 2,
      why: "Put 4 in for every $x$. The top is $4^2 + 5 = 21$, and the bottom is $4 - 1 = 3$, so $f(4) = \\frac{21}{3} = 7$. $\\frac{13}{3}$ takes $4^2$ for 8. $\\frac{21}{4}$ forgets the $-1$ on the bottom. 21 is only the top.",
      twin: {
        text: "The function $f$ is defined by $f(x) = \\frac{x^2 - 3}{x + 2}$. What is the value of $f(3)$?",
        choices: ["$\\frac{6}{5}$", "$\\frac{3}{5}$", "$2$", "$6$"],
        right: 0,
        why: "Put 3 in for every $x$. The top is $3^2 - 3 = 6$, and the bottom is $3 + 2 = 5$, so $f(3) = \\frac{6}{5}$. $\\frac{3}{5}$ takes $3^2$ for 6. 2 forgets the $+2$ on the bottom. 6 is only the top.",
      },
    },
    {
      text: "The function $f$ is defined by $f(x) = \\sqrt{x + k}$, where $k$ is a constant. If $f(7) = 5$, what is the value of $k$?",
      choices: ["$-2$", "$18$", "$12$", "$32$"],
      right: 1,
      why: "7 goes in and 5 comes out: $\\sqrt{7 + k} = 5$. Square both sides: $7 + k = 25$, so $k = 18$. Check: $\\sqrt{7 + 18} = \\sqrt{25} = 5$. $-2$ forgets to square the 5. 32 adds the 7 instead of subtracting it. 12 adds 7 and 5.",
      twin: {
        text: "The function $f$ is defined by $f(x) = \\sqrt{x + k}$, where $k$ is a constant. If $f(4) = 6$, what is the value of $k$?",
        choices: ["$2$", "$10$", "$40$", "$32$"],
        right: 3,
        why: "4 goes in and 6 comes out: $\\sqrt{4 + k} = 6$. Square both sides: $4 + k = 36$, so $k = 32$. Check: $\\sqrt{4 + 32} = \\sqrt{36} = 6$. 2 forgets to square the 6. 40 adds the 4 instead of subtracting it. 10 adds 4 and 6.",
      },
    },
  ],
  traps: [
    {
      name: "Outside first",
      text: "$f(g(2))$ means find $g(2)$ first. Working the outside function first gives $g(f(2))$, a different number that is often one of the choices.",
    },
    {
      name: "Swapped input and output",
      text: "$f(5) = 7$ means that 5 goes in for $x$ and the rule gives 7. Putting 7 in for $x$ answers a different question.",
    },
    {
      name: "Missing parentheses",
      text: "Put each input in parentheses. For $f(x) = x^2$, $f(-3) = (-3)^2 = 9$, not $-9$.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Define, then call",
    steps: [
      "Define each function on its own line, with $f(x)=$ first.",
      "Type the composition in the order it is written.",
      "A constant is missing? Put the known input and output into the rule, and type ~ in place of the equals sign. The calculator shows the constant.",
    ],
    type: ["f(x)=x^2-3", "g(x)=2x+1", "f(g(2))", "k/(5-2)+1 ~ 7"],
    note: "f(g(2)) shows 22. Typed the other way, g(f(2)) shows 3. The last line finds $k = 18$ for $f(x) = \\frac{k}{x - 2} + 1$ with $f(5) = 7$. Small numbers are just as quick by hand.",
  },
  quiz: [
    {
      text: "The function $f$ is defined by $f(x) = 2x^3 - 5$. What is the value of $f(2)$?",
      choices: ["$3$", "$7$", "$11$", "$59$"],
      right: 2,
      why: "Put 2 in for $x$, and cube before you multiply: $2^3 = 8$, then $2 \\cdot 8 = 16$, then $16 - 5 = 11$. The tempting 59 multiplies first and cubes 4: $64 - 5$. 7 takes $2^3$ for 6. 3 leaves out the 2 in front of $x^3$.",
      subject: "math",
    },
    {
      text: "Let $f(x) = 2x + 3$ and $g(x) = x^2 - 1$. What should you do first to find $g(f(1))$?",
      choices: [
        "Find $f(1)$, then use the result as the input for $g$.",
        "Find $g(1)$, then use the result as the input for $f$.",
        "Find $f(1)$ and $g(1)$, then multiply them.",
        "Find $f(1)$ and $g(1)$, then add them.",
      ],
      right: 0,
      why: "Start inside the parentheses. The inside function is $f$, so find $f(1) = 5$, then $g(5) = 25 - 1 = 24$. Finding $g(1)$ first is the **Outside first** trap: it gives $f(g(1)) = f(0) = 3$, the answer to a different question. Multiplying gives $5 \\cdot 0 = 0$ and adding gives 5. A composition feeds one output into the next function; it does not combine two outputs.",
      subject: "math",
    },
    {
      text: "Maya finds $f(-3)$ for $f(x) = x^2 + 4x$. She writes $-3^2 + 4(-3) = -9 - 12 = -21$. What is the correct value of $f(-3)$?",
      choices: ["$-21$", "$-3$", "$3$", "$21$"],
      right: 1,
      why: "Replace every $x$ with $-3$, in parentheses: $(-3)^2 + 4(-3) = 9 - 12 = -3$. Maya's $-21$ is the **Missing parentheses** trap: without them, $-3^2$ means $-(3^2) = -9$. $21$ squares correctly but turns $4(-3)$ into $+12$. $3$ makes both slips: $-9 + 12$.",
      subject: "math",
    },
    {
      text: "The functions $f$ and $g$ are defined by $f(x) = x^2 + 2x$ and $g(x) = 3x - 1$. Which expression is equal to $f(x) - g(x)$?",
      choices: ["$x^2 - x - 1$", "$x^2 + 5x - 1$", "$x^2 + 5x + 1$", "$x^2 - x + 1$"],
      right: 3,
      why: "Put $g(x)$ in parentheses: $x^2 + 2x - (3x - 1) = x^2 + 2x - 3x + 1 = x^2 - x + 1$. The tempting $x^2 - x - 1$ is the **Missing parentheses** trap: the minus has to reach the $-1$ too. $x^2 + 5x - 1$ adds the two functions. $x^2 + 5x + 1$ subtracts the $-1$ but adds the $3x$.",
      subject: "math",
    },
    {
      text: "The function $f$ is defined by $f(x) = x^2 - 4x$. The function $g$ is defined by $g(x) = f(x - 2) + 3$. What is the value of $g(5)$?",
      choices: ["$0$", "$6$", "$8$", "$24$"],
      right: 0,
      why: "Work inside out. The input to $f$ is $5 - 2 = 3$, so $f(3) = 9 - 12 = -3$, and $g(5) = -3 + 3 = 0$. The tempting $24$ adds the 2 instead of subtracting it: it uses $f(7) = 21$, then adds 3. $8$ skips the $-2$ and finds $f(5) + 3$. $6$ moves the $-2$ outside: $f(5) - 2 + 3$.",
      subject: "math",
    },
  ],
};

export default lesson;
