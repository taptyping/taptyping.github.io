const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, pingInterval: 25000, pingTimeout: 20000 });
const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));
app.get('/health', (_req, res) => res.json({ ok: true }));

let words = ['the','and','you','that','with','have','this','from','time','more','make','like','work','know','good','right','people','world','life','place','great','small','house','water','light','sound','game','play','type'];
try { words = fs.readFileSync(path.join(__dirname, 'words.txt'), 'utf8').split(/\r?\n/).map(x => x.trim()).filter(Boolean); } catch {}
const queues = new Map();
const players = new Map();
const matches = new Map();
const MODES = {
  classic: { label: 'Classic · 30 seconds', type: 'time', duration: 30, kind: 'normal' },
  sprint: { label: 'Sprint · 15 seconds', type: 'time', duration: 15, kind: 'normal' },
  endurance: { label: 'Endurance · 60 seconds', type: 'time', duration: 60, kind: 'normal' },
  numbers: { label: 'Numbers · 30 seconds', type: 'time', duration: 30, kind: 'numbers' },
  punctuation: { label: 'Punctuation · 30 seconds', type: 'time', duration: 30, kind: 'punctuation' },
  code: { label: 'Code · 30 seconds', type: 'time', duration: 30, kind: 'code' },
  quote: { label: 'Quotes · 30 seconds', type: 'time', duration: 30, kind: 'quote' },
  words: { label: '50 words', type: 'words', words: 50, kind: 'normal' }
};
const quotes = [
  'Practice does not make perfect; practice makes progress.',
  'Great things are done by a series of small things brought together.',
  'The best way to predict the future is to create it.',
  'Success is the sum of small efforts repeated day after day.'
];
const snippets = [
  'const value = 42; function add(a, b) { return a + b; }',
  'for (let i = 0; i < 10; i++) { console.log(i); }',
  'if (ready) { start(); } const player = { speed: 8 };'
];
function makeText(mode) {
  const count = mode.type === 'words' ? 50 : Math.max(220, mode.duration * 9);
  if (mode.kind === 'numbers') return Array.from({length: count}, () => String(Math.floor(Math.random()*10000))).join(' ');
  if (mode.kind === 'punctuation') return Array.from({length: count}, () => words[Math.floor(Math.random()*words.length)] + [',','.','!','?',';',':'][Math.floor(Math.random()*6)]).join(' ');
  if (mode.kind === 'code') return Array.from({length: Math.ceil(count/12)}, () => snippets[Math.floor(Math.random()*snippets.length)]).join(' ');
  if (mode.kind === 'quote') return Array.from({length: Math.ceil(count/12)}, () => quotes[Math.floor(Math.random()*quotes.length)]).join(' ');
  return Array.from({length: count}, () => words[Math.floor(Math.random()*words.length)]).join(' ');
}
function leaveQueue(socket) {
  const old = players.get(socket.id);
  if (!old || !old.queued) return;
  const q = queues.get(old.mode);
  if (q) { const i = q.indexOf(socket.id); if (i !== -1) q.splice(i, 1); if (!q.length) queues.delete(old.mode); }
  old.queued = false;
}
function removeFromMatch(socket, reason='opponent_left') {
  const p = players.get(socket.id);
  if (!p || !p.matchId) return;
  const match = matches.get(p.matchId);
  if (match) {
    const other = match.players.find(id => id !== socket.id);
    if (other) io.to(other).emit('opponent-left', { reason });
    matches.delete(p.matchId);
  }
  p.matchId = null;
}
function enqueue(socket, modeKey) {
  const p = players.get(socket.id);
  if (!p) return;
  leaveQueue(socket); removeFromMatch(socket, 'requeued');
  if (!MODES[modeKey]) return socket.emit('server-error', 'Unknown game mode.');
  p.mode = modeKey; p.queued = true;
  let q = queues.get(modeKey); if (!q) queues.set(modeKey, q=[]);
  const opponentId = q.shift();
  if (!q.length) queues.delete(modeKey);
  if (!opponentId || !players.has(opponentId)) {
    q = queues.get(modeKey) || []; q.push(socket.id); queues.set(modeKey, q);
    socket.emit('queued', { mode: modeKey, count: q.length }); return;
  }
  const opponent = players.get(opponentId); opponent.queued = false; p.queued = false;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
  const mode = MODES[modeKey]; const text = makeText(mode);
  const match = { id, modeKey, mode, text, players: [opponentId, socket.id], progress: {}, results: {} };
  matches.set(id, match); opponent.matchId = id; p.matchId = id;
  const payload = { id, mode: modeKey, label: mode.label, type: mode.type, duration: mode.duration || null, wordCount: mode.words || null, text };
  io.to(opponentId).emit('matched', { ...payload, opponent: 'Player 2' });
  socket.emit('matched', { ...payload, opponent: 'Player 1' });
}
io.on('connection', socket => {
  players.set(socket.id, { queued: false, matchId: null, mode: null });
  socket.emit('hello', { modes: Object.entries(MODES).map(([id,m]) => ({ id, label: m.label })) });
  socket.on('find-match', mode => enqueue(socket, mode));
  socket.on('cancel-queue', () => { leaveQueue(socket); socket.emit('queue-cancelled'); });
  socket.on('progress', data => {
    const p = players.get(socket.id); if (!p || !p.matchId) return;
    const match = matches.get(p.matchId); if (!match) return;
    const progress = { wpm: Math.max(0, Math.min(1000, Number(data?.wpm)||0)), accuracy: Math.max(0, Math.min(100, Number(data?.accuracy)||0)), typed: Math.max(0, Math.min(match.text.length, Number(data?.typed)||0)), finished: !!data?.finished };
    match.progress[socket.id] = progress;
    for (const id of match.players) if (id !== socket.id) io.to(id).emit('opponent-progress', progress);
    if (progress.finished && !match.results[socket.id]) {
      match.results[socket.id] = { wpm: progress.wpm, accuracy: progress.accuracy, typed: progress.typed };
      if (Object.keys(match.results).length === 2) {
        const [a,b] = match.players.map(id => match.results[id]);
        const winner = a.wpm === b.wpm ? 'tie' : (a.wpm > b.wpm ? match.players[0] : match.players[1]);
        for (const id of match.players) io.to(id).emit('match-finished', { results: match.players.map(pid => ({ you: pid === id, ...match.results[pid] })), winner: winner === 'tie' ? 'tie' : winner === id ? 'you' : 'opponent' });
      }
    }
  });
  socket.on('disconnect', () => { leaveQueue(socket); removeFromMatch(socket); players.delete(socket.id); });
});
server.listen(PORT, () => console.log(`TapTyping multiplayer listening on ${PORT}`));
