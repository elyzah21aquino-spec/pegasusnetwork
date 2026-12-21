package net.pegasusnetwork.pets;

import org.bukkit.configuration.file.FileConfiguration;

/**
 * Typed snapshot of config.yml. The defaults mirror the shipped config so a missing key never changes the rules.
 */
public final class PetSettings {
    public static final class Effect {
        public final int amplifier;
        public final int durationTicks;

        Effect(int amplifier, int durationTicks) {
            this.amplifier = amplifier;
            this.durationTicks = durationTicks;
        }
    }

    public static final class Cage {
        public final int cageSeconds;
        public final int durationTicks;
        public final double radius;
        public final String block;

        Cage(int cageSeconds, int durationTicks, double radius, String block) {
            this.cageSeconds = cageSeconds;
            this.durationTicks = durationTicks;
            this.radius = radius;
            this.block = block;
        }
    }

    public final int cooldownSeconds;
    public final Effect hyper;
    public final Effect griffin;
    public final Cage cage;
    public final String ownershipFile;
    public final String cooldownsFile;

    private PetSettings(FileConfiguration config) {
        this.cooldownSeconds = Math.max(0, config.getInt("cooldown-seconds", 300));
        this.hyper = new Effect(
                config.getInt("pets.hyper.speed.amplifier", 5),
                Math.max(1, config.getInt("pets.hyper.speed.duration-ticks", 200)));
        this.griffin = new Effect(
                config.getInt("pets.griffin.strength.amplifier", 3),
                Math.max(1, config.getInt("pets.griffin.strength.duration-ticks", 100)));
        int cageSeconds = Math.max(1, config.getInt("pets.cage.cage.cage-seconds", 60));
        this.cage = new Cage(
                cageSeconds,
                Math.max(1, config.getInt("pets.cage.cage.duration-ticks", PetRules.secondsToTicks(cageSeconds))),
                Math.max(1.0, config.getDouble("pets.cage.cage.radius", 8.0)),
                config.getString("pets.cage.cage.block", "GLASS"));
        this.ownershipFile = config.getString("storage.ownership-file", "ownership.yml");
        this.cooldownsFile = config.getString("storage.cooldowns-file", "cooldowns.yml");
    }

    public static PetSettings from(FileConfiguration config) {
        return new PetSettings(config);
    }
}
