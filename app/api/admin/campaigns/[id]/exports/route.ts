// #257: versioned dataset exports (v2) for one campaign.
//   GET  lists the campaign's versions (newest first), without file bytes.
//   POST builds the export from the campaign's judgments now and stores it
//        as the next version.
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAdminSession } from "@/lib/admin-auth";
import { auditLog } from "@/lib/audit";
import { exportableCampaign } from "@/lib/dataset-export/admin-access";
import { createExportVersion, ExportTooLargeError, exportSummarySelect } from "@/lib/dataset-export/versions";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const campaign = await exportableCampaign(session, id);
  if (!campaign) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const exports = await prisma.datasetExport.findMany({
    where: { campaignId: id },
    orderBy: { version: "desc" },
    select: exportSummarySelect,
  });
  return NextResponse.json({ exports });
}

export async function POST(req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const campaign = await exportableCampaign(session, id);
  if (!campaign) return NextResponse.json({ error: "not_found" }, { status: 404 });

  try {
    const created = await createExportVersion(id, session.sub);
    auditLog({
      adminUserId: session.sub,
      action: "export.version_created",
      targetType: "campaign",
      targetId: id,
      req,
      metadata: { exportId: created.id, version: created.version, rowCount: created.rowCount, jsonlSha256: created.jsonlSha256 },
    });
    return NextResponse.json({ export: created }, { status: 201 });
  } catch (err) {
    if (err instanceof ExportTooLargeError) {
      return NextResponse.json({ error: "export_too_large", message: err.message }, { status: 413 });
    }
    throw err;
  }
}
