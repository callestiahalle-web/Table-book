package ru.tablebook.app;

import java.util.Set;

/** Accept a single valid trade item number on two successive frames. */
final class BarcodeMatch {
    private String previous;
    private long timestamp;

    static boolean valid(String code) {
        if (code == null) return false;
        int n = code.length();
        if (n != 8 && n != 12 && n != 13 && n != 14) return false;
        int sum = 0;
        boolean varied = false;
        for (int i = 0; i < n; i++) {
            char c = code.charAt(n - 1 - i);
            if (c < '0' || c > '9') return false;
            if (c != code.charAt(0)) varied = true;
            sum += (c - '0') * (i % 2 == 0 ? 1 : 3);
        }
        return varied && sum % 10 == 0;
    }

    String observe(Set<String> codes, long now) {
        String code = codes.size() == 1 ? codes.iterator().next() : null;
        if (!valid(code)) code = null;
        boolean match = code != null && code.equals(previous) && now - timestamp < 1500;
        previous = code;
        timestamp = now;
        return match ? code : null;
    }
}
