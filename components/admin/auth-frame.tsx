import type { ReactNode } from "react";
import { PreferenceBar } from "./preference-bar";

/** Split-screen frame for sign-in and password change. */
export function AuthFrame({ children, tagline }: { children: ReactNode; tagline: string }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#14213d] p-12 text-[#f7f3ed] lg:flex">
        <span className="font-display text-xl tracking-[0.35em] uppercase" dir="ltr">
          Palmar
        </span>
        <svg viewBox="0 0 400 400" className="absolute -end-24 top-1/2 size-[34rem] -translate-y-1/2 opacity-[0.08]" aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            {Array.from({ length: 11 }).map((_, i) => (
              <path key={i} d={`M200 380 C ${200 - 18 * (i - 5)} 300, ${200 - 40 * (i - 5)} 200, ${200 - 28 * (i - 5)} ${60 + Math.abs(i - 5) * 16}`} />
            ))}
          </g>
        </svg>
        <p className="max-w-xs font-display text-3xl leading-snug font-light">{tagline}</p>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-end p-4">
          <PreferenceBar />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pb-16">
          <div className="w-full max-w-sm animate-fade-up">{children}</div>
        </div>
      </div>
    </div>
  );
}
