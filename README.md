# emberfin-cove-fishing

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![make.fun rank](https://make.fun/badge/best-fishing-game-20261213-1200/duyplus2022/emberfin-cove-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard)
[![make.fun reward](https://make.fun/badge/best-fishing-game-20261213-1200/duyplus2022/emberfin-cove-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

**Emberfin Cove** is a dawn-to-dusk fishing game on a lantern-lit pier. Each day runs from 06:00 to 19:00 under a moving sun: charge your cast to choose your water — the Shallows, the Mid-water, or the Deep Cove — then watch the bobber. When it plunges, hook fast, and play the fish in on a tension line: hold to pull, release to ease, and keep the needle inside the green band while the fish surges. Every catch is weighed, paid in coins, and written into your catch log. At dusk the shop opens — better rods widen your safe band, richer bait brings faster bites and rarer fish, and a finer creel pays a freshness bonus on everything you land. Tomorrow the fish run bolder.

## How to play

1. **Hold** the mouse button or Space to charge the cast; the dashed marker shows where the bobber will land. **Release** to throw.
2. Wait for the bobber. Small nibbles tease you first — when it plunges and the **!** flashes, click or press Space immediately to hook the fish.
3. Reel with the tension meter: **hold** to pull the fish in, **release** to let the line breathe. Inside the green band the fish comes closer; slack line lets it drift away; into the red, the line snaps.
4. Land the fish to bank its coins. Press **L** any time to read the catch log — every species, weight and coin, day by day.
5. At 19:00 the day ends and the **dusk shop** opens. Spend the day's earnings, then start the next day with stronger gear and bolder fish.

## Controls

| Input | Action |
|---|---|
| Mouse hold / Space hold | Charge the cast |
| Mouse release / Space release | Throw the cast |
| Click / Space (on the plunge) | Hook the fish |
| Hold / release | Pull / ease while reeling |
| `L` | Open / close the catch log |
| `P` | Pause / resume |

Sound is generated in code with WebAudio — cast whoosh, bobber plops, the bite alarm, splashes and a little catch jingle. Use the **Sound** button in the top bar to mute.

## The water and its fish

- **Shallows** (short casts): Minnows, Sun Perch and Reed Carp — gentle fights, steady coins.
- **Mid-water**: Glass Pike and Copper Trout join in — faster, stronger, worth more.
- **Deep Cove** (full-power casts): Lantern Eels, the namesake Emberfin, and — if the cove is feeling generous — the Old Kingfish, 14 kg of purple legend.

Eight species in all, each with its own colours, weight range, strength and surge behaviour. Rarer fish fight harder and pay far better, and every new day makes the rare ones a little bolder.

**Pier wisdom:** a short cast into the Shallows is the fastest coin in the cove early on — bank a few Sun Perch, buy Shrimp at dusk, and only then start throwing full-power casts at Emberfin water. When a big fish surges, letting the needle dip below the green for a breath costs a little distance but saves the line; a snapped line pays nothing.

## The dusk shop

- **Rods** — Bamboo → Willow → Carbon → Emberglass: a wider safe tension band and stronger casts.
- **Bait** — Worms → Shrimp → Glow Lure: bites come faster and rare fish notice you sooner.
- **Creels** — Wicker → Iced → Ember: a freshness bonus in coins on every single catch.

## Run it

The game is plain static files with no build step and no network requests. Serve the `game/` folder with any static server and open it in a desktop browser:

```sh
npx serve game
# or: python3 -m http.server --directory game 8080
```

To produce the make.fun hand-in locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

## Project layout

- `game/index.html` — page shell: HUD (day, clock, caught count, coins, rod, bait), canvas stage, title / catch-log / dusk-shop overlays.
- `game/style.css` — pier-at-dusk styling for the HUD, cards and shop.
- `game/game.js` — the whole game: cast charging with landing prediction, bobber and bite timing, tension reeling with fish surges, eight species across three depth zones, day clock with moving sun, catch log, dusk shop, canvas art (pier, angler, fish, water) and WebAudio sound.
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real browser renders of the game (cover first).

## Screenshots

- `screenshots/01-cover.png` — mid-fight with an Emberfin on the line: tension needle in the green, fish label showing, day clock at 10:20.
- `screenshots/02-bite.png` — the plunge: bobber down, the **!** flashing, one click from a hook-up.
- `screenshots/03-kingfish.png` — the Old Kingfish surging at dusk, needle creeping toward the red.
- `screenshots/04-shop.png` — the dusk shop: the day's catch totalled, rods, bait and creels for sale.

## License

MIT — see `LICENSE`.
