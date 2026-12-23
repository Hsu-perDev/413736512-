import { desk, owner, update, Problem } from "@/lib/dbOffice";
export const dynamic = "force-dynamic";
function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
function failure(e: unknown) {
  return e instanceof Problem
    ? json({ error: e.message }, e.http)
    : json({ error: "無法同步辦公室，請稍後再試。" }, 500);
}
export async function GET(req: Request) {
  try {
    return json(await desk(owner(req)));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("x-loft-action") !== "1" ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new Problem("請從自己的辦公室執行操作。", 403);
    const user = owner(req),
      body = await req.text();
    if (body.length > 100000) throw new Problem("內容超出長度限制。", 413);
    return json(await update(user, JSON.parse(body)));
  } catch (e) {
    return failure(e);
  }
}
