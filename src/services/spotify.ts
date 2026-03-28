type SpotifyBasicMetadata = {
    sourceUrl: string;
    title: string | null;
    artist: string | null;
    thumbnailUrl: string | null;
    spotifyUrl: string;
    searchQuery: string;
  };
  
  type SpotifyOEmbedResponse = {
    title?: string;
    author_name?: string;
    thumbnail_url?: string;
  };
  
  export async function getSpotifyMetadata(url: string): Promise<SpotifyBasicMetadata> {
    const endpoint = `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`;
  
    const res = await fetch(endpoint, {
      headers: {
        "accept": "application/json",
      },
    });
  
    if (!res.ok) {
      throw new Error(`Spotify metadata fetch failed: ${res.status} ${res.statusText}`);
    }
  
    const data = (await res.json()) as SpotifyOEmbedResponse;
  
    const title = data.title?.trim() || null;
    const artist = data.author_name?.trim() || null;
    const thumbnailUrl = data.thumbnail_url?.trim() || null;
  
    const parts = [artist, title].filter(Boolean);
    const searchQuery = parts.length ? parts.join(" - ") : title || url;
  
    return {
      sourceUrl: url,
      title,
      artist,
      thumbnailUrl,
      spotifyUrl: url,
      searchQuery,
    };
  }
  
  export function isSpotifyUrl(url: string): boolean {
    return /open\.spotify\.com\/(track|album|playlist|artist)\//i.test(url);
  }