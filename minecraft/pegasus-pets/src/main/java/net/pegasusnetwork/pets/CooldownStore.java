package net.pegasusnetwork.pets;

import org.bukkit.configuration.file.YamlConfiguration;

import java.io.File;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Per-player cooldown shared by all pets, persisted so a restart does not reset it.
 */
public final class CooldownStore {
    private final File file;
    private final int cooldownSeconds;
    private final Map<UUID, Long> lastUsed = new HashMap<>();

    public CooldownStore(File dataFolder, String fileName, int cooldownSeconds) {
        this.file = new File(dataFolder, fileName);
        this.cooldownSeconds = cooldownSeconds;
        load();
    }

    private void load() {
        if (!file.isFile()) {
            return;
        }
        YamlConfiguration yaml = YamlConfiguration.loadConfiguration(file);
        for (String rawId : yaml.getKeys(false)) {
            try {
                long value = yaml.getLong(rawId, 0L);
                if (value > 0L) {
                    lastUsed.put(UUID.fromString(rawId), value);
                }
            } catch (IllegalArgumentException ignored) {
                // Skip malformed entries rather than failing plugin start-up.
            }
        }
    }

    public long remainingSeconds(UUID playerId, long nowMillis) {
        Long last = lastUsed.get(playerId);
        if (last == null) {
            return 0L;
        }
        return PetRules.remainingSeconds(last, nowMillis, cooldownSeconds);
    }

    public void markUsed(UUID playerId, long nowMillis) {
        lastUsed.put(playerId, nowMillis);
        save();
    }

    public void save() {
        YamlConfiguration yaml = new YamlConfiguration();
        for (Map.Entry<UUID, Long> entry : lastUsed.entrySet()) {
            yaml.set(entry.getKey().toString(), entry.getValue());
        }
        try {
            File parent = file.getParentFile();
            if (parent != null && !parent.isDirectory()) {
                parent.mkdirs();
            }
            yaml.save(file);
        } catch (IOException e) {
            throw new IllegalStateException("Could not save " + file.getName(), e);
        }
    }
}
