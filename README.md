# Bodybase

![Four phone screens: a body half covered by skin and half peeled to muscle, the real case of Phineas Gage with an iron bar through a glass skull, a heart attack shown on a 3D heart, and an ECG explained with a drawing](docs/bodybase.jpg)

**Open it: https://elighty01.github.io/Bodybase/**

A 3D anatomy app: peel and slice a real-time body, take 69 lessons, play seven games with 146 levels, climb a leaderboard, and teach a live class where everyone's phone shows the same body.

Every lesson explains one idea per card, next to the 3D body. It has everyday examples or something to try on yourself, drawings, a real or typical patient with the injury shown on the model, a few questions and a short summary. The 60 real cases come from medical history, and each one links to its source.

The games:

![Four phone screens: coloured and named arm muscles in Body hunt, a glass skull waiting for loose bones in Put it back, an invented patient with a hurt leg in On call, and the leaderboard with a podium. The names are made up](docs/games.jpg)

| Game | What you do |
| --- | --- |
| Body hunt | See a few parts with their names, then find them again |
| Move it | The skeleton moves. Pick the muscle that does it, and the body shows what your choice really does |
| Put it back | Drag loose bones or organs to their gaps in the body |
| On call | Meet an invented patient, check two signs, and tap the part that is in trouble |
| The journey | Be a drop of blood, a bite of food or a nerve signal, and choose where to go next |
| Sort it | Swipe parts or sentences into one of two baskets |
| Surgeon | Reach an organ by moving as few other parts aside as you can |

There is also Today's ten, the same ten questions for everybody on the same day, and Face-off for two people with one phone. Every level gives up to 1,000 points and three stars. All seven games also work live in a room. After a level you can challenge a friend: the link gives them the very same round and your score to beat.

More ways to learn:

- **Search** looks through all lessons, 117 words and 1,000 structures, and understands everyday names and small spelling mistakes. **Words** explains the language of anatomy on one page.
- **Every course has a test** of ten questions. 70% passes, and with all lessons done there is a certificate to keep. **On one page** is the short version of a course, with a table of origins, insertions, nerves and actions, ready to print.
- **My notes** holds your own words for every lesson. **Badges** and twelve weeks of study days are on the Me page.
- **Backup** copies all progress to another phone. Two open tabs keep each other up to date. **Use it without internet** keeps every lesson, model and game on the phone, about 20 MB.
- **Settings:** larger text, reading speed, calm motion.

This is the whole app. It needs no database and no build step.

## Voice and video in class

In a room, the tutor taps **Call** and the others are asked to join. Everybody hears and sees each other in a small window while the 3D body, a lesson or a game goes on behind it. One tap shows everybody. The tutor can mute one person or all, let only people with a raised hand speak, lock the room, and show somebody out. A computer can share its screen.

Microphones and cameras stay off until their owner switches them on, the tutor cannot switch them on for anybody, and nothing is recorded.

A voice or a picture can reach the others in three ways. The app picks the way by itself, for each pair of phones, and changes over when one of them breaks down.

| Way | When | What arrives |
| --- | --- | --- |
| Straight from phone to phone (WebRTC) | In small calls: up to four people, or eight when there is no video server | Voice and live video |
| By a video server | In bigger calls, and on networks that refuse direct connections. It has to be set up once, see below | Voice and live video, for thirty people and more |
| By the class server (`relay.js`) | For whoever cannot be reached in the other two ways | Voice and a small still picture |

