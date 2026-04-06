import { NextRequest, NextResponse } from "next/server";

import { listFolder, PCloudError } from "../../../../lib/pcloud";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const folderIdRaw = request.nextUrl.searchParams.get("folderId");
    const folderId = folderIdRaw ? Number(folderIdRaw) : 0;

    if (!Number.isFinite(folderId) || folderId < 0) {
      return NextResponse.json(
        { success: false, error: "folderId must be a non-negative number" },
        { status: 400 }
      );
    }

    const data = await listFolder(folderId);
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
