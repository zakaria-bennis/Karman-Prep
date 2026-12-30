# Watch the practice, third drawing

**Where it stands, 2026-12-30.** 1 to 5 are approved and built, on the branch `claude/launch-watch-practice`
(pull request 946, a draft). `built/` holds the pictures of the real screens, with a class of 60 and long names.
6 is drawn again and waits for the founder's yes. Once it is approved it joins the results page, beside "Questions".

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
6. `6-did-it-work`: the page afterwards. The class's percent is the height of the water. It starts where the class
   was and moves to where the class is now, as a wave that crosses, comes back and settles. What was gained is green
   and what was lost is red, and both fade. The old level stays as a dashed line across the full width, open around
   the number. What swims there goes by the height: minnows and a crab in the shallowest, then clownfish (22%),
   butterfly fish (34%), blue tangs (40%), a turtle (52%), jellyfish (63%), a ray (74%) and a whale (85%). They
   come in as the water gets deep enough and leave as it drops. No animal crosses the words, and no student is named.
   Four films of 8 seconds, on laptop and phone: a class that went up, one that went down, a low one and a high one.
   The pictures are their last frames. With reduced motion it is one still picture.

For the build of 6: it is drawn on a canvas in code (`source/sea.ts` the water, `source/life.ts` the animals), about
1 ms a frame. The canvas is empty until the page is awake, so hold the words back with it, or the end flashes before the
beginning. "Before" and "now" have to compare the same students. Stop drawing when the page is out of sight.

`source/` is the page that drew 2, 4, 5 and 6, kept for the build. It is not part of the site.
