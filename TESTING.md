# Verification and manual test guide

## Automated verification (2026-11-29)

- Five unit tests pass: deadline persistence/expiry, no reflection timer, stale phase detection, stable submission IDs, and attribution vote totals.
- Live Firebase / Chrome test passes with one 1920×1080 host and three separate 390×844 phone contexts: image upload, local QR generation, joining, answering, duplicate answer/guess retries, refresh/rejoin, two complete voting/graph/discussion sequences, skipped answer, and final vote totals. No host JavaScript errors; no horizontal phone overflow.
- A second live test passes using the real, unshortened 60-second deadline: text-only prompt, late join rejection, spectator display, host refresh without restarting, and zero-answer completion.
- TV graph/reflection and phone screenshots were visually inspected. Test records were cleaned up.
- Classic smoke test passes: create room, join two phones, start, submit an answer, and receive confirmation.
- TypeScript checking and production build pass. Vite reports a large JavaScript chunk (about 1 MB before gzip).
- Compatible dependency updates reduced the npm audit report from 17 findings to 6 (4 high, 2 moderate), remaining in the Firebase Node gRPC and unused Express dependency chains. No forced Firebase downgrade was applied.
- Other test phases intentionally move persisted deadlines into the past for speed; the separate deadline test waits the full minute.

## Step-by-step acceptance test

Use a laptop connected/mirrored to the TV and at least two phones. Desktop substitutes need separate browser profiles; normal tabs share player identity.

1. Select **One question + reflection**. Enter a question and/or upload JPG/PNG/WebP. Edit the reflection prompt. Choose 30 or 60 seconds for the graph.
2. Create the room. Confirm the code and QR appear. Select **Fullscreen**. The host facilitates and does not vote.
3. On each phone, scan the QR or use **Join Game** with the code. Enter nickname and avatar. Confirm names appear on TV. Start stays disabled until two players join.
4. Click **Start question**. Verify text/picture on TV and phones. Everyone gets the full 60 seconds even when all answers arrive early.
5. Submit different answers. Refresh a phone: **Answer submitted** remains. Refresh the host: the timer continues rather than restarting. Rejoining the code restores progress.
6. At expiry, an answer appears without its author. Everyone except the author guesses on their phone. Voting lasts 30 seconds, with one vote per player.
7. The TV reveals the author and graph of votes received for that answer. Check counts against your votes. It stays for 30/60 seconds as configured. These are attribution votes, not correct-guess points.
8. The reflection slide shows question, answer, author, and reflection prompt. **There is no timer.** The author speaks out loud. Wait over a minute and refresh: the same discussion must remain.
9. The host clicks **Next person** when the speaker finishes. Repeat for each answer. Click **Finish reflection** after the final speaker.
10. Verify aggregate graph and answer list. Two answers with two votes each should total four votes.

Also check: leave an answer blank (skipped but that player can vote); submit no answers (clear empty result); try a new late join (rejected); open the TV URL in another profile (spectator, no Next button); check narrow phone and TV layouts. Unsupported/oversized images must show errors.

Classic smoke check: **Start Game**, settings/avatar, two phones join, start, and verify original question and answer flow.

Repeat these steps on the deployed HTTPS URL, including directly opening its QR link. Local checks do not establish the Vercel project connection or production branch.
