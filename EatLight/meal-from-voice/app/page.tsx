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
            📝 Log Meal
          </div>
          <Link
            href="/dashboard"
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
            📊 Today's Totals
          </Link>
        </div>

        {/* User Auth Info */}
        <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", marginBottom: 16 }}>
          <p style={{ margin: 0, flex: "1 1 auto", minWidth: "200px" }}>
            Click <strong>Go</strong> to record your meal description, or type it below.
          </p>
          
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {status === "loading" ? (
              <span style={{ color: "#6b7280", fontSize: 14 }}>Checking session…</span>
            ) : session ? (
              <>
                <span style={{ color: "#111827", fontSize: 14, whiteSpace: "nowrap" }}>
                  {session.user?.email || session.user?.name || "you"}
                </span>
                <button
                  onClick={() => signOut()}
                  style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff", fontSize: 14, whiteSpace: "nowrap", cursor: "pointer" }}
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
                style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff", fontSize: 14, whiteSpace: "nowrap", cursor: "pointer" }}
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Voice Recording Section */}
      <div style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 16, marginBottom: 8, fontWeight: 600 }}>🎤 Voice Recording</h3>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            onClick={onGo}
            disabled={processing}
            style={{
              padding: "12px 20px",
              borderRadius: 8,
              border: "none",
              background: processing ? "#9ca3af" : recording ? "#ef4444" : "#10b981",
              color: "white",
              fontSize: 16,
              cursor: processing ? "not-allowed" : "pointer",
            }}
          >
            {recording ? "Stop" : "Go"}
          </button>
          <span style={{ color: "#6b7280", fontSize: 14 }}>
            {recording ? "Recording... (auto-stops after 8s)" : "Click to start recording"}
          </span>
        </div>
      </div>

      {/* Text Input Section */}
      <div style={{ marginBottom: 24 }}>
        <h3 style={{ fontSize: 16, marginBottom: 8, fontWeight: 600 }}>✍️ Type Your Meal</h3>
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
              padding: 12,
              borderRadius: 8,
              border: "1px solid #e5e7eb",
              fontSize: 14,
              fontFamily: "inherit",
              resize: "vertical",
              minHeight: 80,
              color: "#000",
            }}
          />
          <button
            onClick={onTextSubmit}
            disabled={recording || processing || !textInput.trim()}
            style={{
              padding: "12px 20px",
              borderRadius: 8,
              border: "none",
              background: recording || processing || !textInput.trim() ? "#9ca3af" : "#3b82f6",
              color: "white",
              fontSize: 16,
              cursor: recording || processing || !textInput.trim() ? "not-allowed" : "pointer",
              alignSelf: "flex-start",
            }}
          >
            {processing ? "Processing..." : "Analyze Meal"}
          </button>
          <span style={{ color: "#6b7280", fontSize: 13 }}>
            Tip: Press Cmd/Ctrl + Enter to submit
          </span>
        </div>
      </div>

      {error && (
        <div style={{ marginTop: 8, color: "#b91c1c" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {transcript && (
        <section style={{ marginTop: 24 }}>
          <h3>Your Meal Description</h3>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              background: "#f8fafc",
              padding: 12,
              borderRadius: 8,
              color: "#000",
            }}
          >
            {transcript}
          </pre>
        </section>
      )}

      {nutrition && (
        <section style={{ marginTop: 24 }}>
          <h3>Nutrition (rough estimate)</h3>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              background: "#f8fafc",
              padding: 12,
              borderRadius: 8,
              color: "#000",
            }}
          >
            {JSON.stringify(nutrition, null, 2)}
          </pre>

          <div style={{ marginTop: 12 }}>
            <button
              disabled={saving || !session}
              onClick={onSave}
              title={!session ? "Sign in to save" : ""}
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "none",
                background: !session ? "#9ca3af" : "#3b82f6",
                color: "#fff",
              }}
            >
              {saving ? "Saving..." : "Save to my day"}
            </button>
          </div>

          <p style={{ color: "#6b7280", fontSize: 13, marginTop: 8 }}>Estimates only. Not medical advice.</p>
        </section>
      )}
    </main>
  );
}
