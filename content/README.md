# Writing lessons and game levels

Each `c_<id>.txt` file is one course. `order.txt` sets the order of the courses. After any change run `python3 tools/content.py`. If the site is on GitHub Pages you can skip that: commit the change to `main`, and the site compiles it.

```
@course The heart|One line that sells it
@lesson Four rooms, two pumps              the minutes are counted for you
V s=Ventricles,Left atrium; az=14; el=6    the 3D picture for the steps below
- Title|Text with **bold**, _Latin_ and [[Femur]] links into the model // a new paragraph
& More about the card above, behind an "Explain more" button
% Title|An example from everyday life
^ Title|Something the learner can try right away
$ Title|Place and year|What happened|What it shows|Journal, year>https://...      a real case with its source
$ Title|Typical case|What happened|What it shows           an invented patient
* Title|drawing|Text                       a picture or a table, see below
/ first point;second point;third point     "In short", at the end of a lesson
+ Title|A clinical note
" Title|A memory aid
. Title|FSH=Grows the follicle;LH=Triggers ovulation        a small table
~ Title|x-house|Text|Upstairs rooms>Atria>Left atrium+Right atrium;...      an everyday comparison
? Question|*right answer|wrong|wrong|wrong|!Why
! Tap the femur|Femur|Why                  the learner taps the 3D model
> Put in order|first>second>third|Why
= Match the pairs|A=1;B=2;C=3|Why
```

The `V` line stays in force until the next one. `V!` starts from a clean slate. `V( ...` starts a side view for the cards up to `V)`, and then the old view comes back.

Real cases should be true: check the names, the year and the numbers in at least one good source before you add one.

| Key | Meaning |
| --- | --- |
| `s` | structures to show |
| `g` | structures to show as glass |
| `h` | structures to highlight |
| `f` | what the camera frames (default: `s`) |
| `l` | labels, `Name` or `Name>Other words` |
| `az`, `el`, `z` | camera angle left-right, up-down, and distance |
| `d` | how far to dim the rest, 0 to 1 |
| `x` | pull the parts away from each other, 0 to 1 |
| `c` | slice, `x`, `y` or `z` then `:position` |
| `w` | wounds and illness, `kind^Part^place^radius`, then swelling in mm and strength. Kinds: `dead red pale blood yellow black swell hole` |
| `b` | a broken bone, `Bone+everything beyond it^place^direction^shift in mm^turn in degrees` |
| `m` | moves a part out of place or puts a medical object somewhere, `Part^shift^size^turn` |
| `t` | tints a part, `Part^#rrggbb^strength` |
| `fx` | movement: `beat`, `breathe`, `bend:elbow`, `flow:heart` and others in `public/js/fx.js` |

A place is `x/y/z` in metres, `Part` for its middle, `Part+x/y/z` in mm from its middle, or `Part%x/y/z` where 1 is the edge of the part. Medical objects are called `props|Pacemaker`, `props|Peanut` and so on.

Drawings for `*`: `ecg spike pressure spiro cycle levers sight jump swap cross filter seesaw cochlea healing pump clot airways` are ready-made pictures. These are built from your own words:

```
steps:r/Title|small text>g/Title|small text        numbered steps; r b g y v k set the colour
loop:words in the middle:b/Body>r/Heart>Lungs       a circle of arrows
bars:mm:r/Left ventricle=10|note,b/Right=4          amounts side by side
versus:r/Artery|b/Vein:Wall=Thick=Thin;Valves=No=Yes   a small table
time:Mouth=a minute;Stomach=2 to 5 hours            what happens when
dots:17/20:17 of 20 are clots                       so many out of so many
```

Names: `Femur` is both sides, `Femur:L` is the left, `Biceps brachii/Long head` is one part, `kidney|Ureter` is a part of a close-up model, `sys:skeletal` is a whole system, `@carpals` is a set from `sets.txt`.

Other files: `words.txt` holds plain meanings of hard words (`term, other form|meaning`), which a learner sees by tapping the word. `sets.txt` holds topics and groups of parts, and `info_*.txt` the note on each structure:

```
i|Femur|What it is|In the clinic (optional)
m|Deltoid|Origin|Insertion|Nerve|Action|What it is|In the clinic (optional)
i|eye/Retina|A note for one part of a close-up model
```

## Game levels

One file per game. A line that starts with `#` is a remark. The first lines of each file show its format, and the easiest way to add a level is to copy one that is there and change it. The first word of a level is its id. Never change an id later, because players' best scores are kept under it.

| File | Game | One level is |
| --- | --- | --- |
| `g_hunt.txt` | Body hunt | `id, topic, level, set that gives the picture, three to eight parts` |
| `g_move.txt` | Move it | `@ id, title, one line`, then one movement per line: `what to do, question, right muscle, three others, why` |
| `g_build.txt` | Put it back | `id, title, what happened, pieces`, a piece being `Name=part+part` |
| `g_trail.txt` | The journey | `@ id, title, who you are, where you want to go`, then one stop per line: `part, what happens there` |
| `g_call.txt` | On call | `@ id, title, one line`, then one patient per line |
| `g_sort.txt` | Sort it | `id, question, left basket, right basket, the trick to remember`. A basket holds parts, or sentences with `;` between them |
| `g_dig.txt` | Surgeon | `id, title, the patient, target, view, parts that must not be cut, bones that may be opened, what a real surgeon does` |

The fields are separated by `|`. In Move it, a muscle has to be one of those that `public/js/moves.js` can move. In On call, the look of a patient is four signs, for example `f5sg`: woman or man (`f`, `m`), skin 1 to 6, hair style, hair colour. `public/js/portrait.js` lists them. Patients in this game are invented. Keep the first-aid lines in step with the advice of a current guideline.

`tools/par.json` holds the shortest way in for every operation. A new operation without an entry there counts 4 moves as the best.

`tools/hide.json` lists the parts that nobody could tap from outside, so the games ask for their name instead, and the deep muscles that the games uncover first.
