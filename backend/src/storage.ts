import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { RequestHandler } from "express";

export const UPLOAD_DIR = path.join(import.meta.dirname, "..", "uploads");

const CONTENT_TYPES = { jpg: "image/jpeg", png: "image/png" } as const;
const UPLOAD_NAME = /^detection-\d+\.(jpg|png)$/;

export const isUploadName = (file: string) => UPLOAD_NAME.test(file);
const contentTypeOf = (file: string) => CONTENT_TYPES[file.slice(file.lastIndexOf(".") + 1) as keyof typeof CONTENT_TYPES];

export type UploadStore = {
  save: (file: string, image: Buffer) => Promise<void>;
  open: (file: string) => Promise<Readable | null>;
};

export type ObjectClient = { send: (command: GetObjectCommand | PutObjectCommand) => Promise<{ Body?: unknown }> };

export function createDiskStore(directory: string): UploadStore {
  return {
    async save(file, image) {
      await mkdir(directory, { recursive: true });
      const temporaryPath = path.join(directory, `${file}.${randomUUID()}.tmp`);
      try {
        await writeFile(temporaryPath, image);
        await rename(temporaryPath, path.join(directory, file));
      } finally {
        await rm(temporaryPath, { force: true });
      }
    },
    async open(file) {
      const fullPath = path.join(directory, file);
      try {
        await stat(fullPath);
      } catch {
        return null;
      }
      return createReadStream(fullPath);
    },
  };
}

// Free container hosts wipe local disk on every redeploy, so production keeps photos in an S3-compatible bucket.
export function createObjectStore(client: ObjectClient, bucket: string): UploadStore {
  return {
    async save(file, image) {
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: file, Body: image, ContentType: contentTypeOf(file) }));
    },
    async open(file) {
      try {
        const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: file }));
        return (Body as Readable | undefined) ?? null;
      } catch (error) {
        if (error instanceof Error && (error.name === "NoSuchKey" || error.name === "NotFound")) return null;
        throw error;
      }
    },
  };
}

function storeFromEnvironment(): UploadStore {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return createDiskStore(UPLOAD_DIR);
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  return createObjectStore(client, R2_BUCKET);
}

export const uploadFiles: UploadStore = storeFromEnvironment();

// Photo names are ids the server generated, so each URL always points at the same bytes and can be cached for good.
export const serveUpload = (store: UploadStore): RequestHandler<{ file: string }> => async (req, res, next) => {
  const { file } = req.params;
  if (!isUploadName(file)) {
    res.status(404).json({ message: "Not found" });
    return;
  }
  try {
    const stream = await store.open(file);
    if (!stream) {
      res.status(404).json({ message: "Not found" });
      return;
    }
    res.set({
      "Content-Type": contentTypeOf(file),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    stream.on("error", next);
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
};
