import { NextRequest, NextResponse } from "next/server";

import { getFileLink, PCloudError } from "../../../../lib/pcloud";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const fileIdRaw = request.nextUrl.searchParams.get("fileId");
    const fileId = fileIdRaw ? Number(fileIdRaw) : NaN;

    if (!Number.isFinite(fileId) || fileId <= 0) {
      return NextResponse.json(
        { success: false, error: "fileId must be a positive number" },
        { status: 400 }
      );
    }

    const data = await getFileLink(fileId);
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
