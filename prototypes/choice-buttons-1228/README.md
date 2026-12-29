# The two buttons of an answer: three ideas (December 28, 2026)

Pictures only, for the founder to pick from. Nothing in `src/` changes and nothing here is deployed.

- **A**: two rounded squares inside the answer, on its left, as tall as the answer (his own words). On a table or
  a graph they stand one above the other.
- **B**: outside the answer, at its right, in words. On a phone the words head two columns of squares; under a
  table or a graph the buttons are a row.
- **C**: nothing on the answers. One strip under them has a letter for each answer, and stays in sight on a phone.

The same in all three: the mouse on Cross out shows a dashed line over the answer (what a press will do); after a
press the answer goes gray with a line through it (an X on a table or a graph) and the button says Undo; nothing
moves; the calculator button is on Math only; every button is at least 44 px; the worst contrast measured on the
Math and Reading screens is 4.94.

In every picture A is crossed out, B is picked, the mouse (or a finger) is on the cross-out button of C, and D is
left alone. The questions are made up. The calculator button is drawn but sends nothing here.

`source/` is the real quiz with only its answers swapped. From the repository's root:

    node prototypes/choice-buttons-1228/source/server.mjs
    http://127.0.0.1:4331/?idea=A&q=math&mode=dark    (idea A B C; q math read word table graph; mode dark light)

`shoot.cjs` takes the pictures, `film.cjs` the films, `contrast.cjs` measures the words against the real pixels.
