import { db } from "@/lib/db";

/** A new upload gets a new id, so a given address never changes and can be cached for good. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { rows } = await (await db()).execute({ sql: "SELECT data FROM photos WHERE id = ?", args: [id] });
  if (!rows.length) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(rows[0].data as ArrayBuffer, {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
