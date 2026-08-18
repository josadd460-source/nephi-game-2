# Who Killed Nephi? — Setup Instructions

A Book of Mormon "murder mystery" party game for your church activity. Everyone joins
from their own phone by typing in a room code (like a Kahoot/Jackbox game PIN) shown on
the TV, gets a private role automatically, and plays through 4 rounds of questions,
discussion, and round-by-round voting.

This version is built to run as a website on **Render**, so players can join from
anywhere with internet — no shared WiFi required.

## Files in this folder

- `server.js` — the whole app (no other files needed to run it)
- `package.json` — tells Render how to install/start it
- `.gitignore` — keeps stray files out of your repo

## Step 1: Put this code on GitHub

If you've deployed a project to Render before (like your other one), this is the same
pattern. Two ways to get these files into a GitHub repo — pick whichever you did last
time:

**Option A — Upload through the GitHub website (no command line needed)**
1. Go to [github.com/new](https://github.com/new) and create a new repository (e.g.
   `who-killed-nephi`). Public or private both work.
2. On the new repo's page, click **"uploading an existing file"** (or Add file →
   Upload files).
3. Drag in `server.js`, `package.json`, and `.gitignore` from this folder.
4. Scroll down and click **Commit changes**.

**Option B — Push with git from a terminal**
```
git init
git add server.js package.json .gitignore
git commit -m "Who Killed Nephi game"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/who-killed-nephi.git
git push -u origin main
```

## Step 2: Create the Web Service on Render

1. In the [Render dashboard](https://dashboard.render.com), click **New +** → **Web
   Service**.
2. Connect the GitHub repo you just created.
3. Render should auto-detect it as a Node app. Set:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start` (or `node server.js`)
4. Pick the **Free** instance type (same as your other project).
5. Click **Create Web Service** and wait for the first deploy to finish.
6. Render gives you a public URL like `https://who-killed-nephi.onrender.com` — that's
   your game's address.

## Step 3: Run the game

1. On the TV (or a laptop connected to it), open your site's URL —
   `https://who-killed-nephi.onrender.com` — and click **Create a Game** (right next to
   the Join a Game form on the same page).
2. You'll get a short room code (like `TCBP`) and land right in the host lobby.
3. Players go to the same URL, `https://who-killed-nephi.onrender.com`, on their own
   phones and type in the room code and their name. They can do this from any network —
   home WiFi, cell data, anywhere — since it's a real website now, not a local WiFi
   server.
4. Once everyone's joined, check the "Mastermind twist" box if you want it, then hit
   **Start Game**. The TV walks through the rules, the story, and 4 rounds of
   questions — suspects answer in character from their own phone (their full role,
   motive, alibi, and every answer are already written out for them).
5. Start the 5-minute discussion timer for each round, then hit **Time to Vote**.
   Everyone votes on their own phone; hit **Tally Votes & Arrest** once most/all have
   voted. Guess right and the case closes early; guess wrong and it rolls into the next
   round. If nobody's caught after Round 4, there's one final vote and the truth comes
   out no matter what.
6. Hit **Play Again** on the reveal screen to reset that same room and run it again
   with a fresh random killer — same room code, so anyone with the link can rejoin.

## Leaving and ending a room

- Players see a **Leave Room** button in the top corner of their screen once they've
  joined. Tapping it drops them back to the join screen — handy if someone typed their
  name wrong or joined the wrong room by mistake. (Once the game has actually started,
  leaving just clears that player's own screen; their role stays locked in for the
  group so votes and suspect assignments don't get thrown off.)
- The host sees an **End Room** button in the top corner of the TV screen any time a
  room is open. Tapping it fully closes that room and returns to the "Create New Room"
  screen — different from **Play Again**, which resets the game but keeps the same
  room code alive for a rematch.

## Good to know about Render's free tier

- A free Render service **spins down after 15 minutes with no traffic**, and takes
  about a minute to wake back up on the next visit. If you set this up in advance and
  nobody visits it right before the activity, just give the very first person a minute
  — after that it stays awake as long as the host TV page (or any player's phone) is
  open, since it's continuously checking in with the server.
- Room data lives in memory only. If the free service spins down or Render restarts it,
  any game in progress is lost and everyone needs to rejoin with a **new** room code
  (the host will see a "this room isn't active anymore" message with a button to make
  a new one). For the actual activity, just make sure the host page stays open from
  before you start creating the room through to the end of the game.
- Multiple rooms can run at once on the same deployment — handy if you ever want to
  split into two groups with two separate games.

## Player counts

- **1–7 players:** everyone is a suspect (a random subset of the 7 characters).
- **8–14 players:** all 7 suspects, plus Ally roles — one Ally paired to each suspect,
  so 14 players lands exactly on 7 suspects + 7 allies. Allies know their suspect's
  claimed alibi and help defend them, without knowing for sure if they're guilty.
- **15–18 players:** once every suspect has an Ally, additional players get unique
  Witness roles (the Physician, the Feast Servant, the Gate Guard, the King's Scribe)
  who each know a real clue.
- Beyond 18 players, extra players become general Investigators (full vote, no special
  role) — the game still works fine, just with less unique flavor text to go around.

## Running it locally instead (optional)

You can also run this the old way, on a laptop over local WiFi, with no internet or
Render needed at all:
```
node server.js
```
The terminal will print a local network address to use instead of the onrender.com one.
Everyone (host + players) just needs to be on the same WiFi network.
