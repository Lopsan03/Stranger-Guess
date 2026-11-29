import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { GameStatus, type Answer, type GameRoom, type Guess, type Player } from '../types';
import { getSessionId, gameErrorMessage } from '../lib/gameUtils';
import { advanceReflection, submitReflectionAnswer, submitReflectionGuess } from '../lib/reflectionGame';
import { phaseDuration, secondsLeft, voteTotals } from '../lib/reflectionLogic';
import QRCode from './shared/QRCode';

function VoteGraph({ players, guesses }: { players: Player[]; guesses: Guess[] }) {
  const totals = voteTotals(players, guesses), max = Math.max(1, ...totals.map(t => t.votes));
  return <div className="space-y-3 w-full" aria-label="Votos recibidos por cada persona">
    {totals.map(({ player, votes }) => <div key={player.id} className="grid grid-cols-[minmax(5rem,1fr)_3fr_3rem] items-center gap-3">
      <span className="truncate text-base sm:text-xl">{player.nickname}</span><div className="bg-white/5 rounded-full h-6 overflow-hidden"><div className="bg-cyan-400 h-full rounded-full transition-all" style={{ width: `${100 * votes / max}%` }} /></div><span className="text-right tabular-nums">{votes}</span>
    </div>)}
    <p className="text-sm text-white/60">Cantidad de votos recibidos; no son puntos. {guesses.length === 0 ? "No se registraron votos." : `${guesses.length} votos en total.`}</p>
  </div>;
}

