# Bodybase

![Four phone screens: a body half covered by skin and half peeled to muscle, a lesson on the arteries of the neck, the heart explained as a two-storey house, and a skull taken apart in the 3D jigsaw](docs/bodybase.jpg)

A 3D anatomy app: peel and slice a real-time body, take 14 illustrated courses, play eight games, and teach a live class where everyone's phone shows the same body.

This is the whole app. It needs no database and no build step.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. Download or clone this repository, open a terminal in its folder, and type:

```
npm install
npm start
```

Open http://localhost:8080. To try a live class, open it in two windows, start a room in one, and type the code in the other.

## Put it online

Any host that runs Node and allows WebSockets will do.

- **Render, Railway, Fly.io and similar:** connect this repository. Build command `npm install`, start command `npm start`. The server listens on `PORT`.
- **Your own server:** `docker build -t bodybase . && docker run -p 8080:8080 bodybase`, then put HTTPS in front of it. Browsers only allow offline use and installing to the home screen over HTTPS.

Once it is online, people can add it to their home screen. Lessons they have opened keep working without a connection. Live rooms always need one.

Settings, all optional: `PORT` (default 8080), `MAX_PEOPLE` in one room (default 80).

## What is where

| Folder | What it holds |
| --- | --- |
| `public/` | The app itself: plain JavaScript modules, styles, 3D models, course data |
| `server.js` | Serves `public/` and passes messages between people in a room |
| `content/` | Every lesson, quiz, clinical case and structure note, as text you can edit |
| `tools/content.py` | Turns `content/` into the app's data and checks every structure name |
| `blender/` | The Python and Blender scripts that made the 3D models and course covers |

## Change or add lessons

Edit the files in `content/`, then run `python3 tools/content.py`. It rebuilds `public/data/` and lists any structure name that does not exist in the 3D model. `content/README.md` explains the format.

## Good to know

- **Tutor button:** it answers from the app's own notes. The full AI tutor works only in the version of Bodybase that runs inside Claude.
- **Progress:** kept in each person's browser. There are no accounts and no weekly board.
- **Live rooms:** a room code is four characters, and rooms are not password-protected, so anyone with the address and the code can join. Do not share anything private in one. The server keeps nothing that is said or done in a room. The tutor can hide a person's messages from the people list.

## Licences

The 3D anatomy comes from BodyParts3D and the Human Reference Atlas, both CC BY 4.0. Keep the anatomy credits visible if you publish the app: the licence asks for it, and they already appear on the Learn and Me screens. `LICENSES.md` has the details, and what applies to everything else.

Bodybase is for learning. It is not medical advice.
