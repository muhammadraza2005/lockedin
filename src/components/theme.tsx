"use client";

import { useSyncExternalStore } from "react";
import { Segmented } from "./ui";

export type Theme = "system" | "light" | "dark";
const KEY = "lockedin-theme";
const CHANGED = "lockedin-theme-change";

/** Runs before the page paints, so dark mode never flashes white. */
export const themeScript = `(function(){var m=matchMedia("(prefers-color-scheme: dark)");function a(){var t="system";try{t=localStorage.getItem("${KEY}")||t}catch(e){}var d=t==="dark"||(t==="system"&&m.matches);document.documentElement.dataset.theme=d?"dark":"light"}a();m.addEventListener("change",a);addEventListener("${CHANGED}",a)})()`;

const read = (): Theme => {
  try {
    return (localStorage.getItem(KEY) as Theme) ?? "system";
  } catch {
    return "system";
  }
};
const subscribe = (notify: () => void) => {
  addEventListener(CHANGED, notify);
  return () => removeEventListener(CHANGED, notify);
};

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
  return (
    <Segmented
      label="Theme"
      value={theme}
      options={[{ id: "system", label: "Match device" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }]}
      onChange={(next) => {
        try {
          localStorage.setItem(KEY, next);
        } catch {}
        dispatchEvent(new Event(CHANGED));
      }}
    />
  );
}
