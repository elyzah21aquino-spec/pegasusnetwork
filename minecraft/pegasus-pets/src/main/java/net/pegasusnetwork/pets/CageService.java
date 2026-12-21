package net.pegasusnetwork.pets;

import org.bukkit.Material;
import org.bukkit.block.Block;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;
import org.bukkit.plugin.Plugin;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Builds a temporary cage around a trapped player and restores every changed block afterwards
 * (or immediately on plugin disable / server shutdown).
 */
public final class CageService {
    private static final class Placed {
        final Block block;
        final BlockData previous;

        Placed(Block block, BlockData previous) {
            this.block = block;
            this.previous = previous;
        }
    }

    private final Plugin plugin;
    private final Material wallMaterial;
    private final Map<Player, List<Placed>> active = new HashMap<>();

    public CageService(Plugin plugin, String blockName) {
        this.plugin = plugin;
        Material material = Material.matchMaterial(blockName == null ? "" : blockName);
        this.wallMaterial = material == null || !material.isBlock() ? Material.GLASS : material;
    }

    /**
     * Traps the target in a 3x3 hollow cell (two blocks high plus roof) that only replaces passable blocks.
     *
     * @return number of blocks placed (0 when nothing could be placed)
     */
    public int cage(Player target, int durationTicks) {
        release(target);
        List<Placed> placed = new ArrayList<>();
        int tx = target.getLocation().getBlockX();
        int ty = target.getLocation().getBlockY();
        int tz = target.getLocation().getBlockZ();
        for (int dy = 0; dy <= 2; dy++) {
            for (int dx = -1; dx <= 1; dx++) {
                for (int dz = -1; dz <= 1; dz++) {
                    boolean shell = dy <= 1 ? (dx != 0 || dz != 0) : true;
                    if (!shell) {
                        continue;
                    }
                    Block block = target.getWorld().getBlockAt(tx + dx, ty + dy, tz + dz);
                    if (!block.isPassable()) {
                        continue;
                    }
                    placed.add(new Placed(block, block.getBlockData()));
                    block.setBlockData(wallMaterial.createBlockData(), false);
                }
            }
        }
        if (placed.isEmpty()) {
            return 0;
        }
        active.put(target, placed);
        plugin.getServer().getScheduler().runTaskLater(plugin, () -> release(target), Math.max(1, durationTicks));
        return placed.size();
    }

    public void release(Player target) {
        List<Placed> placed = active.remove(target);
        if (placed == null) {
            return;
        }
        for (Placed entry : placed) {
            entry.block.setBlockData(entry.previous, false);
        }
    }

    public void releaseAll() {
        for (Player target : new ArrayList<>(active.keySet())) {
            release(target);
        }
    }
}
