import assert from "node:assert/strict";
import { once } from "node:events";
import { Readable } from "node:stream";
import { after, test } from "node:test";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import express from "express";
import { createObjectStore, isUploadName, serveUpload, type ObjectClient } from "../src/storage.ts";

class FakeR2 implements ObjectClient {
  objects = new Map<string, { body: Buffer; type: string }>();
  async send(command: GetObjectCommand | PutObjectCommand) {
    if (command instanceof PutObjectCommand) {
      this.objects.set(command.input.Key!, { body: command.input.Body as Buffer, type: command.input.ContentType! });
      return {};
    }
    const found = this.objects.get(command.input.Key!);
    if (!found) throw Object.assign(new Error("missing"), { name: "NoSuchKey" });
    return { Body: Readable.from([found.body]) };
  }
}

test("upload names are limited to detection images", () => {
  assert.equal(isUploadName("detection-12.jpg"), true);
  assert.equal(isUploadName("detection-12.png"), true);
  assert.equal(isUploadName("../secret.env"), false);
  assert.equal(isUploadName("detection-1.jpg/../../x"), false);
  assert.equal(isUploadName("detection-1.svg"), false);
});

test("the object store saves with a content type and reads the same bytes back", async () => {
  const client = new FakeR2();
  const store = createObjectStore(client, "photos");
  await store.save("detection-1.jpg", Buffer.from("jpeg-bytes"));
  assert.equal(client.objects.get("detection-1.jpg")?.type, "image/jpeg");
  const stream = await store.open("detection-1.jpg");
  assert.ok(stream);
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  assert.equal(Buffer.concat(chunks).toString(), "jpeg-bytes");
  assert.equal(await store.open("detection-2.jpg"), null);
});

const client = new FakeR2();
const store = createObjectStore(client, "photos");
await store.save("detection-5.png", Buffer.from("png-bytes"));
const app = express();
app.get("/api/uploads/:file", serveUpload(store));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
if (!address || typeof address === "string") throw new Error("Expected a TCP address");
const base = `http://127.0.0.1:${address.port}/api/uploads`;
after(() => server.close());

test("photos are served with their type, long caching, and nosniff", async () => {
  const response = await fetch(`${base}/detection-5.png`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.match(response.headers.get("cache-control") ?? "", /immutable/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(await response.text(), "png-bytes");
});

test("missing or unsafe photo names are 404s", async () => {
  assert.equal((await fetch(`${base}/detection-6.png`)).status, 404);
  assert.equal((await fetch(`${base}/notes.txt`)).status, 404);
});
