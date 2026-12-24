import { NextResponse, type NextRequest } from "next/server";
import { getFeedPage } from "@/features/search/data";
import { getHumanOnlyMode } from "@/features/verification/preference";
import { decodeFeedCursor, feedRequestSchema } from "@/lib/validation/search";

export async function GET(request: NextRequest) {
  const parsed = feedRequestSchema.safeParse({
    cursor: request.nextUrl.searchParams.get("cursor") ?? undefined,
    limit: request.nextUrl.searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid feed query parameters." },
      { status: 400 }
    );
  }

  const rawCursor = parsed.data.cursor;
  const cursor = rawCursor ? decodeFeedCursor(rawCursor) : null;
  if (rawCursor && !cursor) {
    return NextResponse.json(
      { error: "Invalid pagination cursor." },
      { status: 400 }
    );
  }

  try {
    const humanOnly = await getHumanOnlyMode();
    const page = await getFeedPage({
      cursor,
      limit: parsed.data.limit,
      humanOnly,
    });
    return NextResponse.json(page);
  } catch {
    return NextResponse.json(
      { error: "Could not load pins. Please try again." },
      { status: 500 }
    );
  }
}
