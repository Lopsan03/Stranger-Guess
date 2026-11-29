import test from 'node:test';
import assert from 'node:assert/strict';
import { answerId, phaseDuration, samePhase, secondsLeft, voteTotals } from '../src/lib/reflectionLogic';
import { GameStatus, type GameRoom, type Guess, type Player } from '../src/types';

const room = { room_code: 'ABC123', current_round: 1, status: GameStatus.ANSWERING, reflection_phase: 'answer', current_answer_index: 0,
  phase_started_at: '2026-01-01T00:00:00Z', settings: { guess_timer: 30, results_timer: 60 } } as GameRoom;
test('deadline survives refresh and clamps after expiry', () => {
  assert.equal(secondsLeft(room.phase_started_at, 60, Date.parse('2026-01-01T00:00:25Z')), 35);
  assert.equal(secondsLeft(room.phase_started_at, 60, Date.parse('2026-01-01T00:02:00Z')), 0);
  assert.equal(secondsLeft(room.phase_started_at, 60, Date.parse('2025-12-31T23:59:59Z')), 60);
});
test('discussion has no timer and answering honors the configured duration', () => {
  assert.equal(phaseDuration(room), 60);
  const familyRoom = { ...room, settings: { ...room.settings, answer_timer: 180 } };
  assert.equal(phaseDuration(familyRoom), 180);
  assert.equal(secondsLeft(room.phase_started_at, phaseDuration(familyRoom), Date.parse('2026-01-01T00:01:00Z')), 120);
  assert.equal(phaseDuration({ ...room, reflection_phase: 'discussion' }), 0);
  assert.equal(phaseDuration({ ...room, reflection_phase: 'reveal' }), 60);
});
test('phase comparison rejects stale screens and old answer indexes', () => {
  assert.equal(samePhase(room, { ...room }), true);
  assert.equal(samePhase(room, { ...room, current_answer_index: 1 }), false);
  assert.equal(samePhase(room, { ...room, reflection_phase: 'guess' }), false);
  assert.equal(samePhase(room, { ...room, phase_started_at: 'later' }), false);
  const discussion = { ...room, reflection_phase: 'discussion' as const };
  assert.equal(samePhase(discussion, { ...discussion, phase_started_at: 'later' }), true);
  assert.equal(samePhase(discussion, { ...discussion, current_answer_index: 1 }), false);
});
test('answer identity is stable for retries and different per player and round', () => {
  assert.equal(answerId(room, 'p1'), answerId(room, 'p1'));
  assert.notEqual(answerId(room, 'p1'), answerId(room, 'p2'));
  assert.notEqual(answerId(room, 'p1'), answerId({ ...room, current_round: 2 }, 'p1'));
});
test('graph counts received votes, including wrong guesses and zero-vote players', () => {
  const players = [{ id: 'a', nickname: 'Ana' }, { id: 'b', nickname: 'Ben' }, { id: 'c', nickname: 'Cam' }] as Player[];
  const guesses = [{ guessed_player_id: 'b', is_correct: false }, { guessed_player_id: 'b', is_correct: true }, { guessed_player_id: 'a' }] as Guess[];
  assert.deepEqual(voteTotals(players, guesses).map(t => [t.player.id, t.votes]), [['b', 2], ['a', 1], ['c', 0]]);
});
