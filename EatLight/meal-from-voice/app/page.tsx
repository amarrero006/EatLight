// app/page.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { useSession, signIn, signOut } from "next-auth/react";
import Link from "next/link";

/** Prefer base MIME types (no ";codecs=..."). */
function pickAudioMime() {
  const candidates = ["audio/webm", "audio/mp4", "audio/mpeg", "audio/wav"];
  for (const c of candidates) {
    // @ts-ignore
    if (window.MediaRecorder && MediaRecorder.isTypeSupported?.(c)) return c;
  }
  return ""; // let browser choose default
}

/** Drop codec suffixes like "audio/webm;codecs=opus" → "audio/webm". */
function baseMime(m?: string) {
  return (m || "").split(";")[0] || "";
}

/** Map MIME → sensible file extension. */
function extFor(mime: string) {
  if (mime.includes("mp4")) return "m4a";
  if (mime.includes("mpeg")) return "mp3";
  if (mime.includes("wav")) return "wav";
  return "webm";
}

export default function Home() {
  const { data: session, status } = useSession();
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [nutrition, setNutrition] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [processing, setProcessing] = useState(false);
  const [inputSource, setInputSource] = useState<"voice" | "text">("voice");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const chosenMimeRef = useRef<string>("");

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function onGo() {
    setError(null);
    setTranscript("");
    setNutrition(null);
    setInputSource("voice");

    if (!recording) {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("This browser does not support audio recording.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const preferred = pickAudioMime();
        chosenMimeRef.current = preferred;

        const mr = new MediaRecorder(stream, preferred ? { mimeType: preferred } : undefined);
        chunksRef.current = [];

        mr.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };

        mr.onstop = async () => {
          try {
            const recordedTypeRaw = (mediaRecorderRef.current?.mimeType as string) || preferred || "";
            const recordedType = baseMime(recordedTypeRaw);
            const safeType = recordedType || "audio/webm";
            const ext = extFor(safeType);

            const blob = new Blob(chunksRef.current, { type: safeType });
            const fd = new FormData();
            fd.append("file", new File([blob], `meal.${ext}`, { type: safeType }));

            const res = await fetch("/api/meal-from-voice", { method: "POST", body: fd });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Request failed");

            setTranscript(json.transcript || "");
            setNutrition(json.nutrition || null);
          } catch (err: any) {
            setError(err?.message ?? "Failed to process audio");
          } finally {
            setRecording(false);
            mediaRecorderRef.current?.stream.getTracks().forEach((t) => t.stop());
            mediaRecorderRef.current = null;
          }
        };

        mediaRecorderRef.current = mr;
        mr.start();
        setRecording(true);

        // Auto-stop after 8 seconds for demo
        setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
            mediaRecorderRef.current.stop();
          }
        }, 8000);
      } catch (err: any) {
        setError(err?.message ?? "Microphone permission denied or unsupported browser");
      }
    } else {
      mediaRecorderRef.current?.stop();
    }
  }

  async function onTextSubmit() {
    if (!textInput.trim()) {
      setError("Please enter a meal description");
      return;
    }
    setError(null);
    setTranscript("");
    setNutrition(null);
    setInputSource("text");
    setProcessing(true);

    try {
      const res = await fetch("/api/meal-from-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Request failed");

      setTranscript(textInput.trim());
      setNutrition(json.nutrition || null);
      setTextInput(""); // Clear input after successful submission
    } catch (err: any) {
      setError(err?.message ?? "Failed to process text");
    } finally {
      setProcessing(false);
    }
  }

  async function onSave() {
    console.log("🔵 onSave called!");
    
    if (!nutrition?.totals) {
      console.log("🔴 No nutrition.totals, returning");
      return;
    }
    if (!session?.user) {
      console.log("🔴 No session.user, returning");
      setError("Please sign in to save meals.");
      return;
    }
    
    console.log("✅ Checks passed, setting saving state");
    setSaving(true);
    setError(null);
    
    console.log("📤 Attempting to save meal...", {
      session: session?.user,
      nutrition: nutrition?.totals,
      source: inputSource,
    });
    
    try {
      const payload = {
        transcript,
        mealName: nutrition.meal_name,
        totals: {
          calories: nutrition.totals.calories_kcal,
          protein: nutrition.totals.protein_g,
          carbs: nutrition.totals.carbs_g,
          fat: nutrition.totals.fat_g,
          fiber: nutrition.totals.fiber_g,
          sugar: nutrition.totals.sugar_g,
          sodium: nutrition.totals.sodium_mg,
        },
        nutritionJson: nutrition,
        source: inputSource,
      };
      
      console.log("📦 Sending payload:", payload);
      
      // Create an AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.error("⏰ Request timeout after 30 seconds");
        controller.abort();
      }, 30000);
      
      console.log("🚀 Initiating fetch to /api/meals...");
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // Ensure cookies are sent
        body: JSON.stringify(payload),
        signal: controller.signal,
      }).finally(() => {
        console.log("🏁 Fetch completed, clearing timeout");
        clearTimeout(timeoutId);
      });
      
      console.log("📨 Response received! Status:", res.status, res.statusText);
      
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        console.error("❌ Save failed:", j);
        throw new Error(j.error || "Save failed");
      }
      
      const result = await res.json();
      console.log("✅ Save successful:", result);
      
      // Show success message
      alert("Meal saved successfully! 🎉\n\nView your daily totals in the 'Today's Totals' tab.");
      
      // Reset to initial state
      setTranscript("");
      setNutrition(null);
      setTextInput("");
      setError(null);
      setInputSource("voice");
      
      console.log("🔄 Reset to initial state");
    } catch (e: any) {
      console.error("💥 Save error:", e);
      if (e.name === "AbortError") {
        setError("Request timed out - please try again");
      } else {
        setError(e?.message ?? "Save failed");
      }
    } finally {
      console.log("🔄 Resetting saving state");
      setSaving(false);
    }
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
            📝 Log Meal
          </div>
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

        {/* User Auth Info */}
        <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <p style={{ margin: 0, flex: "1 1 auto", minWidth: "200px", color: "#64748b", fontSize: 15, lineHeight: 1.6 }}>
            Click <strong style={{ color: "#1e293b" }}>Go</strong> to record, or type your meal below.
          </p>
          
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {status === "loading" ? (
              <span style={{ color: "#94a3b8", fontSize: 14 }}>Loading...</span>
            ) : session ? (
              <>
                <span style={{ color: "#475569", fontSize: 14, whiteSpace: "nowrap" }}>
                  {session.user?.email || session.user?.name || "you"}
                </span>
                <button
                  onClick={() => signOut()}
                  style={{ 
                    padding: "8px 16px", 
                    borderRadius: 8, 
                    border: "1px solid #e2e8f0", 
                    background: "#ffffff", 
                    fontSize: 14, 
                    whiteSpace: "nowrap", 
                    cursor: "pointer",
                    color: "#64748b",
                    fontWeight: 500,
                    transition: "all 0.2s"
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  console.log("🔵 Home page: Sign in clicked - redirecting to GitHub");
                  signIn("github", { redirect: true });
                }}
                style={{ 
                  padding: "8px 16px", 
                  borderRadius: 8, 
                  border: "none", 
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  fontSize: 14, 
                  whiteSpace: "nowrap", 
                  cursor: "pointer",
                  color: "#fff",
                  fontWeight: 600,
                  boxShadow: "0 2px 8px rgba(102, 126, 234, 0.3)"
                }}
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Voice Recording Section */}
      <div style={{ 
        marginBottom: 32, 
        padding: 24, 
        background: "#ffffff", 
        borderRadius: 16, 
        boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
        border: "1px solid #f1f5f9"
      }}>
        <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 600, color: "#1e293b", display: "flex", alignItems: "center", gap: 8 }}>
          🎤 Voice Recording
        </h3>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button
            onClick={onGo}
            disabled={processing}
            style={{
              padding: "14px 28px",
              borderRadius: 12,
              border: "none",
              background: processing ? "#cbd5e1" : recording ? "linear-gradient(135deg, #f43f5e 0%, #dc2626 100%)" : "linear-gradient(135deg, #10b981 0%, #059669 100%)",
              color: "white",
              fontSize: 16,
              fontWeight: 600,
              cursor: processing ? "not-allowed" : "pointer",
              boxShadow: recording ? "0 4px 16px rgba(244, 63, 94, 0.3)" : "0 4px 16px rgba(16, 185, 129, 0.3)",
              transition: "all 0.2s"
            }}
          >
            {recording ? "⏹ Stop" : "⏺ Go"}
          </button>
          <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>
            {recording ? "🔴 Recording... (auto-stops after 8s)" : "Click to start recording"}
          </span>
        </div>
      </div>

      {/* Text Input Section */}
      <div style={{ 
        marginBottom: 32, 
        padding: 24, 
        background: "#ffffff", 
        borderRadius: 16, 
        boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
        border: "1px solid #f1f5f9"
      }}>
        <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 600, color: "#1e293b", display: "flex", alignItems: "center", gap: 8 }}>
          ✍️ Type Your Meal
        </h3>
        <div style={{ display: "flex", gap: 8, flexDirection: "column" }}>
          <textarea
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                onTextSubmit();
              }
            }}
            disabled={recording || processing}
            placeholder="e.g., I had a grilled chicken salad with olive oil dressing, and a side of sweet potato..."
            style={{
              padding: 16,
              borderRadius: 12,
              border: "2px solid #e2e8f0",
              fontSize: 15,
              fontFamily: "inherit",
              resize: "vertical",
              minHeight: 100,
              color: "#1e293b",
              lineHeight: 1.6,
              transition: "all 0.2s",
              outline: "none"
            }}
            onFocus={(e) => e.target.style.borderColor = "#667eea"}
            onBlur={(e) => e.target.style.borderColor = "#e2e8f0"}
          />
          <button
            onClick={onTextSubmit}
            disabled={recording || processing || !textInput.trim()}
            style={{
              padding: "14px 28px",
              borderRadius: 12,
              border: "none",
              background: recording || processing || !textInput.trim() ? "#cbd5e1" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "white",
              fontSize: 16,
              fontWeight: 600,
              cursor: recording || processing || !textInput.trim() ? "not-allowed" : "pointer",
              alignSelf: "flex-start",
              boxShadow: recording || processing || !textInput.trim() ? "none" : "0 4px 16px rgba(102, 126, 234, 0.3)",
              transition: "all 0.2s"
            }}
          >
            {processing ? "⏳ Processing..." : "✨ Analyze Meal"}
          </button>
          <span style={{ color: "#94a3b8", fontSize: 13, fontWeight: 500 }}>
            💡 Tip: Press Cmd/Ctrl + Enter to submit
          </span>
        </div>
      </div>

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

      {transcript && (
        <section style={{ 
          marginTop: 32, 
          padding: 24, 
          background: "#ffffff", 
          borderRadius: 16, 
          boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
          border: "1px solid #f1f5f9"
        }}>
          <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 600, color: "#1e293b" }}>📝 Your Meal Description</h3>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              background: "#f8fafc",
              padding: 16,
              borderRadius: 12,
              color: "#475569",
              fontSize: 14,
              lineHeight: 1.6,
              border: "1px solid #e2e8f0"
            }}
          >
            {transcript}
          </pre>
        </section>
      )}

      {nutrition && (
        <section style={{ 
          marginTop: 32, 
          padding: 24, 
          background: "#ffffff", 
          borderRadius: 16, 
          boxShadow: "0 1px 3px rgba(0,0,0,0.05), 0 10px 30px rgba(0,0,0,0.03)",
          border: "1px solid #f1f5f9"
        }}>
          <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 600, color: "#1e293b" }}>🥗 Nutrition Analysis</h3>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              background: "#f8fafc",
              padding: 16,
              borderRadius: 12,
              color: "#475569",
              fontSize: 13,
              lineHeight: 1.6,
              border: "1px solid #e2e8f0",
              marginBottom: 20
            }}
          >
            {JSON.stringify(nutrition, null, 2)}
          </pre>

          <button
            disabled={saving || !session}
            onClick={onSave}
            title={!session ? "Sign in to save" : ""}
            style={{
              padding: "14px 28px",
              borderRadius: 12,
              border: "none",
              background: !session || saving ? "#cbd5e1" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "#fff",
              fontSize: 16,
              fontWeight: 600,
              cursor: !session || saving ? "not-allowed" : "pointer",
              boxShadow: !session || saving ? "none" : "0 4px 16px rgba(102, 126, 234, 0.3)",
              transition: "all 0.2s"
            }}
          >
            {saving ? "💾 Saving..." : "💾 Save to my day"}
          </button>

          <p style={{ color: "#94a3b8", fontSize: 13, marginTop: 12, fontStyle: "italic" }}>
            ℹ️ Estimates only. Not medical advice.
          </p>
        </section>
      )}
    </main>
  );
}
