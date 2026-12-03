"use client";
import { useRef, useState, useTransition } from "react";
import { removePhoto, savePhoto, type FormState } from "@/app/admin/actions";
import { Avatar } from "./Avatar";

const SIZE = 192;

/** Square crop, shrunk in the browser. Redrawing also drops metadata such as where it was taken. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.imageSmoothingQuality = "high";
    // Faces tend to sit above the middle of a portrait photo.
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 3, side, side, 0, 0, SIZE, SIZE);
    return await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("empty"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoPicker({ id, name, photo }: { id: string; name: string; photo: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();

  const pick = (file?: File) => file && start(async () => {
    setState(null);
    let blob: Blob;
    try {
      blob = await shrink(file);
    } catch {
      return setState({ error: "That file couldn't be opened as a picture. Try a JPG or PNG." });
    }
    const f = new FormData();
    f.set("id", id);
    f.set("photo", blob, "photo.jpg");
    try {
      setState(await savePhoto(f));
    } catch {
      setState({ error: "The photo didn't upload. Try again." });
    }
  });

  return (
    <div className="photo" aria-busy={pending}>
      <Avatar name={name} photo={photo} />
      <div className="photobtns">
      <input ref={input} type="file" accept="image/*" hidden
        onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <button type="button" className="txt" disabled={pending} aria-label={`${photo ? "Change" : "Add"} photo for ${name}`}
        onClick={() => input.current?.click()}>{pending ? "Saving" : photo ? "Change photo" : "Add photo"}</button>
      {photo && !pending && (
        <button type="button" className="txt del" aria-label={`Remove photo of ${name}`}
          onClick={() => confirm(`Remove ${name}'s photo?`) && start(async () => {
            const f = new FormData();
            f.set("id", id);
            try { await removePhoto(f); setState(null); } catch { setState({ error: "The photo wasn't removed. Try again." }); }
          })}>Remove photo</button>
      )}
      </div>
      {state?.error && <p className="msg err" role="alert">{state.error}</p>}
    </div>
  );
}
