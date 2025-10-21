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

interface Goal {
  id: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
}

function renderProgressBar(name: string, current: number, target: number, unit: string, color: string) {
  const percentage = Math.round((current / target) * 100);
  const isOver = current > target;
  const barWidth = Math.min(percentage, 100); // Cap visual bar at 100%
  
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 15, fontWeight: 600, color: "#1e293b" }}>{name}</span>
        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: isOver ? "#ef4444" : "#1e293b" }}>
            {current}
          </span>
          <span style={{ fontSize: 14, color: "#64748b" }}> / {target} {unit}</span>
          <span style={{ 
            fontSize: 14, 
            fontWeight: 700,
            color: isOver ? "#ef4444" : percentage >= 90 ? "#f59e0b" : "#22c55e",
            marginLeft: 12
          }}>
            {percentage}%
          </span>
        </div>
      </div>
      <div style={{ 
        width: "100%", 
        height: 12, 
        background: "#f1f5f9", 
        borderRadius: 12,
        overflow: "hidden"
      }}>
        <div style={{ 
          width: `${barWidth}%`, 
          height: "100%", 
          background: isOver ? "linear-gradient(90deg, #ef4444 0%, #dc2626 100%)" : `linear-gradient(90deg, ${color} 0%, ${color}dd 100%)`,
          borderRadius: 12,
          transition: "width 0.5s ease"
        }} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const [todayData, setTodayData] = useState<DailyTotal | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [showMeals, setShowMeals] = useState(false);
  const [showProgress, setShowProgress] = useState(true); // Show by default
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (status === "authenticated") {
      fetchTodayData();
      fetchGoals();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status]);

  async function fetchGoals() {
    try {
      const res = await fetch("/api/goals");
      if (res.ok) {
        const data = await res.json();
        setGoal(data.goal);
      }
    } catch (e: any) {
      console.error("Error fetching goals:", e);
    }
  }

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
      <main style={{ maxWidth: 800, margin: "0 auto", padding: "60px 24px", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif", minHeight: "100vh", background: "linear-gradient(to bottom, #f7fafc, #ffffff)" }}>
        <p style={{ color: "#64748b" }}>⏳ Loading...</p>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return (
      <main style={{ maxWidth: 800, margin: "0 auto", padding: "60px 24px", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif", color: "#1a202c", minHeight: "100vh", background: "linear-gradient(to bottom, #f7fafc, #ffffff)" }}>
        <h1 style={{ 
          marginBottom: 24, 
          fontSize: 42, 
          fontWeight: 700, 
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "-0.02em"
        }}>
          EatLight
        </h1>
        <div style={{ padding: 32, background: "#ffffff", borderRadius: 16, textAlign: "center", boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)", border: "1px solid #f1f5f9" }}>
          <p style={{ fontSize: 20, marginBottom: 24, color: "#1e293b", fontWeight: 600 }}>🔒 Please sign in to view your dashboard</p>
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
              padding: "14px 32px",
              borderRadius: 12,
              border: "none",
              background: signingIn ? "#cbd5e1" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "#fff",
              fontSize: 16,
              fontWeight: 600,
              cursor: signingIn ? "not-allowed" : "pointer",
              marginBottom: 16,
              boxShadow: signingIn ? "none" : "0 4px 16px rgba(102, 126, 234, 0.3)",
              transition: "all 0.2s"
            }}
          >
            {signingIn ? "⏳ Redirecting..." : "🚀 Sign in with GitHub"}
          </button>

          <div>
            <Link href="/" style={{ color: "#667eea", textDecoration: "none", fontSize: 15, fontWeight: 500 }}>
              ← Go back to home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: 800,
        margin: "0 auto",
        padding: "60px 24px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
        color: "#1a202c",
        minHeight: "100vh",
        background: "linear-gradient(to bottom, #f7fafc, #ffffff)",
      }}
    >
      {/* Header with Navigation */}
      <div style={{ marginBottom: 48 }}>
        <h1 style={{ 
          marginBottom: 24, 
          fontSize: 42, 
          fontWeight: 700, 
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: "-0.02em"
        }}>
          EatLight
        </h1>
        
        {/* Tab Navigation */}
        <div style={{ display: "flex", gap: 4, background: "#f8fafc", padding: 4, borderRadius: 12, marginBottom: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <Link
            href="/"
            style={{
              flex: 1,
              padding: "12px 20px",
              borderRadius: 10,
              textDecoration: "none",
              color: "#64748b",
              background: "transparent",
              fontWeight: 500,
              fontSize: 15,
              textAlign: "center",
              transition: "all 0.2s",
            }}
          >
            📝 Log Meal
          </Link>
          <Link
            href="/goals"
            style={{
              flex: 1,
              padding: "12px 20px",
              borderRadius: 10,
              textDecoration: "none",
              color: "#64748b",
              background: "transparent",
              fontWeight: 500,
              fontSize: 15,
              textAlign: "center",
              transition: "all 0.2s",
            }}
          >
            🎯 Daily Goals
          </Link>
          <div
            style={{
              flex: 1,
              padding: "12px 20px",
              borderRadius: 10,
              textDecoration: "none",
              color: "#ffffff",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              fontWeight: 600,
              fontSize: 15,
              textAlign: "center",
              boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)",
              transition: "all 0.2s",
            }}
          >
            📊 Today's Totals
          </div>
        </div>

        {/* User Info */}
        <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span style={{ color: "#475569", fontSize: 15 }}>
            Signed in as <strong style={{ color: "#1e293b" }}>{session?.user?.email || session?.user?.name || "you"}</strong>
          </span>
          <button
            onClick={() => signOut()}
            style={{ 
              padding: "8px 16px", 
              borderRadius: 8, 
              border: "1px solid #e2e8f0", 
              background: "#ffffff", 
              fontSize: 14, 
              cursor: "pointer",
              color: "#64748b",
              fontWeight: 500,
              transition: "all 0.2s"
            }}
          >
            Sign out
          </button>
        </div>
      </div>

      <h2 style={{ fontSize: 32, marginBottom: 24, fontWeight: 700, color: "#1e293b" }}>📈 Today's Nutrition</h2>

      {loading && <p style={{ color: "#64748b", fontSize: 15 }}>⏳ Loading your data...</p>}

      {error && (
        <div style={{ 
          marginTop: 16, 
          padding: 16, 
          background: "linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)",
          borderRadius: 12,
          color: "#991b1b",
          border: "1px solid #fecaca",
          boxShadow: "0 2px 8px rgba(220, 38, 38, 0.1)"
        }}>
          <strong>⚠️ Error:</strong> {error}
        </div>
      )}

      {!loading && !error && !todayData && (
        <div style={{ 
          padding: 48, 
          background: "#ffffff", 
          borderRadius: 16, 
          textAlign: "center",
          boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
          border: "1px solid #f1f5f9"
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🍽️</div>
          <p style={{ fontSize: 20, color: "#1e293b", marginBottom: 8, fontWeight: 600 }}>No meals logged today yet</p>
          <p style={{ fontSize: 15, color: "#64748b", marginBottom: 24 }}>
            Start tracking your nutrition by logging your first meal!
          </p>
          <Link
            href="/"
            style={{
              display: "inline-block",
              padding: "14px 28px",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "#fff",
              borderRadius: 12,
              textDecoration: "none",
              fontWeight: 600,
              fontSize: 16,
              boxShadow: "0 4px 16px rgba(102, 126, 234, 0.3)",
              transition: "all 0.2s"
            }}
          >
            ✨ Log Your First Meal
          </Link>
        </div>
      )}

      {todayData && (
        <div>
          {/* Macros Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 20, marginBottom: 32 }}>
            {/* Calories */}
            <div style={{ 
              padding: 24, 
              background: "linear-gradient(135deg, #fef3c7 0%, #fef08a 100%)",
              borderRadius: 16, 
              border: "none",
              boxShadow: "0 4px 20px rgba(251, 191, 36, 0.2)",
              transition: "transform 0.2s"
            }}>
              <div style={{ fontSize: 11, color: "#92400e", marginBottom: 8, fontWeight: 700, letterSpacing: "0.05em" }}>CALORIES</div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "#78350f", marginBottom: 4 }}>{todayData.calories}</div>
              <div style={{ fontSize: 13, color: "#92400e", fontWeight: 600 }}>kcal</div>
            </div>

            {/* Protein */}
            <div style={{ 
              padding: 24, 
              background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
              borderRadius: 16, 
              border: "none",
              boxShadow: "0 4px 20px rgba(59, 130, 246, 0.2)",
              transition: "transform 0.2s"
            }}>
              <div style={{ fontSize: 11, color: "#1e3a8a", marginBottom: 8, fontWeight: 700, letterSpacing: "0.05em" }}>PROTEIN</div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "#1e3a8a", marginBottom: 4 }}>{todayData.protein}</div>
              <div style={{ fontSize: 13, color: "#1e3a8a", fontWeight: 600 }}>grams</div>
            </div>

            {/* Carbs */}
            <div style={{ 
              padding: 24, 
              background: "linear-gradient(135deg, #fce7f3 0%, #fbcfe8 100%)",
              borderRadius: 16, 
              border: "none",
              boxShadow: "0 4px 20px rgba(236, 72, 153, 0.2)",
              transition: "transform 0.2s"
            }}>
              <div style={{ fontSize: 11, color: "#831843", marginBottom: 8, fontWeight: 700, letterSpacing: "0.05em" }}>CARBS</div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "#831843", marginBottom: 4 }}>{todayData.carbs}</div>
              <div style={{ fontSize: 13, color: "#831843", fontWeight: 600 }}>grams</div>
            </div>

            {/* Fat */}
            <div style={{ 
              padding: 24, 
              background: "linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)",
              borderRadius: 16, 
              border: "none",
              boxShadow: "0 4px 20px rgba(34, 197, 94, 0.2)",
              transition: "transform 0.2s"
            }}>
              <div style={{ fontSize: 11, color: "#14532d", marginBottom: 8, fontWeight: 700, letterSpacing: "0.05em" }}>FAT</div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "#14532d", marginBottom: 4 }}>{todayData.fat}</div>
              <div style={{ fontSize: 13, color: "#14532d", fontWeight: 600 }}>grams</div>
            </div>
          </div>

          {/* Additional Nutrients */}
          <div style={{ 
            padding: 24, 
            background: "#ffffff", 
            borderRadius: 16, 
            marginBottom: 32,
            boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
            border: "1px solid #f1f5f9"
          }}>
            <h3 style={{ fontSize: 18, marginBottom: 20, fontWeight: 600, color: "#1e293b" }}>🥬 Additional Nutrients</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 20 }}>
              <div>
                <div style={{ fontSize: 13, color: "#64748b", marginBottom: 6, fontWeight: 500 }}>Fiber</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#1e293b" }}>{todayData.fiber}<span style={{ fontSize: 16, fontWeight: 600, color: "#64748b" }}>g</span></div>
              </div>
              <div>
                <div style={{ fontSize: 13, color: "#64748b", marginBottom: 6, fontWeight: 500 }}>Sugar</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#1e293b" }}>{todayData.sugar}<span style={{ fontSize: 16, fontWeight: 600, color: "#64748b" }}>g</span></div>
              </div>
              <div>
                <div style={{ fontSize: 13, color: "#64748b", marginBottom: 6, fontWeight: 500 }}>Sodium</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#1e293b" }}>{todayData.sodium}<span style={{ fontSize: 16, fontWeight: 600, color: "#64748b" }}>mg</span></div>
              </div>
            </div>
          </div>

          {/* No Goals Set Message */}
          {!goal && (
            <div style={{ 
              padding: 20, 
              background: "linear-gradient(135deg, #fef3c7 0%, #fef08a 100%)",
              borderRadius: 12,
              marginBottom: 24,
              border: "1px solid #fbbf24",
              boxShadow: "0 2px 8px rgba(251, 191, 36, 0.1)"
            }}>
              <p style={{ fontSize: 15, color: "#78350f", margin: 0, fontWeight: 500 }}>
                💡 <strong>Set your daily goals</strong> to track your progress! 
                <Link href="/goals" style={{ color: "#92400e", fontWeight: 700, marginLeft: 8, textDecoration: "underline" }}>
                  Set Goals →
                </Link>
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              onClick={fetchTodayData}
              style={{
                padding: "12px 24px",
                borderRadius: 12,
                border: "1px solid #e2e8f0",
                background: "#ffffff",
                color: "#475569",
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.2s",
                boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
              }}
            >
              🔄 Refresh
            </button>

            {goal && (
              <button
                onClick={() => setShowProgress(!showProgress)}
                style={{
                  padding: "12px 24px",
                  borderRadius: 12,
                  border: "none",
                  background: showProgress ? "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)" : "#ffffff",
                  color: showProgress ? "#fff" : "#475569",
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 0.2s",
                  boxShadow: showProgress ? "0 4px 16px rgba(245, 158, 11, 0.3)" : "0 1px 3px rgba(0,0,0,0.05)",
                  border: showProgress ? "none" : "1px solid #e2e8f0"
                }}
              >
                {showProgress ? "📊 Hide Progress" : "📊 Show Goal Progress"}
              </button>
            )}

            {meals.length > 0 && (
              <button
                onClick={() => setShowMeals(!showMeals)}
                style={{
                  padding: "12px 24px",
                  borderRadius: 12,
                  border: "none",
                  background: showMeals ? "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" : "#ffffff",
                  color: showMeals ? "#fff" : "#475569",
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "all 0.2s",
                  boxShadow: showMeals ? "0 4px 16px rgba(102, 126, 234, 0.3)" : "0 1px 3px rgba(0,0,0,0.05)",
                  border: showMeals ? "none" : "1px solid #e2e8f0"
                }}
              >
                {showMeals ? "📋 Hide Meals" : `📋 Show All Meals (${meals.length})`}
              </button>
            )}
          </div>

          {/* Meals List */}
          {showMeals && meals.length > 0 && (
            <div style={{ 
              marginTop: 32, 
              padding: 24, 
              background: "#ffffff", 
              borderRadius: 16,
              boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
              border: "1px solid #f1f5f9"
            }}>
              <h3 style={{ fontSize: 20, marginBottom: 20, fontWeight: 600, color: "#1e293b" }}>🍽️ Today's Meals</h3>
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
                        padding: 20,
                        background: "#f8fafc",
                        borderRadius: 12,
                        border: "1px solid #e2e8f0",
                        transition: "all 0.2s"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 16, fontWeight: 600, color: "#1e293b", marginBottom: 6 }}>
                            {sourceIcon} {displayName}
                          </div>
                          <div style={{ fontSize: 13, color: "#64748b", fontWeight: 500 }}>{time}</div>
                        </div>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))",
                          gap: 12,
                          fontSize: 13,
                          color: "#64748b",
                          paddingTop: 12,
                          borderTop: "2px solid #e2e8f0",
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 700, color: "#1e293b", fontSize: 15 }}>{meal.calories}</span> <span style={{ fontWeight: 500 }}>cal</span>
                        </div>
                        <div>
                          <span style={{ fontWeight: 700, color: "#1e293b", fontSize: 15 }}>{meal.protein}</span><span style={{ fontWeight: 500 }}>g protein</span>
                        </div>
                        <div>
                          <span style={{ fontWeight: 700, color: "#1e293b", fontSize: 15 }}>{meal.carbs}</span><span style={{ fontWeight: 500 }}>g carbs</span>
                        </div>
                        <div>
                          <span style={{ fontWeight: 700, color: "#1e293b", fontSize: 15 }}>{meal.fat}</span><span style={{ fontWeight: 500 }}>g fat</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Goal Progress */}
          {showProgress && goal && (
            <div style={{ 
              marginTop: 32, 
              padding: 24, 
              background: "#ffffff", 
              borderRadius: 16,
              boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
              border: "1px solid #f1f5f9"
            }}>
              <h3 style={{ fontSize: 20, marginBottom: 20, fontWeight: 600, color: "#1e293b" }}>🎯 Goal Progress</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {/* Calories Progress */}
                {renderProgressBar("Calories", todayData.calories, goal.calories, "kcal", "#fbbf24")}
                
                {/* Protein Progress */}
                {renderProgressBar("Protein", todayData.protein, goal.protein, "g", "#3b82f6")}
                
                {/* Carbs Progress */}
                {renderProgressBar("Carbs", todayData.carbs, goal.carbs, "g", "#ec4899")}
                
                {/* Fat Progress */}
                {renderProgressBar("Fat", todayData.fat, goal.fat, "g", "#22c55e")}
                
                {/* Optional nutrients */}
                {goal.fiber && renderProgressBar("Fiber", todayData.fiber, goal.fiber, "g", "#8b5cf6")}
                {goal.sugar && renderProgressBar("Sugar", todayData.sugar, goal.sugar, "g", "#f97316")}
                {goal.sodium && renderProgressBar("Sodium", todayData.sodium, goal.sodium, "mg", "#ef4444")}
              </div>

              <div style={{ 
                marginTop: 24, 
                padding: 16, 
                background: "#f8fafc", 
                borderRadius: 12,
                border: "1px solid #e2e8f0"
              }}>
                <p style={{ fontSize: 14, color: "#64748b", margin: 0 }}>
                  💡 <strong>Tip:</strong> Update your goals in the <Link href="/goals" style={{ color: "#667eea", fontWeight: 600 }}>Daily Goals</Link> tab.
                </p>
              </div>
            </div>
          )}

          <p style={{ color: "#94a3b8", fontSize: 13, marginTop: 24, fontStyle: "italic", textAlign: "center" }}>
            ℹ️ Data shown is for today only. Estimates based on AI analysis.
          </p>
        </div>
      )}
    </main>
  );
}

