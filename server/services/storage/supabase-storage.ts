/**
 * Server-only Supabase Storage REST helper for private enquiry attachments.
 * Uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY strictly on the server.
 */

export interface SupabaseStorageConfig {
  url: string;
  serviceRoleKey: string;
  bucket: string;
}

export class StorageConfigurationError extends Error {
  constructor(message = "Supabase Storage is not configured") {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

export class StorageTransferError extends Error {
  constructor(
    message: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = "StorageTransferError";
  }
}

export function getSupabaseStorageConfig(): SupabaseStorageConfig | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_ENQUIRY_BUCKET?.trim() || "enquiry-attachments";

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey, bucket };
}

export function sanitizeStoragePath(storagePath: string): string {
  const normalized = storagePath.replace(/\\/g, "/").trim();
  if (!normalized || normalized.startsWith("/") || normalized.includes("..")) {
    throw new Error("Invalid storage path");
  }

  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0 || segments.some((seg) => seg === "." || seg === "..")) {
    throw new Error("Invalid storage path segments");
  }

  return segments.join("/");
}

function encodeStorageObjectPath(cleanPath: string): string {
  return cleanPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export async function uploadEnquiryAttachment(params: {
  storagePath: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<{ storagePath: string; bucket: string }> {
  const config = getSupabaseStorageConfig();
  if (!config) {
    throw new StorageConfigurationError();
  }

  const cleanPath = sanitizeStoragePath(params.storagePath);
  const encodedPath = encodeStorageObjectPath(cleanPath);
  const endpoint = `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodedPath}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.serviceRoleKey}`,
      apikey: config.serviceRoleKey,
      "Content-Type": params.mimeType || "application/octet-stream",
      "x-upsert": "false",
    },
    body: new Uint8Array(params.buffer),
  });

  if (!response.ok) {
    console.error(
      `[Supabase Storage] Upload failed with status ${response.status} for path "${cleanPath}"`
    );
    throw new StorageTransferError(
      `Storage upload failed with HTTP ${response.status}`,
      response.status
    );
  }

  return {
    storagePath: cleanPath,
    bucket: config.bucket,
  };
}

export async function downloadEnquiryAttachment(
  storagePath: string
): Promise<
  | { found: false }
  | { found: true; buffer: Buffer; contentType: string }
> {
  const config = getSupabaseStorageConfig();
  if (!config) {
    throw new StorageConfigurationError();
  }

  const cleanPath = sanitizeStoragePath(storagePath);
  const encodedPath = encodeStorageObjectPath(cleanPath);
  const endpoint = `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodedPath}`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${config.serviceRoleKey}`,
      apikey: config.serviceRoleKey,
    },
    cache: "no-store",
  });

  if (response.status === 404 || response.status === 400) {
    return { found: false };
  }

  if (!response.ok) {
    console.error(
      `[Supabase Storage] Download failed with status ${response.status} for path "${cleanPath}"`
    );
    throw new StorageTransferError(
      `Storage download failed with HTTP ${response.status}`,
      response.status
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    found: true,
    buffer: Buffer.from(arrayBuffer),
    contentType: response.headers.get("content-type") || "application/octet-stream",
  };
}
