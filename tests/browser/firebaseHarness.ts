import { db } from '../../src/lib/firebase';
import { getPlayerData } from '../../src/lib/gameUtils';
import { submitReflectionAnswer, submitReflectionGuess } from '../../src/lib/reflectionGame';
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
