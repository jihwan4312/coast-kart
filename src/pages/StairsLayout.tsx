import { useEffect } from "react";
import { Link, NavLink, Outlet, useMatch } from "react-router";

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#184536] ${isActive ? "bg-[#184536] text-[#f5ffec]" : "text-[#35584a] hover:bg-[#e0ead9]"}`;

export default function StairsLayout() {
  const onMain = Boolean(useMatch("/stairs/main"));
  useEffect(() => {
    const previous = document.title;
    document.title = onMain ? "계단 오르기 메인 | 타이밍 랩" : "계단 오르기 | 타이밍 랩";
    return () => { document.title = previous; };
  }, [onMain]);

  return <main className="min-h-screen bg-[#f1f4e8] text-[#183e34]">
    <header className="border-b border-[#d3dccb] bg-[#fafbf3]">
      <div className="mx-auto flex min-h-16 max-w-4xl items-center justify-between gap-3 px-5 sm:px-8">
        <Link to="/reaction" className="flex min-h-11 items-center gap-2.5 text-lg font-extrabold focus-visible:outline-2"><span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-[#184536] text-[#dcffba]">ϟ</span> 타이밍 랩</Link>
        <Link to="/jump" className="inline-flex min-h-11 items-center px-1 text-sm font-bold hover:underline focus-visible:outline-2">네모 점프</Link>
      </div>
    </header>
    <div className="mx-auto max-w-4xl px-5 pt-5 pb-8 sm:px-8 sm:pt-7">
      <nav aria-label="계단 오르기 메뉴" className="mb-5 inline-flex gap-1 rounded-xl border border-[#c5d6c1] bg-[#edf3e7] p-1 sm:mb-6">
        <NavLink end to="/stairs/main" className={tabClass}>메인</NavLink>
        <NavLink end to="/stairs" className={tabClass}>게임</NavLink>
      </nav>
      <Outlet />
    </div>
  </main>;
}
