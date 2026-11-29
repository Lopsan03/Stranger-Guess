import { doc, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { getSessionId } from './gameUtils';
import { answerId, phaseDuration, samePhase, secondsLeft } from './reflectionLogic';
import { GameStatus, type GameRoom, type Player, type Answer } from '../types';

export async function advanceReflection(expected: GameRoom, players: Player[], manual = false) {
  if (expected.host_id !== getSessionId()) return;
  await runTransaction(db, async tx => {
    const ref = doc(db, 'rooms', expected.id!);
    const snap = await tx.get(ref);
    const room = snap.data() as GameRoom;
    if (!room || !samePhase(room, expected)) return;
    const now = new Date().toISOString();
    if (room.status === GameStatus.LOBBY) {
      if (players.length < 2) throw new Error("Primero deben entrar al menos dos jugadores.");
      if (players.length !== room.total_players) throw new Error("Los jugadores siguen conectándose. Intenta comenzar en un momento.");
      tx.update(ref, { status: GameStatus.ANSWERING, reflection_phase: 'answer',
        participant_ids: players.map(p => p.id!).sort(), phase_started_at: now, total_players: players.length });
      return;
    }
    const waiting = !manual && secondsLeft(room.phase_started_at, phaseDuration(room)) > 0;
    if (waiting && room.reflection_phase !== 'answer' && room.reflection_phase !== 'guess') return;
    const patch: Record<string, unknown> = { phase_started_at: now };
    switch (room.reflection_phase) {
      case 'answer': {
        // Read every possible deterministic answer inside the transaction, including late commits.
        const snaps = await Promise.all((room.participant_ids || []).map(id => tx.get(doc(db, 'answers', answerId(room, id)))));
        const ids = snaps.filter(s => s.exists()).map(s => s.id);
        if (waiting && ids.length < (room.participant_ids || []).length) return;
        Object.assign(patch, { answer_ids: ids, answers_submitted: ids.length, current_answer_index: 0,
          reflection_phase: ids.length ? 'guess' : 'results', status: ids.length ? GameStatus.GUESSING : GameStatus.ROUND_RESULTS });
        break;
      }
      case 'guess': {
        const currentId = room.answer_ids![room.current_answer_index];
        if (waiting) {
          const answer = (await tx.get(doc(db, 'answers', currentId))).data() as Answer;
          const voters = (room.participant_ids || []).filter(id => id !== answer.player_id);
          const votes = await Promise.all(voters.map(id => tx.get(doc(db, 'guesses', `${currentId}_${id}`))));
          if (votes.some(v => !v.exists())) return;
        }
        const next = room.current_answer_index + 1;
        Object.assign(patch, next < room.answer_ids!.length
          ? { current_answer_index: next, reflection_phase: 'guess', status: GameStatus.GUESSING }
          : { current_answer_index: 0, reflection_phase: 'reveal', status: GameStatus.REVEALING });
        break;
      }
      case 'reveal':
        if (!manual) return;
        Object.assign(patch, { reflection_phase: 'discussion', status: GameStatus.ROUND_RESULTS }); break;
      case 'discussion': {
        if (!manual) return;
        const next = room.current_answer_index + 1;
        Object.assign(patch, next < (room.answer_ids || []).length
          ? { current_answer_index: next, reflection_phase: 'reveal', status: GameStatus.REVEALING }
          : { reflection_phase: 'finished', status: GameStatus.GAME_OVER });
        break;
      }
      case 'results':
        Object.assign(patch, { reflection_phase: 'finished', status: GameStatus.GAME_OVER });
        break;
      default: return;
    }
    tx.update(ref, patch);
  });
}

export async function submitReflectionAnswer(expected: GameRoom, player: Player, text: string) {
  if (!text.trim() || text.trim().length > 300) throw new Error("Escribe una respuesta de 1 a 300 caracteres.");
  await runTransaction(db, async tx => {
    const roomRef = doc(db, 'rooms', expected.id!);
    const room = (await tx.get(roomRef)).data() as GameRoom;
    const ref = doc(db, 'answers', answerId(expected, player.id!));
    const previous = await tx.get(ref);
    if (previous.exists()) return;
    if (!samePhase(room, expected) || room.reflection_phase !== 'answer' || !room.participant_ids?.includes(player.id!) ||
        secondsLeft(room.phase_started_at, phaseDuration(room)) === 0) throw new Error("Se acabó el tiempo para responder. Mira la televisión para continuar.");
    tx.set(ref, { room_code: room.room_code, round_number: room.current_round, question_id: room.current_question!.id,
      player_id: player.id, player_session_id: player.session_id, answer_text: text.trim(), is_revealed: false,
      reveal_order: room.participant_ids.indexOf(player.id!) });
    // Count from answer snapshots; avoid 24 clients contending on one room write.
    // The host stores the final count when closing the answering phase.
  });
}

export async function submitReflectionGuess(expected: GameRoom, player: Player, target: string) {
  await runTransaction(db, async tx => {
    const room = (await tx.get(doc(db, 'rooms', expected.id!))).data() as GameRoom;
    if (!samePhase(room, expected) || room.reflection_phase !== 'guess' || secondsLeft(room.phase_started_at, room.settings.guess_timer) === 0)
      throw new Error("La votación terminó. Mira los resultados en la televisión.");
    const currentId = room.answer_ids![room.current_answer_index];
    const answer = (await tx.get(doc(db, 'answers', currentId))).data() as Answer;
    const ref = doc(db, 'guesses', `${currentId}_${player.id}`);
    const previous = await tx.get(ref);
    if (previous.exists()) return;
    if (answer.player_id === player.id || !room.participant_ids?.includes(target) || !room.participant_ids.includes(player.id!))
      throw new Error("No puedes votar por tu propia respuesta.");
    tx.set(ref, { room_code: room.room_code, round_number: room.current_round, answer_id: currentId,
      guesser_player_id: player.id, guesser_session_id: player.session_id, guessed_player_id: target,
      is_correct: answer.player_id === target, time_taken: Math.max(0, (Date.now() - Date.parse(room.phase_started_at)) / 1000), points_earned: 0 });
  });
}
