"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Eye, XCircle } from "lucide-react";
import { EvidenceStatusBadge } from "@/components/StatusBadge";
import type { BarrierReport, SegmentVerificationStatus } from "@/lib/types/raahi";

interface AdminReportItem extends BarrierReport {
  segmentName: string;
  segmentStatus: SegmentVerificationStatus;
  privateImageEndpoint: string | null;
}

export function AdminReportsClient() {
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/reports");
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/reports")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setReports(data.reports || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleVerify(report: AdminReportItem) {
    setBusyId(report.reportId);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/admin/reports/${report.reportId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes:
            notesById[report.reportId] ||
            `Verified ${report.category.replace(/_/g, " ")} evidence; segment updated.`,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(
          `Verified ${report.reportId}. Segment ${report.segmentName} updated to ${data.verification.appliedSegmentState}.`
        );
        await loadReports();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(report: AdminReportItem) {
    setBusyId(report.reportId);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/admin/reports/${report.reportId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision: "REJECTED",
          notes:
            notesById[report.reportId] ||
            "Rejected after moderator evidence inspection.",
        }),
      });
      if (res.ok) {
        setMessage(`Rejected ${report.reportId}.`);
        await loadReports();
      }
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="p-8 bg-white border border-[#DDDAD1] text-sm text-[#5A626A]">
        Loading moderation queue...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {message && (
        <div
          role="status"
          className="border border-[#0D7377] bg-[#0D7377]/10 p-4 text-sm text-[#0A5A5E] flex flex-wrap items-center justify-between gap-3"
        >
          <span>{message}</span>
          <Link href="/navigate" className="label-caps underline">
            Test Recalculated Route in Navigate →
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {reports.map((report) => {
          const isPending =
            report.status === "SUBMITTED" ||
            report.status === "UNDER_REVIEW" ||
            report.status === "COMMUNITY_CORROBORATED";

          return (
            <article
              key={report.reportId}
              className="bg-white border border-[#DDDAD1] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="label-caps text-[#5A626A]">
                      {report.reportId}
                    </span>
                    <EvidenceStatusBadge status={report.status} />
                    {report.duplicateOfReportId && (
                      <span className="px-2 py-0.5 text-[10px] uppercase tracking-[0.08em] bg-[#B45309]/10 text-[#92400E] border border-[#B45309]/30">
                        Possible Duplicate of {report.duplicateOfReportId}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-light">
                    {report.segmentName} ·{" "}
                    <span className="font-normal">
                      {report.category.replace(/_/g, " ")}
                    </span>
                  </h2>
                </div>
                <span className="text-xs text-[#5A626A]">
                  Corroborations: {report.corroborationCount} ·{" "}
                  {report.createdAt.slice(0, 10)}
                </span>
              </div>

              <p className="text-sm text-[#0E1621]">{report.description}</p>

              {report.aiAnalysis && (
                <div className="bg-[#F6F5F1] border border-[#DDDAD1] p-3 text-xs text-[#5A626A]">
                  <strong>RAAHI Vision Note ({report.aiAnalysis.status}):</strong>{" "}
                  {report.aiAnalysis.visibleObstacleDescription}
                </div>
              )}

              {report.privateImageEndpoint && (
                <div className="space-y-2">
                  <p className="label-caps text-[10px] text-[#5A626A] inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>PRIVATE EVIDENCE PHOTOGRAPH (AUTHENTICATED VIEW)</span>
                  </p>
                  <img
                    src={report.privateImageEndpoint}
                    alt={`Private evidence for ${report.reportId}`}
                    className="max-h-56 border border-[#DDDAD1] object-cover"
                  />
                </div>
              )}

              {isPending && (
                <div className="pt-3 border-t border-[#DDDAD1] flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    placeholder="Moderator verification / rejection notes..."
                    value={notesById[report.reportId] || ""}
                    onChange={(e) =>
                      setNotesById((prev) => ({
                        ...prev,
                        [report.reportId]: e.target.value,
                      }))
                    }
                    className="flex-1 min-w-[220px] border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyId === report.reportId}
                    onClick={() => handleVerify(report)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0D7377] text-white text-xs font-medium uppercase tracking-[0.1em] hover:bg-[#09595C] disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Verify & Update Graph</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === report.reportId}
                    onClick={() => handleReject(report)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#B91C1C]/40 text-[#991B1B] text-xs font-medium uppercase tracking-[0.1em] hover:bg-[#B91C1C]/10 disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
