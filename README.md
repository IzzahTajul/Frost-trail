# Frost Trail

> **3D Arctic Arcade Territory-Capture Game** — Built for the **Xsolla Game Jam (12 Dec)**

**[Play Live on GitHub Pages](https://izzahtajul.github.io/Frost-trail/)**

![Frost Trail Cover Art](./cover.jpg)

---

## Overview

**Frost Trail** is a 3D winter arcade game set on a frozen lake beneath shimmering northern lights. Guide the **Frost Fox** out across open water to draw glowing ice trails and loop back to solid ice to enclose and freeze territory—aiming to freeze **80%+** of the lake across **6 progressive stages**.

Along the way, chain territory captures to build freeze streaks, dodge patrolling **Fire-Sprites** (`Ember`, `Seeker`, `Twin-Spark`, and the Stage 06 `Magma Behemoth`), step into **Chrono Time Zones** for extra seconds, and grab **Ice Orbs** to trigger a **5×5 Flash Freeze** or transform into **Super Frost Fox**.

---

## Features

- **6 Progressive Stages:** Escalating targets (`80%` → `88%`), faster timers, volcanic Magma Vents, new Fire-Sprite archetypes, and a skill-gated secret **Stage 06: Monster Level** (`2+ ♥` and `120,000+` total PTS or `25,000+` Stage-05 PTS).
- **Combo & Freeze-Streak Scoring:** Enclose loops back-to-back within `4.5s` for up to a **4× Frost Chain** multiplier, plus **Close Call (`+100`)** near-miss bonuses and pitch-rising crystal chimes.
- **Ice Orb Power-Ups & Chrono Zones:**
  - **Flash Freeze Orb:** Instantly freezes a **5×5** ice blast around the fox (`+150` PTS + tile bonuses).
  - **Frost Fang Orb (Stage 2+):** Triggers a **Super Frost Fox** transformation (`5.0s`) to smash Fire-Sprites off the board.
  - **Chrono Time Zones:** Emerald pads on the lake awarding **`+5s`** clock time and **`+150` PTS**.
- **Frost Dash Ability:** Burst forward at `1.75×` speed (`0.65s` duration, `3.0s` cooldown) to close risky loops and outrun Seekers.
- **Unlockable Fox Coats & Persistent Explorer Name:** Unlock 4 low-poly fox palettes (`Frost`, `Ember`, `Amethyst`, `Celestial`) and carry your explorer name onto the Grand Victory screen.
- **Responsive Desktop & Mobile Landscape Support:** Custom landscape touch HUD, on-screen D-Pad, thumb-drag steering, portrait-phone orientation prompt, pause modal, and GamePix SDK v3 hooks.

---

## Controls

| Platform | Action | Input |
| :--- | :--- | :--- |
| **Desktop** | Move & draw ice trails | Hold **Arrow Keys** or **W / A / S / D** |
| **Desktop** | Frost Dash | **Shift** or **Space** |
| **Desktop** | Pause / Resume | **P** or **Esc** |
| **Mobile** | Move & draw ice trails | Hold on-screen **D-Pad** or **touch-drag** on the arena |
| **Mobile** | Frost Dash | Tap on-screen **DASH** button |

---

## Tech Stack

- **HTML5 & CSS3** — Responsive arcade HUD, frosted glass overlays, and stage/victory UI
- **JavaScript (ES6+ Modules)** — Modular game state, territory flood-fill, input stack, and procedural audio
- **Three.js (`v0.170.0`)** — Instanced 3D grid rendering, low-poly Frost Fox, additive Fire-Sprites, and particle bursts
- **HTML5 2D Canvas** — Half-res blurred S-curve aurora sky and 3-layer crystalline snowfall
- **Web Audio API** — Synthesized winter wind ambience, snow/ice footsteps, chimes, and victory fanfare (zero external audio files)
- **GamePix SDK v3** — Lifecycle, score/level reporting, and pause/resume hooks

---

## Run Locally

Because the project uses native ES modules, serve the folder over HTTP rather than opening `index.html` directly via `file://`:

```bash
git clone https://github.com/IzzahTajul/Frost-trail.git
cd Frost-trail
python -m http.server 8000
```

Then open **`http://localhost:8000`** in your browser.

---

## Project Structure

```text
Frost-trail/
├── index.html          # Entry point, HUD, overlays, import map & GamePix SDK v3
├── style.css           # Responsive layout, HUD, title bar & Grand Victory styling
├── README.md           # Project documentation
├── GDD.md              # Game Design Document
├── cover.jpg           # Title screen cover illustration
├── icon.png            # Game icon
├── victory-bg.jpeg     # Stage 06 Grand Victory backdrop artwork
└── src/
    ├── main.js         # Game loop, UI/HUD sync, aurora sky, snowfall & persistence
    ├── gameLogic.js    # Grid state, flood-fill capture, 6 stages, orbs & scoring
    ├── scene3D.js      # Three.js renderer, Frost Fox, Fire-Sprites & 3D snow rim
    ├── input.js        # Keyboard, on-screen D-Pad & thumb-drag input handling
    └── audio.js        # Procedural Web Audio API sound effects & winter ambience
```
