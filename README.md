# TapTyping Multiplayer — GitHub Pages + Render

This project separates the static game frontend from the multiplayer server.

- **GitHub Pages** hosts `index.html`, `style.css`, and `app.js` from the repository root.
- **Render** runs `server.js` and handles matchmaking and live Socket.IO updates.
- The frontend connects to `https://taptyping-github-io.onrender.com`.

## GitHub Pages deployment

1. In your existing `taptyping.github.io` repository, replace the root `index.html`, `style.css`, and `app.js` with the three root-level files in this project.
2. Commit and push.
3. In GitHub, open **Settings → Pages** and make sure Pages is deployed from the branch and root folder containing `index.html`.
4. Visit `https://taptyping.github.io`.

Keep `words.txt` and the existing backend files in the repository if you are also using the same repository for Render. The `public/` copies are used if Render serves its own frontend, but GitHub Pages uses the root-level files.

## Render backend

The Render service uses:
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`

The `render.yaml`, `package.json`, and `server.js` are included. If your existing Render service is already connected to this repository, committing changes should trigger a redeploy. If Render is connected to a different repository, upload/push the backend files there instead.

## Important

The Render URL is configured in `app.js`. If your Render service URL changes, update `SOCKET_SERVER_URL` in both the root `app.js` and `public/app.js`, then commit the change.

The first connection may take longer if the Render free service has been idle and needs to wake up.
