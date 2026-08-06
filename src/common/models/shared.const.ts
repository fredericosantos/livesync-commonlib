// Setting keys
export const SETTING_KEY_P2P_DEVICE_NAME = "p2p_device_name";

// Configuration URI
// Distinct from upstream's "setuplivesync": both plugins can be installed at
// once, and two handlers registered for the same action would race for it.
export const configURIBase = "obsidian://setuplivesync-fsx?settings=";
export const configURIBaseQR = "obsidian://setuplivesync-fsx?settingsQR=";

// Database
//
// This fork installs alongside upstream Self-hosted LiveSync rather than
// replacing it, so every shared namespace has to differ. Two plugins opening
// the same IndexedDB in the same Obsidian process would write the same local
// database with different code, which is how vaults get corrupted.
export const SuffixDatabaseName = "-livesync-fsx-v2";
export const ExtraSuffixIndexedDB = "-indexeddb";
