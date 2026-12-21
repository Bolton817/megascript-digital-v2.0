import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  decryptVaultSecret,
  encryptVaultSecret,
  getVaultEncryptionStatus,
  isVaultEncryptionConfigured,
  maskVaultSecret,
  reencryptVaultSecret,
} from "../server/services/security/vault-encryption";
import {
  detectSecretKey,
  exportVaultProjectSchema,
  guessEntryCategory,
  parseKeyValueLines,
  reorderVaultEntriesSchema,
} from "../lib/validations/vault";
import {
  ExportableVaultProject,
  formatVaultBackupJson,
  formatVaultHandoverCsv,
  formatVaultHandoverMarkdown,
  sanitizeCsvCell,
} from "../lib/vault-export";

const KEY_A = "alpha-vault-encryption-test-key-32-chars-minimum-1111";
const KEY_B = "bravo-vault-encryption-test-key-32-chars-minimum-2222";

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const backup: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    backup[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    fn();
  } finally {
    for (const k of Object.keys(vars)) {
      if (backup[k] === undefined) delete process.env[k];
      else process.env[k] = backup[k];
    }
  }
}

describe("vault-encryption", () => {
  it("encrypts and decrypts with unique random IVs and version prefix", () => {
    withEnv(
      {
        VAULT_ENCRYPTION_KEY: KEY_A,
        VAULT_ENCRYPTION_PREVIOUS_KEY: undefined,
        VAULT_ENCRYPTION_KEY_VERSION: "1",
        ENCRYPTION_MASTER_KEY: undefined,
      },
      () => {
        const plain = "Super$ecret!Pass2026";
        const c1 = encryptVaultSecret(plain);
        const c2 = encryptVaultSecret(plain);

        assert.ok(c1.startsWith("v1:"));
        assert.ok(c2.startsWith("v1:"));
        assert.notEqual(c1, c2);
        assert.ok(!c1.includes(plain));
        assert.equal(decryptVaultSecret(c1), plain);
        assert.equal(decryptVaultSecret(c2), plain);
        assert.equal(maskVaultSecret(), "••••••••••••");
      }
    );
  });

  it("rejects tampered ciphertext and auth tags", () => {
    withEnv(
      {
        VAULT_ENCRYPTION_KEY: KEY_A,
        VAULT_ENCRYPTION_PREVIOUS_KEY: undefined,
        VAULT_ENCRYPTION_KEY_VERSION: "1",
      },
      () => {
        const packed = encryptVaultSecret("integrity-check-value");
        const parts = packed.split(":");

        const tamperedCipher = [...parts];
        tamperedCipher[3] =
          (tamperedCipher[3][0] === "a" ? "b" : "a") + tamperedCipher[3].slice(1);
        assert.throws(() => decryptVaultSecret(tamperedCipher.join(":")));

        const tamperedTag = [...parts];
        tamperedTag[2] =
          (tamperedTag[2][0] === "0" ? "1" : "0") + tamperedTag[2].slice(1);
        assert.throws(() => decryptVaultSecret(tamperedTag.join(":")));
      }
    );
  });

  it("fails closed when keys are missing, too short, or placeholders", () => {
    const invalidValues = [
      undefined,
      "",
      "short-key",
      "your-secret-key-that-is-actually-longer-than-32-chars",
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    ];
    for (const bad of invalidValues) {
      withEnv(
        {
          VAULT_ENCRYPTION_KEY: bad,
          ENCRYPTION_MASTER_KEY: undefined,
          VAULT_ENCRYPTION_PREVIOUS_KEY: undefined,
        },
        () => {
          assert.equal(isVaultEncryptionConfigured(), false);
          assert.throws(() => encryptVaultSecret("should-fail"));
        }
      );
    }
  });

  it("supports zero-downtime key rotation from v1 to v2", () => {
    let v1Cipher = "";
    withEnv(
      {
        VAULT_ENCRYPTION_KEY: KEY_A,
        VAULT_ENCRYPTION_PREVIOUS_KEY: undefined,
        VAULT_ENCRYPTION_KEY_VERSION: "1",
      },
      () => {
        v1Cipher = encryptVaultSecret("rotate-me-safely!");
      }
    );

    let v2Cipher = "";
    withEnv(
      {
        VAULT_ENCRYPTION_KEY: KEY_B,
        VAULT_ENCRYPTION_PREVIOUS_KEY: KEY_A,
        VAULT_ENCRYPTION_KEY_VERSION: "2",
      },
      () => {
        const status = getVaultEncryptionStatus();
        assert.equal(status.configured, true);
        assert.equal(status.activeKeyVersion, 2);
        assert.equal(status.hasPreviousKey, true);

        // Old v1 secret still decrypts via previous key
        assert.equal(decryptVaultSecret(v1Cipher), "rotate-me-safely!");

        const rotated = reencryptVaultSecret(v1Cipher);
        assert.equal(rotated.keyVersion, 2);
        assert.ok(rotated.encryptedValue.startsWith("v2:"));
        v2Cipher = rotated.encryptedValue;
      }
    );

    // After removing previous key: v2 succeeds, v1 fails
    withEnv(
      {
        VAULT_ENCRYPTION_KEY: KEY_B,
        VAULT_ENCRYPTION_PREVIOUS_KEY: undefined,
        VAULT_ENCRYPTION_KEY_VERSION: "2",
      },
      () => {
        assert.equal(decryptVaultSecret(v2Cipher), "rotate-me-safely!");
        assert.throws(() => decryptVaultSecret(v1Cipher));
      }
    );
  });
});

