const $ = id => document.getElementById(id);
const SOCKET_SERVER_URL = 'https://taptyping-github-io.onrender.com';
const socket = io(SOCKET_SERVER_URL, { transports: ['websocket', 'polling'] });
let mode = 'classic', game = null, started = false, finished = false, startAt = 0, timer = null, typed = '', correct = 0, opponent = {wpm:0,typed:0}, lastSent = 0;
let text = '';
const lobby = $('lobby'), gamePage = $('game'), resultPage = $('result'), typing = $('typing');
function show(page){lobby.classList.toggle('hidden',page!=='lobby');gamePage.classList.toggle('hidden',page!=='game');resultPage.classList.toggle('hidden',page!=='result')}
socket.on('connect',()=>{$('connection').textContent='connected';$('connection').style.color='var(--accent)' });
socket.on('disconnect',()=>{$('connection').textContent='disconnected';$('connection').style.color='var(--red)'});
socket.on('queued',d=>{$('queue').classList.remove('hidden');$('find').classList.add('hidden');$('queueText').textContent=`Waiting for another player · ${d.mode}`});
socket.on('queue-cancelled',()=>{$('queue').classList.add('hidden');$('find').classList.remove('hidden')});
socket.on('matched',d=>{game=d;mode=d.mode;text=d.text;typed='';correct=0;opponent={wpm:0,typed:0};started=false;finished=false;clearInterval(timer);$('modeLabel').textContent=d.label.toUpperCase();$('clock').textContent=d.duration||'50';$('myWpm').textContent='0';$('oppWpm').textContent='0';$('myFill').style.width='0%';$('oppFill').style.width='0%';$('gameStatus').textContent='Match found. Start typing to begin.';render();show('game');typing.focus()});
socket.on('opponent-progress',d=>{opponent=d;$('oppWpm').textContent=Math.round(d.wpm);$('oppFill').style.width=(d.typed/Math.max(1,text.length)*100)+'%';if(d.finished)$('gameStatus').textContent='Opponent finished. Keep going…'});
socket.on('opponent-left',()=>{clearInterval(timer);$('resultTitle').textContent='Opponent left';$('resultSubtitle').textContent='The match ended because the other player disconnected.';$('resultYou').textContent='—';$('resultOpponent').textContent='—';show('result')});
socket.on('match-finished',d=>{clearInterval(timer);finished=true;const you=d.results.find(x=>x.you),opp=d.results.find(x=>!x.you);$('resultTitle').textContent=d.winner==='tie'?'Draw':d.winner==='you'?'You win':'You lose';$('resultSubtitle').textContent=`${game.label} · ${you.accuracy}% accuracy · ${opp.accuracy}% opponent accuracy`;$('resultYou').textContent=you.wpm;$('resultOpponent').textContent=opp.wpm;show('result')});
socket.on('server-error',m=>alert(m));
$('find').onclick=()=>{mode=$('mode').value;$('find').classList.add('hidden');$('queue').classList.remove('hidden');$('queueText').textContent='Joining matchmaking queue…';socket.emit('find-match',mode)};
$('cancel').onclick=()=>socket.emit('cancel-queue');
$('again').onclick=()=>{show('lobby');$('find').classList.remove('hidden');$('queue').classList.add('hidden');mode=$('mode').value;socket.emit('find-match',mode);$('find').classList.add('hidden');$('queue').classList.remove('hidden')};
$('lobbyButton').onclick=()=>{show('lobby');$('find').classList.remove('hidden');$('queue').classList.add('hidden')};
function render(){typing.innerHTML=[...text].map((c,i)=>`<span class="char ${i<typed.length?(typed[i]===c?'done':'bad'):''} ${i===typed.length?'current':''}">${c===' '?'&nbsp;':escapeHtml(c)}</span>`).join('')}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function stats(){const elapsed=Math.max(.01,(performance.now()-startAt)/1000),wpm=Math.round((correct/5)/(elapsed/60)),accuracy=typed.length?correct/typed.length*100:100;return {wpm,accuracy,typed:typed.length}}
function sendProgress(done=false){const m=stats();socket.emit('progress',{...m,finished:done});lastSent=Date.now();$('myWpm').textContent=m.wpm;$('myFill').style.width=(typed.length/text.length*100)+'%'}
function begin(){if(started)return;started=true;startAt=performance.now();$('gameStatus').textContent='Typing…';timer=setInterval(()=>{const elapsed=(performance.now()-startAt)/1000;if(game.type==='time')$('clock').textContent=Math.max(0,Math.ceil(game.duration-elapsed));else $('clock').textContent=Math.max(0,game.wordCount-typed.split(' ').filter(Boolean).length);if(Date.now()-lastSent>180)sendProgress();if(game.type==='time'&&elapsed>=game.duration)finish()},100)}
function finish(){if(finished)return;finished=true;clearInterval(timer);sendProgress(true);$('gameStatus').textContent='Finished. Waiting for opponent…'}
function keydown(e){if(gamePage.classList.contains('hidden')||finished)return;if(e.key==='Tab'){e.preventDefault();return}if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;if(e.key==='Backspace'){e.preventDefault();if(!started||!typed.length)return;const removed=typed.slice(-1);typed=typed.slice(0,-1);if(removed===text[typed.length])correct--;render();sendProgress();return}if(e.key.length!==1)return;e.preventDefault();if(typed.length>=text.length)return;begin();typed+=e.key;if(e.key===text[typed.length-1])correct++;render();const wordsDone=typed.trim().split(/\s+/).filter(Boolean).length;if(game.type==='words'&&wordsDone>=game.wordCount)finish();else if(typed.length>=text.length)finish();else sendProgress()}
document.addEventListener('keydown',keydown);typing.addEventListener('click',()=>typing.focus());
