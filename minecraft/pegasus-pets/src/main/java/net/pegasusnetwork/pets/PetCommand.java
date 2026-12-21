package net.pegasusnetwork.pets;

import org.bukkit.Bukkit;
import org.bukkit.ChatColor;
import org.bukkit.OfflinePlayer;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.command.TabCompleter;
import org.bukkit.entity.Player;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * /pets list | use &lt;pet&gt; | grant &lt;player&gt; &lt;pet&gt; | revoke &lt;player&gt; &lt;pet&gt;
 */
public final class PetCommand implements CommandExecutor, TabCompleter {
    private final PegasusPetsPlugin plugin;
    private final PetSettings settings;
    private final PetService service;
    private final OwnershipStore ownership;

    public PetCommand(PegasusPetsPlugin plugin, PetSettings settings, PetService service, OwnershipStore ownership) {
        this.plugin = plugin;
        this.settings = settings;
        this.service = service;
        this.ownership = ownership;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (args.length == 0) {
            send(sender, "command-usage");
            return true;
        }
        String sub = args[0].toLowerCase(Locale.ROOT);
        switch (sub) {
            case "list":
                return handleList(sender);
            case "use":
                return handleUse(sender, args);
            case "grant":
            case "revoke":
                return handleAdmin(sender, sub, args);
            default:
                send(sender, "command-usage");
                return true;
        }
    }

    private boolean handleList(CommandSender sender) {
        if (!(sender instanceof Player)) {
            send(sender, "command-usage");
            return true;
        }
        Player player = (Player) sender;
        var pets = ownership.list(player.getUniqueId());
        if (pets.isEmpty()) {
            send(sender, "owned-list-empty");
            return true;
        }
        send(sender, "owned-list-header");
        for (PetType type : pets) {
            StringBuilder line = new StringBuilder();
            line.append("&7- &e").append(type.displayName()).append(" &8(").append(type.key()).append(")");
            if (type == PetType.HYPER) {
                line.append(" &7- ").append(PetRules.effectLabel("Speed", settings.hyper.amplifier));
            } else if (type == PetType.GRIFFIN) {
                line.append(" &7- ").append(PetRules.effectLabel("Strength", settings.griffin.amplifier));
            } else if (type == PetType.CAGE) {
                line.append(" &7- cage trap, ").append(settings.cage.cageSeconds).append("s");
            }
            sender.sendMessage(color(line.toString()));
        }
        return true;
    }

    private boolean handleUse(CommandSender sender, String[] args) {
        if (!(sender instanceof Player)) {
            send(sender, "command-usage");
            return true;
        }
        Player player = (Player) sender;
        if (!player.hasPermission("pegasuspets.use")) {
            send(player, "no-permission");
            return true;
        }
        if (args.length < 2) {
            send(player, "command-usage");
            return true;
        }
        PetType type = PetType.fromKey(args[1]);
        if (type == null) {
            send(player, "unknown-pet");
            return true;
        }
        PetService.Result result = service.activate(player, type);
        switch (result.outcome) {
            case ACTIVATED_HYPER:
                send(player, "activated-hyper");
                break;
            case ACTIVATED_GRIFFIN:
                send(player, "activated-griffin");
                break;
            case ACTIVATED_CAGE:
                send(player, "activated-cage", "%target%", result.targetName == null ? "?" : result.targetName);
                break;
            case NOT_OWNED:
                send(player, "not-owned", "%pet%", type.displayName());
                break;
            case COOLDOWN:
                send(player, "cooldown", "%seconds%", String.valueOf(result.remainingSeconds));
                break;
            case NO_TARGET:
                send(player, "cage-no-target");
                break;
            default:
                send(player, "unknown-pet");
                break;
        }
        return true;
    }

    private boolean handleAdmin(CommandSender sender, String sub, String[] args) {
        if (!sender.hasPermission("pegasuspets.admin")) {
            send(sender, "no-permission");
            return true;
        }
        if (args.length < 3) {
            send(sender, "command-usage");
            return true;
        }
        PetType type = PetType.fromKey(args[2]);
        if (type == null) {
            send(sender, "unknown-pet");
            return true;
        }
        OfflinePlayer target = resolvePlayer(args[1]);
        if (target == null) {
            send(sender, "unknown-pet");
            return true;
        }
        if ("grant".equals(sub)) {
            ownership.grant(target.getUniqueId(), type);
            send(sender, "granted", "%pet%", type.displayName(), "%player%", displayName(target));
        } else {
            ownership.revoke(target.getUniqueId(), type);
            send(sender, "revoked", "%pet%", type.displayName(), "%player%", displayName(target));
        }
        return true;
    }

    private static OfflinePlayer resolvePlayer(String name) {
        for (Player online : Bukkit.getOnlinePlayers()) {
            if (online.getName().equalsIgnoreCase(name)) {
                return online;
            }
        }
        @SuppressWarnings("deprecation")
        OfflinePlayer offline = Bukkit.getOfflinePlayer(name);
        return offline == null || (!offline.hasPlayedBefore() && offline.getName() == null) ? null : offline;
    }

    private static String displayName(OfflinePlayer player) {
        return player.getName() == null ? player.getUniqueId().toString() : player.getName();
    }

    private String color(String input) {
        return ChatColor.translateAlternateColorCodes('&', input);
    }

    private void send(CommandSender sender, String key, String... replacements) {
        String prefix = plugin.getConfig().getString("messages.prefix", "&6PegasusPets &8» ");
        String body = plugin.getConfig().getString("messages." + key, key);
        for (int i = 0; i + 1 < replacements.length; i += 2) {
            body = body.replace(replacements[i], replacements[i + 1]);
        }
        sender.sendMessage(color(prefix + body));
    }

    @Override
    public List<String> onTabComplete(CommandSender sender, Command command, String alias, String[] args) {
        if (args.length == 1) {
            List<String> options = new ArrayList<>();
            if (sender.hasPermission("pegasuspets.use")) {
                options.addAll(Arrays.asList("list", "use"));
            }
            if (sender.hasPermission("pegasuspets.admin")) {
                options.addAll(Arrays.asList("grant", "revoke"));
            }
            return filter(options, args[0]);
        }
        if (args.length == 2 && "use".equalsIgnoreCase(args[0])) {
            List<String> keys = new ArrayList<>();
            for (PetType type : PetType.values()) {
                keys.add(type.key());
            }
            return filter(keys, args[1]);
        }
        if (args.length == 3 && ("grant".equalsIgnoreCase(args[0]) || "revoke".equalsIgnoreCase(args[0]))) {
            List<String> keys = new ArrayList<>();
            for (PetType type : PetType.values()) {
                keys.add(type.key());
            }
            return filter(keys, args[2]);
        }
        if (args.length == 2 && ("grant".equalsIgnoreCase(args[0]) || "revoke".equalsIgnoreCase(args[0]))) {
            List<String> names = new ArrayList<>();
            for (Player online : Bukkit.getOnlinePlayers()) {
                names.add(online.getName());
            }
            return filter(names, args[1]);
        }
        return new ArrayList<>();
    }

    private static List<String> filter(List<String> options, String prefix) {
        String lower = prefix == null ? "" : prefix.toLowerCase(Locale.ROOT);
        List<String> out = new ArrayList<>();
        for (String option : options) {
            if (option.toLowerCase(Locale.ROOT).startsWith(lower)) {
                out.add(option);
            }
        }
        return out;
    }
}
