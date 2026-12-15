# game-retention

**A Claude skill that finds where players quit your game — and the one thing to fix first.**

Your players don't tell you why they stopped playing. They just close the tab.
`game-retention` gives Claude a tiny quit logger to drop into your game, and a report that reads those logs the way a YouTube retention graph reads viewers: who left, when, and **what happened right before**.

```
CLIFF   35–42s  -26.7%  ← right before: "touched spikes, back to stage 1 start" ×16
LAST EVENT BEFORE QUITTING
  27  touched spikes, back to stage 1 start
   5  boss appears (no health bar)
FIX FIRST: "touched spikes, back to stage 1 start"
```
<sub>Output translated from a run on the synthetic 60-play log in <code>example/</code>. The real report is in Korean.</sub>

## What's inside

| File | What it does |
| --- | --- |
| `quitlog.js` | Drop-in quit logger for browser games. Logs session start, your events, clear, and quit. Tab close is caught automatically; a quick app switch that comes back is logged as `resume`, not a quit. Stays in the browser (localStorage) — nothing is sent anywhere. Zero dependencies. |
| `game_retention.py` | Reads the logs and prints the report: survival curve, cliffs, last-event-before-quit ranking, and **one** fix. Plain Python 3, no packages. |
| `SKILL.md` | What Claude follows: no logs yet → add the logger; logs exist → run the report and name one fix. |

## Install

Paste this into Claude Code:

```
https://github.com/mimi1101-ak/game-retention-skill

Install this skill.
```

Or do it yourself:

```bash
git clone https://github.com/mimi1101-ak/game-retention-skill.git ~/.claude/skills/game-retention
```

Project-only: clone it into your repo's `.claude/skills/game-retention/` instead.

## Usage

1. **Add the logger** — "Add quit logging to my game." Claude wires in `quitlog.js`:
   ```js
   QuitLog.start();                        // once, when the game opens
   QuitLog.event("spike trap first seen"); // any moment a player might give up (deaths and retries too)
   QuitLog.clear();                        // they beat it
   ```
2. **Collect plays** — have a few people play, then `QuitLog.download()` gives you `sessions.csv`. Concatenate files from different players.
3. **Ask** — "Where are people quitting?"
4. **Fix one thing, log again, compare.**

Run the report directly:

```bash
python3 game_retention.py sessions.csv            # report
python3 game_retention.py sessions.csv --bin 5    # graph bucket size in seconds
python3 game_retention.py sessions.csv --json     # numbers only
```

Log format: one `session,sec,event` row per line; each run ends with `quit` or `clear`.

## Why "last event before quitting"?

Players move at different speeds, so a late-game wall (like a boss) gets smeared across the time graph. Ranking **what happened right before each quit** catches it anyway. Short games work too — there is no minimum length.

## The fine print

- **Nothing invents a number.** Every percentage comes from the plays in your file. Under 20 plays, the report says so.
- **One fix, not five.** The skill names the biggest leak and a single change for it.
- **No personal data, no network.** Session ids are random; nothing about the player or device is logged, and the logger never sends data anywhere. If you want logs collected automatically, wire `QuitLog.onEnd` to your own backend.
- It doesn't promise the fix will work. Log again and see.

## Credits

Inspired by [`yt-retention`](https://github.com/Jakeschincariol/youtube-agent-skill) (MIT), which reads YouTube audience-retention graphs. Rewritten from scratch for games.

## License

MIT

---

## 한국어

**플레이어가 어디서 게임을 껐는지 찾아서, 고칠 것 하나만 알려 주는 클로드 스킬이에요.**

- `quitlog.js`: 게임에 붙이는 기록기예요. 시작, 이벤트, 깸, 끔(탭 닫기는 자동)을 남기고, 다른 앱에 잠깐 갔다 오면 이어서 기록해요. 기록은 브라우저 안에만 남고 어디로도 보내지 않아요.
- `game_retention.py`: 기록을 읽고 한국어 보고서를 내요. 남은 사람 그래프, 급경사, 그만두기 직전 이벤트 순위, 고칠 것 하나가 나와요.
- `SKILL.md`: 기록이 없으면 기록기부터 붙이고, 있으면 돌려서 하나만 말하게 하는 순서예요.

설치는 클로드 코드에 이 저장소 주소를 붙여 넣고 "이 스킬 설치해 줘"라고 하면 돼요. 쓰는 법은 "내 게임에 이탈 기록 붙여 줘" → 몇 명 플레이 → "다들 어디서 껐는지 봐 줘" 순서예요.
