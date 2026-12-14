import { useSearchResults } from "@/contexts/SearchResultsContext";
import SongCard from "../items/SongCard";
import { useRouter } from "next/navigation";
import { SongData } from "../../../types/SongTypes/Song";

export default function ResultsList() {
  const { results } = useSearchResults();
  const router = useRouter();

  const handlePlay = (videoId: string) => {
    router.push(`/song/${videoId}`);
  };

  return (
    <ul className="flex flex-col gap-4">
      {results.map((song: SongData) => {
        // Transform SongData to Song type
        const songForCard = {
          ...song,
          artists: song.artists,
          duration: song.duration || "",
          isExplicit: song.isExplicit || false,
          timesShared: song.timesShared || 0,
          lyrics: song.lyrics,
        };

        return (
          <li key={song.videoId}>
            <SongCard
              song={songForCard}
              handlePlay={() => handlePlay(song.videoId)}
            ></SongCard>
          </li>
        );
      })}
    </ul>
  );
}
