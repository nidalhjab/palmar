"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** The year is filled in on the client so the footer stays part of the static (prerendered) shell. */
export function CopyrightYear({ template }: { template: string }) {
  const year = useSyncExternalStore(subscribe, () => new Date().getFullYear(), () => null);
  return <span>{year ? template.replace("{year}", String(year)) : template.replace("{year} ", "")}</span>;
}
