"use client";
import { useEffect, useState } from "react";
import { useSession, signIn, signOut } from "next-auth/react";
import Link from "next/link";

export default function Goals() {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Form state
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");
  const [sugar, setSugar] = useState("");
  const [sodium, setSodium] = useState("");

  useEffect(() => {
    if (status === "authenticated") {
      fetchGoals();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status]);

  async function fetchGoals() {
    setLoading(true);
    try {
      const res = await fetch("/api/goals");
      if (!res.ok) throw new Error("Failed to fetch goals");

      const data = await res.json();
      if (data.goal) {
        setCalories(data.goal.calories.toString());
        setProtein(data.goal.protein.toString());
        setCarbs(data.goal.carbs.toString());
        setFat(data.goal.fat.toString());
        setFiber(data.goal.fiber?.toString() || "");
        setSugar(data.goal.sugar?.toString() || "");
        setSodium(data.goal.sodium?.toString() || "");
      }
    } catch (e: any) {
      console.error("Error fetching goals:", e);
      setError(e?.message ?? "Failed to load goals");
    } finally {
      setLoading(false);
    }
  }

  // Calculate minimum calories from macros (4 cal/g protein, 4 cal/g carbs, 9 cal/g fat)
  function calculateMinCalories(): number {
    const p = parseInt(protein) || 0;
    const c = parseInt(carbs) || 0;
    const f = parseInt(fat) || 0;
    return (p * 4) + (c * 4) + (f * 9);
  }

  async function handleSave() {
    setError(null);
    setSuccess(false);

    // Validate calories against macros
    const minCalories = calculateMinCalories();
    const inputCalories = parseInt(calories) || 0;
    
    if (inputCalories < minCalories) {
      const proteinCals = (parseInt(protein) || 0) * 4;
      const carbsCals = (parseInt(carbs) || 0) * 4;
      const fatCals = (parseInt(fat) || 0) * 9;
      
      setError(`Your calorie goal (${inputCalories}) is less than the minimum required (${minCalories}). Based on your macros: ${protein || 0}g protein (${proteinCals} cal) + ${carbs || 0}g carbs (${carbsCals} cal) + ${fat || 0}g fat (${fatCals} cal) = ${minCalories} calories minimum.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);

    try {
      const payload = {
        calories: inputCalories,
        protein: parseInt(protein) || 0,
        carbs: parseInt(carbs) || 0,
        fat: parseInt(fat) || 0,
        fiber: fiber ? parseInt(fiber) : null,
        sugar: sugar ? parseInt(sugar) : null,
        sodium: sodium ? parseInt(sodium) : null,
      };

      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error || "Failed to save goals");
      }

      console.log("✅ Goals saved successfully");
      setSuccess(true);
      
      // Scroll to top to see success message
      window.scrollTo({ top: 0, behavior: 'smooth' });
      
      // Auto-hide after 4 seconds
      setTimeout(() => setSuccess(false), 4000);
    } catch (e: any) {
      setError(e?.message ?? "Failed to save goals");
    } finally {
      setSaving(false);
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
          <p style={{ fontSize: 20, marginBottom: 24, color: "#1e293b", fontWeight: 600 }}>🔒 Please sign in to set your goals</p>
          <button
            onClick={() => signIn("github", { callbackUrl: "/goals", redirect: true })}
            style={{
              padding: "14px 32px",
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "#fff",
              fontSize: 16,
              fontWeight: 600,
              cursor: "pointer",
              marginBottom: 16,
              boxShadow: "0 4px 16px rgba(102, 126, 234, 0.3)",
              transition: "all 0.2s"
            }}
          >
            🚀 Sign in with GitHub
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
            🎯 Daily Goals
          </div>
          <Link
            href="/dashboard"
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
            📊 Today's Totals
          </Link>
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

      <h2 style={{ fontSize: 32, marginBottom: 24, fontWeight: 700, color: "#1e293b" }}>🎯 Set Your Daily Goals</h2>

      {loading && <p style={{ color: "#64748b" }}>⏳ Loading your goals...</p>}

      {error && (
        <div style={{ 
          marginBottom: 24, 
          padding: 28, 
          background: "linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)",
          borderRadius: 16,
          color: "#991b1b",
          border: "2px solid #ef4444",
          boxShadow: "0 8px 24px rgba(239, 68, 68, 0.3), 0 0 0 4px rgba(239, 68, 68, 0.1)",
          textAlign: "center",
          animation: "slideDown 0.4s ease-out"
        }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: "#991b1b" }}>Invalid Goals</div>
          <div style={{ fontSize: 14, color: "#7f1d1d", lineHeight: 1.6, maxWidth: 600, margin: "0 auto" }}>{error}</div>
        </div>
      )}

      {success && (
        <div style={{ 
          marginBottom: 24, 
          padding: 28, 
          background: "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
          borderRadius: 16,
          color: "#065f46",
          border: "2px solid #10b981",
          boxShadow: "0 8px 24px rgba(16, 185, 129, 0.4), 0 0 0 4px rgba(16, 185, 129, 0.1)",
          textAlign: "center",
          animation: "slideDown 0.4s ease-out"
        }}>
          <div style={{ fontSize: 48, marginBottom: 12, animation: "pulse 0.6s ease-in-out" }}>✅</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 6, color: "#065f46" }}>Goals Saved Successfully!</div>
          <div style={{ fontSize: 15, color: "#047857", fontWeight: 500, marginBottom: 12 }}>
            Your daily nutrition targets have been updated.
          </div>
          <Link 
            href="/dashboard"
            style={{
              display: "inline-block",
              padding: "10px 20px",
              background: "#10b981",
              color: "#fff",
              borderRadius: 10,
              textDecoration: "none",
              fontSize: 14,
              fontWeight: 600,
              boxShadow: "0 2px 8px rgba(16, 185, 129, 0.3)"
            }}
          >
            📊 View Progress
          </Link>
        </div>
      )}

      {!loading && (
        <div style={{ 
          padding: 32, 
          background: "#ffffff", 
          borderRadius: 16, 
          boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
          border: "1px solid #f1f5f9"
        }}>
          <p style={{ color: "#64748b", marginBottom: 24, fontSize: 15 }}>
            Set your daily nutrition targets. These will be used to track your progress.
          </p>

          {/* Calorie Calculator Info */}
          {protein || carbs || fat ? (
            <div style={{ 
              marginBottom: 24, 
              padding: 20, 
              background: "linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)",
              borderRadius: 12,
              border: "2px solid #8b5cf6",
              boxShadow: "0 2px 8px rgba(139, 92, 246, 0.2)"
            }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: "#5b21b6", marginBottom: 8 }}>
                🧮 Calculated Minimum Calories
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#6d28d9", marginBottom: 8 }}>
                {calculateMinCalories()} kcal
              </div>
              <div style={{ fontSize: 13, color: "#7c3aed", lineHeight: 1.6 }}>
                Based on: Protein ({protein || 0}g × 4) + Carbs ({carbs || 0}g × 4) + Fat ({fat || 0}g × 9)
              </div>
              <div style={{ fontSize: 12, color: "#6d28d9", marginTop: 8, fontStyle: "italic" }}>
                💡 Your calorie goal must be at least this amount
              </div>
            </div>
          ) : null}

          {/* Main Macros */}
          <div style={{ marginBottom: 32 }}>
            <h3 style={{ fontSize: 18, marginBottom: 20, fontWeight: 600, color: "#1e293b" }}>Main Macros</h3>
            
            {/* Calories - Limited Width */}
            <div style={{ marginBottom: 20, maxWidth: 320 }}>
              <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#475569", marginBottom: 8 }}>
                Calories (kcal) {protein || carbs || fat ? (
                  <span style={{ 
                    fontSize: 12, 
                    fontWeight: 600, 
                    color: parseInt(calories) >= calculateMinCalories() ? "#22c55e" : "#ef4444",
                    marginLeft: 4
                  }}>
                    {parseInt(calories) >= calculateMinCalories() ? "✓" : `⚠️ min ${calculateMinCalories()}`}
                  </span>
                ) : null}
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="2000"
                  min={calculateMinCalories()}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 10,
                    border: calories && parseInt(calories) < calculateMinCalories() ? "2px solid #ef4444" : "2px solid #e2e8f0",
                    fontSize: 15,
                    color: "#1e293b",
                    outline: "none",
                    transition: "all 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = calories && parseInt(calories) < calculateMinCalories() ? "#ef4444" : "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = calories && parseInt(calories) < calculateMinCalories() ? "#ef4444" : "#e2e8f0"}
                />
                {protein && carbs && fat && (
                  <button
                    type="button"
                    onClick={() => setCalories(calculateMinCalories().toString())}
                    style={{
                      padding: "12px 16px",
                      borderRadius: 10,
                      border: "1px solid #8b5cf6",
                      background: "#ffffff",
                      color: "#8b5cf6",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      transition: "all 0.2s"
                    }}
                    title="Set calories to calculated minimum"
                  >
                    🧮 Auto
                  </button>
                )}
              </div>
            </div>

            {/* Protein, Carbs, Fat - Same Row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 20 }}>
              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#475569", marginBottom: 8 }}>
                  Protein (g)
                </label>
                <input
                  type="number"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  placeholder="150"
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 10,
                    border: "2px solid #e2e8f0",
                    fontSize: 15,
                    color: "#1e293b",
                    outline: "none",
                    transition: "all 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = "#e2e8f0"}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#475569", marginBottom: 8 }}>
                  Carbs (g)
                </label>
                <input
                  type="number"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  placeholder="250"
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 10,
                    border: "2px solid #e2e8f0",
                    fontSize: 15,
                    color: "#1e293b",
                    outline: "none",
                    transition: "all 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = "#e2e8f0"}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#475569", marginBottom: 8 }}>
                  Fat (g)
                </label>
                <input
                  type="number"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  placeholder="65"
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 10,
                    border: "2px solid #e2e8f0",
                    fontSize: 15,
                    color: "#1e293b",
                    outline: "none",
                    transition: "all 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = "#e2e8f0"}
                />
              </div>
            </div>
          </div>

          {/* Optional Nutrients */}
          <div style={{ marginBottom: 32 }}>
            <h3 style={{ fontSize: 18, marginBottom: 20, fontWeight: 600, color: "#1e293b" }}>Optional Nutrients</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 20 }}>
              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#475569", marginBottom: 8 }}>
                  Fiber (g)
                </label>
                <input
                  type="number"
                  value={fiber}
                  onChange={(e) => setFiber(e.target.value)}
                  placeholder="30"
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 10,
                    border: "2px solid #e2e8f0",
                    fontSize: 15,
                    color: "#1e293b",
                    outline: "none",
                    transition: "all 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = "#e2e8f0"}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#475569", marginBottom: 8 }}>
                  Sugar (g)
                </label>
                <input
                  type="number"
                  value={sugar}
                  onChange={(e) => setSugar(e.target.value)}
                  placeholder="50"
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 10,
                    border: "2px solid #e2e8f0",
                    fontSize: 15,
                    color: "#1e293b",
                    outline: "none",
                    transition: "all 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = "#e2e8f0"}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#475569", marginBottom: 8 }}>
                  Sodium (mg)
                </label>
                <input
                  type="number"
                  value={sodium}
                  onChange={(e) => setSodium(e.target.value)}
                  placeholder="2300"
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 10,
                    border: "2px solid #e2e8f0",
                    fontSize: 15,
                    color: "#1e293b",
                    outline: "none",
                    transition: "all 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "#667eea"}
                  onBlur={(e) => e.target.style.borderColor = "#e2e8f0"}
                />
              </div>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving || !calories || !protein || !carbs || !fat}
            style={{
              padding: "14px 32px",
              borderRadius: 12,
              border: "none",
              background: saving || !calories || !protein || !carbs || !fat ? "#cbd5e1" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "#fff",
              fontSize: 16,
              fontWeight: 600,
              cursor: saving || !calories || !protein || !carbs || !fat ? "not-allowed" : "pointer",
              boxShadow: saving || !calories || !protein || !carbs || !fat ? "none" : "0 4px 16px rgba(102, 126, 234, 0.3)",
              transition: "all 0.2s"
            }}
          >
            {saving ? "💾 Saving..." : "💾 Save Goals"}
          </button>

          <div style={{ 
            marginTop: 20, 
            padding: 16, 
            background: "#f8fafc", 
            borderRadius: 10,
            border: "1px solid #e2e8f0"
          }}>
            <p style={{ color: "#64748b", fontSize: 13, margin: 0, lineHeight: 1.6 }}>
              ℹ️ <strong>Note:</strong> All main macros are required. Calories must be at least the sum of: 
              <br />
              • Protein (g) × 4 + Carbs (g) × 4 + Fat (g) × 9
              <br />
              Use the <strong>🧮 Auto</strong> button to calculate the minimum automatically.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

