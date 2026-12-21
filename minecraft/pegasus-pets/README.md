# PegasusPets (plugin source — not compiled, not tested)

Server-side companion for the three pets sold on pegasusnetwork.net: **Hyper**, **Cage** and **Griffin**.

> Status: **SOURCE ONLY.** This code has not been compiled with Gradle and has not been loaded on a live server.
> Treat it as a reviewed starting point for a server admin/developer to build and stage in a test server first.

## Reward rules (from `config.yml`)

| Pet | Reward | Config |
| --- | --- | --- |
| Hyper | Speed VI for 10 seconds | `pets.hyper.speed.amplifier: 5`, `duration-ticks: 200` |
| Cage | Traps the nearest player in a cage for 60 seconds | `pets.cage.cage.cage-seconds: 60`, `duration-ticks: 1200`, `radius: 8.0` |
| Griffin | Strength IV for 5 seconds | `pets.griffin.strength.amplifier: 3`, `duration-ticks: 100` |
| Shared | 5-minute per-player cooldown between successful activations | `cooldown-seconds: 300` |

Only successful activations consume the cooldown (a Cage activation with no nearby target does not).

## Commands

- `/pets list` — list pets you own (`pegasuspets.use`, default: everyone)
- `/pets use <hyper|cage|griffin>` — activate a pet you own
- `/pets grant <player> <pet>` / `/pets revoke <player> <pet>` — admin only (`pegasuspets.admin`, default: op)

## Building (not yet run)

Requires JDK 17 and Gradle 8+:

```bash
cd minecraft/pegasus-pets
gradle build          # compiles against Paper API 1.20.6 and runs PetRulesTest
gradle test           # unit tests for the pure cooldown/level helpers only
```

Copy `build/libs/pegasus-pets-1.0.0.jar` into the server `plugins/` folder.

## What is deliberately NOT included

- No website → server delivery bridge. Website purchases are not configured yet and no shared database
  between the site and the server exists, so ownership is granted in game with `/pets grant`.
- No PlaceholderAPI, Vault, economy or Discord hooks.
- No data migration for pets retired from the store: old pet ownership rows (if any) are untouched and
  these three pets are the only ones this plugin knows about.
- Cage block placement only replaces passable blocks and restores original block data on expiry or plugin
  disable. Test on a staging server before production, especially with region protection plugins.

See `docs/PLUGIN.md` in the repository root for the full status and open questions.
