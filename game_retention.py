#!/usr/bin/env python3
"""game_retention.py — 플레이어가 어디서 게임을 껐는지 찾는다.

    python3 game_retention.py sessions.csv
    python3 game_retention.py sessions.csv --bin 5      # 그래프 칸 크기(초), 기본은 자동
    python3 game_retention.py sessions.csv --json

입력: quitlog.js가 만든 sessions.csv (session,sec,event). 한 판 = 한 session.
  - 판마다 "start" 다음에 게임 이벤트들이 있고, 마지막이 "quit"(그만둠) 또는 "clear"(끝까지 깸).
  - 마지막이 없으면(기록이 끊긴 판) 마지막 줄 시각에 그만둔 것으로 본다.
여러 사람 기록은 파일을 그냥 이어 붙여도 된다(머리줄은 하나만 있어도, 여러 개여도 됨).

알려 주는 것 세 가지:
  1. 남은 사람 그래프 — 몇 초까지 몇 %가 아직 하고 있었는지
  2. 급경사 — 짧은 구간에 우르르 나간 곳, 그리고 그 사람들이 그만두기 직전에 겪은 이벤트
  3. 그만두기 직전 이벤트 순위 — 시간과 상관없이 "무엇 다음에" 껐는지
마지막에 고칠 것 딱 하나를 고른다.

숫자를 지어내지 않는다: 모든 %는 파일에 있는 판 수로만 계산한다. 판이 적으면(20판 미만) 그렇다고 말한다.
"""
import csv, json, sys, os
from collections import Counter, defaultdict

def load(paths):
    S = defaultdict(list)
    for p in paths:
        with open(p, newline="", encoding="utf-8-sig", errors="replace") as f:
            for r in csv.reader(f):
                if len(r) < 3 or r[0] == "session": continue
                try: S[r[0]].append((float(r[1]), ",".join(r[2:]).strip()))
                except ValueError: continue
    out = []
    for sid, ev in S.items():
        ev.sort(key=lambda x: x[0])
        end_t, kind = ev[-1][0], ev[-1][1]
        cleared = kind == "clear"
        real = [(t, e) for t, e in ev if e not in ("start", "quit", "clear")]
        last = None
        for t, e in real:
            if t <= end_t: last = (t, e)
        out.append({"id": sid, "end": end_t, "cleared": cleared, "last": last})
    return out

def main():
    a = sys.argv[1:]
    as_json = "--json" in a; a = [x for x in a if x != "--json"]
    b = None
    if "--bin" in a: i = a.index("--bin"); b = float(a[i + 1]); del a[i:i + 2]
    files = [x for x in a if os.path.exists(x)]
    if not files: print(__doc__); sys.exit(1)
    P = load(files); n = len(P)
    if n == 0: print("판 기록을 하나도 못 읽었어요. session,sec,event 형식인지 확인해 주세요."); sys.exit(1)
    quits = [p for p in P if not p["cleared"]]
    longest = max(p["end"] for p in P)
    if b is None: b = max(1.0, round(longest / 20))
    nb = int(longest // b) + 1
    curve = []
    for k in range(nb + 1):
        t = k * b
        alive = sum(1 for p in P if p["cleared"] or p["end"] > t)
        curve.append((round(t, 1), round(100 * alive / n, 1)))
    early_t = min(30.0, longest * 0.15)
    early = sum(1 for p in quits if p["end"] <= early_t)
    cliffs = []
    for k in range(nb):
        lo, hi = k * b, (k + 1) * b
        left = [p for p in quits if lo < p["end"] <= hi]
        if not left: continue
        evs = Counter(p["last"][1] for p in left if p["last"] and p["end"] - p["last"][0] <= max(b, 8))
        cliffs.append({"from": round(lo, 1), "to": round(hi, 1), "lost_pct": round(100 * len(left) / n, 1), "players": len(left),
                       "before": evs.most_common(2)})
    cliffs.sort(key=lambda c: -c["lost_pct"]); cliffs = cliffs[:3]
    last_rank = Counter(p["last"][1] if p["last"] else "(아무 이벤트 전에)" for p in quits).most_common(5)
    fix = None
    if cliffs and cliffs[0]["before"]:
        fix = cliffs[0]["before"][0][0]
    elif last_rank:
        fix = last_rank[0][0]
    out = {"plays": n, "cleared_pct": round(100 * (n - len(quits)) / n, 1), "bin_sec": b, "curve": curve,
           "early": {"within_sec": round(early_t, 1), "lost_pct": round(100 * early / n, 1)},
           "cliffs": cliffs, "last_event_before_quit": last_rank, "fix_first": fix, "few_plays": n < 20}
    if as_json: print(json.dumps(out, ensure_ascii=False, indent=1)); return
    print(f"\n  판 {n}개 · 끝까지 깬 판 {out['cleared_pct']}%" + ("   (20판 미만이라 참고만)" if n < 20 else ""))
    print("\n  남은 사람 그래프")
    for t, v in curve:
        print(f"   {t:6.1f}초 {'█' * int(v / 4):<25} {v:5.1f}%")
    print(f"\n  초반 이탈   첫 {early_t:.0f}초 안에 {out['early']['lost_pct']}% 그만둠")
    print("\n  급경사      짧은 구간에 우르르 나간 곳")
    for c in cliffs:
        why = ", ".join(f"\"{e}\" {k}명" for e, k in c["before"]) or "직전 이벤트 기록 없음"
        print(f"   {c['from']:.0f}~{c['to']:.0f}초  -{c['lost_pct']}%  ← 직전: {why}")
    print("\n  그만두기 직전 이벤트 순위")
    for e, k in last_rank:
        print(f"   {k:4d}명  {e}")
    if fix: print(f"\n  먼저 고칠 것 하나: \"{fix}\" 다음에 제일 많이 껐어요. 여기부터 손보세요.\n")

if __name__ == "__main__":
    main()
