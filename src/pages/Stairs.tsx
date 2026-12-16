import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import Stairway, { type StairwayHandle } from "../components/Stairway";
import { canRevive, drainEnergy, finishRevival, moveUp, READY_RUN, REVIVE_AT, REVIVE_COST, reviveRun, startRun, STEP_ENERGY, type Direction, type Move, type Run } from "../lib/stair-game";
import { changeCoinBalance, getCoinBalance, useCoinBalance } from "../lib/stair-wallet";

const directionLabel = (direction: Direction) => direction === 1 ? "오른쪽" : "왼쪽";
const actionClass = "flex min-h-14 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-lg px-3 py-2 text-left font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#174638] disabled:cursor-default disabled:opacity-55 sm:px-5";
const resultAction = "min-h-11 cursor-pointer touch-manipulation rounded-lg px-4 py-2 text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
type LossReason = "direction" | "energy";

export default function Stairs() {
  const location = useLocation();
  const navigate = useNavigate();
  const startFromMain = location.state?.startFromMain === true;
  const [run, setRun] = useState(READY_RUN);
  const [fallDone, setFallDone] = useState(false);
  const [lossReason, setLossReason] = useState<LossReason>("direction");
  const [energy, setEnergy] = useState(100);
  const balance = useCoinBalance();
  const gauge = useRef<{ value: number; time: number | null; waitingForStep: boolean }>({ value: 100, time: null, waitingForStep: false });
  const live = useRef(READY_RUN);
  const stage = useRef<HTMLDivElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const reviveButton = useRef<HTMLButtonElement>(null);
  const staircase = useRef<StairwayHandle>(null);
  const playing = run.phase === "climbing";
  const falling = run.phase === "lost" && !fallDone;
  const revivalAvailable = canRevive(run, balance);

  const lose = useCallback((current: Run, direction: Direction, reason: LossReason) => {
    const lost: Run = { ...current, phase: "lost", pickup: 0 };
    live.current = lost;
    setRun(lost);
    setLossReason(reason);
    gauge.current.time = null;
    staircase.current?.drop(direction, () => setFallDone(true));
  }, []);

  const updateEnergy = useCallback((now: number) => {
    const current = live.current;
    const clock = gauge.current;
    if (current.phase !== "climbing" || clock.time === null || now <= clock.time) return;
    clock.value = drainEnergy(clock.value, current.count, now - clock.time);
    clock.time = now;
    setEnergy(Math.ceil(clock.value));
    if (clock.value === 0) lose(current, current.facing, "energy");
  }, [lose]);

  const act = useCallback((move: Move) => {
    const now = performance.now();
    updateEnergy(now);
    const previous = live.current;
    if (previous.phase !== "climbing" || document.hidden) return;
    const next = moveUp(previous, move);
    if (next.phase === "lost") {
      const direction = move === "climb" ? previous.facing : previous.facing === 1 ? -1 : 1;
      lose(previous, direction, "direction");
      return;
    }
    if (gauge.current.waitingForStep) {
      gauge.current.waitingForStep = false;
      gauge.current.time = now;
    }
    gauge.current.value = Math.min(100, gauge.current.value + STEP_ENERGY);
    setEnergy(Math.ceil(gauge.current.value));
    live.current = next;
    if (next.pickup > 0) changeCoinBalance(next.pickup);
    staircase.current?.move(next);
    setRun(next);
  }, [lose, updateEnergy]);

  const resumeAt = useCallback((next: Run) => {
    live.current = next;
    setFallDone(false);
    gauge.current = { value: 100, time: performance.now(), waitingForStep: false };
    setEnergy(100);
    staircase.current?.reset(next);
    setRun(next);
  }, []);

  const start = useCallback(() => resumeAt(startRun()), [resumeAt]);

  function revive() {
    if (!fallDone) return;
    const current = live.current;
    const next = reviveRun(current, getCoinBalance());
    if (next === current || !changeCoinBalance(-REVIVE_COST)) return;
    live.current = next;
    setRun(next);
    setFallDone(false);
    gauge.current = { value: 100, time: null, waitingForStep: true };
    setEnergy(100);

    const finish = () => {
      const revived = finishRevival(live.current);
      live.current = revived;
      setRun(revived);
    };
    const visual = staircase.current;
    if (visual) visual.revive(next, finish);
    else finish();
  }

  useEffect(() => {
    if (!startFromMain || live.current.phase !== "ready") return;
    start();
    void navigate(location.pathname, { replace: true, state: null, preventScrollReset: true });
  }, [startFromMain, start, navigate, location.pathname]);

  useEffect(() => {
    if (playing) stage.current?.focus({ preventScroll: true });
    else if (fallDone) (reviveButton.current ?? retry.current)?.focus({ preventScroll: true });
  }, [playing, fallDone]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    function tick(now: number) {
      updateEnergy(now);
      if (live.current.phase === "climbing") frame = requestAnimationFrame(tick);
    }
    function onVisibilityChange() {
      if (live.current.phase !== "climbing" || gauge.current.waitingForStep) return;
      const now = performance.now();
      if (document.hidden) {
        updateEnergy(now);
        gauge.current.time = null;
      } else {
        gauge.current.time = now;
      }
    }
    frame = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [playing, updateEnergy]);

  useEffect(() => {
    if (!playing) return;
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
        ["Tab", "Escape", "Shift", "Control", "Alt", "Meta", "CapsLock", "NumLock", "ScrollLock"].includes(event.key)) return;
      if (event.key === "Enter" && event.target instanceof Element && event.target.closest("a, button")) return;
      event.preventDefault();
      if (!event.repeat) act(event.code === "Space" || event.key === " " ? "turn" : "climb");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, act]);

  return (
    <div>
        <h1 className="text-[clamp(2rem,6vw,3.5rem)] leading-none font-black tracking-[-0.02em]">계단 오르기</h1>
        <p className="mt-3 mb-5 text-sm leading-[1.75] break-keep text-[#476052] sm:text-base">다음 계단에 맞춰 그대로 오르거나, 방향을 바꿔 올라가세요.</p>
        <section aria-label="계단 오르기 게임" className="overflow-hidden rounded-2xl border border-[#244f40] bg-[#143f34] text-[#f6ffec] shadow-[0_5px_0_#ced9c6]">
          <div className="border-b border-[#426b59] px-4 py-2.5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="text-xs font-bold text-[#c7e7cd] sm:text-sm">오른 계단 <strong className="ml-1 text-xl tabular-nums text-white" data-stair-count>{run.count.toLocaleString("ko-KR")}</strong>개</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ffedbd] sm:text-sm"><span aria-hidden="true" className="size-3.5 rounded-full border-2 border-[#ffe6a6] bg-[#b66d38]" /><strong className="text-base tabular-nums" data-stair-coins>{balance.toLocaleString("ko-KR")}</strong>코인</span>
              <span className="text-xs font-semibold text-[#d6efd7] sm:text-sm"><span className="hidden sm:inline">바라보는 </span>방향 <b className="ml-1 text-[#ffdfa1]" data-stair-facing={run.facing}>{directionLabel(run.facing)} {run.facing === 1 ? "→" : "←"}</b></span>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <span className="shrink-0 text-xs font-bold text-[#d6efd7]">체력</span>
              <div role="meter" aria-label="체력" aria-valuemin={0} aria-valuemax={100} aria-valuenow={energy} aria-valuetext={`${energy}%`} className="h-2.5 flex-1 overflow-hidden rounded-sm bg-[#355d4e]">
                <div className={`h-full ${energy <= 25 ? "bg-[#ff9c87]" : "bg-[#c6ee9d]"}`} style={{ width: `${energy}%` }} />
              </div>
              <span aria-hidden="true" className="min-w-9 text-right text-xs font-bold tabular-nums text-[#f6ffec]">{energy}%</span>
            </div>
          </div>
          <div ref={stage} tabIndex={playing ? 0 : undefined} role="region" aria-label="계단 조작 영역" data-stair-phase={falling ? "falling" : run.phase} data-next-direction={run.ahead[0].direction} className="relative h-[300px] overflow-hidden bg-[#296fbf] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#174638] sm:h-[370px]">
            <Stairway ref={staircase} initial={READY_RUN} />
            {playing ? <>
              <p role="status" className="sr-only">{run.count}개 올랐어요. 현재 {directionLabel(run.facing)}, 다음 계단은 {directionLabel(run.ahead[0].direction)}이에요.{run.pickup > 0 ? ` 코인 ${run.pickup}개를 얻었어요.` : ""}</p>
              {run.pickup > 0 && <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 rounded-md border border-[#dbab59] bg-[#ffe7a3] px-2 py-1 text-sm font-black text-[#55331e] shadow-sm">+{run.pickup} 코인</span>}
            </> : falling ? <p role="status" className="sr-only">계단에서 떨어졌어요.</p> : run.phase === "reviving" ? (
              <p role="status" className="absolute inset-x-3 top-4 mx-auto w-fit rounded-full border border-[#c6ee9d] bg-[#143f34] px-4 py-1.5 text-sm font-black text-[#e7ffbf]">부활 중…</p>
            ) : (
              <div className="absolute inset-x-3 top-[12%] mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-xl border border-[#59816a] bg-[#143f34] px-5 py-3 text-center shadow-[0_4px_0_#103429] sm:px-9 sm:py-4">
                <div role="status">
                  <h2 className="text-xl font-extrabold sm:text-2xl">{run.phase === "lost" ? `${run.count.toLocaleString("ko-KR")}개 올랐어요!` : "몇 계단까지 오를 수 있을까요?"}</h2>
                  <p className="mt-1 text-xs leading-[1.7] break-keep text-[#d2e9d5] sm:text-sm">{run.phase === "lost" ? lossReason === "energy" ? "체력이 다 떨어졌어요." : `다음 계단은 ${directionLabel(run.ahead[0].direction)}이었어요.` : "멈추면 체력이 줄어요. 계단을 올라 체력을 채우세요."}</p>
                  {run.phase === "lost" && <p className="mt-1 text-xs leading-[1.7] break-keep text-[#ffdfa1] sm:text-sm">{run.usedRevival ? "이번 도전에서는 이미 부활했어요." : run.count < REVIVE_AT ? `${REVIVE_AT}계단부터 부활할 수 있어요.` : revivalAvailable ? "마지막으로 밟은 계단에서 이어서 올라요." : `부활하려면 ${REVIVE_COST - balance}코인이 더 필요해요.`}</p>}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {revivalAvailable && <button type="button" ref={reviveButton} onClick={revive} className={`${resultAction} bg-[#ffce8a] text-[#3e2c1d] hover:bg-[#ffe1b6]`}>부활 · {REVIVE_COST}코인</button>}
                  <button type="button" ref={retry} onClick={start} className={`${resultAction} ${revivalAvailable ? "border border-[#829e88] text-[#f6ffec] hover:bg-[#285444]" : "bg-[#ffce8a] text-[#3e2c1d] hover:bg-[#ffe1b6]"}`}>{run.phase === "lost" ? "다시 도전" : "게임 시작"}</button>
                  {run.phase === "lost" && <Link to="/stairs/main" className={`${resultAction} inline-flex items-center border border-[#829e88] text-[#f6ffec] hover:bg-[#285444]`}>메인 화면</Link>}
                </div>
              </div>
            )}
          </div>
        </section>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-4">
          <button type="button" disabled={!playing} onPointerDown={event => { if (event.isPrimary && event.button === 0) act("turn"); }} onClick={event => { if (event.detail === 0) act("turn"); }} className={`${actionClass} border border-[#c0864e] bg-[#ffe0ae] text-[#4d3122] enabled:hover:bg-[#ffd298]`}><span>방향 전환</span><kbd className="shrink-0 rounded border border-[#bf996b] bg-[#fff1d6] px-1.5 py-0.5 font-sans text-[11px] sm:text-xs">스페이스바</kbd></button>
          <button type="button" disabled={!playing} onPointerDown={event => { if (event.isPrimary && event.button === 0) act("climb"); }} onClick={event => { if (event.detail === 0) act("climb"); }} className={`${actionClass} border border-[#91ad94] bg-[#d5e8ca] text-[#203f32] enabled:hover:bg-[#c4dfb6]`}><span>오르기</span><kbd className="shrink-0 rounded border border-[#9bb59c] bg-[#ecf5e6] px-1.5 py-0.5 font-sans text-[11px] sm:text-xs">다른 키</kbd></button>
        </div>
        <p className="mt-3 text-xs leading-[1.75] break-keep text-[#476052] sm:text-sm">방향 전환은 반대쪽으로 한 칸, 오르기는 바라보는 쪽으로 한 칸 올라가요.</p>
        <p className="text-xs leading-[1.75] break-keep text-[#476052] sm:text-sm">한 계단을 오를 때마다 체력이 {STEP_ENERGY}%p 회복돼요. 높이 오를수록 체력이 더 빨리 줄어요.</p>
        <p className="text-xs leading-[1.75] break-keep text-[#476052] sm:text-sm">일반 코인은 1코인, 큰 코인은 5코인이에요. {REVIVE_AT}계단부터 {REVIVE_COST}코인으로 한 도전당 한 번 부활할 수 있어요. 코인은 이 브라우저에 저장돼요.</p>
    </div>
  );
}