Without a video server, the tutor, and whoever is speaking, reaches ten listeners directly and the others through the class server. When the class server may not help, because its month is used up, a voice reaches 24 listeners. A free Render server may send [5 GB a month](https://render.com/docs/outbound-bandwidth), so it stops passing voices on at 4 GB; that is several hundred hours of listening.

What an hour costs a listener, roughly: 15 MB for the voice alone, 65 MB with the tutor's face in the small window, 170 MB with the full view.

### A video server for big classes

Without one, a phone that speaks sends a separate copy to every listener, and no phone can do that for thirty. With one, it sends a single copy to [Cloudflare Realtime](https://developers.cloudflare.com/realtime/sfu/), and everybody takes it from there. So the tutor needs no stronger connection than a listener, thirty people and more see and hear each other live, and it also works on networks that refuse calls from phone to phone. Metabolis and PhysioQuest use the same class server, so this one setting serves all three apps.

Cloudflare sends [1,000 GB a month free of charge](https://developers.cloudflare.com/realtime/sfu/platform/pricing/). An hour in which thirty students see the tutor counts for about 6 GB, so there is room for some 150 such hours. `sfu.js` counts what goes out and stops at 900 GB. Calls then go on as they do without a video server, until the next month.

1. Make an account at [dash.cloudflare.com](https://dash.cloudflare.com). It is free and [asks for no credit card](https://www.cloudflare.com/products/turn-sfu/). Open **Realtime > Serverless SFU** and create an app; any name will do. Copy the **App ID** and the **App Secret** that it shows.
2. On [render.com](https://dashboard.render.com) open the service `bodybase-rooms`. It needs the newest version first: **Manual Deploy > Deploy latest commit**. Then, under **Environment**, add `SFU_APP_ID` and `SFU_APP_SECRET` with these two values and save. The server starts again by itself.
3. Open [check.html](https://elighty01.github.io/Bodybase/check.html) on a phone. The line "Calls with a big class" should be green. If it is yellow, it says what is missing.

Keep the secret to yourself. It belongs on the server only, never in the app or in this repository. Phones do not need it: they ask the class server, and it lets them send and take only inside the room they are in.

**Live video without a video server.** A relay made for calls (a TURN server) also gets through on nearly every network, but each speaker still sends a copy to every listener. Cloudflare's [1,000 free gigabytes](https://developers.cloudflare.com/realtime/turn/faq/) cover both. [Make a TURN key](https://developers.cloudflare.com/realtime/turn/generate-credentials/), then add `TURN_KEY_ID` and `TURN_KEY_TOKEN` in the same place on Render. The app finds them by itself.

## Teaching tools

In a class, **Teach** has all of these. Everybody in the room sees them at once.

- **Draw on the body.** The lines lie on the surface, so they stay in place when the body turns.
- **Ask anything:** your own question with two to four answers, or one from any course. Questions can be kept for the next class.
- **Podium** shows the best three on every phone. **Class list** saves names, points and right answers as a table for a spreadsheet.
- **Zoom or Meet:** paste a link, and everybody gets a button for it.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. Download or clone this repository, open a terminal in its folder, and type:

```
npm install
npm start
```

Open http://localhost:8080. To try a live class, open it in two windows, start a room in one, and type the code in the other.

## Put it online

### The app, on GitHub Pages

GitHub can host the app itself, free for a public repository. Switch it on once, in **Settings > Pages**, under "Build and deployment". Either source works:

- **GitHub Actions:** nothing else to choose. The site appears with the next change on `main`, or when you run "Update the site" from the Actions tab.
- **Deploy from a branch:** choose the branch `gh-pages` and the folder `/ (root)`, then press **Save**.

The app is then at https://elighty01.github.io/Bodybase/. Every change on `main` reaches it by itself: `.github/workflows/site.yml` compiles the lessons, stops if one of them names a structure that is not in the 3D model, and updates the site.

### Live classes and the leaderboard, on a small room server

GitHub Pages hands out files and runs no programs. Live classes, room games and the leaderboard need a program that passes messages between phones, and `server.js` is that program. This copy uses the one at `bodybase-rooms.onrender.com`, named in `public/config.json`. Metabolis and PhysioQuest use it too, for calls. With no address there, the Class screen says that live classes are not switched on, and everything else works.

To set up another one:

1. [Make a free room server on Render](https://render.com/deploy?repo=https://github.com/Elighty01/Bodybase). `render.yaml` holds the settings, so there is nothing to fill in.
2. Copy the address Render gives it. It ends in `.onrender.com`.
3. Put that address between the quotes in `public/config.json` and commit the change.

After a change to `server.js`, `board.js`, `relay.js`, `sfu.js`, `purse.js` or `public/js/patch.js`, open the service on Render and choose **Manual Deploy > Deploy latest commit**. Render does it by itself if **Auto-Deploy** is set to **On Commit** in the service's **Settings**. [check.html](https://elighty01.github.io/Bodybase/check.html) says when the server is too old. Lessons, games and everything else need nothing from it.

**The leaderboard** has three tables: today's ten, this week and all time. People join with a nickname. Those who type the same class name also get a table of their own. A free server forgets everything when it sleeps, so every phone keeps a copy of the table and hands it back when the server wakes. The server signs each row, and refuses a copy that somebody has changed. It cannot tell whether a phone reports honest points, so use the table for fun and not for marks. If the server is too old to have a table, phones that are open at the same time tell each other their points.

Render's free servers sleep after 15 quiet minutes and take about a minute to wake. The app wakes the server as soon as somebody opens the app, and tells anyone who still has to wait.

### Or everything on one server

Any host that runs Node and allows WebSockets can serve the app and the rooms together. Empty the quotes in `public/config.json`, and the app looks for its rooms on the server it came from.

- **Render, Railway, Fly.io and similar:** build command `npm install`, start command `npm start`. The server listens on `PORT`.
- **Your own server:** `docker build -t bodybase . && docker run -p 8080:8080 bodybase`, then put HTTPS in front of it. Browsers only allow offline use and installing to the home screen over HTTPS.

Settings, all optional:

| Name | What it does |
| --- | --- |
| `PORT` | The port to listen on, 8080 if you leave it out |
| `MAX_PEOPLE` | How many people fit in one room, 80 if you leave it out |
| `APP_URL` | The app's address, when this server only carries rooms |
| `BOARD_KEY` | The secret that signs the leaderboard. Any long text, always the same one. On Render it is made for you |
| `BOARD_HIDE` | Nicknames that must not be shown on the leaderboard, separated by commas |
| `RELAY_GB` | How many gigabytes a month the server may pass on for calls, 4 if you leave it out. 0 switches this off |
| `SFU_APP_ID`, `SFU_APP_SECRET` | A Cloudflare Realtime SFU application: the video server for big classes |
| `SFU_GB` | How many gigabytes a month the video server may send, 900 if you leave it out |
| `ORIGINS` | Other web addresses whose pages may use the video server, separated by commas. The address in `APP_URL` always may |
| `TURN_KEY_ID`, `TURN_KEY_TOKEN` | A Cloudflare TURN key, for calls on strict networks |
| `TURN_URL`, `TURN_USER`, `TURN_PASS` | Any other TURN server instead |
| `DATA_DIR` | A folder that survives a restart, if your server has one. The leaderboard is then kept there too |

If something does not work for somebody, ask them to open [check.html](https://elighty01.github.io/Bodybase/check.html) on their phone and send you a screenshot. It tests 3D drawing, downloads, offline use, the class server, calls, the video server and the leaderboard.

However it is hosted, people can add the app to their home screen. Lessons they have opened keep working without a connection. Live rooms always need one.

## What is where

| Folder | What it holds |
| --- | --- |
| `public/` | The app itself: plain JavaScript modules, styles, 3D models, course data |
| `server.js` | Serves `public/` and passes messages between people in a room |
| `board.js` | The leaderboard, used by `server.js` |
| `relay.js` | Calls for phones that cannot reach each other directly, used by `server.js` |
| `sfu.js` | The video server for big classes, used by `server.js` |
| `purse.js` | Counts what both of them may still send this month |
| `content/` | Every lesson, quiz, case, game level and structure note, as text you can edit |
| `tools/content.py` | Turns `content/` into the app's data and checks every structure name |
| `tools/voice/` | Builds the voice codec, `public/vendor/voice.wasm` |
| `tools/site.py` | Makes the copy for GitHub Pages, in `_site/` |
| `public/js/call.js` | A call, as a phone sees it. `sfu.js`, `relay.js`, `voiceline.js`, `voicebox.js` and `patch.js` beside it are the same files as in `js/far/` of Metabolis and PhysioQuest |
| `public/config.json` | The address of the room server, when it is not the server that serves the app |
| `render.yaml` | Settings for the free room server |
| `blender/` | The Python and Blender scripts that made the 3D models and course covers |

## Change or add lessons and game levels

Edit the files in `content/`. `content/README.md` explains the format. If the site is on GitHub Pages, commit the change to `main` and the site updates itself.

To see it on your own computer first, run `python3 tools/content.py`. It rebuilds `public/data/` and lists any structure name that does not exist in the 3D model. After changing anything else in `public/`, run `python3 tools/stamp.py`, so that phones which already have the app notice.

## Good to know

- **Tutor button:** on the website it answers from the lessons, the words and the notes of the app, and one tap takes the question to claude.ai, also in Nigerian Pidgin, Yoruba, Hausa, Igbo and other languages. The tutor that talks freely works inside the version of Bodybase that runs in Claude.
- **Progress:** kept in each person's browser. There are no accounts. A backup (Me, then Keep) takes it to another phone.
- **Leaderboard:** nobody is on it without joining. It shows a nickname, a class name and points, to everybody who opens the app. Anyone can leave it again, in Me or on the leaderboard page.
- **Live rooms:** a room code is four characters, and rooms are not password-protected, so anyone with the address and the code can join. Do not share anything private in one. The server keeps nothing that is said or done in a room. The tutor can hide a person's messages from the people list.

## Licences

The 3D anatomy comes from BodyParts3D and the Human Reference Atlas, both CC BY 4.0. Keep the anatomy credits visible if you publish the app: the licence asks for it, and they already appear on the Learn and Me screens. `LICENSES.md` has the details, and what applies to everything else.

Bodybase is for learning. It is not medical advice.
