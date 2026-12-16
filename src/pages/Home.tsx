import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";

const steps = [
  ["시작하기", "화면을 눌러 테스트를 시작해요."],
  ["빨간색에서 대기", "초록색으로 바뀔 때까지 기다려요."],
  ["초록색에서 터치", "다섯 번의 반응시간으로 평균을 내요."],
];

const ROUND_SIZE = 5;
const BEST_KEY = "timing-lab.best-average.v1";
const EMPTY_ROUND = { count: 0, latest: 0, total: 0 };

function readBest() {
  try {
    const value = localStorage.getItem(BEST_KEY);
    return value !== null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
  } catch { return null; }
}

const phases = {
  ready: { status: "준비", title: "눌러서 시작", help: "터치 · 클릭 · 스페이스바", surface: "bg-[#303fa4]", dot: "bg-[#aabcff]" },
  waiting: { status: "대기", title: "아직 누르지 마세요", help: "초록 신호가 켜질 때까지 기다려요", surface: "bg-[#a8283e]", dot: "bg-[#ff8799]" },
  signal: { status: "신호 켜짐", title: "지금 누르세요!", help: "최대한 빨리 눌러요", surface: "bg-[#087441]", dot: "bg-[#61e7a9]" },
  early: { status: "너무 일러요", title: "너무 빨리 눌렀어요", help: "눌러서 이번 시도 다시 하기", surface: "bg-[#733962]", dot: "bg-[#ffc1e3]" },
  result: { status: "측정 완료", title: "", help: "눌러서 다음 측정", surface: "bg-[#303fa4]", dot: "bg-[#aabcff]" },
  complete: { status: "라운드 완료", title: "5회 평균", help: "", surface: "bg-[#303fa4]", dot: "bg-[#aabcff]" },
};
type Phase = keyof typeof phases;

const clearSignal = (timer: { delay: number; frame: number }) => {
  window.clearTimeout(timer.delay);
  window.cancelAnimationFrame(timer.frame);
};

function Target() {
  return <svg aria-hidden="true" width="76" height="76" viewBox="0 0 76 76" fill="none" className="mx-auto">
    <circle cx="38" cy="38" r="27" stroke="currentColor" strokeOpacity=".38" />
    <circle cx="38" cy="38" r="17" stroke="currentColor" strokeOpacity=".75" />
    <path d="M38 3v16m0 38v16M3 38h16m38 0h16" stroke="currentColor" strokeWidth="2" />
    <circle cx="38" cy="38" r="4" fill="currentColor" />
  </svg>;
}

