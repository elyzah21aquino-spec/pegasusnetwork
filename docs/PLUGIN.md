# PegasusPets plugin (`minecraft/pegasus-pets`)

**Status: SOURCE ONLY. Not compiled with Gradle. Not loaded on any server. Not tested.**

Location: `minecraft/pegasus-pets/` (excluded from the deployed website by the workflow).

## What it implements

| Pet | Config keys | Behaviour |
| --- | --- | --- |
| Hyper | `pets.hyper.speed.amplifier: 5`, `duration-ticks: 200` | Applies Speed VI for 10 s |
| Cage | `pets.cage.cage.cage-seconds: 60`, `duration-ticks: 1200`, `radius: 8.0`, `block: GLASS` | Finds the nearest other non-spectator player within 8 blocks and traps them in a temporary 3×3×2 cell with a roof; only replaces passable blocks and restores the original block data when it expires or the plugin disables |
| Griffin | `pets.griffin.strength.amplifier: 3`, `duration-ticks: 100` | Applies Strength IV for 5 s |
| Shared | `cooldown-seconds: 300` | Per-player cooldown across all pets, persisted in `cooldowns.yml` |

Cooldown is only consumed on a **successful** activation: Cage with no target in range returns
"no target" and does not start the cooldown.

## Files

```
minecraft/pegasus-pets/
  build.gradle.kts        Paper API 1.20.6 compileOnly, JUnit 5, Java 17 toolchain
  settings.gradle.kts
  README.md               build & staging notes
  src/main/resources/plugin.yml
  src/main/resources/config.yml   values checked by _scratch/test/unit.js
  src/main/java/net/pegasusnetwork/pets/
    PegasusPetsPlugin.java  onEnable/onDisable, registers /pets
    PetType.java            HYPER, CAGE, GRIFFIN (only these three exist)
    PetSettings.java        typed config snapshot with safe defaults
    PetRules.java           pure helpers (cooldown seconds, Roman level, ticks)
    PetService.java         ownership → cooldown → effect/cage → mark cooldown
    CageService.java        temporary cage with exact block restore
    OwnershipStore.java     ownership.yml (uuid → pet keys)
    CooldownStore.java      cooldowns.yml (uuid → last used millis)
    PetCommand.java         list | use | grant | revoke + tab completion
  src/test/java/net/pegasusnetwork/pets/PetRulesTest.java  JUnit 5 (not run)
```

## Commands & permissions

- `/pets list`, `/pets use <hyper|cage|griffin>` — permission `pegasuspets.use` (default: everyone)
- `/pets grant <player> <pet>`, `/pets revoke <player> <pet>` — permission `pegasuspets.admin` (default: op)

## What was verified here

- `config.yml` constants match the approved reward rules (unit check in `_scratch/test/unit.js`).
- Java sources are self-consistent by review; **no compiler was run** in this environment.

## What must happen before production

1. `gradle build` with JDK 17 (fix any API drift against the server's Paper version; `PotionEffectType.getByName`
   is used deliberately for cross-version compatibility and `ChatColor` is deprecated but functional).
2. Stage on a test server: verify Speed VI strength/duration, Strength IV, cage geometry/restore near walls,
   cooldown persistence across restart, `/pets grant` offline players.
3. Decide how ownership is populated (manual grants today; website bridge later — see `BRIDGE.md`).
4. Decide what happens to any ownership of the 14 retired pets (this plugin does not know them).
5. Review interaction with region/protection plugins for Cage block placement.
