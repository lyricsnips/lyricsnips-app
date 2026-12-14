import { NextRequest, NextResponse } from "next/server";

// gemini-2.0-flash (and 2.5-flash for new keys) were retired, and newer models
// are served through the Interactions API rather than :generateContent.
// https://aistudio.google.com/docs/interactions-overview
const GEMINI_INTERACTIONS_URL =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

interface LyricText {
  text?: string;
}

interface SongInfo {
  title?: string;
  author?: string;
  channel?: { name?: string };
}

interface RequestBody {
  query: string;
  context: LyricText[] | null;
  selectedLyrics: LyricText[] | null;
  songInfo: SongInfo | null;
}

interface InteractionStep {
  type: string;
  content?: Array<{ type: string; text?: string }>;
}

interface InteractionResponse {
  status?: string;
  steps?: InteractionStep[];
  error?: { message?: string };
}

const joinLyrics = (lyrics: LyricText[] | null | undefined) =>
  lyrics?.length
    ? lyrics
        .map((lyric) => lyric.text)
        .filter(Boolean)
        .join(" ")
    : "";

export async function POST(req: NextRequest) {
  const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GOOGLE_GEMINI_API_KEY is not set");
    return NextResponse.json(
      { error: "AI is not configured", success: false },
      { status: 500 },
    );
  }

  try {
    const { query, context, selectedLyrics, songInfo } =
      (await req.json()) as RequestBody;

    if (!query?.trim()) {
      return NextResponse.json(
        { error: "query is required", success: false },
        { status: 400 },
      );
    }

    const title = songInfo?.title || "Unknown";
    const artist = songInfo?.channel?.name || songInfo?.author || "Unknown";

    const prompt = `
You are a music expert assistant. Answer questions about lyrics and songs concisely.

Song: "${title}" by ${artist}

Full Lyrics Context: ${joinLyrics(context) || "Not available"}

Selected Lyrics (User's focus): ${joinLyrics(selectedLyrics) || "None selected"}

User Question: ${query}

Instructions:
- Answer in 2-4 sentences maximum
- Focus on the selected lyrics if provided
- If the question is unrelated to the song/lyrics, politely decline
- Be helpful but concise
- Use simple, clear language
`;

    const response = await fetch(GEMINI_INTERACTIONS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({ model: GEMINI_MODEL, input: prompt, store: false }),
    });

    const interaction = (await response.json()) as InteractionResponse;

    if (!response.ok) {
      throw new Error(
        `Gemini responded with ${response.status}: ${interaction.error?.message ?? "unknown error"}`,
      );
    }

    const text = (interaction.steps ?? [])
      .filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .filter((part) => part.type === "text" && part.text)
      .map((part) => part.text)
      .join("")
      .trim();

    if (!text) {
      throw new Error(
        `Gemini returned no text (status: ${interaction.status ?? "unknown"})`,
      );
    }

    return NextResponse.json({ answer: text, success: true });
  } catch (error) {
    console.error("Error in chat API:", error);
    return NextResponse.json(
      { error: "Failed to generate response", success: false },
      { status: 502 },
    );
  }
}