export default function Home() {
  useEffect(() => {
    const previous = document.title;
    document.title = "타이밍 랩 | 반응속도 테스트";
    return () => { document.title = previous; };
  }, []);
  const [phase, setPhase] = useState<Phase>("ready");
  const livePhase = useRef<Phase>("ready");
  const signalTime = useRef(0);
  const timer = useRef({ delay: 0, frame: 0 });
  const gameButton = useRef<HTMLButtonElement>(null);
  const restartButton = useRef<HTMLButtonElement>(null);
  const [stats, setStats] = useState(EMPTY_ROUND);
  const [best, setBest] = useState(readBest);

  function changePhase(next: Phase) {
    livePhase.current = next;
    setPhase(next);
  }

  useEffect(() => {
    const pending = timer.current;
    function onVisibilityChange() {
      if (document.hidden && (livePhase.current === "waiting" || livePhase.current === "signal")) {
        clearSignal(pending);
        changePhase("ready");
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearSignal(pending);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (phase === "complete") restartButton.current?.focus({ preventScroll: true });
    else if (phase === "waiting") gameButton.current?.focus({ preventScroll: true });
  }, [phase]);

  function startAttempt() {
    changePhase("waiting");
    timer.current.delay = window.setTimeout(() => {
      timer.current.frame = window.requestAnimationFrame(() => {
        if (livePhase.current !== "waiting" || document.hidden) return;
        flushSync(() => changePhase("signal"));
        signalTime.current = performance.now();
      });
    }, 1500 + Math.random() * 3000);
  }

  function restart() {
    clearSignal(timer.current);
    setStats(EMPTY_ROUND);
    startAttempt();
  }

  function activate(time: number) {
    const active = livePhase.current;
    if (active === "complete") return;
    if (active === "waiting" || (active === "signal" && time < signalTime.current)) {
      clearSignal(timer.current);
      changePhase("early");
    } else if (active === "signal") {
      const ms = Math.round(time - signalTime.current);
      const next = { count: stats.count + 1, latest: ms, total: stats.total + ms };
      setStats(next);
      if (next.count === ROUND_SIZE) {
        const average = Math.round(next.total / ROUND_SIZE);
        const savedBest = readBest();
        const nextBest = Math.min(average, best ?? Infinity, savedBest ?? Infinity);
        if (nextBest !== savedBest) {
          try { localStorage.setItem(BEST_KEY, String(nextBest)); } catch { /* Keep the record for this visit. */ }
        }
        setBest(nextBest);
        changePhase("complete");
      } else {
        changePhase("result");
      }
    } else {
      startAttempt();
    }
  }

  const current = phases[phase];
  const average = phase === "complete" ? Math.round(stats.total / ROUND_SIZE) : null;
  const records = [["최근 기록", stats.count ? stats.latest : null], ["이번 평균", average], ["최고 평균", best]] as const;
  const shownTime = average ?? (phase === "result" ? stats.latest : null);

  return (
    <main className="min-h-screen bg-[#10121e] text-[#f6f7ff] [color-scheme:dark]">
      <div className="border-b border-[#292c42]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3 text-lg font-extrabold tracking-tight"><span className="grid size-8 place-items-center rounded-lg bg-[#aabcff] text-[#151d4c]" aria-hidden="true">ϟ</span> 타이밍 랩</div>
          <nav aria-label="다른 게임" className="flex gap-1 sm:gap-2">
            <Link to="/" className="inline-flex min-h-11 items-center px-1.5 text-xs font-bold text-[#dce4ff] hover:underline focus-visible:outline-2 sm:px-3 sm:text-sm">레이싱</Link>
            <Link to="/jump" className="inline-flex min-h-11 items-center px-1.5 text-xs font-bold text-[#dce4ff] hover:underline focus-visible:outline-2 sm:px-3 sm:text-sm">네모 점프</Link>
            <Link to="/stairs" className="inline-flex min-h-11 items-center rounded-lg border border-[#41496f] px-1.5 text-xs font-bold text-[#dce4ff] hover:bg-[#242c52] focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-3 sm:text-sm">계단 오르기</Link>
          </nav>
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-5 pt-9 pb-7 sm:px-8 sm:pt-12">
        <header className="mb-6">
          <h1 className="text-[clamp(2rem,5vw,3.25rem)] leading-tight font-extrabold tracking-[-0.02em] text-balance break-keep">반응속도 테스트</h1>
          <p className="mt-2 text-sm leading-[1.75] break-keep text-[#b2b7d1] sm:text-base">빨간 화면이 초록색으로 바뀌는 순간, 최대한 빨리 눌러 보세요.</p>
        </header>
        <section aria-label="반응속도 테스트 게임" className="overflow-hidden rounded-2xl border border-[#343951] bg-[#181c2e]">
          <div className="flex h-12 items-center justify-between px-4 text-sm text-[#c5cbe5] sm:px-6">
            <span role="status" className="flex items-center gap-2"><span className={`size-2 rounded-full ${current.dot}`} aria-hidden="true" />{current.status}{shownTime !== null && <span className="sr-only">: {stats.count}회, {average === null ? "반응시간" : "평균"} {shownTime}밀리초</span>}</span>
            <div className="flex items-center gap-2.5">
              <div aria-hidden="true" className="flex gap-1">{Array.from({ length: ROUND_SIZE }, (_, i) => <span key={i} className={`h-1 w-2.5 rounded-full sm:w-3.5 ${i < stats.count ? "bg-[#acbcff]" : "bg-[#454c6b]"}`} />)}</div>
              <span className="font-semibold tabular-nums" aria-label={`총 ${ROUND_SIZE}회 중 ${stats.count}회 측정`}>{stats.count}/{ROUND_SIZE}회</span>
            </div>
          </div>
          <div data-phase={phase} className={`relative grid min-h-[260px] place-items-center overflow-hidden text-center text-white sm:min-h-[316px] ${current.surface}`}>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.12] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_85%)]" />
            {average !== null ? <div className="relative grid justify-items-center gap-2 px-4 py-6">
              <h2 className="text-base font-semibold text-[#e0e6ff]">5회 평균</h2>
              <p className="text-5xl leading-none font-extrabold tracking-tight tabular-nums sm:text-6xl">{average.toLocaleString("ko-KR")}<span className="ml-1.5 text-xl font-semibold">ms</span></p>
              <button type="button" ref={restartButton} onClick={restart} className="mt-4 min-h-11 cursor-pointer touch-manipulation rounded-lg bg-white px-6 py-2.5 font-bold text-[#263482] hover:bg-[#e3e9ff] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">재시작</button>
            </div> : <button type="button" ref={gameButton}
            onPointerDown={e => { if (e.isPrimary && e.button === 0) activate(e.timeStamp); }}
            onKeyDown={e => {
              if (e.key !== " " && e.key !== "Enter") return;
              e.preventDefault();
              if (!e.repeat) activate(e.timeStamp);
            }}
            onClick={e => { if (e.detail === 0) activate(e.timeStamp); }}
            className="relative grid h-full w-full cursor-pointer touch-manipulation select-none place-items-center px-4 py-9 text-center text-white [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white">
            <span className="relative block">
              <Target />
              <span className="mt-4 block text-3xl leading-tight font-extrabold tracking-[-0.02em] tabular-nums break-keep sm:text-4xl">{phase === "result" ? <>{stats.latest}<span className="ml-1.5 text-xl font-semibold">ms</span></> : current.title}</span>
              <span className="mt-2 block text-sm leading-[1.7] text-white/90">{current.help}</span>
            </span>
          </button>}
          </div>
          <dl aria-label="반응속도 기록" className="grid grid-cols-3 divide-x divide-[#343951]">
            {records.map(([label, value]) => <div key={label} className="min-w-0 px-3 py-4 sm:px-6"><dt className="text-xs text-[#b2b7d1] sm:text-sm">{label}</dt><dd className="mt-1 text-xl leading-tight font-bold tabular-nums sm:text-2xl">{value?.toLocaleString("ko-KR") ?? "—"} <span className="text-xs font-medium text-[#b2b7d1]">ms</span></dd></div>)}
          </dl>
        </section>
        <section aria-labelledby="guide" className="mt-7 border-t border-[#292c42] pt-4">
          <h2 id="guide" className="text-base font-bold">게임 방법</h2>
          <ol className="mt-3 grid gap-3 sm:grid-cols-3 sm:gap-5">
            {steps.map(([title, detail], i) => <li key={title} className="flex gap-2.5"><span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-md border border-[#343951] text-xs font-bold tabular-nums text-[#bac7ff]">0{i + 1}</span><div><p className="text-sm font-semibold">{title}</p><p className="text-xs leading-[1.75] break-keep text-[#b2b7d1]">{detail}</p></div></li>)}
          </ol>
        </section>
      </div>
    </main>
  );
}
