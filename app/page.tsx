import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-8 md:px-14 md:py-12">
      <p className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" fill="currentColor">
          <path d="M2 15h30a15 15 0 0 1-30 0M16 13C7 13 5 9 5 4c7 0 11 3 11 9"/>
          <circle cx="24" cy="7" r="6" fill="#ed9f50"/>
        </svg>
        Commonpot
      </p>
      <div className="mx-auto mt-12 grid max-w-lg items-center gap-8 md:mt-20 lg:mt-28 lg:max-w-none lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className="font-serif text-[clamp(3rem,7vw,5.4rem)] leading-[1.02] tracking-[-0.045em]">
            Plan your next <em className="text-[#39735a]">paycheck.</em>
          </h1>
          <p className="mt-5 max-w-sm text-lg leading-relaxed text-[#486258]">
            Set aside money for bills, then see what’s left for everyday spending and savings.
          </p>
        </div>
        <section aria-label="Example paycheck" className="rounded-3xl bg-[#163f34] p-6 text-white shadow-xl shadow-green-950/10 sm:p-9">
          <h2 className="text-xs font-semibold tracking-[0.16em] text-[#c6e6c5] uppercase">
            Example paycheck
          </h2>
          <p className="mt-3 text-5xl font-semibold tracking-tight">$1,475</p>
          <div className="mt-6 flex h-3 gap-1" aria-hidden="true">
            <div className="w-[63.25%] rounded-full bg-[#f5bb77]" />
            <div className="flex-1 rounded-full bg-[#bde6a4]" />
          </div>
          <dl className="my-6 space-y-3 tabular-nums">
            <div className="flex justify-between">
              <dt>Bills due by payday</dt>
              <dd className="font-semibold text-[#f5bb77]">$933</dd>
            </div>
            <div className="flex justify-between">
              <dt>Left after bills</dt>
              <dd className="font-semibold text-[#bde6a4]">$542</dd>
            </div>
          </dl>
          <details className="group border-t border-white/20 pt-3">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-4">
              View bills
              <svg aria-hidden="true" width="20" height="20" className="group-open:rotate-180">
                <path d="m4 7 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2"/>
              </svg>
            </summary>
            <ul className="space-y-2 pt-2 text-[#dcebe4] tabular-nums">
              <li className="flex justify-between">Rent <span>$825</span></li>
              <li className="flex justify-between">Electricity <span>$92</span></li>
              <li className="flex justify-between">Streaming <span>$16</span></li>
            </ul>
          </details>
        </section>
        <Link className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#163f34] px-6 font-semibold text-white lg:w-fit" href="/sign-in">Sign in or accept invitation</Link>
      </div>
    </main>
  );
}
