# TapTyping Multiplayer

A multiplayer-only typing race with mode-based 1v1 matchmaking. The server pairs players who selected the same mode and sends both players the exact same generated text.

## Deploy to Render

1. Create a GitHub repository and upload the contents of this folder (keep `package.json`, `server.js`, `render.yaml`, `words.txt`, and `public/`).
2. In Render, choose **New → Blueprint** and connect that repository. Render reads `render.yaml` and creates the web service.
3. Wait for the deploy, then open the `.onrender.com` URL. Share that URL with other players.

You can also create a Render **Web Service** manually with runtime **Node**, build command `npm install`, start command `npm start`. No environment variables are required; Render supplies `PORT`.

## Modes

- Classic — 30 seconds
- Sprint — 15 seconds
- Endurance — 60 seconds
- Numbers — 30 seconds
- Punctuation — 30 seconds
- Code — 30 seconds
- Quotes — 30 seconds
- 50 words

## Notes

- Matchmaking is separated by game mode.
- The backend uses Socket.IO over WebSockets and serves the frontend from the same Render service.
- This is a first multiplayer implementation: player progress is live, but results are based on each player's locally calculated WPM and accuracy. For production-ranked play, move scoring validation to the server and add persistent accounts/rating storage.
- Render's free instances may spin down when idle, so the first connection after inactivity can take a little longer.
