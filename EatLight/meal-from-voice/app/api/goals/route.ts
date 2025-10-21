// app/api/goals/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

// GET /api/goals -> get user's daily goals
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let userId = (session.user as any).id as string | undefined;
    if (!userId && session.user.email) {
      const u = await prisma.user.findUnique({ where: { email: session.user.email } });
      userId = u?.id;
    }
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized (no user id)" }, { status: 401 });
    }

    const goal = await prisma.goal.findUnique({
      where: { userId },
    });

    return NextResponse.json({ goal });
  } catch (e: any) {
    console.error("GET /api/goals error:", e);
    return NextResponse.json({ error: e?.message ?? "Server error" }, { status: 500 });
  }
}

// POST /api/goals -> save or update user's daily goals
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let userId = (session.user as any).id as string | undefined;
    if (!userId && session.user.email) {
      const u = await prisma.user.findUnique({ where: { email: session.user.email } });
      userId = u?.id;
    }
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized (no user id)" }, { status: 401 });
    }

    const body = await req.json();
    const { calories, protein, carbs, fat, fiber, sugar, sodium } = body;

    if (typeof calories !== "number" || typeof protein !== "number" || typeof carbs !== "number" || typeof fat !== "number") {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Upsert: create if doesn't exist, update if exists
    const goal = await prisma.goal.upsert({
      where: { userId },
      update: {
        calories,
        protein,
        carbs,
        fat,
        fiber: fiber ?? null,
        sugar: sugar ?? null,
        sodium: sodium ?? null,
      },
      create: {
        userId,
        calories,
        protein,
        carbs,
        fat,
        fiber: fiber ?? null,
        sugar: sugar ?? null,
        sodium: sodium ?? null,
      },
    });

    return NextResponse.json({ goal });
  } catch (e: any) {
    console.error("POST /api/goals error:", e);
    return NextResponse.json({ error: e?.message ?? "Server error" }, { status: 500 });
  }
}

