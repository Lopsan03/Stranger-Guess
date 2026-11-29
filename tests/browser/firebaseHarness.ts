import { db } from '../../src/lib/firebase';
import { getPlayerData } from '../../src/lib/gameUtils';
import { advanceReflection, submitReflectionAnswer, submitReflectionGuess } from '../../src/lib/reflectionGame';
import type { GameRoom, Player } from '../../src/types';
import { collection, query, where, getDocs, writeBatch, doc, updateDoc, getDoc } from 'firebase/firestore';
export async function expire(code: string) {
  await updateDoc(doc(db, 'rooms', code), { phase_started_at: new Date(Date.now() - 600000).toISOString() });
}
export async function cleanup(code: string) {
  let batch = writeBatch(db), count = 0;
  for (const name of ['answers', 'guesses', 'players']) {
    const snap = await getDocs(query(collection(db, name), where('room_code', '==', code)));
    for (const d of snap.docs) {
      batch.delete(d.ref);
      if (++count === 400) { await batch.commit(); batch = writeBatch(db); count = 0; }
    }
  }
  batch.delete(doc(db, 'rooms', code)); await batch.commit();
}
export async function state(code: string) {
  return { id: code, ...(await getDoc(doc(db, 'rooms', code))).data() };
}
export async function voteCount(code: string) {
  return (await getDocs(query(collection(db, 'guesses'), where('room_code', '==', code)))).size;
}
export async function seedChart(code: string) {
  if (!import.meta.env.DEV || import.meta.env.VITE_FIREBASE_EMULATOR !== '1') throw new Error('Emulator only');
  const batch = writeBatch(db);
  const ids = Array.from({ length: 24 }, (_, i) => `${code}_chart_${i}`);
  ids.forEach((id, i) => batch.set(doc(db, 'players', id), { room_code: code, nickname: `MaríaFernanda${String(i + 1).padStart(2, '0')}`, status: 'active', is_host: false, avatar_icon: '★' }));
  const answer = `${code}_chart_answer`;
  batch.set(doc(db, 'answers', answer), { room_code: code, player_id: ids[0], answer_text: 'Aprender a tocar guitarra y compartir más tiempo con mi familia.' });
  for (let i = 0; i < 23; i++) batch.set(doc(db, 'guesses', `${answer}_${i}`), { room_code: code, answer_id: answer, guesser_player_id: ids[i + 1], guessed_player_id: ids[i % 6] });
  batch.update(doc(db, 'rooms', code), { participant_ids: ids, total_players: 24, answer_ids: [answer], current_answer_index: 0, status: 'revealing', reflection_phase: 'reveal', phase_started_at: new Date(0).toISOString() });
  await batch.commit();
  await advanceReflection(await state(code) as GameRoom, [], false);
}
export async function retryAnswer(code: string) {
  const player = { id: getPlayerData()!.playerId, ...(await getDoc(doc(db, 'players', getPlayerData()!.playerId))).data() } as Player;
  const room = await state(code) as GameRoom;
  await Promise.all([submitReflectionAnswer(room, player, 'Duplicate retry'), submitReflectionAnswer(room, player, 'Duplicate retry')]);
}
export async function retryGuess(code: string, target: string) {
  const player = { id: getPlayerData()!.playerId, ...(await getDoc(doc(db, 'players', getPlayerData()!.playerId))).data() } as Player;
  const room = await state(code) as GameRoom;
  await Promise.all([submitReflectionGuess(room, player, target), submitReflectionGuess(room, player, target)]);
}
