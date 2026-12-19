"use client";

import { useState } from "react";
import Icon from "./LandingIcon";
import { PAPER } from "./LandingWidgets";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/use-media-query";

const VARIAL_INSTALL_URL = "https://varialwallet.com/";

type Device = "phone" | "computer";

/**
 * The two 49-second walkthroughs (videos/centient-varial-phone and
 * videos/centient-varial-desktop, rendered with HyperFrames). Each one follows
 * the tester guide for its device from a new wallet to the first payout on
 * stellar.expert. The steps also sit beside the video as text: the videos have
 * music but no voice, so the list is what a screen reader gets.
 */
const SETUPS: Record<Device, { tab: string; label: string; src: string; poster: string; steps: string[]; earn: string[] }> = {
  phone: {
    tab: "Phone",
    label: "Varial setup and first payout on iPhone and Android, 49 seconds",
    src: "/videos/varial-setup-phone.mp4",
    poster: "/videos/varial-setup-phone.jpg",
    steps: [
      "Get the Varial app from the App Store or Google Play.",
      "Tap Create a new wallet and choose a password.",
      "Write your 12 words on paper. Never share them.",
      "Pick the words back when Varial asks.",
      "Switch to Test Net: Settings, Network, Test Net.",
      "Tap Fund with Friendbot for free test XLM.",
      "Here, tap Connect Varial, then approve and sign in Varial.",
    ],
    earn: [
      "Approve USDC once in Varial. Centient pays the fee.",
      "Tell us your country and age range.",
      "Pick the better answer and say why.",
      "Tap Submit & Get Paid. USDC lands in your wallet.",
      "Open Account, then View on explorer to see it on stellar.expert.",
    ],
  },
  computer: {
    tab: "Computer",
    label: "Varial browser extension setup and first payout, 49 seconds",
    src: "/videos/varial-setup-desktop.mp4",
    poster: "/videos/varial-setup-desktop.jpg",
    steps: [
      "Add the Varial extension from the Chrome Web Store.",
      "Click Create new wallet and choose a password.",
      "Write your recovery words on paper. Never share them.",
      "Click the words back in order.",
      "Open Varial from the toolbar, click the globe, pick Test Net.",
      "Click Fund with Friendbot for free test XLM.",
      "Here, click Connect Varial, then Connect and Sign in the popup.",
    ],
    earn: [
      "Confirm USDC once in the Varial popup. Centient pays the fee.",
      "Tell us your country and age range.",
      "Pick the better answer and say why.",
      "Click Submit & Get Paid. USDC lands in your wallet.",
      "Open your account, then View on explorer to see it on stellar.expert.",
    ],
  },
};

const DEVICES: Device[] = ["phone", "computer"];

/**
 * New to wallets? The setup for the device in hand, every tap shown, so a
 * first-time visitor needs no tester manual before they can sign in.
 */
export default function WalletSetupVideos() {
  const wide = useMediaQuery(DESKTOP_QUERY);
  const [chosen, setChosen] = useState<Device | null>(null);
  const device = chosen ?? (wide ? "computer" : "phone");
  const setup = SETUPS[device];

  return (
    <section id="setup" aria-labelledby="setup-heading" className="scroll-mt-20 px-5 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="setup-heading"
              className="font-headline text-3xl font-extrabold tracking-[-0.03em] sm:text-[2.75rem] sm:leading-[1.05]"
            >
              New to wallets? Start here.
            </h2>
            <p className="mt-3 max-w-[46ch] font-body text-base leading-relaxed text-on-surface-variant sm:text-lg">
              Centient pays into a free Varial wallet. Each video shows every tap, from installing Varial to your first
              payout on stellar.expert, in under a minute.
            </p>
          </div>

          <div role="tablist" aria-label="Your device" className="flex shrink-0 rounded-full bg-surface-container p-1">
            {DEVICES.map((d) => {
              const on = d === device;
              return (
                <button
                  key={d}
                  id={`setup-tab-${d}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="setup-panel"
                  onClick={() => setChosen(d)}
                  className={`flex items-center gap-1.5 rounded-full px-5 py-2.5 font-label text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                    on ? "bg-primary text-on-primary shadow-sm" : "text-on-surface-variant hover:bg-surface-container-high"
                  }`}
                >
                  <Icon name={d === "phone" ? "smartphone" : "laptop_mac"} size={18} />
                  {SETUPS[d].tab}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="setup-panel"
          role="tabpanel"
          aria-labelledby={`setup-tab-${device}`}
          className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:gap-10"
        >
          <div className="landing-frame aspect-video w-full overflow-hidden rounded-[2rem] bg-primary shadow-[0_24px_60px_rgba(0,109,61,0.14)]">
            {/* Keyed by device so switching loads the other file from its poster. */}
            <video
              key={device}
              src={setup.src}
              poster={setup.poster}
              aria-label={setup.label}
              controls
              playsInline
              preload="none"
              className="h-full w-full object-cover"
            />
          </div>

          <div className={`${PAPER} flex flex-col p-6`}>
            <StepList title="Set up your wallet" steps={setup.steps} from={1} />
            <StepList title="Then earn" steps={setup.earn} from={setup.steps.length + 1} className="mt-5" />
            <p className="mt-5 border-t border-dashed border-outline-variant pt-4 font-body text-sm text-on-surface-variant">
              Centient runs on Stellar testnet, so the XLM and USDC here are test money.
            </p>
            <a
              href={VARIAL_INSTALL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full bg-primary px-5 py-2.5 font-label text-sm font-bold text-on-primary transition-[translate,box-shadow] duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,109,61,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container-lowest"
            >
              Get Varial
              <Icon name="arrow_outward" size={16} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function StepList({ title, steps, from, className = "" }: { title: string; steps: string[]; from: number; className?: string }) {
  return (
    <div className={className}>
      <h3 className="font-label text-xs font-bold uppercase tracking-[0.08em] text-primary">{title}</h3>
      <ol start={from} className="mt-3 flex flex-col gap-3">
        {steps.map((step, i) => (
          <li key={step} className="flex gap-3 font-body text-[0.9375rem] leading-snug text-on-surface">
            <span
              aria-hidden="true"
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-container font-label text-xs font-bold text-on-primary-container"
            >
              {from + i}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
