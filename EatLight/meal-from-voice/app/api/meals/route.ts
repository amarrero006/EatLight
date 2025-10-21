// app/api/meals/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";

// --- diagnostics helpers ---
function dbFingerprint() {
  try {
    const u = new URL(process.env.DATABASE_URL || "");
    // Example: "ep-jolly-snow-aefdc62t-pooler.c-2.us-east-2.aws.neon.tech/neondb?pgbouncer=true"
    const hostPath = `${u.hostname}${u.pathname}${u.search || ""}`;
    return hostPath || "unknown";
  } catch {
    return "unknown";
  }
}
function log(...args: any[]) {
  const ts = new Date().toISOString();
  // Prefix so you can grep easily
  console.log(`[meals][${ts}]`, ...args);
}

// POST /api/meals  -> save a meal for the current user
export async function POST(req: Request) {
  try {
    log("POST /api/meals called");
    const session = await getServerSession(authOptions);
    log("Session retrieved:", { 
      hasSession: !!session, 
      hasUser: !!session?.user,
      userEmail: session?.user?.email,
      userId: (session?.user as any)?.id 
    });
    
    if (!session?.user) {
      log("POST unauthorized: no session");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Resolve userId robustly (id may not be present on client session)
    let userId = (session.user as any).id as string | undefined;
    if (!userId && session.user.email) {
      const u = await prisma.user.findUnique({ where: { email: session.user.email } });
      userId = u?.id;
    }
    if (!userId) {
      log("POST unauthorized: session has user but no id/email could be resolved", {
        email: session.user.email,
      });
      return NextResponse.json({ error: "Unauthorized (no user id)" }, { status: 401 });
    }

    const body = await req.json().catch((e) => {
      log("Failed to parse JSON body:", e);
      return {};
    });
    const { transcript, mealName, totals, nutritionJson, recordedAt, source } = body ?? {};

    log("Request body parsed:", { 
      hasTranscript: !!transcript, 
      hasMealName: !!mealName,
      hasTotals: !!totals,
      totalsKeys: totals ? Object.keys(totals) : [],
      source 
    });

    if (!totals || typeof totals.calories !== "number") {
      log("POST bad request: missing totals.calories", { totals });
      return NextResponse.json({ error: "Missing totals.calories" }, { status: 400 });
    }

    // --- diagnostics before write ---
    log("POST write starting", {
      db: dbFingerprint(),
      user: { email: session.user.email, id: userId },
      sampleTotals: {
        calories: totals.calories,
        protein: totals.protein ?? null,
        carbs: totals.carbs ?? null,
        fat: totals.fat ?? null,
      },
    });

    const meal = await prisma.meal.create({
      data: {
        userId,
        transcript: transcript ?? null,
        mealName: mealName ?? null,
        source: source ?? "voice",
        recordedAt: recordedAt ? new Date(recordedAt) : undefined,
        calories: Math.round(totals.calories),
        protein: Math.round(totals.protein ?? 0),
        carbs: Math.round(totals.carbs ?? 0),
        fat: Math.round(totals.fat ?? 0),
        fiber: totals.fiber != null ? Math.round(totals.fiber) : null,
        sugar: totals.sugar != null ? Math.round(totals.sugar) : null,
        sodium: totals.sodium != null ? Math.round(totals.sodium) : null,
        nutritionJson: nutritionJson ?? null,
      },
    });

    // --- diagnostics after write ---
    log("POST write success", { createdMealId: meal.id });

    return NextResponse.json({ meal });
  } catch (e: any) {
    log("POST error", { message: e?.message });
    return NextResponse.json({ error: e?.message ?? "Server error" }, { status: 500 });
  }
}

// GET /api/meals?from=YYYY-MM-DD&to=YYYY-MM-DD  -> daily totals for current user
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      log("GET unauthorized: no session");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Resolve userId (same robustness as POST)
    let userId = (session.user as any).id as string | undefined;
    if (!userId && session.user.email) {
      const u = await prisma.user.findUnique({ where: { email: session.user.email } });
      userId = u?.id;
    }
    if (!userId) {
      log("GET unauthorized: session has user but no id/email could be resolved", {
        email: session.user.email,
      });
      return NextResponse.json({ error: "Unauthorized (no user id)" }, { status: 401 });
    }

    const url = new URL(req.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    const fromDate = from ? new Date(from) : new Date(Date.now() - 7 * 864e5);
    const toDate = to ? new Date(to) : new Date();

    // --- diagnostics before read ---
    log("GET read starting", {
      db: dbFingerprint(),
      user: { email: session.user.email, id: userId },
      range: { from: fromDate.toISOString(), to: toDate.toISOString() },
    });

    const meals = await prisma.meal.findMany({
      where: { userId, recordedAt: { gte: fromDate, lte: toDate } },
      select: {
        id: true,
        recordedAt: true,
        mealName: true,
        transcript: true,
        source: true,
        calories: true,
        protein: true,
        carbs: true,
        fat: true,
        fiber: true,
        sugar: true,
        sodium: true,
      },
      orderBy: { recordedAt: "asc" },
    });

    const byDay = new Map<string, any>();
    for (const m of meals) {
      const key = new Date(m.recordedAt).toISOString().slice(0, 10);
      const cur =
        byDay.get(key) ?? {
          date: key,
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          fiber: 0,
          sugar: 0,
          sodium: 0,
        };
      cur.calories += m.calories;
      cur.protein += m.protein;
      cur.carbs += m.carbs;
      cur.fat += m.fat;
      cur.fiber += m.fiber ?? 0;
      cur.sugar += m.sugar ?? 0;
      cur.sodium += m.sodium ?? 0;
      byDay.set(key, cur);
    }

    const totals = Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date));

    // --- diagnostics after read ---
    log("GET read success", { days: totals.length, mealsCount: meals.length, sampleFirst: totals[0] ?? null });

    return NextResponse.json({ totals, meals });
  } catch (e: any) {
    log("GET error", { message: e?.message });
    return NextResponse.json({ error: e?.message ?? "Server error" }, { status: 500 });
  }
}
