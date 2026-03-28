# Media Extraction API (TypeScript + Fastify)

A public-content MVP API for:
- YouTube videos and playlists
- TikTok videos and collections
- Instagram public post/reel URLs that do not require cookies
- Spotify public tracks, albums, playlists, and artists via `spotdl` (matched to YouTube/YouTube Music and downloaded with metadata/cover art)

## Important reality check

This project intentionally stays on **public content only**. Some platforms change frequently, and yt-dlp itself warns that support can break at any time; the supported-sites list includes extractors for Instagram, TikTok collections, and YouTube playlists/search URLs, but also notes that not every listed extractor is guaranteed to work all the time. Spotify downloading here is delegated to spotDL, which downloads Spotify songs and playlists with album art and metadata by matching to YouTube. citeturn362374view2turn442853view0turn442853view1turn442853view2turn362374view0turn362374view1turn281843view0turn281843view2

## What you need installed

- Node.js 20+
- Python 3.11+
- `ffmpeg`
- `yt-dlp`
- `spotdl`

### Install the binaries

```bash
python -m pip install -U yt-dlp spotdl
```

For ffmpeg:
- macOS: `brew install ffmpeg`
- Ubuntu/Debian: `sudo apt-get install ffmpeg`
- Windows: install ffmpeg and add it to PATH

## Step-by-step setup

```bash
mkdir media-extraction-api
cd media-extraction-api
# copy these files in
npm install
cp .env.example .env
npm run dev
```

Fastify’s TypeScript setup is a standard `fastify + typescript + @types/node` flow, and HTTPie supports JSON request items like `name=value`, raw JSON fields with `:=`, and file uploads with `@`. citeturn362374view3turn362374view4

## Environment variables

```env
PORT=8080
HOST=0.0.0.0
LOG_LEVEL=info
DOWNLOADS_DIR=./downloads
WORKER_CONCURRENCY=2
YTDLP_BIN=yt-dlp
SPOTDL_BIN=spotdl
FFMPEG_BIN=ffmpeg
```

## How the API works

```text
Client -> Fastify API -> in-memory queue -> worker -> yt-dlp / spotdl -> local storage -> file/result endpoints
```

## Endpoints

### 1) Health

`GET /health`

### 2) Extract metadata

`POST /api/extract`

Body:

```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
}
```

### 3) Create a processing job

`POST /api/process`

Body:

```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "intent": "video",
  "format": "best",
  "extractAudio": false,
  "includeThumbnail": true
}
```

For Spotify:

```json
{
  "url": "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b",
  "intent": "audio",
  "format": "mp3",
  "includeThumbnail": true
}
```

### 4) Read one job

`GET /api/job/:id`

### 5) List jobs

`GET /api/jobs`

### 6) Read completed output

`GET /api/result/:id`

### 7) Download one file from a completed job

`GET /api/file/:id/:filePath`

## HTTPie test commands

### Health

```bash
http GET :8080/health
```

### Extract YouTube metadata

```bash
http POST :8080/api/extract url=https://www.youtube.com/watch?v=dQw4w9WgXcQ
```

### Queue a YouTube video

```bash
http POST :8080/api/process \
  url=https://www.youtube.com/watch?v=dQw4w9WgXcQ \
  intent=video \
  format=best \
  includeThumbnail:=true
```

### Queue a YouTube playlist

```bash
http POST :8080/api/process \
  url='https://www.youtube.com/playlist?list=PLMC9KNkIncKtPzgY-5rmhvj7fax8fdxoj' \
  intent=video \
  format=best
```

### Queue a TikTok video

```bash
http POST :8080/api/process \
  url='https://www.tiktok.com/@scout2015/video/6718335390845095173' \
  intent=video \
  format=best
```

### Queue a TikTok collection

```bash
http POST :8080/api/process \
  url='https://www.tiktok.com/@username/collection/name-1234567890123456789' \
  intent=video \
  format=best
```

### Queue an Instagram reel or public post

```bash
http POST :8080/api/process \
  url='https://www.instagram.com/reel/CuE2WNQs6vH/' \
  intent=video \
  format=best
```

### Queue a Spotify track

```bash
http POST :8080/api/process \
  url='https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b' \
  intent=audio \
  format=mp3 \
  includeThumbnail:=true
```

### Queue a Spotify playlist

```bash
http POST :8080/api/process \
  url='https://open.spotify.com/playlist/37i9dQZF1E8UXBoz02kGID' \
  intent=audio \
  format=mp3 \
  includeThumbnail:=true
```

### Check a job

```bash
http GET :8080/api/job/<JOB_ID>
```

### Get result manifest

```bash
http GET :8080/api/result/<JOB_ID>
```

### Download one output file

```bash
http --download GET :8080/api/file/<JOB_ID>/<RELATIVE_PATH>
```

## Example test URLs

Use public test-style URLs like these:
- YouTube video: `https://www.youtube.com/watch?v=dQw4w9WgXcQ`
- YouTube playlist: `https://www.youtube.com/playlist?list=PLMC9KNkIncKtPzgY-5rmhvj7fax8fdxoj`
- TikTok video: `https://www.tiktok.com/@scout2015/video/6718335390845095173`
- Instagram reel: `https://www.instagram.com/reel/CuE2WNQs6vH/`
- Spotify track: `https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b`
- Spotify playlist: `https://open.spotify.com/playlist/37i9dQZF1E8UXBoz02kGID`

## Notes on Spotify behavior

This API does **not** download from Spotify’s own audio CDN. It routes Spotify URLs to `spotdl`, which in turn matches the content to YouTube/YouTube Music and downloads the audio with metadata/album art. spotDL documents direct `spotdl download <track|album|playlist|artist>` usage, supports `mp3/flac/ogg/opus/m4a/wav`, and can keep playlist numbering or retain track cover art for playlists. Higher-quality YouTube Music Premium downloads require cookies and are deliberately out of scope here. citeturn362374view1turn281843view2turn281843view3turn281843view0

## What this MVP intentionally does not include

- cookies / logged-in downloads
- pause/resume controls
- persistent queues
- S3/Supabase storage
- webhook notifications
- automatic zipping of multi-file jobs

## Next upgrades worth doing

1. Redis + BullMQ
2. S3 or Supabase storage
3. file TTL cleanup
4. signed download URLs
5. webhook callbacks
6. websocket job updates
