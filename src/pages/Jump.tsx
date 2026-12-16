import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { advance, drawCourse, FINISH, newRunner, SCENE_HEIGHT, START, STEP } from "../lib/jump-game";

type Phase = "ready" | "running" | "paused" | "lost" | "won";
const actionStyle = "inline-flex min-h-11 cursor-pointer touch-manipulation items-center justify-center rounded-md bg-[#ffdf7b] px-5 py-2 font-extrabold text-[#2a2152] hover:bg-[#fff0b6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

export default function Jump() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [progress, setProgress] = useState(0);
  const [lostTo, setLostTo] = useState<"spike" | "block">("spike");
  const live = useRef<Phase>("ready");
  const runner = useRef(newRunner());
  const pendingJump = useRef(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  const overlayAction = useRef<HTMLButtonElement>(null);

  function changePhase(next: Phase) {
    live.current = next;
    setPhase(next);
  }

  function play() {
    if (live.current !== "paused") {
      runner.current = newRunner();
      setProgress(0);
    }
    pendingJump.current = false;
    changePhase("running");
  }

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "네모 점프 | 타이밍 랩";
    return () => { document.title = previousTitle; };
  }, []);

  useEffect(() => {
    if (phase === "running") control.current?.focus({ preventScroll: true });
    else if (phase !== "ready") overlayAction.current?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    let width = 720;
    let scale = 1;
    let frame = 0;
    let time = 0;
    let accumulator = 0;
    let shownProgress = 0;
    let lastPhase: Phase | null = null;

    function draw() {
      if (!ctx) return;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawCourse(ctx, width, runner.current, live.current === "won");
    }

    const observer = new ResizeObserver(([entry]) => {
      const { width: cssWidth, height } = entry.contentRect;
      if (!cssWidth || !height) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      el.width = Math.round(cssWidth * dpr);
      el.height = Math.round(height * dpr);
      scale = el.height / SCENE_HEIGHT;
      width = el.width / scale;
      draw();
    });
    observer.observe(el);

    function tick(now: number) {
      if (live.current === "running") {
        if (lastPhase === "running") accumulator += Math.min((now - time) / 1000, 0.05);
        else accumulator = 0;
        while (accumulator >= STEP && live.current === "running") {
          const crashed = advance(runner.current, pendingJump.current);
          pendingJump.current = false;
          accumulator -= STEP;
          if (crashed) {
            setLostTo(crashed);
            changePhase("lost");
          } else if (runner.current.x >= FINISH) changePhase("won");
        }
        const next = runner.current.x >= FINISH ? 100 : Math.min(99, Math.floor(100 * (runner.current.x - START) / (FINISH - START)));
        if (shownProgress !== next) {
          shownProgress = next;
          setProgress(next);
        }
        draw();
      }
      lastPhase = live.current;
      time = now;
      frame = requestAnimationFrame(tick);
    }

    function pauseWhenHidden() {
      if (document.hidden && live.current === "running") changePhase("paused");
    }
    frame = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
    };
  }, []);

  const panel = phase === "won" ? ["완주했어요!", "모든 장애물을 넘어 깃발에 도착했어요.", "다시 달리기"]
    : phase === "lost" ? ["아쉽지만 실패!", lostTo === "spike" ? "세모 가시에 닿았어요." : "네모 블록 옆면에 부딪혔어요.", "다시 도전"]
    : phase === "paused" ? ["잠시 멈췄어요", "준비되면 이어서 달릴 수 있어요.", "계속 달리기"]
    : ["깃발까지 달려요", "캐릭터는 오른쪽으로 자동으로 달려요.", "게임 시작"];

  return (
    <main className="min-h-screen bg-[#f1efff] text-[#26204f]">
      <header className="border-b border-[#d8d3f2] bg-[#f9f7ff]">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
          <span className="flex items-center gap-2.5 text-lg font-extrabold"><span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-[#33285e] text-[#ffdf7b]">■</span> 타이밍 랩</span>
          <nav aria-label="다른 게임" className="flex flex-wrap justify-end gap-x-2 sm:gap-x-4">
            <Link to="/reaction" className="inline-flex min-h-11 items-center px-1 text-sm font-bold text-[#4f4183] hover:underline focus-visible:outline-2">반응속도 게임</Link>
            <Link to="/stairs" className="inline-flex min-h-11 items-center px-1 text-sm font-extrabold text-[#4f4183] hover:underline focus-visible:outline-2">계단 오르기</Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-5 pt-7 pb-8 sm:px-8 sm:pt-10">
        <h1 className="text-[clamp(2.1rem,6vw,3.65rem)] leading-none font-black tracking-[-0.02em]">네모 점프</h1>
        <p className="mt-3 mb-5 text-sm leading-[1.75] break-keep text-[#514778] sm:text-base">1층을 밟아 2층에 오르고, 블록 위의 가시를 뛰어넘어 깃발에 도착하세요.</p>
        <section aria-label="네모 점프 게임" className="overflow-hidden rounded-[1.15rem] border border-[#44396e] bg-[#201945] text-white shadow-[0_5px_0_#d5cdef]">
          <div className="flex items-center gap-3 border-b border-[#44396e] px-4 py-3.5 sm:gap-5 sm:px-6">
            <span className="shrink-0 text-xs font-bold text-[#dfdafa] sm:text-sm">진행률</span>
            <div role="progressbar" aria-label="코스 진행률" aria-valuenow={progress} aria-valuetext={`${progress}% 진행, ${100 - progress}% 남음`} className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#4b4275]">
              <div className="h-full rounded-full bg-[#a5efd0]" style={{ width: `${progress}%` }} />
            </div>
            <span className="shrink-0 text-xs font-bold tabular-nums text-[#cdf9e5] sm:text-sm">{progress}% · {100 - progress}% 남음</span>
          </div>
          <div className="relative h-[280px] sm:h-[350px]" data-game-phase={phase}>
            <canvas aria-hidden="true" ref={canvas} className="block size-full bg-[#252057]" />
            {phase === "running" ? <button ref={control} type="button" aria-label="점프" className="absolute inset-0 w-full cursor-pointer touch-manipulation select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#d5ffed]"
              onPointerDown={event => { if (event.isPrimary && event.button === 0) pendingJump.current = true; }}
              onClick={event => { if (event.detail === 0) pendingJump.current = true; }}
              onKeyDown={event => {
                if (event.key === "Escape") { changePhase("paused"); return; }
                if (![" ", "ArrowUp", "Enter"].includes(event.key)) return;
                event.preventDefault();
                if (!event.repeat) pendingJump.current = true;
              }} /> : (
              <div className="pointer-events-none absolute inset-x-3 top-4 flex justify-center sm:top-6">
                <div className={`pointer-events-auto max-w-full rounded-xl border bg-[#201945] px-5 py-3 text-center shadow-[0_4px_0_#191438] sm:px-9 sm:py-4 ${phase === "won" ? "border-[#a5efd0]" : "border-[#655697]"}`}>
                  <div role="status">
                    <h2 className="text-xl leading-tight font-extrabold break-keep sm:text-3xl">{panel[0]}</h2>
                    <p className="mt-1.5 text-xs leading-[1.7] break-keep text-[#ddd6fc] sm:text-sm">{panel[1]}</p>
                  </div>
                  <button ref={overlayAction} type="button" className={`${actionStyle} mt-2.5 sm:mt-3`} onClick={play}>{panel[2]}</button>
                </div>
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-[#44396e] px-4 py-3 text-xs text-[#e0d9fb] sm:px-6 sm:text-sm">
            <span>화면 터치 · 클릭 · 스페이스바 · ↑</span>
            {phase === "running" && <button type="button" className="min-h-11 -my-2 cursor-pointer px-1 text-[#e0d9fb] underline underline-offset-2 hover:text-white focus-visible:outline" onClick={() => changePhase("paused")}>일시정지</button>}
          </div>
        </section>
        <ul aria-label="장애물 규칙" className="mt-5 grid gap-2 sm:grid-cols-2 sm:gap-3">
          <li className="flex items-center gap-3 rounded-lg border border-[#d8d0ef] bg-[#f9f7ff] px-3 py-2.5"><span aria-hidden="true" className="size-5 shrink-0 rounded-[3px] border-t-4 border-[#79d9bd] bg-[#399c89]" /><p className="text-sm leading-[1.7] break-keep"><b>네모 블록</b> <span className="text-[#514778]">바닥에서 2층으로 바로 오를 수 없어요. 1층에서 다시 점프하세요.</span></p></li>
          <li className="flex items-center gap-3 rounded-lg border border-[#d8d0ef] bg-[#f9f7ff] px-3 py-2.5"><span aria-hidden="true" className="size-5 shrink-0 bg-[#d76772] [clip-path:polygon(50%_0,100%_100%,0_100%)]" /><p className="text-sm leading-[1.7] break-keep"><b>세모 가시</b> <span className="text-[#514778]">바닥과 2층에 있어요. 어디서든 닿으면 실패해요.</span></p></li>
        </ul>
      </div>
    </main>
  );
}
