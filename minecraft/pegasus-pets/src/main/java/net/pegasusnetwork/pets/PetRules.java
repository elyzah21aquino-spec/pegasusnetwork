package net.pegasusnetwork.pets;

/**
 * Pure time and display helpers. Kept free of Bukkit types so they can be unit tested with plain JUnit.
 */
public final class PetRules {
    private PetRules() {
    }

    /** Seconds still left on a cooldown that started at {@code lastUsedMillis}. Never negative. */
    public static long remainingSeconds(long lastUsedMillis, long nowMillis, int cooldownSeconds) {
        if (cooldownSeconds <= 0) {
            return 0;
        }
        long elapsed = Math.max(0, nowMillis - lastUsedMillis);
        long remainingMillis = Math.max(0, (long) cooldownSeconds * 1000L - elapsed);
        return (remainingMillis + 999L) / 1000L;
    }

    /** In-game level for a potion amplifier (amplifier 0 is level I). */
    public static int effectLevel(int amplifier) {
        return amplifier + 1;
    }

    /** Upper-case Roman numeral for 1..10, falling back to digits for anything else. */
    public static String roman(int level) {
        switch (level) {
            case 1: return "I";
            case 2: return "II";
            case 3: return "III";
            case 4: return "IV";
            case 5: return "V";
            case 6: return "VI";
            case 7: return "VII";
            case 8: return "VIII";
            case 9: return "IX";
            case 10: return "X";
            default: return String.valueOf(level);
        }
    }

    /** "Speed VI" / "Strength IV" style label for a configured effect. */
    public static String effectLabel(String effectName, int amplifier) {
        return effectName + " " + roman(effectLevel(amplifier));
    }

    /** Ticks for a whole number of seconds. */
    public static int secondsToTicks(int seconds) {
        return Math.max(0, seconds) * 20;
    }
}
