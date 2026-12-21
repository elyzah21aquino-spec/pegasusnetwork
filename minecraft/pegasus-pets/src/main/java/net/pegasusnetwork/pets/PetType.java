package net.pegasusnetwork.pets;

/**
 * The three pets that remain on sale. Order matches the website store listing.
 */
public enum PetType {
    HYPER("hyper", "Hyper"),
    CAGE("cage", "Cage"),
    GRIFFIN("griffin", "Griffin");

    private final String key;
    private final String displayName;

    PetType(String key, String displayName) {
        this.key = key;
        this.displayName = displayName;
    }

    public String key() {
        return key;
    }

    public String displayName() {
        return displayName;
    }

    public static PetType fromKey(String input) {
        if (input == null) {
            return null;
        }
        String needle = input.trim().toLowerCase();
        for (PetType type : values()) {
            if (type.key.equals(needle) || type.displayName.toLowerCase().equals(needle)) {
                return type;
            }
        }
        return null;
    }
}
