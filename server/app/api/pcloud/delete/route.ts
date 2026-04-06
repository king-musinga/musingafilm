import { NextRequest, NextResponse } from "next/server";

import { deleteFile, PCloudError } from "../../../../lib/pcloud";
import { adminRequired } from "../../../../middleware/auth";

export const runtime = "nodejs";

type Body = {
  fileId?: number;
};

export async function DELETE(request: NextRequest) {
  const authError = adminRequired(request);
  if (authError) return authError;

  try {
    let fileId: number | null = null;

    const fileIdFromQuery = request.nextUrl.searchParams.get("fileId");
    if (fileIdFromQuery) fileId = Number(fileIdFromQuery);

    if (fileId === null) {
      try {
        const body = (await request.json()) as Body;
        if (body?.fileId !== undefined) fileId = Number(body.fileId);
      } catch {
        // ignore
      }
    }

    if (fileId === null || !Number.isFinite(fileId) || fileId <= 0) {
      return NextResponse.json(
        { success: false, error: "fileId must be a positive number" },
        { status: 400 }
      );
    }

    const data = await deleteFile(fileId);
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
