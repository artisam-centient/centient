// Admin actions on an escrowed partner campaign: link it to the Centient
// campaign its tranches fund, queue a tranche (#253), refund it (#255).
//
// The checks here give the admin a clear answer before anything is signed;
// the co-signer repeats the ones that matter on its own reads, and the
// contract has the last word.
import prisma from "@/lib/prisma";
import { createEscrowClient, EscrowError, readCampaign } from "@/lib/stellar/escrow";
import { runAdminCall, type AdminCallDeps } from "@/lib/stellar/escrow/admin-call";
import { WalletCallUnconfirmed } from "@/lib/stellar/escrow/wallet-call";
import { indexNow } from "@/lib/partner/funding";

export type AdminRefusal =
  | "not_found"
  | "never_funded"
  | "closed"
  | "release_pending"
  | "above_cap"
  | "above_balance"
  | "invalid_amount"
  | "nothing_to_refund"
  | "campaign_not_found"
  | "already_linked"
  | "not_linked"
  | "link_is_permanent";

export const ADMIN_MESSAGES: Record<AdminRefusal, string> = {
  not_found: "No partner campaign with this id.",
  never_funded: "The partner hasn't funded this campaign yet, so there is nothing to release.",
  closed: "This campaign was refunded or reclaimed. It takes no more tranches.",
  release_pending: "A tranche is already queued. It must execute (24 h after queueing) before the next.",
  above_cap: "The tranche is above the cap the partner set.",
  above_balance: "The tranche is above what the campaign still holds.",
  invalid_amount: "Enter a positive USDC amount with at most 7 decimals.",
  nothing_to_refund:
    "Nothing to refund: the campaign holds no unreleased USDC. Nothing was signed or sent.",
  campaign_not_found: "No Centient campaign with this id.",
  already_linked: "That Centient campaign is already funded by another partner campaign.",
  link_is_permanent:
    "This partner campaign already funds another Centient campaign. The link can't change: its releases and its payout limit follow it.",
  not_linked:
    "Link this partner campaign to the Centient campaign it funds first. A tranche released while unlinked would credit no campaign.",
};

export type AdminResult =
  | { ok: true; hash: string; ledger: number; amount: string }
  | { ok: true; noop: true; message: string }
  | { ok: false; reason: AdminRefusal; message: string }
  | { ok: false; reason: "unconfirmed"; hash: string; message: string };

function refuse(reason: AdminRefusal): AdminResult {
  return { ok: false, reason, message: ADMIN_MESSAGES[reason] };
}

async function chainFor(id: string, needsLink = false) {
  const row = await prisma.partnerCampaign.findUnique({ where: { id } });
  if (!row || (needsLink && !row.campaignId)) return { row, chain: null };
  const chain = await readCampaign(id, createEscrowClient({ env: { ...process.env, ESCROW_CONTRACT_ID: row.contractId } }));
  return { row, chain };
}

async function run(
  call: Parameters<typeof runAdminCall>[0],
  contractId: string,
  deps?: AdminCallDeps,
): Promise<AdminResult> {
  try {
    const sent = await runAdminCall(call, deps);
    await indexNow(contractId);
    return { ok: true, hash: sent.hash, ledger: sent.ledger, amount: String(sent.result ?? "") };
  } catch (error) {
    if (error instanceof WalletCallUnconfirmed) {
      return { ok: false, reason: "unconfirmed", hash: error.hash, message: "Sent, not confirmed yet. Check the hash before trying again." };
    }
    if (error instanceof EscrowError && error.contractError === "ReleasePending") return refuse("release_pending");
    throw error;
  }
}

/** #253: queue `amountUnits` from partner campaign `id` for release in 24 h. */
export async function queueTranche(id: string, amountUnits: bigint, deps?: AdminCallDeps): Promise<AdminResult> {
  if (amountUnits <= 0n) return refuse("invalid_amount");
  const { row, chain } = await chainFor(id, true);
  if (!row) return refuse("not_found");
  // The release credits the linked campaign once, when it is indexed; a link
  // made afterwards can't backfill it.
  if (!row.campaignId) return refuse("not_linked");
  if (!chain) return refuse("never_funded");
  if (chain.closed) return refuse("closed");
  if (BigInt(chain.queued) > 0n) return refuse("release_pending");
  if (amountUnits > BigInt(chain.tranche_cap)) return refuse("above_cap");
  const escrowed = BigInt(chain.funded) - BigInt(chain.released) - BigInt(chain.returned);
  if (amountUnits > escrowed) return refuse("above_balance");
  return run({ method: "queue_release", campaign: id, amountUnits }, row.contractId, deps);
}

/**
 * #255: return the unreleased balance to the recorded funder and close the
 * campaign. With nothing unreleased it's a no-op: nothing is signed or sent.
 */
export async function refundEscrow(id: string, deps?: AdminCallDeps): Promise<AdminResult> {
  const { row, chain } = await chainFor(id);
  if (!row) return refuse("not_found");
  if (!chain) return { ok: true, noop: true, message: ADMIN_MESSAGES.nothing_to_refund };
  if (chain.closed) return refuse("closed");
  const escrowed = BigInt(chain.funded) - BigInt(chain.released) - BigInt(chain.returned);
  if (escrowed <= 0n) return { ok: true, noop: true, message: ADMIN_MESSAGES.nothing_to_refund };
  return run({ method: "refund", campaign: id }, row.contractId, deps);
}

/** Link partner campaign `id` to the Centient campaign its released tranches fund. */
export async function linkCampaign(id: string, campaignId: string): Promise<{ ok: true } | { ok: false; reason: AdminRefusal; message: string }> {
  const row = await prisma.partnerCampaign.findUnique({ where: { id }, select: { id: true, campaignId: true } });
  if (!row) return { ok: false, reason: "not_found", message: ADMIN_MESSAGES.not_found };
  // A link is set once: a queued tranche's credit and the co-signer's payout
  // limit both follow it, so moving it would split a campaign's money.
  if (row.campaignId) {
    return row.campaignId === campaignId
      ? { ok: true }
      : { ok: false, reason: "link_is_permanent", message: ADMIN_MESSAGES.link_is_permanent };
  }
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { id: true, partnerCampaign: { select: { id: true } } } });
  if (!campaign) return { ok: false, reason: "campaign_not_found", message: ADMIN_MESSAGES.campaign_not_found };
  if (campaign.partnerCampaign && campaign.partnerCampaign.id !== id) {
    return { ok: false, reason: "already_linked", message: ADMIN_MESSAGES.already_linked };
  }
  await prisma.partnerCampaign.update({ where: { id }, data: { campaignId } });
  return { ok: true };
}
