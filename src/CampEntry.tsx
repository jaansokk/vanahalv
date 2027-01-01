// The way into the camp (./CampApp.tsx): on a phone, the question to install the game comes first
// (./ui/GetApp.tsx), and the camp's world is loaded only once the player goes on in the browser.

import { Suspense, lazy, useState } from "react";
import { install, keepBrowser, useAppLanguage, useInstalling, visitor } from "./installing";
import { BROWSER_PARAM, asksToInstall, wayOf } from "./lib/app/install";
import { campAddress, installAddress, spokenAddress } from "./lib/journey/address";
import { readKept } from "./lib/journey/dream";
import type { ModeId } from "./lib/language/modes";
import { keepLanguage, localStore, startLanguage } from "./lib/language/preference";
import { GetApp } from "./ui/GetApp";

const CampApp = lazy(() => import("./CampApp"));

const params = new URLSearchParams(window.location.search);
const store = localStore();
const way = wayOf(navigator);

/** Leaves the question out of the address, so that a reload doesn't bring it back. */
const goOn = () => {
  keepBrowser();
  window.history.replaceState(window.history.state, "", campAddress(window.location));
};

const asksFirst = () => {
  const { dream, seen } = readKept(store);
  const asks = asksToInstall({ ...visitor(), dreams: dream !== null || seen.length > 0 });
  // The landing page's link to the browser has made the choice already.
  if (!asks && params.has(BROWSER_PARAM)) goOn();
  return asks;
};

function AskToInstall({ onBrowser }: { onBrowser: () => void }) {
  const [language, setLanguage] = useState<ModeId>(() => startLanguage(params.get("lang"), store, import.meta.env.DEV));
  /** The address that was copied last, if any: another language has another. */
  const [copied, setCopied] = useState<string | null>(null);
  const state = useInstalling();
  useAppLanguage(language);
  const chooseLanguage = (m: ModeId) => {
    setLanguage(m);
    keepLanguage(store, m);
    window.history.replaceState(window.history.state, "", spokenAddress(m, window.location));
  };
  // The other browser has nothing kept from this one, so the address says the language too.
  const address = `${window.location.origin}${installAddress({ pathname: window.location.pathname, search: `?lang=${language}` })}`;
  const onCopy = () => {
    navigator.clipboard.writeText(address).then(
      () => setCopied(address),
      (e: unknown) => console.error("Could not copy the address", e),
    );
  };
  return <GetApp way={way ?? "android"} state={state} language={language} onLanguage={chooseLanguage} onInstall={() => void install()} onBrowser={onBrowser} address={address} onCopy={navigator.clipboard ? onCopy : undefined} copied={copied === address} />;
}

export default function CampEntry() {
  const [asks, setAsks] = useState(asksFirst);
  if (asks) {
    const onBrowser = () => {
      goOn();
      setAsks(false);
    };
    return <AskToInstall onBrowser={onBrowser} />;
  }
  return (
    <Suspense fallback={null}>
      <CampApp />
    </Suspense>
  );
}
