"use client";

import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1600;

/** Shrink a photo to a ≤1600px JPEG in the browser. Returns null if the browser can't decode it. */
async function compress(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.8));
  } catch {
    return null; // e.g. HEIC on browsers that can't decode it
  }
}

function randomName() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Upload a receipt photo into the group's folder. Returns the storage path. */
export async function uploadReceipt(groupId: string, file: File): Promise<string> {
  if (!navigator.onLine) throw new Error("You're offline. Add the receipt from Edit once you're back online.");
  if (!file.type.startsWith("image/")) throw new Error("Pick a photo of the receipt.");

  const small = await compress(file);
  const body: Blob = small ?? file;
  const ext = small ? "jpg" : (file.type.split("/")[1] ?? "jpg").replace("jpeg", "jpg");
  if (!["jpg", "png", "webp", "heic"].includes(ext)) throw new Error("Use a JPG, PNG, WebP or HEIC photo.");
  if (body.size > MAX_BYTES) throw new Error("That photo is too big (max 5 MB).");

  const path = `${groupId}/${randomName()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage
    .from("receipts")
    .upload(path, body, { contentType: small ? "image/jpeg" : file.type, upsert: false });
  if (error) throw new Error("Upload failed. Try again.");
  return path;
}

/** Short-lived URL to show a receipt (bucket is private). */
export async function receiptUrl(path: string): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase.storage.from("receipts").createSignedUrl(path, 60 * 10);
  return data?.signedUrl ?? null;
}
