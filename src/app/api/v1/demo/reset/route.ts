import { NextResponse } from "next/server";
import { resetDemoDataset } from "@/lib/storage/repository";

export async function POST() {
  const state = resetDemoDataset("demo-judge");
  return NextResponse.json({
    status: "reset_complete",
    datasetLabel: "DEMONSTRATION DATA — NOT LIVE FIELD VALIDATION",
    nodeCount: state.nodes.length,
    segmentCount: state.segments.length,
    reportCount: state.reports.length,
    timestamp: new Date().toISOString(),
  });
}
