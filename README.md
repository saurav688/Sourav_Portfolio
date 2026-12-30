# Sourav Tiwari: 3D multiverse portfolio

A one-page portfolio built with Three.js, GSAP and Vite. Every section is its own universe, and scrolling flies you through a portal into the next one. It includes a services section, a project brief form, and Wisp, an AI guide that can act on the page.

## Quickest way: no install

Double-click `index.html` (it forwards to the all-in-one copy, `standalone/index.html`). It opens in your browser and needs an internet connection, because it loads Three.js, GSAP and the fonts from the web.

Here Wisp only gives its instant answers, because the full AI needs the server part below. To edit the site, use the project below.

## Run the project on any laptop

### 1. Install Node.js (once per laptop)

Download the **LTS** version from https://nodejs.org and install it with the default options. Then open a new terminal and check that it works:

```bash
node -v
npm -v
```

`node -v` should show v18, v20, or v22 and above.

### 2. Open a terminal in the project folder

Unzip the file first. Don't run it from inside the zip.

- **Windows:** open the `sourav-portfolio` folder, click the address bar, type `cmd` and press Enter.
- **Mac:** right-click the folder and choose *New Terminal at Folder*.
- **VS Code (any system):** File > Open Folder, then Terminal > New Terminal.

You are in the right folder if it contains `package.json`.

### 3. Install and start

```bash
npm install
npm run dev
```

The site opens at http://localhost:5173. If that port is busy, use the address shown in the terminal. Edits appear as soon as you save. Press `Ctrl + C` to stop.

`npm install` needs internet and is only needed the first time on each laptop.

## Game mode: Rift Runners

Press **Game mode** in the top bar, or ask Wisp to "play the game". Choose one of three original heroes, fly through every project universe, collect the 42 skills and beat the Hollow King. Clearing a universe unlocks that project's link on the results screen.

- **Computer:** mouse or arrow keys to move, hold click or Space to cast, E for your power, P to pause
- **Phone:** drag to move; casting is automatic
- **To make it easier or harder:** change `HEARTS`, `SPEED`, `LENGTH` and `BOSS_HP` at the top of `src/game.js`

The heroes and villain are original, so the site is safe to use for client work. The best score is saved only in the player's browser.

## Turn on the full AI guide

The site runs without this step. Without a key, Wisp still gives its instant answers and opens the brief form for anything harder.

1. Create an API key at https://platform.claude.com. Usage is billed to that account, so set a monthly spend limit there.
2. Copy `.env.example` to a new file named `.env`.
3. Put the key after `ANTHROPIC_API_KEY=` and restart `npm run dev`.

Keep the key only in `.env` or your host's settings. Never put it in `src/`, because everything there is public.

### How Wisp works

1. **Instant answers** (`src/wisp.js`): greetings, contact, services, prices, "show CertiProof" and "does he know React?" use no AI, so they are free.
2. **AI with actions** (`api/agent.js`): anything else goes to Claude Haiku 5.5. It can fly to a section, light up a skill ring, open a service, or draft a brief in the form.
3. **The visitor decides**: Wisp never sends anything. The visitor checks the brief and emails it.

Costs are limited by a small model, a cached prompt, short replies, at most 4 AI steps per message, and about 20 AI calls per visitor every 10 minutes. That last limit is per server instance, so the spend limit is your real safety net.

Wisp's rules and actions are in `src/agent-core.js`. It never gives prices or deadlines; it tells visitors that you will quote.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the site for editing |
| `npm run build` | Creates the final site in `dist/` |
| `npm run preview` | Opens the final site from `dist/` (run the build first) |
| `npm run standalone` | Rebuilds the double-click version in `standalone/` |

## What to edit

| To change | Open |
| --- | --- |
| Projects, skills, services, process, facts Wisp knows | `src/profile.js` |
| Wisp's rules and actions | `src/agent-core.js` |
| Wisp's instant answers | `src/wisp.js` |
| Name, about, internships, achievements, contact | `index.html` |
| Page colours, fonts, layout | `src/style.css` |
| Accent colours, one line per universe | `src/universes.js` |
| 3D models, camera flight | `src/scene.js` |
| Materials, skies, light, camera effects | `src/real.js` (each universe's mood is one line in `LOOK`) |
| Scanned textures, skies and objects | `public/assets/` |
| 2D backup when 3D cannot start | `src/flat.js` |
| The game: heroes, enemies, levels | `src/game.js` |

- Each project is matched to a 3D universe by its position. You can change a project's text freely.
- To add a project, put it after the last one in each of these places: `PROJECTS` in `src/profile.js`, a colour line in `src/universes.js`, a mood line in `LOOK` (`src/real.js`), a `set(number, ...)` model plus one value each in `D`, `H` and `LY` (`src/scene.js`), and the island props in `THEME` (`src/game.js`). The section numbers, the project count and the game levels then adjust by themselves.
- The email address appears in `index.html`, `src/content.js` (the copy button) and `src/profile.js`.
- About, internships and achievements appear in `index.html` (the page) and `src/profile.js` (what Wisp knows). Change both.
- After editing, run `npm run standalone` to update the double-click version.

## Put it online

**With the AI guide: Vercel (recommended).** Push the project to GitHub and import the repo at https://vercel.com. It detects Vite and the `api/` folder. Before deploying, add `ANTHROPIC_API_KEY` under Environment Variables.

**Without the AI guide:** run `npm run build` and drag the `dist` folder onto https://app.netlify.com/drop. Wisp's instant answers still work.

## Credits

The photographed skies, scanned textures and scanned objects in `public/assets/` come from [Poly Haven](https://polyhaven.com). They are CC0: free for commercial use, with no credit required.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| `npm` is not recognized | Install Node.js, then close and reopen the terminal |
| PowerShell says running scripts is disabled | Use Command Prompt (`cmd`) instead |
| `Could not read package.json` | The terminal is in the wrong folder. Go to the one containing `package.json` |
| `npm install` fails | Check the internet connection, delete `node_modules`, and run it again |
| You see "2D version" and flat drawings | 3D is off in this browser. Turn on hardware/graphics acceleration in its settings and restart it |
| Text but no 3D after double-clicking `index.html` | Unzip the whole folder first, then open it again. Don't open it from inside the zip |
| Wisp says it can't think that one through | Check the key in `.env` (or in Vercel) and restart. Errors appear in the terminal |
| The Game mode button says "Needs 3D graphics" | Turn on graphics acceleration in the browser settings and restart it |
| The animation is slow | The site lowers its own quality after a second or two. If it is still slow, close other tabs, plug in the charger and update the graphics driver |

When copying the project to another laptop, leave out `node_modules` and run `npm install` there.
