import { NextRequest, NextResponse } from "next/server";

interface SongInfoResponse {
  videoId: string;
  title: string;
  channel: { name: string };
}

// Auto-generated YouTube Music channels are named "<Artist> - Topic"
const cleanChannelName = (name: string) => name.replace(/\s+-\s+Topic$/i, "");

// SerpAPI (free plan: 250 searches/month) can fail or answer without the
// fields we need, e.g. once the monthly quota runs out.
async function fromSerpApi(videoId: string): Promise<SongInfoResponse | null> {
  const apiKey = process.env.SERP_API_KEY;
  if (!apiKey) return null;

  try {
    const response = await fetch(
      `https://serpapi.com/search.json?engine=youtube_video&v=${encodeURIComponent(videoId)}&api_key=${apiKey}`,
    );
    if (!response.ok) {
      console.error(`SerpAPI responded with status: ${response.status}`);
      return null;
    }

    const data = await response.json();
    if (data?.error || !data?.title || !data?.channel?.name) {
      console.error("SerpAPI returned no usable song info:", data?.error);
      return null;
    }

    return {
      videoId,
      title: data.title,
      channel: { name: cleanChannelName(data.channel.name) },
    };
  } catch (error) {
    console.error("SerpAPI request failed:", error);
    return null;
  }
}

// YouTube oEmbed: free, no key, returns the title and channel name
async function fromOEmbed(videoId: string): Promise<SongInfoResponse | null> {
  try {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const response = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
    );
    if (!response.ok) return null;

    const data = await response.json();
    if (!data?.title || !data?.author_name) return null;

    return {
      videoId,
      title: data.title,
      channel: { name: cleanChannelName(data.author_name) },
    };
  } catch (error) {
    console.error("YouTube oEmbed request failed:", error);
    return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await params;

  if (!videoId) {
    return NextResponse.json({ error: "videoId is required" }, { status: 400 });
  }

  const songInfo = (await fromSerpApi(videoId)) ?? (await fromOEmbed(videoId));

  if (!songInfo) {
    return NextResponse.json(
      { error: "Song details not found" },
      { status: 404 },
    );
  }

  return NextResponse.json(songInfo);
}
