"use client";
import { useEffect, useState } from "react";
import { useSession, signIn, signOut } from "next-auth/react";
import Link from "next/link";

interface DailyTotal {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
}

interface Meal {
  id: string;
  recordedAt: string;
  mealName: string | null;
  transcript: string | null;
  source: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const [todayData, setTodayData] = useState<DailyTotal | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [showMeals, setShowMeals] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (status === "authenticated") {
      fetchTodayData();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status]);

  async function fetchTodayData() {
    setLoading(true);
    setError(null);
    
    try {
      // Get today's date range
      const today = new Date();
      const startOfDay = new Date(today.setHours(0, 0, 0, 0)).toISOString();
      const endOfDay = new Date(today.setHours(23, 59, 59, 999)).toISOString();

      const res = await fetch(`/api/meals?from=${startOfDay}&to=${endOfDay}`);
      
      if (!res.ok) {
        throw new Error("Failed to fetch meals");
      }

      const data = await res.json();
      console.log("Fetched daily data:", data);

      // The API returns daily totals and individual meals
      if (data.totals && data.totals.length > 0) {
        setTodayData(data.totals[0]);
      } else {
        setTodayData(null);
      }

      // Set the meals list
      if (data.meals && data.meals.length > 0) {
        setMeals(data.meals);
      } else {
        setMeals([]);
      }
    } catch (e: any) {
      console.error("Error fetching data:", e);
      setError(e?.message ?? "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  if (status === "loading") {
    return (
      <main style={{ maxWidth: 720, margin: "40px auto", padding: 16, fontFamily: "Inter, system-ui, sans-serif" }}>
        <p>Loading...</p>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return (
      <main style={{ maxWidth: 720, margin: "40px auto", padding: 16, fontFamily: "Inter, system-ui, sans-serif", color: "#000" }}>
        <h1 style={{ marginBottom: 16 }}>EatLight Dashboard</h1>
        <div style={{ padding: 24, background: "#f8fafc", borderRadius: 12, textAlign: "center" }}>
          <p style={{ fontSize: 18, marginBottom: 16 }}>Please sign in to view your dashboard.</p>
          <button
            onClick={async () => {
              console.log("🔵 BUTTON CLICKED - Redirecting to GitHub OAuth");
              setSigningIn(true);
              try {
                // NextAuth returns undefined on redirect, or error object on failure
                const result = await signIn("github", { 
                  callbackUrl: "/dashboard",
                  redirect: true
                });
                console.log("🟡 signIn returned:", result);
                // If we get here, something went wrong (should have redirected)
                if (result?.error) {
                  console.error("❌ Sign in error:", result.error);
                  alert("Sign in error: " + result.error);
                  setSigningIn(false);
                } else if (result?.url) {
                  console.log("🔗 Manual redirect to:", result.url);
                  window.location.href = result.url;
                } else {
                  console.log("⚠️ Unexpected: no redirect happened, result:", result);
                  setSigningIn(false);
                }
              } catch (error) {
                console.error("💥 Exception during sign in:", error);
                alert("Exception: " + error);
                setSigningIn(false);
              }
            }}
            disabled={signingIn}
            style={{
              padding: "12px 24px",
              borderRadius: 8,
              border: "none",
              background: signingIn ? "#9ca3af" : "#3b82f6",
              color: "#fff",
              fontSize: 16,
              cursor: signingIn ? "not-allowed" : "pointer",
              marginBottom: 12,
            }}
          >
            {signingIn ? "Redirecting to GitHub..." : "Sign in with GitHub"}
          </button>

          <div style={{ marginTop: 16 }}>
            <Link href="/" style={{ color: "#3b82f6", textDecoration: "underline", fontSize: 14 }}>
              Go back to home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: 720,
        margin: "40px auto",
        padding: 16,
        fontFamily: "Inter, system-ui, sans-serif",
        color: "#000",
      }}
    >
      {/* Header with Navigation */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ marginBottom: 8 }}>EatLight</h1>
        
        {/* Tab Navigation */}
        <div style={{ display: "flex", gap: 8, borderBottom: "2px solid #e5e7eb", paddingBottom: 8, marginBottom: 16 }}>
          <Link
            href="/"
            style={{
              padding: "8px 16px",
              borderRadius: "8px 8px 0 0",
              textDecoration: "none",
              color: "#6b7280",
              background: "#fff",
              border: "1px solid #e5e7eb",
              borderBottom: "none",
            }}
          >
            📝 Log Meal
          </Link>
          <div
            style={{
              padding: "8px 16px",
              borderRadius: "8px 8px 0 0",
              textDecoration: "none",
              color: "#111827",
              background: "#f3f4f6",
              border: "1px solid #e5e7eb",
              borderBottom: "2px solid #3b82f6",
              fontWeight: 600,
            }}
          >
            📊 Today's Totals
          </div>
        </div>

        {/* User Info */}
        <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ color: "#111827", fontSize: 14 }}>
            Signed in as <strong>{session?.user?.email || session?.user?.name || "you"}</strong>
          </span>
          <button
            onClick={() => signOut()}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff", fontSize: 14, cursor: "pointer" }}
          >
            Sign out
          </button>
        </div>
      </div>

      <h2 style={{ fontSize: 24, marginBottom: 16 }}>Today's Nutrition</h2>

      {loading && <p>Loading your data...</p>}

      {error && (
        <div style={{ marginTop: 8, color: "#b91c1c", padding: 12, background: "#fee", borderRadius: 8 }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {!loading && !error && !todayData && (
        <div style={{ padding: 24, background: "#f8fafc", borderRadius: 12, textAlign: "center" }}>
          <p style={{ fontSize: 18, color: "#6b7280", marginBottom: 8 }}>No meals logged today yet</p>
          <p style={{ fontSize: 14, color: "#9ca3af" }}>
            Start tracking your nutrition by logging your first meal!
          </p>
          <Link
            href="/"
            style={{
              display: "inline-block",
              marginTop: 16,
              padding: "10px 20px",
              background: "#3b82f6",
              color: "#fff",
              borderRadius: 8,
              textDecoration: "none",
            }}
          >
            Log a Meal
          </Link>
        </div>
      )}

      {todayData && (
        <div>
          {/* Macros Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 16, marginBottom: 24 }}>
            {/* Calories */}
            <div style={{ padding: 16, background: "#fef3c7", borderRadius: 12, border: "2px solid #fbbf24" }}>
              <div style={{ fontSize: 12, color: "#92400e", marginBottom: 4, fontWeight: 600 }}>CALORIES</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#92400e" }}>{todayData.calories}</div>
              <div style={{ fontSize: 12, color: "#92400e" }}>kcal</div>
            </div>

            {/* Protein */}
            <div style={{ padding: 16, background: "#dbeafe", borderRadius: 12, border: "2px solid #3b82f6" }}>
              <div style={{ fontSize: 12, color: "#1e3a8a", marginBottom: 4, fontWeight: 600 }}>PROTEIN</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#1e3a8a" }}>{todayData.protein}</div>
              <div style={{ fontSize: 12, color: "#1e3a8a" }}>grams</div>
            </div>

            {/* Carbs */}
            <div style={{ padding: 16, background: "#fce7f3", borderRadius: 12, border: "2px solid #ec4899" }}>
              <div style={{ fontSize: 12, color: "#831843", marginBottom: 4, fontWeight: 600 }}>CARBS</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#831843" }}>{todayData.carbs}</div>
              <div style={{ fontSize: 12, color: "#831843" }}>grams</div>
            </div>

            {/* Fat */}
            <div style={{ padding: 16, background: "#dcfce7", borderRadius: 12, border: "2px solid #22c55e" }}>
              <div style={{ fontSize: 12, color: "#14532d", marginBottom: 4, fontWeight: 600 }}>FAT</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#14532d" }}>{todayData.fat}</div>
              <div style={{ fontSize: 12, color: "#14532d" }}>grams</div>
            </div>
          </div>

          {/* Additional Nutrients */}
          <div style={{ padding: 16, background: "#f8fafc", borderRadius: 12, marginBottom: 24 }}>
            <h3 style={{ fontSize: 16, marginBottom: 12, fontWeight: 600 }}>Additional Nutrients</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 2 }}>Fiber</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: "#111827" }}>{todayData.fiber}g</div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 2 }}>Sugar</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: "#111827" }}>{todayData.sugar}g</div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 2 }}>Sodium</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: "#111827" }}>{todayData.sodium}mg</div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              onClick={fetchTodayData}
              style={{
                padding: "10px 20px",
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "#fff",
                color: "#111827",
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              🔄 Refresh
            </button>

            {meals.length > 0 && (
              <button
                onClick={() => setShowMeals(!showMeals)}
                style={{
                  padding: "10px 20px",
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                  background: showMeals ? "#3b82f6" : "#fff",
                  color: showMeals ? "#fff" : "#111827",
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                {showMeals ? "📋 Hide Meals" : `📋 Show All Meals (${meals.length})`}
              </button>
            )}
          </div>

          {/* Meals List */}
          {showMeals && meals.length > 0 && (
            <div style={{ marginTop: 24, padding: 16, background: "#f8fafc", borderRadius: 12 }}>
              <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 600 }}>Today's Meals</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {meals.map((meal) => {
                  const time = new Date(meal.recordedAt).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  });
                  const displayName = meal.mealName || meal.transcript || "Unnamed meal";
                  const sourceIcon = meal.source === "voice" ? "🎤" : meal.source === "text" ? "✍️" : "📝";

                  return (
                    <div
                      key={meal.id}
                      style={{
                        padding: 12,
                        background: "#fff",
                        borderRadius: 8,
                        border: "1px solid #e5e7eb",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 8 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 16, fontWeight: 600, color: "#111827", marginBottom: 4 }}>
                            {sourceIcon} {displayName}
                          </div>
                          <div style={{ fontSize: 12, color: "#6b7280" }}>{time}</div>
                        </div>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(4, 1fr)",
                          gap: 8,
                          fontSize: 12,
                          color: "#6b7280",
                          paddingTop: 8,
                          borderTop: "1px solid #e5e7eb",
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 600 }}>{meal.calories}</span> cal
                        </div>
                        <div>
                          <span style={{ fontWeight: 600 }}>{meal.protein}</span>g protein
                        </div>
                        <div>
                          <span style={{ fontWeight: 600 }}>{meal.carbs}</span>g carbs
                        </div>
                        <div>
                          <span style={{ fontWeight: 600 }}>{meal.fat}</span>g fat
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <p style={{ color: "#6b7280", fontSize: 13, marginTop: 16 }}>
            Data shown is for today only. Estimates based on AI analysis.
          </p>
        </div>
      )}
    </main>
  );
}

