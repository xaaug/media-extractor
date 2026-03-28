const supportedHosts = [
  "youtube.com",
  "youtu.be",
  "music.youtube.com",
  "tiktok.com",
  "vm.tiktok.com",
  "instagram.com",
  "www.instagram.com",
  "open.spotify.com",
  "spotify.com"
];

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function inferExtractor(urlString: string): "spotify" | "ytdlp" {
  const url = new URL(urlString);
  if (url.hostname.includes("spotify.com")) return "spotify";
  return "ytdlp";
}

export function isProbablySupported(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    return supportedHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}
