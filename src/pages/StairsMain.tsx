import { ArrowRight, ArrowUpRight, Coins, HeartPulse, MoveUpRight, Repeat2 } from "lucide-react";
import { Link } from "react-router";
import Stairway from "../components/Stairway";
import { READY_RUN, REVIVE_AT, REVIVE_COST, STEP_ENERGY } from "../lib/stair-game";
import { useCoinBalance } from "../lib/stair-wallet";

const tips = [
  { title: "오르기", text: "스페이스바가 아닌 키로 바라보는 쪽 계단을 올라요.", Icon: MoveUpRight },
  { title: "방향 전환", text: "스페이스바를 눌러 반대쪽 계단을 올라요.", Icon: Repeat2 },
  { title: "체력 관리", text: `한 계단마다 ${STEP_ENERGY}%p 회복해요. 높이 오를수록 더 빨리 줄어요.`, Icon: HeartPulse },
];

export default function StairsMain() {
  const balance = useCoinBalance();
  return <>
    <section className="grid overflow-hidden rounded-2xl border border-[#244f40] bg-[#143f34] text-[#f6ffec] shadow-[0_5px_0_#ced9c6] sm:grid-cols-[.96fr_1.04fr]">
      <div className="flex flex-col items-start justify-center p-6 sm:p-8 lg:p-10">
        <h1 className="text-balance text-[clamp(2.15rem,6.5vw,3.65rem)] leading-[1.06] font-black">계단 오르기</h1>
        <p className="mt-3 max-w-[21rem] text-sm leading-[1.75] break-keep text-[#d6efd7] sm:text-base">다음 계단을 보고 방향을 골라요. 체력이 떨어지기 전에 더 높이 올라가세요.</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link to="/stairs" state={{ startFromMain: true }} className="inline-flex min-h-11 items-center gap-4 rounded-lg bg-[#ffce8a] px-4 py-2.5 font-extrabold text-[#3e2c1d] hover:bg-[#ffe1b6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">게임 시작 <ArrowRight size={17} aria-hidden="true" /></Link>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#ffe8a8]"><Coins size={16} aria-hidden="true" />보유 <strong data-main-coins>{balance.toLocaleString("ko-KR")}</strong>코인</span>
        </div>
      </div>
      <div aria-hidden="true" className="relative h-[230px] overflow-hidden border-t border-[#507d70] bg-[#296fbf] sm:h-auto sm:min-h-[305px] sm:border-t-0 sm:border-l">
        <Stairway initial={READY_RUN} ref={null} />
      </div>
    </section>
    <section className="mt-7" aria-labelledby="stairs-controls">
      <h2 id="stairs-controls" className="mb-2 text-lg font-black">조작 방법</h2>
      <ul className="grid divide-y divide-[#c6d7c2] rounded-xl border border-[#c6d7c2] bg-[#fafbf3] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {tips.map(({ title, text, Icon }) => <li key={title} className="flex gap-3 px-4 py-3.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#d9e9cd] text-[#184536]"><Icon size={16} aria-hidden="true" /></span>
          <div className="min-w-0"><strong className="block text-sm font-extrabold">{title}</strong><p className="mt-0.5 text-sm leading-[1.7] break-keep text-[#476052]">{text}</p></div>
        </li>)}
      </ul>
      <p className="mt-3 flex items-start gap-2 rounded-lg border border-[#e0c597] bg-[#fff2d8] px-3 py-2 text-sm leading-[1.7] break-keep text-[#604022]"><Coins size={17} className="mt-0.5 shrink-0" aria-hidden="true" /><span>일반 코인은 1코인, 큰 코인은 5코인이에요. 모은 코인은 이 브라우저에 남아요. {REVIVE_AT}계단부터 {REVIVE_COST}코인으로 도전당 한 번 부활해요.</span></p>
    </section>
    <Link to="/" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[#35584a] hover:underline focus-visible:outline-2">레이싱으로 돌아가기 <ArrowUpRight size={15} aria-hidden="true" /></Link>
  </>;
}
