// Run the escrow indexer (#252) against testnet RPC, then replay the same range.
//
//   DATABASE_URL=<a test database> ESCROW_CONTRACT_ID=C… \
//     npm run escrow:index-run -- --from <ledger>
//
// Indexes from --from to RPC's latest ledger, prints every event recorded and
// the campaign credits, then forgets the cursor and reads the same range again:
// the replay must record 0 events and leave every credit unchanged (the SOW's
// exactly-once metric). Use a test database, never production's.
import prisma from "@/lib/prisma";
import { escrowContractId } from "@/lib/stellar/escrow";
import { indexEscrowEvents } from "@/lib/stellar/escrow/indexer";
import { createRpcTransport, rpcUrl } from "@/lib/stellar/rpc";
import { unitsToUsdcString } from "@/lib/stellar/config";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function credits(contractId: string) {
  const rows = await prisma.escrowCampaignCredit.findMany({ where: { contractId }, orderBy: { campaign: "asc" } });
  return rows.map((r) => `${r.campaign}  funded ${unitsToUsdcString(r.funded)}  released ${unitsToUsdcString(r.released)}  returned ${unitsToUsdcString(r.returned)}  events ${r.events}`);
}

async function main() {
  if (/railway|rlwy|prod/i.test(process.env.DATABASE_URL ?? "")) throw new Error("use a test database");
  const contractId = escrowContractId();
  const from = Number(arg("from"));
  if (!Number.isInteger(from) || from <= 0) throw new Error("--from <ledger> is required");
  const server = createRpcTransport(rpcUrl(), 30_000);

  await prisma.escrowIndexCursor.deleteMany({ where: { contractId } });
  await prisma.escrowEvent.deleteMany({ where: { contractId } });
  await prisma.escrowCampaignCredit.deleteMany({ where: { contractId } });

  console.log(`escrow ${contractId}, from ledger ${from}`);
  const first = await indexEscrowEvents({ contractId, rpc: server, startLedger: from });
  console.log(`run 1: ${JSON.stringify(first)}`);
  for (const e of await prisma.escrowEvent.findMany({ where: { contractId }, orderBy: { id: "asc" } })) {
    console.log(`  ${e.id}  ledger ${e.ledger}  ${e.kind.padEnd(14)} ${e.campaign}  ${e.amount === null ? "" : `${unitsToUsdcString(e.amount)} USDC`}  tx ${e.txHash.slice(0, 8)}…`);
  }
  const before = await credits(contractId);
  console.log("credits after run 1:");
  for (const l of before) console.log(`  ${l}`);

  await prisma.escrowIndexCursor.update({ where: { contractId }, data: { cursor: null } });
  const replay = await indexEscrowEvents({ contractId, rpc: server });
  console.log(`replay of the same range: ${JSON.stringify(replay)}`);
  const after = await credits(contractId);
  const same = JSON.stringify(after) === JSON.stringify(before);
  console.log(`credits after the replay are ${same ? "unchanged" : "DIFFERENT"}`);
  if (replay.recorded !== 0 || !same || first.status !== "ok") process.exit(1);
  console.log("ok: every event credited once; the replay credited 0");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
