import {
  CheckCircle2,
  ClockAlert,
  FileQuestion,
  HelpCircle,
  History,
  OctagonAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  EvidenceStatus,
  InterventionStatus,
  SegmentVerificationStatus,
} from "@/lib/types/raahi";

const SEGMENT_STATE_META: Record<
  SegmentVerificationStatus,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  VERIFIED_ACCESSIBLE: {
    label: "Verified Accessible",
    classes: "bg-[#0D7377]/10 text-[#0A5A5E] border-[#0D7377]/30",
    Icon: CheckCircle2,
  },
  VERIFIED_BARRIER: {
    label: "Verified Barrier",
    classes: "bg-[#B91C1C]/10 text-[#991B1B] border-[#B91C1C]/30",
    Icon: OctagonAlert,
  },
  TEMPORARILY_BLOCKED: {
    label: "Temporarily Blocked",
    classes: "bg-[#B45309]/10 text-[#92400E] border-[#B45309]/30",
    Icon: ClockAlert,
  },
  REPORTED_UNVERIFIED: {
    label: "Reported Unverified",
    classes: "bg-[#1D4ED8]/10 text-[#1E40AF] border-[#1D4ED8]/30",
    Icon: FileQuestion,
  },
  STALE: {
    label: "Stale Observation",
    classes: "bg-[#6D28D9]/10 text-[#5B21B6] border-[#6D28D9]/30",
    Icon: History,
  },
  UNKNOWN: {
    label: "Unknown / Unmapped",
    classes: "bg-[#475569]/10 text-[#334155] border-[#475569]/30",
    Icon: HelpCircle,
  },
};

export function SegmentStatusBadge({
  status,
}: {
  status: SegmentVerificationStatus;
}) {
  const meta = SEGMENT_STATE_META[status] ?? SEGMENT_STATE_META.UNKNOWN;
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium uppercase tracking-[0.09em] ${meta.classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function EvidenceStatusBadge({ status }: { status: EvidenceStatus }) {
  const map: Record<
    EvidenceStatus,
    { label: string; classes: string; Icon: typeof CheckCircle2 }
  > = {
    SUBMITTED: {
      label: "Submitted",
      classes: "bg-[#475569]/10 text-[#334155] border-[#475569]/30",
      Icon: FileQuestion,
    },
    UNDER_REVIEW: {
      label: "Under Review",
      classes: "bg-[#1D4ED8]/10 text-[#1E40AF] border-[#1D4ED8]/30",
      Icon: ClockAlert,
    },
    COMMUNITY_CORROBORATED: {
      label: "Community Corroborated",
      classes: "bg-[#B45309]/10 text-[#92400E] border-[#B45309]/30",
      Icon: ShieldCheck,
    },
    VERIFIED: {
      label: "Verified",
      classes: "bg-[#0D7377]/10 text-[#0A5A5E] border-[#0D7377]/30",
      Icon: CheckCircle2,
    },
    REJECTED: {
      label: "Rejected",
      classes: "bg-[#B91C1C]/10 text-[#991B1B] border-[#B91C1C]/30",
      Icon: XCircle,
    },
    EXPIRED: {
      label: "Expired",
      classes: "bg-[#6D28D9]/10 text-[#5B21B6] border-[#6D28D9]/30",
      Icon: History,
    },
  };
  const meta = map[status];
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium uppercase tracking-[0.09em] ${meta.classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function InterventionStatusBadge({
  status,
}: {
  status: InterventionStatus;
}) {
  const isResolved = status === "RESOLVED";
  const isReopened = status === "REOPENED";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium uppercase tracking-[0.09em] ${
        isResolved
          ? "bg-[#0D7377]/10 text-[#0A5A5E] border-[#0D7377]/30"
          : isReopened
          ? "bg-[#B91C1C]/10 text-[#991B1B] border-[#B91C1C]/30"
          : "bg-[#0E1621]/5 text-[#0E1621] border-[#DDDAD1]"
      }`}
    >
      <span>{status.replace(/_/g, " ")}</span>
    </span>
  );
}
