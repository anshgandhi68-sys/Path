"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhotoDropPasteZone } from "@/components/PhotoDropPasteZone";

export function SegmentPhotoUploader({
  segmentId,
  segmentName,
}: {
  segmentId: string;
  segmentName: string;
}) {
  const router = useRouter();
  const [caption, setCaption] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  return (
    <div className="bg-white border border-[#DDDAD1] p-6 space-y-4">
      <div className="space-y-1">
        <p className="label-caps text-[#0D7377]">ADD PHOTO TO THIS SEGMENT</p>
        <p className="text-xs text-[#5A626A]">
          Paste (`Cmd+V` / `Ctrl+V`) or drop a street photo to display it
          immediately on this segment page.
        </p>
      </div>

      <input
        type="text"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        placeholder="Optional photo note (e.g., level kerb ramp, clear 2m width)..."
        className="w-full border border-[#DDDAD1] bg-[#F6F5F1] px-3 py-2 text-xs"
      />

      <PhotoDropPasteZone
        consentGiven={true}
        segmentName={segmentName}
        onUploaded={async (res) => {
          if (res.visibility !== "public_evidence") {
            setStatus("Uploaded privately for moderator inspection.");
            return;
          }
          const attachRes = await fetch(
            `/api/v1/segments/${segmentId}/photos`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                imageKey: res.imageKey,
                caption: caption || undefined,
              }),
            }
          );
          if (attachRes.ok) {
            setStatus("Photo published to segment gallery!");
            setCaption("");
            router.refresh();
          }
        }}
      />

      {status && (
        <p className="text-xs font-medium text-[#0D7377]">{status}</p>
      )}
    </div>
  );
}
