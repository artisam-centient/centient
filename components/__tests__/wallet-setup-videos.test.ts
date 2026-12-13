// The homepage's Varial setup videos: a first-time visitor can watch the wallet
// setup for their device without the tester manual. Rendered to static markup
// (no jsdom), so the server render is what's checked: matchMedia is absent and
// the phone video is the default.
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => createElement("img", props),
}));

import LoginScreen from "@/components/LoginScreen";
import WalletSetupVideos from "@/components/WalletSetupVideos";

describe("WalletSetupVideos", () => {
  it("offers a phone and a computer setup, phone first when the screen size is unknown", () => {
    const html = renderToStaticMarkup(createElement(WalletSetupVideos));
    expect(html).toContain('id="setup"');
    expect(html).toMatch(/id="setup-tab-phone"[^>]*aria-selected="true"/);
    expect(html).toMatch(/id="setup-tab-computer"[^>]*aria-selected="false"/);
    expect(html).toContain('src="/videos/varial-setup-phone.mp4"');
    expect(html).toContain('poster="/videos/varial-setup-phone.jpg"');
  });

  it("lets nothing download until the visitor presses play", () => {
    const html = renderToStaticMarkup(createElement(WalletSetupVideos));
    expect(html).toContain('preload="none"');
    expect(html).not.toContain("autoplay");
  });

  it("lists every step, setup to payout, as text beside the silent video", () => {
    const html = renderToStaticMarkup(createElement(WalletSetupVideos));
    expect(html.match(/<li /g)).toHaveLength(12);
    expect(html).toContain("Switch to Test Net");
    expect(html).toContain("Submit &amp; Get Paid");
    expect(html).toContain("stellar.expert");
    expect(html).toContain('start="8"');
    expect(html).toContain("Never share them.");
    expect(html).toContain('href="https://varialwallet.com/"');
  });
});

describe("LoginScreen links to the setup videos", () => {
  const props = { onWalletSignedIn: () => {}, onEmailSignIn: () => {}, error: null };

  it("points first-time visitors from the hero and the header to #setup", () => {
    const html = renderToStaticMarkup(createElement(LoginScreen, props));
    expect(html).toContain("New to wallets? Watch the setup, start to payout");
    expect(html.match(/href="#setup"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html.indexOf('id="setup"')).toBeLessThan(html.indexOf('id="payouts"'));
  });
});
