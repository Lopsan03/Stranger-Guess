# Single question + reflection mode

1. Keep Classic mode and the existing QR/code, nickname, and avatar entry.
2. Add a separate host setup: one text question and/or uploaded image, a reflection question, and a 30/60-second results slide.
3. Host projects `/screen/CODE`; phones use `/play/CODE`. Freeze the participant order at start. Everyone gets the full 60 seconds to answer.
4. Show submitted answers in participant order without names. Everyone except the author guesses. Reveal the author and vote distribution for 30 or 60 seconds.
5. Show the question, answer, author, and reflection prompt. Pause without a timer while that author speaks. The host clicks Next person to continue. Finish with aggregate votes and all answers.
6. Use persisted deadlines, transactional submissions and host transitions, visible errors, and safe refresh/rejoin behavior. Test missing answers, duplicate submissions, deadline expiry, and spectator screens.
7. Run type checking, production build, automated logic tests, and multi-browser host/player tests; inspect phone and TV layouts.
8. Publish verified code to GitHub `main`, inspect deployment status where available, and document precise setup and manual acceptance steps. Report any external verification blockers honestly.

Confirmed: reflection is spoken, untimed, and advances manually. Graphs count attribution votes, not correct guesses or scores. Missing answers are skipped; those players can still vote.
