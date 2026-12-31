<h1 align="center">GitCast</h1>

<p align="center">
  <strong>Turn a live feed into an HLS stream and publish each update with a Git push.</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#inputs">Inputs</a> •
  <a href="#publishing">Git Publishing</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#worker">Cloudflare Worker</a> •
  <a href="#troubleshooting">Troubleshooting</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.9%2B-3776AB?style=flat-square&amp;logo=python&amp;logoColor=white" alt="Python 3.9+">
  <img src="https://img.shields.io/badge/FFmpeg-HLS-007808?style=flat-square&amp;logo=ffmpeg&amp;logoColor=white" alt="FFmpeg HLS">
  <img src="https://img.shields.io/badge/Git-publishing-F05032?style=flat-square&amp;logo=git&amp;logoColor=white" alt="Git publishing">
  <img src="https://img.shields.io/badge/status-experimental-805AD5?style=flat-square" alt="Experimental">
</p>

---

> [!WARNING]
> **Video stays in Git history.** Removing a segment from the live playlist leaves earlier commits intact. Use a dedicated repository, keep tests short, and publish only footage you can share publicly.

<a id="features"></a>

## ✨ Features

| Feature | What GitCast does |
| --- | --- |
| 🎥 **Live input** | Accepts an OBS broadcast, a local video file, or a live H.264 playlist |
| 📦 **Rolling HLS** | Keeps 12 segments in the playlist and retains the previous window for viewers catching up |
| 🌿 **Git publishing** | Commits the playlist and its segments together on a dedicated branch |
| ▶️ **Browser player** | Plays local or remote HLS using hls.js or native browser support |
| ☁️ **Optional Worker** | Serves a fresh playlist with segment URLs pinned to the exact GitHub commit |

---

<a id="quick-start"></a>

## 🚀 Quick Start

Try a silent test pattern locally before connecting a remote.

| Dependency | Used for |
| --- | --- |
| Python 3.9+ | CLI and local preview server |
| FFmpeg with libx264 | Test pattern, video encoding and HLS packaging |
| Git | Cloning and publishing |
| Node.js 24 and a Cloudflare account | Optional Worker deployment only |

### 1. Start the test pattern

```bash
git clone https://github.com/GitShikari/GitCast.git
cd GitCast
./gitcast
```

### 2. Open the player

In a second terminal, run this from the same GitCast directory.

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory live
```

Once the first segments appear, open [the browser player](http://localhost:8080/) or paste `http://localhost:8080/index.m3u8` into VLC. The player loads hls.js from jsDelivr.

Press **Ctrl+C** in each terminal to stop. Use a fresh `--output` directory for each new stream and point the preview server at that directory.

<a id="inputs"></a>

## 🎬 Inputs

| Source | Command |
| --- | --- |
| Local file | `./gitcast --input movie.mp4 --output movie` |
| OBS screen or webcam | `./gitcast --rtmp --output obs` |
| Live HLS | `./gitcast --hls 'https://example.org/live/variant.m3u8' --output relay` |

**OBS** — Start GitCast first. In OBS, choose **Custom**, enter `rtmp://127.0.0.1:1935/live` as the server and `stream` as the stream key.

**HLS** — Choose a live H.264 media playlist at the bitrate you want. GitCast copies the video without re-encoding and omits audio in this mode. Source keyframes determine segment lengths.

Add `--seconds 60` to limit a test to one minute. Run `./gitcast --help` for all options.

---

<a id="publishing"></a>

## 🌿 Git Publishing

Create a dedicated empty repository and configure Git authentication. Replace `OWNER/REPO` with the destination for the video.

```bash
./gitcast --seconds 60 --output "stream-$(date +%s)" \
  --remote https://github.com/OWNER/REPO.git
```

Add one of the input flags above to replace the test pattern. SSH URLs and absolute paths to local bare repositories also work.

> [!IMPORTANT]
> GitCast replaces the contents of the publishing branch on each run. It defaults to `gitcast-live` and refuses existing branches without a `.gitcast` marker. Use `--branch` to select another dedicated branch.

For a public GitHub repository, open this URL in VLC.

```text
https://raw.githubusercontent.com/OWNER/REPO/gitcast-live/index.m3u8
```

You can also pass the playlist URL to the local player using `http://localhost:8080/?src=https://raw.githubusercontent.com/OWNER/REPO/gitcast-live/index.m3u8`.

<a id="architecture"></a>

## 🧩 Architecture

```mermaid
flowchart TD
    A[OBS / File / HLS] --> B[FFmpeg]
    B --> C[GitCast]
    C -->|Playlist and segments| D[GitHub]
    C -.->|After push · playlist and commit ID| E[Optional Worker]
    E <-->|Latest playlist| F[Durable Object]
    E -->|Fresh playlist| G[Browser or VLC]
    D -->|Video segments| G
    D -.->|Direct playlist without Worker| G
```

GitCast targets four-second segments and waits 12 seconds after each push before checking for another update. With 12 segments, a typical playlist covers about 48 seconds. GitHub Raw can cache a branch URL longer than that window, so successful pushes alone do not guarantee uninterrupted playback.

---

<a id="worker"></a>

## ☁️ Cloudflare Worker

The optional [Worker](worker/index.js) serves one publisher at a time. GitCast sends the playlist and commit ID to `/publish` after a successful push. The Worker stores the rewritten playlist in a Durable Object and serves it at `/live.m3u8` with `Cache-Control: no-store`. Viewers fetch video directly from GitHub.

### 1. Deploy

Set `REPO` in [wrangler.toml](worker/wrangler.toml) to the same public `OWNER/REPO` used by `--remote`. Generate a long random secret and save it in a password manager.

```bash
cd worker
npm ci
npx wrangler login
npx wrangler deploy
npx wrangler secret put GITCAST_TOKEN
cd ..
```

### 2. Connect GitCast

Enter the same secret at the hidden Bash prompt. Replace the repository and Worker origin below. Keep the secret out of browser URLs and Git history.

```bash
read -rsp 'Publish token: ' GITCAST_TOKEN
export GITCAST_TOKEN
./gitcast --remote https://github.com/OWNER/REPO.git \
  --worker https://gitcast.YOUR-SUBDOMAIN.workers.dev \
  --output "stream-$(date +%s)"
unset GITCAST_TOKEN
```

Open the printed `/live.m3u8` URL in VLC after the first push. To test locally after `npm ci`, run `bash worker/test.sh` from the project root.

<a id="troubleshooting"></a>

## 🛠️ Troubleshooting

| Symptom | What to check |
| --- | --- |
| Commits advance but playback stalls | Compare the latest commit with the Raw playlist. Try the Worker if the playlist is stale. |
| Worker returns 404 | Wait for the first successful publish. Check that the Worker origin and token match. |
| Git push succeeds but the Worker update fails | GitCast logs a warning and continues publishing. The Worker keeps the previous playlist until the next successful update. |
| Player keeps waiting after shutdown | Ctrl+C can leave the playlist open. Use `--seconds` or let the input finish so GitCast publishes a final playlist after the push interval. |