describe("vault validation and parser", () => {
  it("detects secret keys and guesses categories accurately", () => {
    assert.equal(detectSecretKey("Email"), false);
    assert.equal(detectSecretKey("Email Password"), true);
    assert.equal(detectSecretKey("SUPABASE_SERVICE_ROLE_KEY"), true);
    assert.equal(detectSecretKey("Recovery Codes"), true);
    assert.equal(detectSecretKey("Domain Name"), false);

    assert.equal(guessEntryCategory("Cloudflare DNS"), "DNS");
    assert.equal(guessEntryCategory("Domain Registrar"), "DOMAIN");
    assert.equal(guessEntryCategory("Netlify Hosting"), "HOSTING");
    assert.equal(guessEntryCategory("Business Email"), "EMAIL");
    assert.equal(guessEntryCategory("Supabase Project URL"), "DATABASE");
    assert.equal(guessEntryCategory("WordPress Admin"), "CMS_ADMIN");
    assert.equal(guessEntryCategory("M-Pesa Webhook Secret"), "API_KEY");
  });

  it("parses KEY=VALUE and KEY: VALUE lines while preserving URLs and quotes", () => {
    const parsed = parseKeyValueLines(`
      # comment line

      Email: client@example.com
      Supabase URL: https://abcxyz.supabase.co
      SUPABASE_DB_PASSWORD="my=secret:value"
      HOSTING_TOKEN='tok_123'
    `);
    assert.equal(parsed.length, 4);
    assert.deepEqual(parsed[0], {
      key: "Email",
      value: "client@example.com",
      isSecret: false,
      category: "EMAIL",
    });
    assert.deepEqual(parsed[1], {
      key: "Supabase URL",
      value: "https://abcxyz.supabase.co",
      isSecret: false,
      category: "DATABASE",
    });
    assert.equal(parsed[2].key, "SUPABASE_DB_PASSWORD");
    assert.equal(parsed[2].value, "my=secret:value");
    assert.equal(parsed[2].isSecret, true);
    assert.equal(parsed[3].key, "HOSTING_TOKEN");
    assert.equal(parsed[3].value, "tok_123");
    assert.equal(parsed[3].isSecret, true);
  });

  it("validates reorder and export schemas", () => {
    assert.equal(reorderVaultEntriesSchema.safeParse(["a", "b"]).success, true);
    assert.equal(reorderVaultEntriesSchema.safeParse([]).success, false);
    assert.equal(
      exportVaultProjectSchema.safeParse({ format: "markdown", includeSecrets: false })
        .success,
      true
    );
    assert.equal(
      exportVaultProjectSchema.safeParse({ format: "xml", includeSecrets: false }).success,
      false
    );
  });
});

