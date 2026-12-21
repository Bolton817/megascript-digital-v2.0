import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import {
  getVaultEncryptionStatus,
  reencryptVaultSecret,
} from "../server/services/security/vault-encryption";

// Load .env and .env.local without overriding variables already supplied in the environment
function loadEnvFiles() {
  const cwd = process.cwd();
  for (const fileName of [".env", ".env.local"]) {
    const filePath = path.join(cwd, fileName);
    if (!fs.existsSync(filePath)) continue;
    for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const key = match[1];
      let val = match[2].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
}

async function main() {
  loadEnvFiles();
  const dryRun = process.argv.includes("--dry-run");

  const status = getVaultEncryptionStatus();
  if (!status.configured) {
    console.error(
      "ERROR: Active vault encryption key is missing or invalid. " +
        "Set VAULT_ENCRYPTION_KEY (or ENCRYPTION_MASTER_KEY) to a random 32+ character secret."
    );
    process.exit(1);
  }

  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("ERROR: DIRECT_URL or DATABASE_URL must be set.");
    process.exit(1);
  }

  const prisma = new PrismaClient({
    datasources: { db: { url: dbUrl } },
  });

  try {
    const entries = await prisma.clientVaultEntry.findMany({
      where: {
        isSecret: true,
        encryptedValue: { not: null },
      },
      select: {
        id: true,
        encryptedValue: true,
        keyVersion: true,
      },
    });

    console.log(
      `Vault encryption status: activeKeyVersion=v${status.activeKeyVersion}, hasPreviousKey=${status.hasPreviousKey}, encryptedEntries=${entries.length}`
    );

    if (entries.length === 0) {
      console.log("No encrypted vault entries found. Nothing to rotate.");
      return;
    }

    // Decrypt and re-encrypt every entry in memory first so a single failure aborts cleanly
    const prepared: Array<{ id: string; encryptedValue: string; keyVersion: number }> = [];
    for (const entry of entries) {
      if (!entry.encryptedValue) continue;
      const rotated = reencryptVaultSecret(entry.encryptedValue);
      prepared.push({
        id: entry.id,
        encryptedValue: rotated.encryptedValue,
        keyVersion: rotated.keyVersion,
      });
    }

    if (dryRun) {
      console.log(
        `[DRY RUN] Verified decryption and prepared re-encryption for ${prepared.length} entries to v${status.activeKeyVersion}. No database changes were made.`
      );
      return;
    }

    await prisma.$transaction(async (tx) => {
      for (const item of prepared) {
        await tx.clientVaultEntry.update({
          where: { id: item.id },
          data: {
            encryptedValue: item.encryptedValue,
            keyVersion: item.keyVersion,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: null,
          action: "VAULT_KEYS_ROTATED",
          targetType: "CLIENT_VAULT_SYSTEM",
          targetId: null,
          metadata: {
            source: "cli",
            rotatedCount: prepared.length,
            activeKeyVersion: status.activeKeyVersion,
          },
        },
      });
    });

    console.log(
      `Successfully re-encrypted ${prepared.length} vault entries to v${status.activeKeyVersion}.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Key rotation failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
