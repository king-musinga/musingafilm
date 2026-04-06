import { NextRequest, NextResponse } from "next/server";

import { pool } from "../../../../connection.js";

import { ensureDbInit } from "../../../../lib/ensureDbInit";

import { authRequired } from "../../../../middleware/auth";



export async function GET(request: NextRequest) {

  const authError = authRequired(request);

  if (authError) return authError;



  try {

    await ensureDbInit();



    const url = new URL(request.url);

    const limit = Math.min(Number(url.searchParams.get("limit")) || 10, 100);

    const page = Math.max(Number(url.searchParams.get("page")) || 1, 1);

    const search = String(url.searchParams.get("search") || "").trim();

    const offset = (page - 1) * limit;



    const params: any[] = [];

    let where = "";

    if (search) {

      where = "WHERE name ILIKE $1 OR email ILIKE $2";

      params.push(`%${search}%`, `%${search}%`);

    }



    const totalRes = await pool.query(`SELECT COUNT(*)::int AS total FROM users ${where}`, params);
    const total = Number((totalRes as any)?.rows?.[0]?.total || 0);



    const itemsRes = await pool.query(

      `

      SELECT id, name, email, COALESCE(role, 'user') AS role, created_at

      FROM users

      ${where}

      ORDER BY id DESC

      LIMIT $${params.length + 1} OFFSET $${params.length + 2}

      `,

      [...params, limit, offset]

    );



    return NextResponse.json({ items: (itemsRes as any)?.rows || [], total, page, limit });

  } catch (e) {

    console.error("GET /admin/users:", e);

    return NextResponse.json({ message: "Server error" }, { status: 500 });

  }

}