export default function ReflectionGame({ room, players: livePlayers, player }: { room: GameRoom; players: Player[]; player?: Player }) {
  const [answers, setAnswers] = useState<Answer[]>([]), [guesses, setGuesses] = useState<Guess[]>([]);
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const advancing = useRef(false);
  const screen = !player, host = room.host_id === getSessionId();
  const players = room.participant_ids ? room.participant_ids.map(id => livePlayers.find(p => p.id === id)).filter((p): p is Player => !!p) : livePlayers;
  const current = answers.find(a => a.id === room.answer_ids?.[room.current_answer_index]);
  const author = players.find(p => p.id === current?.player_id);
  const currentGuesses = guesses.filter(g => g.answer_id === current?.id);
  const ownAnswer = answers.find(a => a.player_id === player?.id);
  const ownGuess = currentGuesses.find(g => g.guesser_player_id === player?.id);
  const phase = room.reflection_phase;
  const remaining = secondsLeft(room.phase_started_at, phaseDuration(room), now);
  const timed = phase && ['answer', 'guess', 'reveal', 'results'].includes(phase);

  useEffect(() => {
    const fail = () => setError('No pudimos conectar. Recarga la página para volver a intentarlo.');
    const a = onSnapshot(query(collection(db, 'answers'), where('room_code', '==', room.room_code)), snap => setAnswers(snap.docs.map(d => ({ ...d.data(), id: d.id } as Answer))), fail);
    const g = onSnapshot(query(collection(db, 'guesses'), where('room_code', '==', room.room_code)), snap => setGuesses(snap.docs.map(d => ({ ...d.data(), id: d.id } as Guess))), fail);
    return () => { a(); g(); };
  }, [room.room_code]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, []);
  async function advance(manual = false) {
    if (advancing.current) return;
    advancing.current = true; setBusy(true); setError('');
    try { await advanceReflection(room, players, manual); }
    catch (e) { setError(gameErrorMessage(e)); }
    finally { advancing.current = false; setBusy(false); }
  }
  useEffect(() => {
    if (host && timed && remaining === 0 && !error) void advance();
  }, [host, remaining, phase, room.current_answer_index, error, Math.floor(now / 1000)]);
  useEffect(() => { setError(''); }, [phase, room.current_answer_index]);

  async function submit(action: () => Promise<void>) {
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError(gameErrorMessage(e)); } finally { setBusy(false); }
  }
  const prompt = <div className="space-y-4">
    {room.current_question?.image && <img src={room.current_question.image} alt="Imagen de la pregunta" className="mx-auto max-h-[35vh] rounded-2xl object-contain" />}
    <h2 className={screen ? 'font-display text-3xl sm:text-5xl break-words' : 'text-xl font-semibold break-words'}>{room.current_question?.text}</h2>
  </div>;

  return <section className={`w-full ${screen ? 'max-w-6xl' : 'max-w-md'} mx-auto space-y-6 text-center`}>
    <header className="flex flex-wrap justify-between items-center gap-3 text-sm text-white/65"><span>UNA PREGUNTA · REFLEXIÓN</span><span>Sala {room.room_code}</span>
      {screen && <button onClick={() => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => setError("Usa la opción de pantalla completa de tu navegador.")); else document.exitFullscreen?.(); }} className="underline">Pantalla completa</button>}
    </header>
    {error && <div role="alert" className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-4 text-rose-200">{error}{host && <button className="ml-3 underline" onClick={() => { setError(''); void advance(); }}>Reintentar</button>}</div>}
    {room.status === GameStatus.LOBBY ? <div className="grid gap-8 md:grid-cols-2 items-center glass rounded-3xl p-6 sm:p-10">
      <div className="space-y-5"><h1 className="font-display text-5xl">Una pregunta.<br />Cada quien tiene una historia.</h1><p className="text-white/65">Entra desde tu celular y sigue el juego en la televisión.</p>
        {screen && <><QRCode value={`${location.origin}/join/${room.room_code}`} size={200} /><p className="font-display text-5xl tracking-widest">{room.room_code}</p><p className="break-all text-sm">{location.origin}/join/{room.room_code}</p></>}
      </div><div className="space-y-6"><h2 className="text-xl">Jugadores · {players.length}</h2><div className="flex flex-wrap justify-center gap-3">{players.map(p => <span className="bg-white/10 rounded-xl p-3" key={p.id}>{p.avatar_icon} {p.nickname}</span>)}</div>
        <p className="text-white/65">Escribe tu respuesta en el celular. Adivina quién escribió cada una, mira los votos y comparte tu experiencia en voz alta.</p>
        {host ? <button disabled={players.length < 2 || busy} onClick={() => advance(true)} className="reflection-button">Comenzar pregunta</button> : <p>¡Ya estás dentro! Esperando al anfitrión.</p>}
        {players.length < 2 && <p className="text-sm text-cyan-300">Se necesitan al menos dos jugadores.</p>}
      </div>
    </div> : <>
      {timed && <div className="flex justify-center items-center gap-3"><span className="font-display text-5xl tabular-nums" role="timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span><span className="text-white/60">{phase === 'answer' ? "para responder" : phase === 'guess' ? "para adivinar" : "para conversar"}</span></div>}
      {phase === 'answer' && <div className="glass rounded-3xl p-6 sm:p-10 space-y-6">{prompt}
        {screen ? <><p className="text-2xl text-cyan-300">Responde en tu celular</p><p>{answers.length} de {players.length} respuestas recibidas</p><p className="text-white/60">Todos tienen el tiempo completo para responder.</p></> : ownAnswer ? <p className="text-cyan-300 text-xl">¡Respuesta enviada! Mira la televisión.</p> : <form className="space-y-4" onSubmit={e => { e.preventDefault(); void submit(() => submitReflectionAnswer(room, player!, text)); }}><label className="block text-left">Tu respuesta anónima<textarea aria-label="Tu respuesta anónima" className="reflection-input mt-2 h-36" maxLength={300} value={text} onChange={e => setText(e.target.value)} /></label><button className="reflection-button w-full" disabled={busy || !text.trim() || remaining === 0}>Enviar respuesta</button></form>}
      </div>}
      {(phase === 'guess' || phase === 'reveal' || phase === 'discussion') && <>
        <p className="text-white/60">Respuesta {room.current_answer_index + 1} de {room.answer_ids?.length}</p>
        <div className="glass rounded-3xl p-6 sm:p-10 space-y-6">{prompt}<blockquote className="text-2xl sm:text-4xl font-medium break-words text-cyan-200">“{current?.answer_text || "Cargando respuesta…"}”</blockquote>
          {phase === 'guess' ? <><h3 className="font-display text-4xl">¿Quién escribió esto?</h3>{screen ? <><div className="flex flex-wrap justify-center gap-3">{players.map(p => <span className="bg-white/5 px-4 py-2 rounded-xl" key={p.id}>{p.avatar_icon} {p.nickname}</span>)}</div><p>{currentGuesses.length} de {Math.max(0, players.length - 1)} votos recibidos</p></> : current?.player_id === player?.id ? <p>Esta es tu respuesta. ¡Guarda el secreto hasta ver los resultados!</p> : ownGuess ? <p className="text-cyan-300">¡Voto registrado! Mira la televisión.</p> : <div className="grid grid-cols-2 gap-3">{players.filter(p => p.id !== player?.id).map(p => <button className="reflection-button bg-white/10" disabled={busy || remaining === 0 || !current} key={p.id} onClick={() => submit(() => submitReflectionGuess(room, player!, p.id!))}>{p.avatar_icon} {p.nickname}</button>)}</div>}</>
            : <><h3 className="font-display text-4xl">{author?.nickname || "Jugador"} escribió esto</h3>{phase === 'reveal' ? <><p className="text-white/65">¿Por quién votaron?</p><VoteGraph players={players} guesses={currentGuesses} /></> : <div className="space-y-5 border-t border-white/10 pt-6"><p className="text-sm uppercase tracking-widest text-cyan-300">Momento de compartir · {author?.nickname}: es tu turno</p><h3 className="font-display text-3xl sm:text-5xl break-words">{room.settings.reflection_question}</h3><p className="text-white/65">Comparte en voz alta. Tómate tu tiempo: no hay cronómetro.</p>{host ? <button className="reflection-button" disabled={busy} onClick={() => advance(true)}>{room.current_answer_index + 1 < (room.answer_ids?.length || 0) ? "Siguiente persona" : "Terminar conversación"}</button> : <p>El anfitrión continuará cuando la persona termine de hablar.</p>}</div>}</>}
        </div>
      </>}
      {(phase === 'results' || phase === 'finished') && <div className="glass rounded-3xl p-6 sm:p-10 space-y-6"><h1 className="font-display text-5xl">{answers.length ? "Cada respuesta tiene una historia." : "Esta vez no hubo respuestas."}</h1>{prompt}<VoteGraph players={players} guesses={guesses} /><p className="text-white/60">{answers.length} de {players.length} personas respondieron. Se omitieron las respuestas en blanco.</p>
        <div className="grid gap-3 text-left">{answers.map(a => <div className="bg-white/5 rounded-xl p-4 break-words" key={a.id}><strong>{players.find(p => p.id === a.player_id)?.nickname}</strong><p>{a.answer_text}</p></div>)}</div>
        <a href="/" className="reflection-button inline-block">Volver al inicio</a></div>}
    </>}
  </section>;
}
