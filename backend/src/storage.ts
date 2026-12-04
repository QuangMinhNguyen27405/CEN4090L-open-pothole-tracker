import { randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const UPLOAD_DIR = path.join(import.meta.dirname, "..", "uploads");

await mkdir(UPLOAD_DIR, { recursive: true });

export const uploadFiles = {
  async save(file: string, image: Buffer) {
    const temporaryPath = path.join(UPLOAD_DIR, `${file}.${randomUUID()}.tmp`);
    try {
      await writeFile(temporaryPath, image);
      await rename(temporaryPath, path.join(UPLOAD_DIR, file));
    } finally {
      await rm(temporaryPath, { force: true });
    }
  },
};
