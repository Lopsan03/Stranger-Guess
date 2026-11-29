import type { GameRoom, Guess, Player } from '../types';

export function secondsLeft(start: string, duration: number, now = Date.now()) {
  return Math.min(duration, Math.max(0, Math.ceil((Date.parse(start) + duration * 1000 - now) / 1000)));
}

export function phaseDuration(room: GameRoom) {
  switch (room.reflection_phase) {
    case 'answer': return room.settings.answer_timer || 60;
    case 'guess': return room.settings.guess_timer;
    case 'reveal': return room.settings.results_timer || 30;
    case 'results': return room.settings.results_timer || 30;
    default: return 0;
  }
}

export function voteTotals(players: Player[], guesses: Guess[]) {
  return players.map(player => ({ player, votes: guesses.filter(g => g.guessed_player_id === player.id).length }))
    .sort((a, b) => b.votes - a.votes || a.player.nickname.localeCompare(b.player.nickname));
}

export function answerId(room: GameRoom, playerId: string) {
  return `${room.room_code}_${room.current_round}_${playerId}`;
}

export function samePhase(a: GameRoom, b: GameRoom) {
  return a.status === b.status && a.current_round === b.current_round &&
    a.reflection_phase === b.reflection_phase && a.current_answer_index === b.current_answer_index &&
    (a.reflection_phase === 'discussion' || a.phase_started_at === b.phase_started_at);
}
