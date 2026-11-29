import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, runTransaction } from 'firebase/firestore';
import { authReady, db } from '../../lib/firebase';
import { generateRoomCode, getSessionId, setPlayerData } from '../../lib/gameUtils';
import { GameStatus, PlayerStatus } from '../../types';

async function readImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG, or WebP image.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose an image smaller than 10 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL('image/jpeg', 0.72);
  if (data.length > 650000) throw new Error('This image is too detailed. Please choose a smaller image.');
  return data;
}

export default function ReflectionSetup({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const [image, setImage] = useState('');
  const [reflection, setReflection] = useState('What will you do to accomplish the answer you gave?');
  const [resultsTimer, setResultsTimer] = useState(30);
  const [busy, setBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState('');
  async function create() {
    setBusy(true); setError('');
    try {
      await authReady;
      const sessionId = getSessionId(), code = generateRoomCode(), playerId = `${sessionId}_${code}`;
      const prompt = { id: 'custom', category: 'reflection', text: question.trim() || 'What does this picture bring to mind?', ...(image ? { image } : {}) };
      await runTransaction(db, async tx => {
        const ref = doc(db, 'rooms', code);
        if ((await tx.get(ref)).exists()) throw new Error('Room code already in use. Please try again.');
        tx.set(ref, { room_code: code, host_id: sessionId, status: GameStatus.LOBBY,
          settings: { mode: 'reflection', num_rounds: 1, category: 'reflection', answer_timer: 60, guess_timer: 30,
            reflection_question: reflection.trim(), results_timer: resultsTimer },
          current_round: 1, current_question: prompt, current_answer_index: 0,
          used_question_ids: ['custom'], phase_started_at: new Date().toISOString(), answers_submitted: 0, guesses_submitted: 0, total_players: 0 });
        tx.set(doc(db, 'players', playerId), { room_code: code, nickname: 'Host', avatar_color: 'purple', avatar_icon: '🎙️',
          score: 0, session_id: sessionId, is_host: true, is_ready: true, status: PlayerStatus.ACTIVE, round_score: 0 });
      });
      setPlayerData({ playerId, sessionId, roomCode: code, isHost: true });
      navigate(`/screen/${code}`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create the room. Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-50 bg-black/85 overflow-y-auto p-4 flex items-start justify-center">
    <section role="dialog" aria-modal="true" aria-labelledby="reflection-title" className="glass bg-[#10101b] w-full max-w-xl rounded-3xl p-6 sm:p-8 my-6 space-y-5 text-left">
      <div className="flex justify-between gap-4"><h2 id="reflection-title" className="font-display text-4xl">One question. Real connection.</h2><button aria-label="Close setup" onClick={onClose}>✕</button></div>
      <p className="text-white/70">60 seconds to answer. Guess each author, see the votes, then pause for a conversation. The host controls when to continue.</p>
      <label className="block space-y-2"><span>Your question</span><textarea maxLength={500} value={question} onChange={e => setQuestion(e.target.value)} placeholder="What is something you want to accomplish?" className="reflection-input" /></label>
      <label className="block space-y-2"><span>Question picture (optional)</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={imageBusy} onChange={async e => {
        const file = e.target.files?.[0]; if (!file) return; setImageBusy(true); setError('');
        try { setImage(await readImage(file)); } catch (err) { setError((err as Error).message); } finally { setImageBusy(false); }
      }} className="block w-full text-sm" /></label>
      {image && <div><img src={image} alt="Question preview" className="max-h-48 rounded-xl mx-auto" /><button onClick={() => setImage('')} className="text-sm underline mt-2">Remove picture</button></div>}
      <label className="block space-y-2"><span>Spoken reflection prompt</span><textarea className="reflection-input" value={reflection} maxLength={500} onChange={e => setReflection(e.target.value)} /></label>
      <label className="flex items-center justify-between gap-4"><span>Show voting graph for</span><select className="reflection-input w-auto" value={resultsTimer} onChange={e => setResultsTimer(Number(e.target.value))}><option value={30}>30 seconds</option><option value={60}>60 seconds</option></select></label>
      <p className="text-sm text-white/60">Reflection has no timer. Keep the host browser open on the TV throughout the game.</p>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      <button className="reflection-button w-full" disabled={busy || imageBusy || (!question.trim() && !image) || !reflection.trim()} onClick={create}>{busy ? 'Creating room…' : 'Create reflection room'}</button>
    </section>
  </div>;
}
