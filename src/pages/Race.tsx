import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, AudioLines, Flag, Gauge, Pause, Play, RotateCcw, VolumeX, Zap } from "lucide-react";
import { Link } from "react-router";
import { COLORS, NAMES } from "../racing/physics";
import type { createSession, Hud } from "../racing/session";
import { LAPS, MAP_PATH } from "../racing/track";
import "../racing/race.css";

const palette = COLORS.map(c => `#${c.toString(16).padStart(6, "0")}`);
const empty: Hud = {
  mode: "ready", count: 3, go: false, speed: 0, lap: 1, rank: 1, time: 0, wrong: false,
  drift: false, driftMeter: 0, boosts: 0, boost: 0, airborne: false, impact: 0, dots: [], results: [],
};
const timeLabel = (time: number) => {
  const ms = Math.floor(time * 1000);
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
};

function MiniMap({ dots }: { dots: Hud["dots"] }) {
  return <aside className="race-map race-glass" aria-label="코스 미니맵">
    <div className="race-map-label"><span>코스 지도</span><Flag size={12} aria-hidden="true" /></div>
    <svg viewBox="0 0 128 108" aria-hidden="true">
      <polygon points={MAP_PATH} fill="#66c8cd" fillOpacity=".06" stroke="#0c172b" strokeWidth="7" strokeLinejoin="round" />
      <polygon points={MAP_PATH} fill="none" stroke="#9bcece" strokeWidth="2.5" strokeLinejoin="round" />
      {[...dots.slice(1).map((point, i) => ({point, id:i+1})), ...(dots.length ? [{point:dots[0],id:0}] : [])].map(({point:[x,y],id}) =>
        <circle key={id} data-kart-dot={id} cx={x} cy={y} r={id===0?4.4:2.8} fill={palette[id]} stroke={id===0?"#fff":"#0d2033"} strokeWidth={id===0?1.5:1} />)}
    </svg>
  </aside>;
}

