package ru.tablebook.app;

import static org.junit.Assert.*;
import java.util.Set;
import org.junit.Test;

public class BarcodeMatchTest {
    @Test public void acceptsOnlySupportedTradeItemNumbers() {
        for (String code : new String[]{"42069942", "036000291452", "4607093920107", "10012345000017"})
            assertTrue(code, BarcodeMatch.valid(code));
        for (String code : new String[]{null, "", "00000000", "4607093920108", "03600029145X", "4206994", "1234567890"})
            assertFalse(code, BarcodeMatch.valid(code));
    }

    @Test public void repeatedFramesMustBeRecentAndUnambiguous() {
        BarcodeMatch m = new BarcodeMatch();
        Set<String> water = Set.of("4607093920107");
        assertNull(m.observe(water, 0));
        assertNull(m.observe(Set.of("42069942", "4607093920107"), 100));
        assertNull(m.observe(water, 200));
        assertNull(m.observe(Set.of("42069942"), 300));
        assertNull(m.observe(water, 400));
        assertNull(m.observe(water, 2500));
        assertNull(m.observe(Set.of(), 2600));
        assertNull(m.observe(water, 2700));
        assertEquals("4607093920107", m.observe(water, 2850));
    }
}
