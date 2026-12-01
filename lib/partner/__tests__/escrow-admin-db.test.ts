import { beforeEach, describe, expect, it } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import { prisma, truncateAll } from "@/tests/helpers/db";
import { createCampaign } from "@/tests/helpers/factories";
import { ADMIN_MESSAGES, linkCampaign, queueTranche } from "@/lib/partner/escrow-admin";

// #253 (Codex on #298): a tranche can't be queued for a partner campaign that
// isn't linked to the Centient campaign it funds. A release credits the linked
// campaign once, when indexed, so a link made later couldn't backfill it.

const CONTRACT = "CDR5R7WRYSOTL5SWFL66L3N5ZRKODU6K3NFRX4V4TNCXPTFDNLDNIXUU";

beforeEach(async () => {
  await truncateAll();
  await prisma.partnerCampaign.deleteMany();
});

async function partnerCampaign() {
  return prisma.partnerCampaign.create({
    data: { partnerAccount: Keypair.random().publicKey(), contractId: CONTRACT, name: "p", budgetUnits: 10n, trancheCapUnits: 5n },
  });
}

describe("queueTranche needs a linked campaign", () => {
  it("refuses an unlinked campaign before reading the chain or signing anything", async () => {
    const row = await partnerCampaign();
    expect(await queueTranche(row.id, 1n)).toEqual({ ok: false, reason: "not_linked", message: ADMIN_MESSAGES.not_linked });
  });

  it("links a partner campaign to one Centient campaign, and not to one another partner already funds", async () => {
    const a = await partnerCampaign();
    const b = await partnerCampaign();
    const campaign = await createCampaign();
    expect(await linkCampaign(a.id, campaign.id)).toEqual({ ok: true });
    expect((await linkCampaign(b.id, campaign.id)).ok).toBe(false);
    expect((await linkCampaign(a.id, "no-such-campaign")).ok).toBe(false);
  });
});
