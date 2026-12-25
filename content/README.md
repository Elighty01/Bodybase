# Writing lessons

Each `c_<id>.txt` file is one course. `order.txt` sets the order of the courses. After any change run `python3 tools/content.py`. If the site is on GitHub Pages you can skip that: commit the change to `main`, and the site compiles it.

```
@course The heart|One line that sells it
@lesson Four rooms, two pumps|6            title | minutes
V s=Ventricles,Left atrium; az=14; el=6    the 3D picture for the steps below
- Title|Text with **bold**, _Latin_ and [[Femur]] links into the model
+ Title|A clinical note
" Title|A memory aid
. Title|FSH=Grows the follicle;LH=Triggers ovulation        a small table
~ Title|x-house|Text|Upstairs rooms>Atria>Left atrium+Right atrium;...      an everyday comparison
? Question|*right answer|wrong|wrong|wrong|!Why
! Tap the femur|Femur|Why                  the learner taps the 3D model
> Put in order|first>second>third|Why
= Match the pairs|A=1;B=2;C=3|Why
```

The `V` line stays in force until the next one. `V!` starts from a clean slate.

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
| `fx` | movement: `beat`, `breathe`, `bend:elbow`, `flow:heart` and others in `public/js/fx.js` |

Names: `Femur` is both sides, `Femur:L` is the left, `Biceps brachii/Long head` is one part, `kidney|Ureter` is a part of a close-up model, `sys:skeletal` is a whole system, `@carpals` is a set from `sets.txt`.

Other files: `sets.txt` holds quiz topics and groups, `cases.txt` the clinical cases, `routes.txt` the Route runner journeys, and `info_*.txt` the note on each structure:

```
i|Femur|What it is|In the clinic (optional)
m|Deltoid|Origin|Insertion|Nerve|Action|What it is|In the clinic (optional)
i|eye/Retina|A note for one part of a close-up model
```

`tools/hide.json` lists the parts that nobody could tap from outside, so the games ask for their name instead, and the deep muscles that the games uncover first.
