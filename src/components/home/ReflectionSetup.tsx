import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, runTransaction } from 'firebase/firestore';
import { authReady, db } from '../../lib/firebase';
import { generateRoomCode, gameErrorMessage, getSessionId, setPlayerData } from '../../lib/gameUtils';
import { GameStatus, PlayerStatus } from '../../types';
import { FAMILY_QUESTION, FAMILY_REFLECTION, FAMILY_ANSWER_SECONDS } from '../../lib/familyDefaults';

async function readImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error("Elige una imagen JPG, PNG o WebP.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Elige una imagen de menos de 10 MB.");
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('No pudimos leer la imagen. Prueba con otra imagen JPG, PNG o WebP.'); });
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL('image/jpeg', 0.72);
  if (data.length > 650000) throw new Error("La imagen es demasiado grande. Elige una más pequeña.");
  return data;
}

export default function ReflectionSetup({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [question, setQuestion] = useState(FAMILY_QUESTION);
  const [image, setImage] = useState('');
  const [reflection, setReflection] = useState(FAMILY_REFLECTION);
  const [answerTimer, setAnswerTimer] = useState(FAMILY_ANSWER_SECONDS);
  const [resultsTimer, setResultsTimer] = useState(30);
  const [busy, setBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState('');
  async function create() {
    setBusy(true); setError('');
    try {
      await authReady;
      const sessionId = getSessionId(), code = generateRoomCode(), playerId = `${sessionId}_${code}`;
      const prompt = { id: 'custom', category: 'reflection', text: question.trim() || "¿Qué te hace pensar esta imagen?", ...(image ? { image } : {}) };
      await runTransaction(db, async tx => {
        const ref = doc(db, 'rooms', code);
        if ((await tx.get(ref)).exists()) throw new Error("El código de sala ya está en uso. Inténtalo de nuevo.");
        tx.set(ref, { room_code: code, host_id: sessionId, status: GameStatus.LOBBY,
          settings: { mode: 'reflection', num_rounds: 1, category: 'reflection', answer_timer: answerTimer, guess_timer: 30,
            reflection_question: reflection.trim(), results_timer: resultsTimer },
          current_round: 1, current_question: prompt, current_answer_index: 0,
          used_question_ids: ['custom'], phase_started_at: new Date().toISOString(), answers_submitted: 0, guesses_submitted: 0, total_players: 0 });
        tx.set(doc(db, 'players', playerId), { room_code: code, nickname: "Anfitrión", avatar_color: 'purple', avatar_icon: '🎙️',
          score: 0, session_id: sessionId, is_host: true, is_ready: true, status: PlayerStatus.ACTIVE, round_score: 0 });
      });
      setPlayerData({ playerId, sessionId, roomCode: code, isHost: true });
      navigate(`/screen/${code}`);
    } catch (e) { setError(e instanceof Error ? e.message : "No pudimos crear la sala. Inténtalo de nuevo."); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-50 bg-black/85 overflow-y-auto p-4 flex items-start justify-center">
    <section role="dialog" aria-modal="true" aria-labelledby="reflection-title" className="glass bg-[#10101b] w-full max-w-xl rounded-3xl p-6 sm:p-8 my-6 space-y-5 text-left">
      <div className="flex justify-between gap-4"><h2 id="reflection-title" className="font-display text-4xl">Una pregunta para conectar.</h2><button aria-label="Cerrar configuración" onClick={onClose}>✕</button></div>
      <p className="text-white/70">Todos responden, adivinamos quién escribió cada respuesta y vemos los votos. Después conversamos con calma. El anfitrión decide cuándo continuar.</p>
      <label className="block space-y-2"><span>Pregunta para responder</span><textarea maxLength={500} value={question} onChange={e => setQuestion(e.target.value)} placeholder="¿Qué es algo que te da ilusión aprender, hacer o volver a vivir?" className="reflection-input" /></label>
      <label className="block space-y-2"><span>Imagen de la pregunta (opcional)</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={imageBusy} onChange={async e => {
        const file = e.target.files?.[0]; if (!file) return; setImageBusy(true); setError('');
        try { setImage(await readImage(file)); } catch (err) { setError((err as Error).message); } finally { setImageBusy(false); }
      }} className="block w-full text-sm" /></label>
      {image && <div><img src={image} alt="Vista previa de la pregunta" className="max-h-48 rounded-xl mx-auto" /><button onClick={() => setImage('')} className="text-sm underline mt-2">Quitar imagen</button></div>}
      <label className="block space-y-2"><span>Pregunta para conversar</span><textarea className="reflection-input" value={reflection} maxLength={500} onChange={e => setReflection(e.target.value)} /></label>
      <button type="button" className="text-sm text-cyan-300 underline" onClick={() => { setQuestion(FAMILY_QUESTION); setReflection(FAMILY_REFLECTION); setAnswerTimer(FAMILY_ANSWER_SECONDS); setImage(''); }}>Restaurar preguntas de la familia</button>
      <label className="flex items-center justify-between gap-4"><span>Tiempo para responder</span><select className="reflection-input w-auto" value={answerTimer} onChange={e => setAnswerTimer(Number(e.target.value))}><option value={60}>1 minuto</option><option value={180}>3 minutos</option><option value={300}>5 minutos</option></select></label>
      <label className="flex items-center justify-between gap-4"><span>Mostrar los resultados durante</span><select className="reflection-input w-auto" value={resultsTimer} onChange={e => setResultsTimer(Number(e.target.value))}><option value={30}>30 segundos</option><option value={60}>60 segundos</option></select></label>
      <p className="text-sm text-white/60">La conversación no tiene cronómetro. Mantén abierta la pantalla del anfitrión durante todo el juego.</p>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      <button className="reflection-button w-full" disabled={busy || imageBusy || (!question.trim() && !image) || !reflection.trim()} onClick={create}>{busy ? "Creando sala…" : "Crear sala familiar"}</button>
    </section>
  </div>;
}