describe("vault export formatting", () => {
  const sampleProject: ExportableVaultProject = {
    name: "Acme Website",
    slug: "acme-website",
    clientName: "Jane Doe",
    clientEmail: "jane@acme.co.ke",
    primaryDomain: "acme.co.ke",
    status: "ACTIVE",
    notes: "Client holds 2FA phone.",
    updatedAt: "2026-12-20T00:00:00.000Z",
    entries: [
      {
        key: "Hosting Email",
        category: "HOSTING",
        isSecret: false,
        value: "ops@acme.co.ke",
        hasValue: true,
        hint: "Main login",
        expiresAt: "2027-06-01T00:00:00.000Z",
      },
      {
        key: "Hosting Password",
        category: "HOSTING",
        isSecret: true,
        value: "=CMD|' /C calc'!A0",
        hasValue: true,
        hint: null,
        expiresAt: null,
      },
      {
        key: "Backup Token",
        category: "API_KEY",
        isSecret: true,
        value: null,
        hasValue: false,
        hint: null,
        expiresAt: null,
      },
    ],
  };

  it("redacts secrets in Markdown by default and includes them when requested", () => {
    const redacted = formatVaultHandoverMarkdown(sampleProject, {
      includeSecrets: false,
    });
    assert.ok(redacted.includes("Redacted Client Handover Sheet"));
    assert.ok(redacted.includes("[REDACTED — shared separately]"));
    assert.ok(!redacted.includes("=CMD"));
    assert.ok(redacted.includes("(Not set)"));

    const full = formatVaultHandoverMarkdown(sampleProject, {
      includeSecrets: true,
    });
    assert.ok(full.includes("SENSITIVE ADMIN BACKUP"));
    assert.ok(full.includes("=CMD"));
  });

  it("sanitizes CSV formula injection and quotes RFC-4180 cells", () => {
    assert.equal(sanitizeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
    assert.equal(sanitizeCsvCell("+123"), "'+123");
    assert.equal(sanitizeCsvCell("-10"), "'-10");
    assert.equal(sanitizeCsvCell("@cmd"), "'@cmd");
    assert.equal(sanitizeCsvCell('a,"b"'), '"a,""b"""');

    const csvRedacted = formatVaultHandoverCsv(sampleProject, {
      includeSecrets: false,
    });
    assert.ok(csvRedacted.includes("[REDACTED — shared separately]"));
    assert.ok(!csvRedacted.includes("=CMD"));

    const csvFull = formatVaultHandoverCsv(sampleProject, {
      includeSecrets: true,
    });
    assert.ok(csvFull.includes("'=CMD"));
  });

  it("formats JSON backup accurately for redacted and sensitive modes", () => {
    const redactedObj = JSON.parse(
      formatVaultBackupJson(sampleProject, { includeSecrets: false })
    );
    assert.equal(redactedObj.redacted, true);
    assert.equal(redactedObj.entries[0].value, "ops@acme.co.ke");
    assert.equal(redactedObj.entries[1].value, "[REDACTED — shared separately]");
    assert.equal(redactedObj.entries[2].value, null);

    const fullObj = JSON.parse(
      formatVaultBackupJson(sampleProject, { includeSecrets: true })
    );
    assert.equal(fullObj.redacted, false);
    assert.equal(fullObj.entries[1].value, "=CMD|' /C calc'!A0");
  });
});
