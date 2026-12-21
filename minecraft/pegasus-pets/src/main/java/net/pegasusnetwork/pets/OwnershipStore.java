package net.pegasusnetwork.pets;

import org.bukkit.configuration.file.YamlConfiguration;

import java.io.File;
import java.io.IOException;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * File-backed pet ownership. A player owns a pet only if this store says so; the website has no live bridge yet.
 */
public final class OwnershipStore {
    private final File file;
    private final Map<UUID, Set<PetType>> owned = new HashMap<>();

    public OwnershipStore(File dataFolder, String fileName) {
        this.file = new File(dataFolder, fileName);
        load();
    }

    private void load() {
        if (!file.isFile()) {
            return;
        }
        YamlConfiguration yaml = YamlConfiguration.loadConfiguration(file);
        for (String rawId : yaml.getKeys(false)) {
            UUID id;
            try {
                id = UUID.fromString(rawId);
            } catch (IllegalArgumentException ignored) {
                continue;
            }
            Set<PetType> set = EnumSet.noneOf(PetType.class);
            for (String key : yaml.getStringList(rawId)) {
                PetType type = PetType.fromKey(key);
                if (type != null) {
                    set.add(type);
                }
            }
            if (!set.isEmpty()) {
                owned.put(id, set);
            }
        }
    }

    public boolean owns(UUID playerId, PetType type) {
        Set<PetType> set = owned.get(playerId);
        return set != null && set.contains(type);
    }

    public Set<PetType> list(UUID playerId) {
        Set<PetType> set = owned.get(playerId);
        return set == null ? EnumSet.noneOf(PetType.class) : EnumSet.copyOf(set);
    }

    public void grant(UUID playerId, PetType type) {
        owned.computeIfAbsent(playerId, k -> EnumSet.noneOf(PetType.class)).add(type);
        save();
    }

    public void revoke(UUID playerId, PetType type) {
        Set<PetType> set = owned.get(playerId);
        if (set == null) {
            return;
        }
        set.remove(type);
        if (set.isEmpty()) {
            owned.remove(playerId);
        }
        save();
    }

    public void save() {
        YamlConfiguration yaml = new YamlConfiguration();
        for (Map.Entry<UUID, Set<PetType>> entry : owned.entrySet()) {
            Set<String> keys = new HashSet<>();
            for (PetType type : entry.getValue()) {
                keys.add(type.key().toLowerCase(Locale.ROOT));
            }
            yaml.set(entry.getKey().toString(), new java.util.ArrayList<>(keys));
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
