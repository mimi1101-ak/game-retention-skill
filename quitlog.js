// quitlog.js — 게임 이탈 기록기 (브라우저 게임용, 의존성 없음)
// 쓰는 법:
//   <script src="quitlog.js"></script>
//   QuitLog.start();                 // 판 시작할 때
//   QuitLog.event("가시 함정 첫 등장"); // 플레이어가 겪는 순간마다 (맵 구간, 보스, 죽음 등)
//   QuitLog.clear();                 // 끝까지 깼을 때
// 탭을 닫거나 다른 앱으로 넘어가면 자동으로 "quit"이 남는다.
// 모인 기록은 QuitLog.download() 로 sessions.csv 파일로 받는다.
(function () {
  const KEY = "quitlog_rows";
  let sid = null, t0 = 0, ended = false;
  const now = () => Math.round((performance.now() - t0) / 100) / 10; // 0.1초 단위
  const rows = () => JSON.parse(localStorage.getItem(KEY) || "[]");
  const save = r => localStorage.setItem(KEY, JSON.stringify(r));
  const push = ev => { if (!sid) return; const r = rows(); r.push([sid, now(), ev]); save(r); };
  const end = ev => { if (!sid || ended) return; ended = true; push(ev); if (window.QuitLog.onEnd) window.QuitLog.onEnd(sid); };
  window.QuitLog = {
    start() { sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); t0 = performance.now(); ended = false; push("start"); },
    event(name) { push(String(name).replace(/[\n,]/g, " ")); },
    clear() { end("clear"); },
    quit() { end("quit"); },
    onEnd: null, // 서버로 보내고 싶으면 여기에 함수를 넣는다 (예: fetch로 전송)
    csv() { return "session,sec,event\n" + rows().map(r => r.join(",")).join("\n"); },
    download() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([this.csv()], { type: "text/csv" })); a.download = "sessions.csv"; a.click(); },
    reset() { localStorage.removeItem(KEY); },
  };
  addEventListener("pagehide", () => window.QuitLog.quit());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") window.QuitLog.quit(); });
})();
