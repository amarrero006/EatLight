// app/api/meal-from-voice/route.ts
import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge"; // Edge has global File/Blob

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let text = "";

    // Handle JSON text input
    if (contentType.includes("application/json")) {
      const body = await req.json();
      text = body.text || "";
      if (!text.trim()) {
        return NextResponse.json({ error: "No text provided" }, { status: 400 });
      }
    } else {
      // Handle FormData audio file
      const form = await req.formData();
      const file = form.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "No audio file uploaded" }, { status: 400 });
      }

      // 1) Speech-to-Text
      const tr = await client.audio.transcriptions.create({
        file, // File is supported in Edge
        model: "gpt-4o-mini-transcribe", // or 'whisper-1'
      });

      text = (tr as any).text ?? (tr as any).output_text ?? "";
      if (!text) return NextResponse.json({ error: "Empty transcript" }, { status: 422 });
    }

    // 2) Nutrition (STRICT schema: every object locked; required lists all keys)
const tools = [
  {
    type: "function" as const,
    function: {
      name: "return_nutrition_estimate",
      description: "Return a rough per-serving nutrition estimate for the described meal.",
      strict: false,
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          meal_name: { type: "string" },
          totals: {
            type: "object",
            additionalProperties: false,
            properties: {
              calories_kcal: { type: "number" },
              protein_g:     { type: "number" },
              carbs_g:       { type: "number" },
              fat_g:         { type: "number" },
              fiber_g:       { type: "number" },
              sugar_g:       { type: "number" },
              sodium_mg:     { type: "number" }
            },
            // With strict:true, required must include *every* key in properties:
            required: [
              "calories_kcal",
              "protein_g",
              "carbs_g",
              "fat_g",
              "fiber_g",
              "sugar_g",
              "sodium_mg"
            ]
          },
          assumptions: {
            type: "array",
            items: { type: "string" }
          }
        },
        // Root object also needs all keys listed here:
        required: ["meal_name", "totals", "assumptions"]
      }
    }
  }
];

    const comp = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: "You are a nutrition estimator. Return one per-serving estimate. Avoid medical advice." },
        { role: "user", content: `Meal (from transcript): """${text}"""` },
      ],
      tools,
      tool_choice: { type: "function", function: { name: "return_nutrition_estimate" } },
    });

    const call = comp.choices[0]?.message?.tool_calls?.[0];
    const nutrition = call ? JSON.parse(call.function.arguments) : null;

    return NextResponse.json({ transcript: text, nutrition });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Server error" }, { status: 500 });
  }
}
