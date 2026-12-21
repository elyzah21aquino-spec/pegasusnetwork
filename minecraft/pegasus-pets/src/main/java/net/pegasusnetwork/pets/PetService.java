package net.pegasusnetwork.pets;

import org.bukkit.GameMode;
import org.bukkit.entity.Entity;
import org.bukkit.entity.Player;
import org.bukkit.potion.PotionEffect;
import org.bukkit.potion.PotionEffectType;

/**
 * Applies the three approved pet rewards. Every activation checks ownership, then the shared cooldown,
 * and only marks the cooldown as used when the reward actually took effect.
 */
public final class PetService {
    public enum Outcome {
        ACTIVATED_HYPER, ACTIVATED_GRIFFIN, ACTIVATED_CAGE,
        NOT_OWNED, COOLDOWN, NO_TARGET, EFFECT_MISSING
    }

    public static final class Result {
        public final Outcome outcome;
        public final long remainingSeconds;
        public final String targetName;

        Result(Outcome outcome, long remainingSeconds, String targetName) {
            this.outcome = outcome;
            this.remainingSeconds = remainingSeconds;
            this.targetName = targetName;
        }
    }

    private final PetSettings settings;
    private final OwnershipStore ownership;
    private final CooldownStore cooldowns;
    private final CageService cages;

    public PetService(PetSettings settings, OwnershipStore ownership, CooldownStore cooldowns, CageService cages) {
        this.settings = settings;
        this.ownership = ownership;
        this.cooldowns = cooldowns;
        this.cages = cages;
    }

    public Result activate(Player player, PetType type) {
        if (!ownership.owns(player.getUniqueId(), type)) {
            return new Result(Outcome.NOT_OWNED, 0L, null);
        }
        long now = System.currentTimeMillis();
        long remaining = cooldowns.remainingSeconds(player.getUniqueId(), now);
        if (remaining > 0L) {
            return new Result(Outcome.COOLDOWN, remaining, null);
        }
        switch (type) {
            case HYPER: {
                PotionEffectType speed = effect("SPEED");
                if (speed == null) {
                    return new Result(Outcome.EFFECT_MISSING, 0L, null);
                }
                player.addPotionEffect(new PotionEffect(speed, settings.hyper.durationTicks, settings.hyper.amplifier, true, true, true));
                cooldowns.markUsed(player.getUniqueId(), now);
                return new Result(Outcome.ACTIVATED_HYPER, 0L, null);
            }
            case GRIFFIN: {
                PotionEffectType strength = effect("STRENGTH", "INCREASE_DAMAGE");
                if (strength == null) {
                    return new Result(Outcome.EFFECT_MISSING, 0L, null);
                }
                player.addPotionEffect(new PotionEffect(strength, settings.griffin.durationTicks, settings.griffin.amplifier, true, true, true));
                cooldowns.markUsed(player.getUniqueId(), now);
                return new Result(Outcome.ACTIVATED_GRIFFIN, 0L, null);
            }
            case CAGE: {
                Player target = nearestTarget(player, settings.cage.radius);
                if (target == null) {
                    return new Result(Outcome.NO_TARGET, 0L, null);
                }
                int placed = cages.cage(target, settings.cage.durationTicks);
                if (placed <= 0) {
                    return new Result(Outcome.NO_TARGET, 0L, null);
                }
                cooldowns.markUsed(player.getUniqueId(), now);
                return new Result(Outcome.ACTIVATED_CAGE, 0L, target.getName());
            }
            default:
                return new Result(Outcome.NOT_OWNED, 0L, null);
        }
    }

    private Player nearestTarget(Player activator, double radius) {
        Player nearest = null;
        double best = Double.MAX_VALUE;
        for (Entity entity : activator.getNearbyEntities(radius, radius, radius)) {
            if (!(entity instanceof Player)) {
                continue;
            }
            Player candidate = (Player) entity;
            if (candidate.equals(activator) || candidate.isDead() || candidate.getGameMode() == GameMode.SPECTATOR) {
                continue;
            }
            double distance = candidate.getLocation().distanceSquared(activator.getLocation());
            if (distance <= radius * radius && distance < best) {
                best = distance;
                nearest = candidate;
            }
        }
        return nearest;
    }

    private static PotionEffectType effect(String... names) {
        for (String name : names) {
            PotionEffectType type = PotionEffectType.getByName(name);
            if (type != null) {
                return type;
            }
        }
        return null;
    }
}
