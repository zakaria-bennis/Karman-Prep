# Watch the practice, third drawing

**Where it stands, 2026-12-30.** 1 to 5 are approved and built, on the branch `claude/launch-watch-practice`
(pull request 946, a draft). `built/` holds the pictures of the real screens, with a class of 60 and long names.
6 is being drawn again: sea life that changes with the water's height, more real water, the green or red fading to
blue, the old level's line across the full width around the number, and "improved" for "went up". It joins the
results page, beside "Questions", once it is approved.

One design, dark only. Everyone and every question here is invented. The frame, the buttons,
the quiz screen, the skill page and both bottom bars are the site's own parts, photographed from a local copy.

1. `1-start`: how the teacher starts. Approved, unchanged.
2. `2-working`: one list in three parts that fold, one name to a row, with a search. The three headings and
   their counts stay in sight while the names scroll. 60, 25 and 3 students.
3. `3-student`: the skill's own page: its film, then the written lesson and the strategy, and only Start.
   The picture inside the film is a stand-in, because the real films aren't kept in this repository.
   `no-film` is the same page when a film can't be shown, with the lesson's play mark made larger.
4. `4-results`: every question by accuracy, the lowest first, or in order. 60, 25 and 3 students.
5. `5-question`: one question for the projector. Approved. The name on the graph's side axis is being put right
   in the figure engine; the picture is taken again after that.
6. `6-did-it-work`: the page afterwards. The class's percent is a water level: it starts where the class was
   and moves to where the class is now. The films are 4 seconds, the last one still. The pictures are the last
   frame for 60, 25 and 3 students, for a class that went down, for one with no earlier record of the skill, and
   for a very high one. No student is named. With reduced motion the last frame shows at once.

For the build of 6: the server draws the last frame, so the first moment has to be held back until the film
starts, or the end flashes before the beginning. "Before" and "now" have to compare the same students.

`source/` is the page that drew 2, 4, 5 and 6, kept for the build. It is not part of the site.
