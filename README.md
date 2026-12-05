# Lanternfall

A solo dice-tactics descent through twelve floors of a collapsed mine, in your browser.

**Play: https://cvele3.github.io/lanternfall/**

Each turn you roll three dice and give one to Speed, one to Attack and one to Defense. Move
across the grid (2 Speed per straight step, 3 per diagonal), spend Attack equal to a monster's
Defense for every point of damage, then watch the monsters move and strike together: their
combined Attack divided by your Defense, rounded down. Clear a floor, heal or grow stronger,
and keep the lantern lit down to the Ashwyrm on floor 12.

- 12 hand-made floors, 5 monster types, 4 classes (Warden, Tinker, Skirmisher, Emberwitch)
- Exact threat preview: see where every monster will go and how much damage you'd take on any tile
- Undo within a turn, autosave after every action, reproducible runs from a seed (`?seed=123&class=warden`)
- Original pixel art

## Accessibility

- Fully playable with the keyboard (board cursor with arrow keys and Enter) or by touch
- Motion switch (and the system's reduce-motion setting) stops every animation
- No information by colour alone; the keyboard cursor reads each tile to screen readers
- No time limits, no sound; settings are remembered
- Automated WCAG 2.2 A/AA checks run on every screen in CI

Found a problem, or something hard to use? Please
[open an issue](https://github.com/cvele3/lanternfall/issues).

## Development

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # local dev server
npm run verify     # type-check, lint, format check, unit tests, build
npm run e2e        # browser tests (Playwright, Chromium)
npm run sim -- --runs 400 --seeds D --class all   # balance simulation
```

Every push to `main` runs the full checks and deploys to GitHub Pages only if they pass.

- Rules: [docs/SPEC.md](docs/SPEC.md) (source of truth) · engine in `src/engine/` (pure TypeScript)
- Release audit: [docs/AUDIT.md](docs/AUDIT.md), latest report in [docs/audits/](docs/audits/)
- Build history and evidence: [docs/progress.md](docs/progress.md)

## Credits

Game design, code and pixel art are original to Lanternfall. The core dice-assignment and
combat mechanics were inspired by *One Card Dungeon* by Barny Skinner; Lanternfall is an
independent game and is not affiliated with that game or its publishers.

Fonts: Pixelify Sans (Stefie Justprince) and VT323 (Peter Hull), both under the SIL Open
Font License 1.1 — see [docs/CREDITS.md](docs/CREDITS.md).
