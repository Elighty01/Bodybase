# Bodybase

![Four phone screens: a body half covered by skin and half peeled to muscle, the real case of Phineas Gage with an iron bar through a glass skull, a heart attack shown on a 3D heart, and an ECG explained with a drawing](docs/bodybase.jpg)

**Open it: https://elighty01.github.io/Bodybase/**

A 3D anatomy app: peel and slice a real-time body, take 69 lessons, play eight games, and teach a live class where everyone's phone shows the same body.

Every lesson explains one idea per card, next to the 3D body. It has everyday examples or something to try on yourself, drawings, a real or typical patient with the injury shown on the model, a few questions and a short summary. The 60 real cases come from medical history, and each one links to its source.

This is the whole app. It needs no database and no build step.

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

### Live classes, on a small room server

GitHub Pages hands out files and runs no programs. Live classes and room games need a program that passes messages between phones, and `server.js` is that program. This copy uses the one at `bodybase-rooms.onrender.com`, named in `public/config.json`. With no address there, the Class screen says that live classes are not switched on, and everything else works.

To set up another one:

1. [Make a free room server on Render](https://render.com/deploy?repo=https://github.com/Elighty01/Bodybase). `render.yaml` holds the settings, so there is nothing to fill in.
2. Copy the address Render gives it. It ends in `.onrender.com`.
3. Put that address between the quotes in `public/config.json` and commit the change.

Render does not follow this repository. After a change to `server.js` or `public/js/patch.js`, open the service there and choose **Manual Deploy**. Lessons and everything else need nothing from it.

Render's free servers sleep after 15 quiet minutes and take about a minute to wake. The app wakes the server as soon as somebody opens the app, and tells anyone who still has to wait.

### Or everything on one server

Any host that runs Node and allows WebSockets can serve the app and the rooms together. Empty the quotes in `public/config.json`, and the app looks for its rooms on the server it came from.

- **Render, Railway, Fly.io and similar:** build command `npm install`, start command `npm start`. The server listens on `PORT`.
- **Your own server:** `docker build -t bodybase . && docker run -p 8080:8080 bodybase`, then put HTTPS in front of it. Browsers only allow offline use and installing to the home screen over HTTPS.

Settings, all optional: `PORT` (default 8080), `MAX_PEOPLE` in one room (default 80), and `APP_URL`, the app's address when this server only carries rooms.

If something does not work for somebody, ask them to open [check.html](https://elighty01.github.io/Bodybase/check.html) on their phone and send you a screenshot. It tests 3D drawing, downloads, offline use and the class server.

However it is hosted, people can add the app to their home screen. Lessons they have opened keep working without a connection. Live rooms always need one.

## What is where

| Folder | What it holds |
| --- | --- |
| `public/` | The app itself: plain JavaScript modules, styles, 3D models, course data |
| `server.js` | Serves `public/` and passes messages between people in a room |
| `content/` | Every lesson, quiz, clinical case and structure note, as text you can edit |
| `tools/content.py` | Turns `content/` into the app's data and checks every structure name |
| `tools/site.py` | Makes the copy for GitHub Pages, in `_site/` |
| `public/config.json` | The address of the room server, when it is not the server that serves the app |
| `render.yaml` | Settings for the free room server |
| `blender/` | The Python and Blender scripts that made the 3D models and course covers |

## Change or add lessons

Edit the files in `content/`. `content/README.md` explains the format. If the site is on GitHub Pages, commit the change to `main` and the site updates itself.

To see it on your own computer first, run `python3 tools/content.py`. It rebuilds `public/data/` and lists any structure name that does not exist in the 3D model. After changing anything else in `public/`, run `python3 tools/stamp.py`, so that phones which already have the app notice.

## Good to know

- **Tutor button:** it answers from the app's own notes. The full AI tutor works only in the version of Bodybase that runs inside Claude.
- **Progress:** kept in each person's browser. There are no accounts and no weekly board.
- **Live rooms:** a room code is four characters, and rooms are not password-protected, so anyone with the address and the code can join. Do not share anything private in one. The server keeps nothing that is said or done in a room. The tutor can hide a person's messages from the people list.

## Licences

The 3D anatomy comes from BodyParts3D and the Human Reference Atlas, both CC BY 4.0. Keep the anatomy credits visible if you publish the app: the licence asks for it, and they already appear on the Learn and Me screens. `LICENSES.md` has the details, and what applies to everything else.

Bodybase is for learning. It is not medical advice.
