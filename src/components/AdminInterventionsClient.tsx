"use client";

import { useCallback, useEffect, useState } from "react";
import { InterventionStatusBadge } from "@/components/StatusBadge";
import {
  INTERVENTION_STATUSES,
  type Intervention,
  type InterventionStatus,
  type PriorityBreakdown,
} from "@/lib/types/raahi";

interface CandidatePriority {
  segmentId: string;
  segmentName: string;
  verificationStatus: string;
  priorityBreakdown: PriorityBreakdown;
}

export function AdminInterventionsClient() {
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [candidates, setCandidates] = useState<CandidatePriority[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [evidenceInput, setEvidenceInput] = useState<Record<string, string>>(
    {}
  );

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/interventions");
      if (res.ok) {
        const d = await res.json();
        setInterventions(d.interventions || []);
        setCandidates(d.candidatePriorities || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/interventions")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setInterventions(d.interventions || []);
        setCandidates(d.candidatePriorities || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createFromCandidate(c: CandidatePriority) {
    setError(null);
    const res = await fetch("/api/v1/admin/interventions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        segmentId: c.segmentId,
        title: `Remediate accessibility barrier on ${c.segmentName}`,
        assignedTo: "Campus Civil Works Queue",
        evidenceReferences: [],
      }),
    });
    if (res.ok) {
      await loadData();
    } else {
      const d = await res.json();
      setError(d.error || "Failed to create intervention.");
    }
  }

  async function updateStatus(id: string, nextStatus: InterventionStatus) {
    setError(null);
    const ev = evidenceInput[id]?.trim();
    const res = await fetch(`/api/v1/admin/interventions/${id}/update`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignedStatus: nextStatus,
        evidenceReferences: ev ? [ev] : undefined,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Status transition blocked.");
      return;
    }
    await loadData();
  }

  if (loading) {
    return (
      <div className="p-8 bg-white border border-[#DDDAD1] text-sm text-[#5A626A]">
        Loading prioritisation engine...
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {error && (
        <div
          role="alert"
          className="border border-[#B91C1C]/40 bg-[#B91C1C]/10 p-4 text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* Active Interventions */}
      <section className="space-y-4">
        <h2 className="text-2xl font-light tracking-tight">
          Active Maintenance Interventions ({interventions.length})
        </h2>
        {interventions.map((item) => (
          <article
            key={item.interventionId}
            className="bg-white border border-[#DDDAD1] p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="label-caps text-[10px] text-[#5A626A]">
                  {item.priorityBreakdown.modelledLabel}
                </p>
                <h3 className="text-xl font-light">{item.title}</h3>
                <p className="text-xs text-[#5A626A]">
                  Assigned: {item.assignedTo || "Unassigned"} · Evidence refs:{" "}
                  {item.evidenceReferences.length > 0
                    ? item.evidenceReferences.join(", ")
                    : "None attached yet"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-extralight text-[#0D7377]">
                  {item.priorityBreakdown.totalScore}/100
                </span>
                <InterventionStatusBadge status={item.assignedStatus} />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#DDDAD1] text-xs">
              {Object.entries(item.priorityBreakdown.factors).map(
                ([key, f]) => (
                  <div key={key} className="bg-[#F6F5F1] p-3 border border-[#DDDAD1]">
                    <p className="font-medium uppercase text-[10px] tracking-[0.08em]">
                      {key.replace(/([A-Z])/g, " $1")} ({Math.round(f.weight * 100)}%)
                    </p>
                    <p className="text-sm font-medium mt-0.5">
                      +{f.weighted} pts
                    </p>
                    <p className="text-[11px] text-[#5A626A] mt-0.5">
                      {f.reason}
                    </p>
                  </div>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <input
                type="text"
                placeholder="Improvement evidence ref (required to resolve)..."
                value={evidenceInput[item.interventionId] || ""}
                onChange={(e) =>
                  setEvidenceInput((prev) => ({
                    ...prev,
                    [item.interventionId]: e.target.value,
                  }))
                }
                className="flex-1 min-w-[220px] border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-xs"
              />
              {INTERVENTION_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => updateStatus(item.interventionId, st)}
                  className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.08em] border ${
                    item.assignedStatus === st
                      ? "bg-[#0E1621] text-white border-[#0E1621]"
                      : "bg-white border-[#DDDAD1] hover:border-[#0D7377]"
                  }`}
                >
                  {st.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>

      {/* Unassigned Priority Candidates */}
      <section className="space-y-4">
        <h2 className="text-2xl font-light tracking-tight">
          Ranked Priority Candidates ({candidates.length})
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {candidates.map((c) => (
            <div
              key={c.segmentId}
              className="bg-white border border-[#DDDAD1] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="label-caps text-[10px] text-[#5A626A]">
                    {c.verificationStatus}
                  </p>
                  <h3 className="text-lg font-medium">{c.segmentName}</h3>
                </div>
                <span className="text-2xl font-extralight text-[#0D7377]">
                  {c.priorityBreakdown.totalScore}
                </span>
              </div>
              <p className="text-xs text-[#5A626A]">
                {c.priorityBreakdown.factors.networkCriticality.reason}{" "}
                {c.priorityBreakdown.factors.barrierSeverity.reason}
              </p>
              <button
                type="button"
                onClick={() => createFromCandidate(c)}
                className="px-4 py-2 rounded-full bg-[#0E1621] text-white label-caps text-[11px] hover:bg-[#0D7377]"
              >
                Create Assigned Intervention
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
