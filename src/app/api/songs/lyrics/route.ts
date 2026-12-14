import { NextRequest, NextResponse } from "next/server";

const YT_MUSIC_API_URL = process.env.YT_MUSIC_API_URL;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const video_id = searchParams.get("video_id");

    if (!video_id) {
      return NextResponse.json(
        { error: "video_id parameter is required" },
        { status: 400 },
      );
    }

    const response = await fetch(
      `${YT_MUSIC_API_URL}/lyrics?videoId=${encodeURIComponent(video_id)}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      },
    );

    // The service answers 404 when a song has no timestamped lyrics
    if (response.status === 404) {
      return NextResponse.json(
        { error: "No lyrics available for this song" },
        { status: 404 },
      );
    }

    if (!response.ok) {
      throw new Error(`External API responded with status: ${response.status}`);
    }

    const data = await response.json();

    // Older service builds sent errors as HTTP 200 with an error-shaped body;
    // never pass those through as lyrics.
    if (!Array.isArray(data?.lyrics)) {
      throw new Error(
        `Unexpected lyrics payload: ${JSON.stringify(data).slice(0, 200)}`,
      );
    }

    return NextResponse.json({ data: data });
  } catch (error) {
    console.error("Error in songs lyrics proxy:", error);
    return NextResponse.json(
      { error: "Lyrics service unavailable" },
      { status: 502 },
    );
  }
}
