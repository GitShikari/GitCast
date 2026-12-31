# GitCast

Requires Python 3.9+, Git and FFmpeg with libx264. Run from this folder.

    ./gitcast

This generates a silent test pattern. In a second terminal run

    python3 -m http.server 8080 --bind 127.0.0.1 --directory live

After the first segments appear, open http://localhost:8080 or point VLC at
http://localhost:8080/index.m3u8. The browser player loads hls.js from jsDelivr.
Use Ctrl+C to stop. Choose a new output directory for each run.

    ./gitcast --input movie.mp4 --output movie
    ./gitcast --rtmp --output obs

For OBS choose Custom, server rtmp://127.0.0.1:1935/live and key stream.
Start GitCast first. Use OBS for screen or webcam capture.

## Live HLS input

    ./gitcast --hls 'https://example.org/live/variant.m3u8' --seconds 58 --output hls-test

Use a live H.264 media playlist for the desired bitrate. This mode copies
video without transcoding and omits audio. Segment lengths depend on the
source keyframes. Omit --seconds to continue until interrupted.

## Experimental Git publishing

Use a dedicated empty repository with Git authentication already configured.
Everything on the publishing branch is replaced on each run. The default
branch for publishing is gitcast-live. Existing branches without a .gitcast
marker are refused. Use an absolute path for a local bare remote.

    ./gitcast --seconds 60 --output demo --remote git@github.com:OWNER/REPO.git

For a public repo, try the following in VLC, replacing OWNER and REPO.

    https://raw.githubusercontent.com/OWNER/REPO/gitcast-live/index.m3u8

Or append ?src=https://raw.githubusercontent.com/OWNER/REPO/gitcast-live/index.m3u8
to the local player URL. GitHub may cache the playlist longer than the segment
window. Live playback can stall. Test locally first.

The rolling playlist holds about 48 seconds. Git snapshots retain the previous
window too. Git history keeps old video indefinitely, even after files disappear
from the branch tip. Keep experiments short and publish only shareable footage.
A normal input ending publishes a final playlist after the push interval.
Ctrl+C stops immediately and may leave the remote playlist open.

## Optional Cloudflare playlist endpoint

Git-only commands still work unchanged. For a fresh playlist, set REPO in
worker/wrangler.toml to the public GitHub owner/repo used by --remote.
One Worker serves one active publisher. Deploy from the worker directory
with Node 24 and a Cloudflare account.

    cd worker
    npm ci
    npx wrangler login
    npx wrangler deploy
    npx wrangler secret put GITCAST_TOKEN
    cd ..

Use a long random secret stored in your password manager. Enter the same
value locally at the hidden Bash prompt. Substitute your Worker origin.

    read -rsp 'Publish token: ' GITCAST_TOKEN
    export GITCAST_TOKEN
    ./gitcast --remote https://github.com/GitShikari/GitCast-Live.git \
      --worker https://gitcast.YOUR-SUBDOMAIN.workers.dev \
      --output "stream-$(date +%s)"
    unset GITCAST_TOKEN

Add --hls with a media playlist URL for live input. Open the printed
/live.m3u8 address in VLC. After each successful push, GitCast sends
the exact playlist and commit ID to /publish. A Durable Object stores
the latest playlist. Segments come directly from the public GitHub commit.
A failed notification logs a warning and Git publishing continues. The
previous playlist remains available until another notification succeeds.
Stopping abruptly can leave a stale playlist. No Cloudflare token or
GitHub API token belongs in the browser.
