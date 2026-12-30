# Baithak

[![Deployment check](https://github.com/princebansal7/Baithak/actions/workflows/deploy.yml/badge.svg)](https://github.com/princebansal7/Baithak/actions/workflows/deploy.yml)

A collection of party games, picking tools and a little festival fireworks show for when your group can't decide (or just wants to play). Built with React, TypeScript, and Tailwind CSS.

## Games

**Pictionary** — Team drawing game. Set up teams and players, pick a difficulty, and each player takes a turn drawing a secret word while their team guesses before the timer runs out (2 minutes by default). Correct guesses score points, wrong guesses and skips cost a point, and scores are tracked per player and per team.

**Imposter** — A pass-the-phone social deduction game for 3 to 20 players. The crew all get one secret word; the imposters get a different but related one (Cucumber and Zucchini, Docker and Kubernetes). Each player sees their word in private, everyone gives a one-word clue, and the group votes out whoever doesn't fit.
- Five modes: **Classic** (nobody knows their role), **Informed Imposters**, **Role Reveal**, **Mystery** (no category, harder pairs) and **No Word** (imposters get no word). The host can also type their own pair.
- A deck of 891 word pairs in 25 categories, from Bollywood and cricket to DevOps, with easy, medium and hard levels. Add, import and export your own pairs as JSON.
- Group or secret voting with tie rules, a set number of voting rounds (or until every imposter is caught), an imposters' last guess, and a leaderboard with a game-by-game record of who was crew or imposter and what each scored. Starting a new game asks whether to keep or clear earlier scores. Points come every vote and at the end, imposters earn double, and the host can end a game early and keep the points so far. Games, scores and settings are saved in this browser, and a refresh never lands on a secret word. After 2 hours with nobody using the site, games in progress and scores are cleared in every game (player names and settings stay), so the next group starts fresh.
- The word list lives in `src/components/Imposter/data/wordPairs.ts`; game logic is a pure state machine in `src/components/Imposter/engine/`.

**Spin Wheel** — Add your own choices (truth-or-dare prompts, food options, movie picks, anything), spin the wheel, and let it land on one. Comes preloaded with a party-game deck. Tracks spin history and stats.

**Spin Bottle** — Add your players, flick the bottle, and see who it points to. Physics-based spin with drag-to-flick or a random-spin button.

**Combo** — Combines the two: spin the bottle to pick a person, then spin the wheel to pick their challenge. Good for a group that wants both "who" and "what" decided for them each round.

**Color Splash** — A fluid color-mixing playground, just for fun between rounds. Paint, splash, and blend colors on a WebGL canvas.

**Fireworks** — A Japanese summer-festival (hanabi) night scene with a river, Mt. Fuji, a torii gate, a pagoda and an arched lantern bridge, plus an interactive firework show:
- Tap or click the sky (or press any key) to launch a shell. Pick a style — **Kiku** (chrysanthemum, long comet tails), **Botan** (peony, round ball of bright stars), **Double** (a ring inside an outer burst), **Willow** (slow golden droop) or **Mix** — or switch on **Auto** for a hands-free show.
- Type a name or message (up to 30 characters) and it is spelled out in fireworks: a volley of colourful shells first, then the text appears inside a burst. Long messages wrap onto several lines and scale to fit any screen.
- Rendered sharply at the device's native pixel density (up to 3x), with real recorded burst sounds that follow the sound toggle.

The site opens on a landing page: a dhurrie rug with the seven games laid around a bottle. Tap the bottle to let it pick a game, or choose one from the list. Every game has its own link (`/#/pictionary`, `/#/wheel`, `/#/bottle`, `/#/combo`, `/#/splash`, `/#/fireworks`, `/#/imposter`), so the back button works and you can share a game directly.

The game switcher collapses into a dropdown on phones and tablets and shows as a full tab bar on larger screens.

## Running locally

```bash
npm install
npm run dev
```

Build for production with `npm run build`. Run the unit tests with `npm test`.

## Project structure

```
src/
  main.tsx               entry point (also starts the 2-hour idle clearing)
  App.tsx                page frame: header, footer, and which game shows for the URL
  index.css              Tailwind setup and shared styles
  components/
    Header.tsx, Footer.tsx                     site chrome
    Confetti.tsx, PlayerCount.tsx, EditableName.tsx   shared by several games
    Landing/             home page (the rug and the bottle that picks a game)
    Wheel/               Spin Wheel: WheelGame, the wheel, choices panel, history, stats, default choices
    SpinBottle/          Spin Bottle
    Combo/               bottle then wheel (uses Wheel/useWheel for the shared choices)
    Pictionary/          Pictionary, with its word list in words.ts
    Imposter/            Imposter: engine/ (game logic, tested), screens/, data/wordPairs.ts
    FluidColor/          Color Splash
    Fireworks/           Fireworks
  constants/             games list (names, URLs), default player names, colours
  hooks/                 saved state, routing, sound, theme
  utils/                 ids and the session clearing
  types/                 the shared Theme type
public/                  static files served as-is (icons, sounds, robots.txt, sitemap, share image)
```

Each game lives in its own folder under `src/components/`; anything at the top of `components/`, or in `constants/`, `hooks/` and `utils/`, is shared. Tests sit next to the code they test (`*.test.ts`).

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml` (`npm ci`, then `npm run build`, which type-checks before building).
