package net.pegasusnetwork.pets;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class PetRulesTest {
    @Test
    void cooldownIsFullRightAfterUse() {
        assertEquals(300, PetRules.remainingSeconds(1_000_000L, 1_000_000L, 300));
    }

    @Test
    void cooldownCountsDown() {
        assertEquals(299, PetRules.remainingSeconds(0L, 1_000L, 300));
    }

    @Test
    void cooldownIsZeroOnceElapsed() {
        assertEquals(0, PetRules.remainingSeconds(0L, 300_000L, 300));
        assertEquals(0, PetRules.remainingSeconds(0L, 900_000L, 300));
    }

    @Test
    void partialSecondRoundsUp() {
        assertEquals(1, PetRules.remainingSeconds(0L, 299_500L, 300));
    }

    @Test
    void clockGoingBackwardsNeverExtendsPastFullCooldown() {
        assertEquals(300, PetRules.remainingSeconds(5_000L, 1_000L, 300));
    }

    @Test
    void disabledCooldownIsAlwaysZero() {
        assertEquals(0, PetRules.remainingSeconds(0L, 0L, 0));
    }

    @Test
    void amplifierMapsToRomanLevel() {
        assertEquals(6, PetRules.effectLevel(5));
        assertEquals(4, PetRules.effectLevel(3));
        assertEquals("Speed VI", PetRules.effectLabel("Speed", 5));
        assertEquals("Strength IV", PetRules.effectLabel("Strength", 3));
    }

    @Test
    void secondsToTicks() {
        assertEquals(200, PetRules.secondsToTicks(10));
        assertEquals(100, PetRules.secondsToTicks(5));
        assertEquals(1200, PetRules.secondsToTicks(60));
        assertEquals(0, PetRules.secondsToTicks(-4));
    }

    @Test
    void petTypeLookupOnlyKnowsTheThreePets() {
        assertEquals(PetType.HYPER, PetType.fromKey("Hyper"));
        assertEquals(PetType.CAGE, PetType.fromKey("cage"));
        assertEquals(PetType.GRIFFIN, PetType.fromKey(" GRIFFIN "));
        assertNull(PetType.fromKey("pegasus"));
        assertNull(PetType.fromKey(null));
    }
}
