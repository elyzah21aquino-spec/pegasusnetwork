package net.pegasusnetwork.pets;

import org.bukkit.command.PluginCommand;
import org.bukkit.plugin.java.JavaPlugin;

/**
 * PegasusPets entry point. Source only: this plugin has not been compiled or run against a live server yet.
 */
public final class PegasusPetsPlugin extends JavaPlugin {
    private OwnershipStore ownership;
    private CooldownStore cooldowns;
    private CageService cages;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        PetSettings settings = PetSettings.from(getConfig());
        ownership = new OwnershipStore(getDataFolder(), settings.ownershipFile);
        cooldowns = new CooldownStore(getDataFolder(), settings.cooldownsFile, settings.cooldownSeconds);
        cages = new CageService(this, settings.cage.block);
        PetService service = new PetService(settings, ownership, cooldowns, cages);
        PluginCommand command = getCommand("pets");
        if (command == null) {
            getLogger().severe("Command 'pets' is missing from plugin.yml; disabling PegasusPets.");
            getServer().getPluginManager().disablePlugin(this);
            return;
        }
        PetCommand executor = new PetCommand(this, settings, service, ownership);
        command.setExecutor(executor);
        command.setTabCompleter(executor);
        getLogger().info("PegasusPets enabled: cooldown " + settings.cooldownSeconds + "s, pets hyper/cage/griffin.");
    }

    @Override
    public void onDisable() {
        if (cages != null) {
            cages.releaseAll();
        }
        if (cooldowns != null) {
            cooldowns.save();
        }
        if (ownership != null) {
            ownership.save();
        }
    }
}
