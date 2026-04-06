import { NextRequest, NextResponse } from "next/server";

import { uploadFile, PCloudError } from "../../../../lib/pcloud";
import { adminRequired } from "../../../../middleware/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const authError = adminRequired(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();

    const file = formData.get("file");
    const folderIdRaw = formData.get("folderId");
    const folderId = folderIdRaw ? Number(folderIdRaw) : 0;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "file is required" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(folderId) || folderId < 0) {
      return NextResponse.json(
        { success: false, error: "folderId must be a non-negative number" },
        { status: 400 }
      );
    }

    const data = await uploadFile(file, folderId);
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
