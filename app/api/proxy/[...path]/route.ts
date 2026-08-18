import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_RIFTSCRIBE_BASE_URL,
  PROXY_USER_AGENT,
} from "@/lib/constants";

const UPSTREAM = process.env.RIFTSCRIBE_BASE_URL ?? DEFAULT_RIFTSCRIBE_BASE_URL;
const ALLOW = [/^cards$/, /^cards\/filters$/, /^cards\/[A-Za-z0-9*_-]+$/];

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path } = await ctx.params;
  const joined = path.join("/");
  if (!ALLOW.some((re) => re.test(joined))) {
    return NextResponse.json({ error: "path not allowed" }, { status: 400 });
  }
  const url = new URL(`/api/${joined}`, UPSTREAM);
  req.nextUrl.searchParams.forEach((v, k) => url.searchParams.set(k, v));

  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": PROXY_USER_AGENT },
    cache: "no-store",
    credentials: "omit",
  });
  const body = await res.arrayBuffer();
  const out = new NextResponse(body, { status: res.status });
  const total = res.headers.get("x-total-count");
  if (total) out.headers.set("x-total-count", total);
  out.headers.set(
    "content-type",
    res.headers.get("content-type") ?? "application/json",
  );
  out.headers.set("cache-control", "public, max-age=60");
  return out;
}
