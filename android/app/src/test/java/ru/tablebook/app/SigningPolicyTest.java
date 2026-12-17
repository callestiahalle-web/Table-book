package ru.tablebook.app;

import static org.junit.Assert.*;
import static ru.tablebook.app.SigningPolicy.*;
import org.junit.Test;

public class SigningPolicyTest {
    private static final String[] CHAIN = {ORIGINAL, RELEASE};
    private static final String[] OLD = {ORIGINAL};
    private static final String OTHER = "7f4a";

    @Test public void originalOnPre33() {
        for (int api : new int[]{24, 27, 28, 31, 32}) {
            assertTrue(accepts(api, ORIGINAL, ORIGINAL, OLD));
            assertFalse(accepts(api, ORIGINAL, RELEASE, CHAIN));
            assertFalse(accepts(api, ORIGINAL, OTHER, OLD));
            assertFalse(accepts(api, OTHER, OTHER, new String[]{OTHER}));
        }
    }

    @Test public void bridgeAndSubsequentReleases() {
        for (int api : new int[]{33, 34, 35, 36}) {
            assertTrue(accepts(api, ORIGINAL, RELEASE, CHAIN));
            assertTrue(accepts(api, RELEASE, RELEASE, CHAIN));
            assertFalse(accepts(api, ORIGINAL, ORIGINAL, OLD));
            assertFalse(accepts(api, RELEASE, ORIGINAL, OLD));
        }
    }

    @Test public void requireBothOrderedCertificates() {
        assertFalse(accepts(33, OTHER, RELEASE, CHAIN));
        assertFalse(accepts(33, ORIGINAL, OTHER, new String[]{ORIGINAL, OTHER}));
        assertFalse(accepts(33, ORIGINAL, RELEASE, new String[]{RELEASE}));
        assertFalse(accepts(33, ORIGINAL, RELEASE, new String[]{OTHER, RELEASE}));
        assertFalse(accepts(33, ORIGINAL, RELEASE, new String[]{RELEASE, ORIGINAL}));
        assertFalse(accepts(33, ORIGINAL, RELEASE, new String[]{ORIGINAL, OTHER, RELEASE}));
        assertFalse(accepts(33, ORIGINAL, RELEASE, null));
    }
}
