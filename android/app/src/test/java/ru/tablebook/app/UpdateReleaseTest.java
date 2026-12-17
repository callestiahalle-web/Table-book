package ru.tablebook.app;

import static org.junit.Assert.*;
import java.io.*;
import org.junit.Test;

public class UpdateReleaseTest {
    private static final String HASH = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    private static final String ID = "ru.tablebook.app";

    @Test public void metadataAndRedirects() throws Exception {
        UpdateRelease r = new UpdateRelease(26, "1.0.25", HASH, 3);
        assertEquals("https://github.com/callestiahalle-web/Table-book/releases/download/android-v1.0.25/Table-book-1.0.25.apk", r.url());
        assertThrows(IOException.class, () -> new UpdateRelease(1, "../abc", HASH, 3));
        assertThrows(IOException.class, () -> new UpdateRelease(1, "1.2.3", HASH, Long.MAX_VALUE));
        assertThrows(IOException.class, () -> new UpdateRelease(1, "1.2.3", "bad", 3));
        assertThrows(IOException.class, () -> UpdateRelease.fetch("https://github.com.invalid/abc", new ByteArrayOutputStream(), 10));
        assertThrows(IOException.class, () -> UpdateRelease.fetch("http://github.com/abc", new ByteArrayOutputStream(), 10));
    }

    @Test public void rejectsWrongApk() throws Exception {
        UpdateRelease r = new UpdateRelease(26, "1.0.25", HASH, 3);
        assertTrue(r.matches(10,26,"1.0.25",ID,ID,true));
        assertFalse(r.matches(26,26,"1.0.25",ID,ID,true));
        assertFalse(r.matches(27,26,"1.0.25",ID,ID,true));
        assertFalse(r.matches(10,25,"1.0.25",ID,ID,true));
        assertFalse(r.matches(10,26,"1.0.24",ID,ID,true));
        assertFalse(r.matches(10,26,"1.0.25",ID,ID,false));
        assertFalse(r.matches(10,26,"1.0.25","other",ID,true));
    }

    @Test public void revalidateAfterDownloadOrSettings() throws Exception {
        UpdateRelease r = new UpdateRelease(54, "1.0.53", HASH, 3);
        assertTrue(r.stillCurrent(new UpdateRelease(54, "1.0.53", HASH, 3)));
        assertFalse(r.stillCurrent(null));
        assertFalse(r.stillCurrent(new UpdateRelease(55, "1.0.53", HASH, 3)));
        assertFalse(r.stillCurrent(new UpdateRelease(54, "1.0.54", HASH, 3)));
        assertFalse(r.stillCurrent(new UpdateRelease(54, "1.0.53", HASH, 4)));
        assertFalse(r.stillCurrent(new UpdateRelease(54, "1.0.53", "1" + HASH.substring(1), 3)));
    }

    @Test public void checksBytesAndHash() throws Exception {
        UpdateRelease r = new UpdateRelease(26, "1.0.25", HASH, 3);
        File file = File.createTempFile("update", ".apk");
        try {
            assertFalse(r.intact(file));
            for (String text : new String[]{"abc", "abx", "ab"}) {
                try (OutputStream out = new FileOutputStream(file)) {
                    UpdateRelease.copy(new ByteArrayInputStream(text.getBytes("UTF-8")), out, 3);
                }
                assertEquals(text.equals("abc"), r.intact(file));
            }
            assertThrows(IOException.class, () -> UpdateRelease.copy(new ByteArrayInputStream(new byte[4]), new ByteArrayOutputStream(), 3));
        } finally { file.delete(); }
    }
}