export default function Race() {
  const host = useRef<HTMLDivElement>(null);
  const session = useRef<ReturnType<typeof createSession> | null>(null);
  const overlayButton = useRef<HTMLButtonElement>(null);
  const [hud, setHud] = useState(empty);
  const [loaded, setLoaded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [keyboard, setKeyboard] = useState(true);
  const { mode } = hud;

  useEffect(() => {
    let canceled = false;
    void import("../racing/session").then(({ createSession }) => {
      if (canceled || !host.current) return;
      session.current = createSession(host.current, setHud);
      setLoaded(true);
    }).catch(() => { if (!canceled) setHud({...empty, mode:"error"}); });
    const pointer = matchMedia("(any-pointer: fine)");
    const update = () => setKeyboard(pointer.matches);
    update(); pointer.addEventListener("change", update);
    return () => { canceled = true; session.current?.dispose(); session.current = null; pointer.removeEventListener("change", update); };
  }, []);

  useEffect(() => {
    if (mode === "paused" || mode === "finished" || mode === "error") overlayButton.current?.focus({preventScroll:true});
  }, [mode]);

  return <main className="coast-race" data-race-mode={mode}>
    {mode !== "ready" && <h1 className="sr-only">선셋 코스트</h1>}
    <header className="race-header">
      <div className="race-brand"><span aria-hidden="true" className="race-brand-mark"><Flag size={21} strokeWidth={2.7} /></span><span>코스트 <b>카트</b></span></div>
      <div className="race-location"><span /> 선셋 코스트 <i /> 3랩 레이스</div>
      {mode === "ready" && <Link className="race-game-tab" to="/stairs/main">계단 오르기 <ArrowUpRight size={14} aria-hidden="true" /></Link>}
      <div className="race-tools">
        <button type="button" className="race-icon" aria-label={muted ? "소리 켜기" : "소리 끄기"} onClick={() => {session.current?.mute(!muted); setMuted(!muted);}} disabled={!loaded}>{muted ? <VolumeX size={19} aria-hidden="true" /> : <AudioLines size={19} aria-hidden="true" />}</button>
        <button type="button" className="race-icon" aria-label={mode === "paused" ? "계속 달리기" : "일시정지"} disabled={!['running','countdown','paused'].includes(mode)} onClick={() => session.current?.pause()}>{mode === "paused" ? <Play size={18} aria-hidden="true" /> : <Pause size={19} aria-hidden="true" />}</button>
      </div>
    </header>

    <section className="race-stage" aria-label="선셋 코스트 경기장">
      <div className="race-canvas" ref={host} />
      <div className="race-vignette" aria-hidden="true" />
      <div className="race-speed-fx" data-active={hud.boost > 0} aria-hidden="true" />
      <div className="race-position race-glass">
        <div><span>순위</span><p><strong data-rank>{hud.rank}</strong><small> / 6</small></p></div>
        <div><span>랩</span><p><strong data-lap>{hud.lap}</strong><small> / {LAPS}</small></p></div>
      </div>
      <MiniMap dots={hud.dots} />
      {mode === "running" && <time className="race-clock race-glass">{timeLabel(hud.time)}</time>}
      {mode === "running" && hud.wrong && <div className="race-warning" role="status">역주행 중 · R로 코스 복귀</div>}
      {mode === "running" && hud.go && <div className="race-count" key="go" role="status">출발!</div>}
      {mode === "countdown" && <div className="race-count" key={hud.count} role="status">{hud.count}</div>}

      {mode === "ready" && <div className="race-intro">
        <div className="race-kicker"><span /> <span>코스 01</span><b>·</b><span>해안 서킷</span></div>
        <h1>선셋 <em>코스트</em></h1>
        <p>카트 6대가 겨루는 해안 3랩 레이스.</p>
        <button id="race-begin" type="button" className="race-primary" disabled={!loaded} onClick={() => session.current?.begin()}><Play size={16} fill="currentColor" aria-hidden="true" />{loaded ? "레이스 시작" : "코스 준비 중…"}<ArrowUpRight size={16} aria-hidden="true" /></button>
        {!keyboard && <p className="race-keyboard-note">주행하려면 키보드가 필요해요.</p>}
      </div>}

      <div className="race-instruments race-glass" aria-label="주행 계기판">
        <div className="race-speed"><span><Gauge size={13} aria-hidden="true" /> 속도</span><p><strong data-speed>{String(hud.speed).padStart(3,"0")}</strong><small>km/h</small></p></div>
        <div className="race-meters">
          <div className="race-meter-label"><span>드리프트</span><span>{Math.floor(hud.driftMeter*100)}%</span></div>
          <meter className="race-meter drift" min={0} max={1} value={hud.driftMeter} aria-label="드리프트 충전량" />
          <div className="race-meter-label"><span>부스터</span><span>{hud.boosts} / 2</span></div>
          <meter className="race-meter boost" min={0} max={1} value={hud.boost || hud.boosts/2} aria-label={hud.boost ? "남은 부스터 지속 시간" : "부스터 보유량"} />
        </div>
        <button className="race-boost" type="button" aria-label="부스터 사용" disabled={hud.boosts===0 || hud.boost>0 || mode!=="running"} onClick={() => session.current?.boost()}><Zap size={20} fill="currentColor" aria-hidden="true" /><kbd>Ctrl</kbd></button>
      </div>

      {(mode === "paused" || mode === "finished" || mode === "error") && <div className="race-curtain">
        <section className="race-result" aria-labelledby="race-result-title">
          <div className="race-kicker"><span /> 선셋 코스트</div>
          <h2 id="race-result-title">{mode === "paused" ? "일시정지" : mode === "finished" ? "레이스 완주!" : "레이스 화면을 열 수 없어요"}</h2>
          {mode === "paused" && <p>준비되면 이어서 달리세요.</p>}
          {mode === "error" && <p>새로고침해 주세요. 계속 열리지 않으면 다른 브라우저에서 시도해 주세요.</p>}
          {mode === "finished" && <>
            <p className="race-finish-score"><strong>{hud.rank}위</strong><span>{timeLabel(hud.time)}</span></p>
            <ol className="race-standings" aria-label="결승 시점 순위">{hud.results.map(entry => <li key={entry.id} data-player={entry.id===0}><span>{entry.rank}</span><span><i style={{background: palette[entry.id]}} />{NAMES[entry.id]}</span><span>{entry.time !== null ? timeLabel(entry.time) : "주행 중"}</span></li>)}</ol>
          </>}
          <div className="race-result-actions">
            <button ref={overlayButton} type="button" className="race-primary" onClick={() => mode === "paused" ? session.current?.pause() : mode === "finished" ? session.current?.begin() : location.reload()}>{mode === "paused" ? <Play size={16} aria-hidden="true" /> : <RotateCcw size={16} aria-hidden="true" />}{mode === "paused" ? "계속 달리기" : mode === "finished" ? "다시 시작" : "새로고침"}</button>
            {mode === "finished" && <button type="button" className="race-secondary" onClick={() => {session.current?.main(); requestAnimationFrame(()=>document.getElementById('race-begin')?.focus());}}>메인 화면</button>}
          </div>
        </section>
      </div>}
    </section>

    <footer className="race-footer">
      <div className="race-keys" aria-label="키보드 조작 안내">
        <span><kbd>↑↓←→</kbd><kbd>WASD</kbd> 주행</span><span><kbd>Shift</kbd> 드리프트</span><span><kbd>Ctrl</kbd> 부스터</span><span><kbd>R</kbd> 복귀</span><span><kbd>Esc</kbd> 일시정지</span>
      </div>
      {mode === "ready" && <Link to="/reaction">기존 게임 <ArrowUpRight size={13} aria-hidden="true" /></Link>}
    </footer>
  </main>;
}
