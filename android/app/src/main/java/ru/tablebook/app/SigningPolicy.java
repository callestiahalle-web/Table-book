package ru.tablebook.app;

/** SHA-256 of DER certificates. Only trust signing information parsed by Android. */
final class SigningPolicy {
    static final String ORIGINAL = "e42703129a4cf159f5c7c87820d10106c357c4538acf01f4e189ae0636cf26df";
    static final String RELEASE = "8feb0b14ab08cc9333594a2ba6330c6b51816687550a1171138be9a9401d7016";
    static final int ROTATION_SDK = 33;

    private SigningPolicy() {}

    // The bridge is signed by ORIGINAL. On Android 13+ its successor MUST carry
    // the exact original -> release lineage. Never accept a rollback or a sibling.
    // Older Android versions see the original signer of the same v3.1 APK.
    static boolean accepts(int sdk, String installed, String candidate, String[] history) {
        if (sdk < ROTATION_SDK) {
            return ORIGINAL.equals(installed) && ORIGINAL.equals(candidate)
                    && history != null && history.length == 1 && ORIGINAL.equals(history[0]);
        }
        return (ORIGINAL.equals(installed) || RELEASE.equals(installed))
                && RELEASE.equals(candidate) && history != null && history.length == 2
                && ORIGINAL.equals(history[0]) && RELEASE.equals(history[1]);
    }
}
