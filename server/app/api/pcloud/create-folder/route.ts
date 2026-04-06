import { NextRequest, NextResponse } from "next/server";

import { createFolder, PCloudError } from "../../../../lib/pcloud";
import { adminRequired } from "../../../../middleware/auth";

export const runtime = "nodejs";

type Body = {
  name?: string;
  parentId?: number;
};

export async function POST(request: NextRequest) {
  const authError = adminRequired(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as Body;

    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const parentId = body?.parentId ?? 0;

    if (!name) {
      return NextResponse.json(
        { success: false, error: "name is required" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(parentId) || parentId < 0) {
      return NextResponse.json(
        { success: false, error: "parentId must be a non-negative number" },
        { status: 400 }
      );
    }

    const data = await createFolder(name, Number(parentId));
    return NextResponse.json({ success: true, data });
  } catch (error) {
    if (error instanceof PCloudError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.status || 502 }
      );
    }

    return NextResponse.json(
      { success: false, error: (error as Error).message || "Server error" },
      { status: 500 }
    );
  }
}
