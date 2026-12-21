import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12; // 96 bits recommended for GCM
const AUTH_TAG_LENGTH_BYTES = 16; // 128 bits
const HKDF_SALT = "megascript-client-vault-v1";
const HKDF_INFO = "aes-256-gcm";
const VERSION_PREFIX_REGEX = /^v([1-9]\d*)$/;

const REJECTED_PLACEHOLDERS = new Set([
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
]);

function validateRawKeyCandidate(raw?: string | null): string | null {
  const candidate = (raw ?? "").trim();
  if (!candidate) return null;
  if (candidate.length < 32) return null;
  if (candidate.toLowerCase().startsWith("your-")) return null;
  if (REJECTED_PLACEHOLDERS.has(candidate.toLowerCase())) return null;
  return candidate;
}

/**
 * Resolves the active raw vault key source from environment variables without falling back
 * to any hardcoded default. Returns null if missing, too short, or a placeholder.
 */
function resolveRawVaultKeySource(): string | null {
  return validateRawKeyCandidate(
    process.env.VAULT_ENCRYPTION_KEY?.trim() ||
      process.env.ENCRYPTION_MASTER_KEY?.trim()
  );
}

/**
 * Resolves the optional previous raw vault key source used during key rotation.
 */
function resolvePreviousRawVaultKeySource(): string | null {
  return validateRawKeyCandidate(process.env.VAULT_ENCRYPTION_PREVIOUS_KEY);
}

/**
 * Parses the active vault key version from VAULT_ENCRYPTION_KEY_VERSION (positive integer, default 1).
 */
export function getActiveVaultKeyVersion(): number {
  const raw = process.env.VAULT_ENCRYPTION_KEY_VERSION?.trim();
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || String(parsed) !== raw) {
    return 1;
  }
  return parsed;
}

/**
 * Derives a dedicated 32-byte AES-256 key via HKDF-SHA256 from a validated raw key string.
 */
function deriveVaultKey(rawSource: string): Buffer {
  return Buffer.from(
    crypto.hkdfSync(
      "sha256",
      Buffer.from(rawSource, "utf8"),
      Buffer.from(HKDF_SALT, "utf8"),
      Buffer.from(HKDF_INFO, "utf8"),
      32
    )
  );
}

/**
 * Returns the derived active key, failing closed with an explicit error if unconfigured.
 */
function getDerivedVaultKey(): Buffer {
  const source = resolveRawVaultKeySource();
  if (!source) {
    throw new Error(
      "Vault encryption key is not configured or uses an invalid placeholder. " +
        "Set VAULT_ENCRYPTION_KEY (or ENCRYPTION_MASTER_KEY) to a random 32+ character secret."
    );
  }
  return deriveVaultKey(source);
}

/**
 * Checks whether a valid non-placeholder active encryption key is configured for the vault.
 */
export function isVaultEncryptionConfigured(): boolean {
  return resolveRawVaultKeySource() !== null;
}

/**
 * Checks whether a valid non-placeholder previous encryption key is configured for rotation.
 */
export function hasPreviousVaultKeyConfigured(): boolean {
  return resolvePreviousRawVaultKeySource() !== null;
}

/**
 * Returns non-sensitive status metadata about the current vault encryption configuration.
 */
export function getVaultEncryptionStatus(): {
  configured: boolean;
  activeKeyVersion: number;
  hasPreviousKey: boolean;
} {
  return {
    configured: isVaultEncryptionConfigured(),
    activeKeyVersion: getActiveVaultKeyVersion(),
    hasPreviousKey: hasPreviousVaultKeyConfigured(),
  };
}

/**
 * Encrypts a plaintext credential using AES-256-GCM authenticated encryption with the active key.
 * Returns a versioned packed string: "v<version>:<ivHex>:<authTagHex>:<ciphertextHex>".
 */
export function encryptVaultSecret(plaintext: string): string {
  if (typeof plaintext !== "string" || plaintext.length === 0) {
    throw new Error("Cannot encrypt empty vault secret.");
  }

  const key = getDerivedVaultKey();
  const version = getActiveVaultKeyVersion();
  const iv = crypto.randomBytes(IV_LENGTH_BYTES);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  let ciphertextHex = cipher.update(plaintext, "utf8", "hex");
  ciphertextHex += cipher.final("hex");
  const authTagHex = cipher.getAuthTag().toString("hex");

  return `v${version}:${iv.toString("hex")}:${authTagHex}:${ciphertextHex}`;
}

function decryptWithKey(
  key: Buffer,
  iv: Buffer,
  authTag: Buffer,
  ciphertextHex: string
): string {
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(ciphertextHex, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

/**
 * Decrypts a versioned AES-256-GCM packed vault secret ("v<N>:<ivHex>:<authTagHex>:<ciphertextHex>").
 * Attempts the active key first; if decryption fails and VAULT_ENCRYPTION_PREVIOUS_KEY is valid,
 * attempts the previous key for seamless zero-downtime key rotation.
 */
export function decryptVaultSecret(packed: string): string {
  if (!packed || typeof packed !== "string") {
    throw new Error("Invalid encrypted vault payload.");
  }

  const parts = packed.split(":");
  if (parts.length !== 4) {
    throw new Error("Malformed encrypted vault payload.");
  }

  const [version, ivHex, authTagHex, ciphertextHex] = parts;
  if (!version || !VERSION_PREFIX_REGEX.test(version)) {
    throw new Error(`Unsupported vault encryption version: ${version}`);
  }

  const hexPattern = /^[0-9a-f]+$/i;
  if (
    !ivHex ||
    !authTagHex ||
    !ciphertextHex ||
    !hexPattern.test(ivHex) ||
    !hexPattern.test(authTagHex) ||
    !hexPattern.test(ciphertextHex)
  ) {
    throw new Error("Malformed hex segments in encrypted vault payload.");
  }

  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");

  if (iv.length !== IV_LENGTH_BYTES || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error("Invalid IV or auth tag length in encrypted vault payload.");
  }

  const activeKey = getDerivedVaultKey();
  try {
    return decryptWithKey(activeKey, iv, authTag, ciphertextHex);
  } catch (activeErr) {
    const previousSource = resolvePreviousRawVaultKeySource();
    if (!previousSource) {
      throw activeErr;
    }
    const previousKey = deriveVaultKey(previousSource);
    return decryptWithKey(previousKey, iv, authTag, ciphertextHex);
  }
}

/**
 * Decrypts a secret (using active or previous key) and re-encrypts it under the active key
 * and active key version.
 */
export function reencryptVaultSecret(packed: string): {
  encryptedValue: string;
  keyVersion: number;
} {
  const plaintext = decryptVaultSecret(packed);
  return {
    encryptedValue: encryptVaultSecret(plaintext),
    keyVersion: getActiveVaultKeyVersion(),
  };
}

/**
 * Returns a fixed masked representation for encrypted secrets (never leaks trailing characters).
 */
export function maskVaultSecret(): string {
  return "••••••••••••";
}
