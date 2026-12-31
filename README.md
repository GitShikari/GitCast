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
