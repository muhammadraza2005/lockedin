"use client";

import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void> };

/** Registers the offline page and offers a one-tap install where the browser allows it. */
export function InstallHelp() {
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault();
      setOffer(e as InstallEvent);
    };
    addEventListener("beforeinstallprompt", keep);
    return () => removeEventListener("beforeinstallprompt", keep);
  }, []);
  return (
    <>
      {offer && <button className="btn green" onClick={() => { void offer.prompt(); setOffer(null); }}>Install LockedIn</button>}
      <ul className="steps">
        <li><b>Android, in Chrome:</b> open the menu (three dots), then Add to Home screen.</li>
        <li><b>iPhone, in Safari:</b> tap Share, then Add to Home Screen.</li>
        <li><b>Laptop, in Chrome or Edge:</b> click the install icon in the address bar.</li>
      </ul>
    </>
  );
}

export function RegisterWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
