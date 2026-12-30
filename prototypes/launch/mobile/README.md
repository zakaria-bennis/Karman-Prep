# The website on a phone, as it is today

Step 1 of launch item 7. Nothing on the site was changed. December 30, 2026.

- `day/`: one sheet for each page. Every phone screen in order, numbered. Red marks a trouble spot.
- `night/`: the same pages at night, without marks.
- `00-on-every-page.jpg`: the shared pieces.
- `larger-phone-430-first-screens.jpg`: first screens on the largest iPhone width.

To point at something, say the page and the screen number: "Home, screen 4".

How they were taken: a private copy of the site at the newest `main`, in Chrome, 390 and 430 wide, at the height
Safari leaves between its two bars. All people in the pictures of the portals are made up. Not a real iPhone: Safari,
the keyboard and the feel of scrolling are not tested here.

## What is good already

- Nothing scrolls sideways, on any page, at either width.
- Words show in about 1 second on a simulated 4G phone. The pages finish loading in 1.6 to 2.8 seconds.
- The menu has large rows. Sign up, sign in and the study plan questions each fit one screen.
- At night the pages hold up as well as by day. The faults are the same.

## On every page (fix once, every page gains)

| What a visitor sees                                                                                                                                | What I would do                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| The top bar and its fade cover the top quarter of the screen. Press "See a class" or "Schedule a free call", and the title arrives gray, half gone | Make the fade much shorter, and stop titles below it            |
| The light and dark button sits on words: a tutor's name, a price, a countdown                                                                      | Hide it while scrolling down, show it when scrolling up or idle |
| Empty gaps of 120 to 240 px between sections, a third of the screen                                                                                | Halve the gaps on phones                                        |
| The footer is longer than a whole screen, even under a payment form                                                                                | Fold it into four rows that open. A tiny one under buying steps |
| Footer links are 34 px high. Apple advises 44                                                                                                      | Make them 44                                                    |
| Pictures of the portal show orange buttons that do nothing                                                                                         | Crop the pictures so no button shows                            |

## Page by page, in the order I propose

Length is in phone screens, with the footer (1.2 screens). There is no visitor count behind this order: it is my judgment
of who arrives where. "How bad" is my judgment too.

| Order | Page                     | Length | How bad | What is wrong                                                                                            | What I would do                                                                      |
| ----- | ------------------------ | ------ | ------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1     | Home                     | 11.6   | High    | Ten tools stacked in 4.6 screens. An empty third under the first button. Logos float in a half-empty box | One moving strip or stack for the ten tools. Close the gaps. Aim for 6 to 7 screens  |
| 2     | Pricing                  | 5.0    | Medium  | "Reserve a seat" starts just under the first screen. Plans cannot be compared                            | Price and button on the first screen. A short switch between the three taught plans  |
| 3     | SAT Program              | 10.2   | High    | The sample phone fills a whole screen. Four cards with squeezed words. A long value list                 | A shorter sample. Drawings above or gone. Aim for 6                                  |
| 4     | Private tutoring         | 11.8   | High    | Two calendars, one a sample and one real. 64 time buttons before the first field                         | Keep one calendar. Move the call to its own page. Aim for 6                          |
| 5     | Free practice test       | 7.7    | Medium  | The first screen is good. After it, a sample report taller than the screen                               | Show only the top of the report. Fold the questions. Aim for 4                       |
| 6     | Study plan, sign up      | 1 each | Good    | Nothing that blocks. The parent's last step fills the screen to its edge                                 | Leave. Check the keyboard on a real iPhone                                           |
| 7     | Choose a private package | 2.7    | Medium  | The Buy button is just under the screen                                                                  | Two shorter cards, so the button shows                                               |
| 8     | Book a free call         | 3.0    | Medium  | 64 time buttons, one every 15 minutes, in a window that scrolls inside the page                    | Pick a part of the day, then a time, then your name                                  |
| 9     | Reserve a seat           | 1.9    | Good    | The form fits. The full footer hangs under it                                                            | The tiny footer                                                                      |
| 10    | The guarantee            | 11.0   | High    | Clear first table. Then long lists and five steps with tall drawings                                     | Keep the table and the refunds. Fold the rest. Aim for 5                             |
| 11    | Schools                  | 11.0   | High    | Twelve names, a map and then a list of the same 13 states                                                | After the class page is settled (school item). Map or list, not both                 |
| 12    | For tutors               | 7.0    | Medium  | The laptop's words are far too small to read on a phone                                                  | On phones only, a readable piece of that screen. The computer page stays as approved |
| 13    | About                    | 9.5    | Medium  | Repeats Home's cards. A four-line title over a long paragraph                                            | Cut the repeated cards on phones. Aim for 5                                          |
| 14    | FAQ                      | 3.8    | Good    | One gap                                                                                                  | Shared fixes only                                                                    |
| 15    | College SAT scores       | 4.3    | Medium  | 168 colleges scroll inside a small window, which catches the thumb                                       | Show ten around your score, and a "Show more" button                                 |
| 16    | Teach at Karman          | 4.7    | Good    | One gap                                                                                                  | Shared fixes only                                                                    |
| 17    | Research                 | 13.8   | Medium  | Ten lines or so under each exhibit. "Leave" stands above the title. Tiny links                           | Two or three lines, "Read more" for the rest                                         |
| 18    | Terms, Privacy           | 22, 17 | Low     | Long, as legal pages are. The contents list helps                                                        | Shared fixes only                                                                    |
| 19    | Refunds, Cookies         | 7, 6   | Low     | Fine                                                                                                     | Shared fixes only                                                                    |
| 20    | Page not found           | 1      | Good    | Fine                                                                                                     | Leave                                                                                |

## Not looked at

- Contact and the tutor welcome page: being rebuilt elsewhere.
- The payment forms, the seat welcome page and the invitation links: they need Stripe or a real invitation.
- The portals.
