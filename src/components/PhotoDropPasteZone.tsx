"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Camera,
  ClipboardPaste,
  ImagePlus,
  Lock,
  Globe,
  Upload,
} from "lucide-react";
import type {
  BarrierCategory,
  VisionAnalysisSuggestion,
} from "@/lib/types/raahi";

interface PhotoDropPasteZoneProps {
  consentGiven: boolean;
  onRequireConsent?: () => void;
  categoryHint?: BarrierCategory;
  segmentName?: string;
  onUploaded: (result: {
    imageKey: string;
    publicUrl: string | null;
    previewUrl: string;
    aiAnalysis: VisionAnalysisSuggestion;
    visibility: "public_evidence" | "private";
  }) => void;
}

export function PhotoDropPasteZone({
  consentGiven,
  onRequireConsent,
  categoryHint,
  segmentName,
  onUploaded,
}: PhotoDropPasteZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [visibility, setVisibility] = useState<"public_evidence" | "private">(
    "public_evidence"
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const processFile = useCallback(
    async (file: File) => {
      if (!consentGiven) {
        onRequireConsent?.();
        setError(
          "Please confirm the consent checkbox before pasting or uploading a photograph."
        );
        return;
      }

      setError(null);
      setUploading(true);
      const localPreview = URL.createObjectURL(file);
      setPreviewUrl(localPreview);

      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("consentGiven", "true");
        fd.append("visibility", visibility);
        if (categoryHint) fd.append("categoryHint", categoryHint);
        if (segmentName) fd.append("segmentName", segmentName);

        const res = await fetch("/api/v1/evidence/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed.");

        onUploaded({
          imageKey: data.imageKey,
          publicUrl: data.publicUrl ?? null,
          previewUrl: data.publicUrl || localPreview,
          aiAnalysis: data.aiAnalysis,
          visibility,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Photo upload failed.");
        setPreviewUrl(null);
      } finally {
        setUploading(false);
      }
    },
    [consentGiven, onRequireConsent, visibility, categoryHint, segmentName, onUploaded]
  );

  // Global clipboard paste listener (Cmd+V / Ctrl+V) so user can paste photos directly!
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            processFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [processFile]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label-caps text-[#0E1621]">
          STREET PHOTOGRAPH (PASTE, DROP, OR UPLOAD)
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] text-[#0D7377] font-medium">
          <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Press Cmd+V / Ctrl+V anywhere to paste</span>
        </span>
      </div>

      {/* Public vs Private visibility selector */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <button
          type="button"
          onClick={() => setVisibility("public_evidence")}
          className={`p-2.5 border text-left flex items-start gap-2 transition-colors ${
            visibility === "public_evidence"
              ? "border-[#0D7377] bg-[#0D7377]/8 text-[#0E1621]"
              : "border-[#DDDAD1] bg-[#F6F5F1] text-[#5A626A]"
          }`}
        >
          <Globe className="w-4 h-4 shrink-0 mt-0.5 text-[#0D7377]" aria-hidden="true" />
          <div>
            <p className="font-medium">Show on Website</p>
            <p className="text-[10px] text-[#5A626A]">
              Displays in Evidence Gallery & Segment page
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setVisibility("private")}
          className={`p-2.5 border text-left flex items-start gap-2 transition-colors ${
            visibility === "private"
              ? "border-[#0E1621] bg-[#0E1621]/8 text-[#0E1621]"
              : "border-[#DDDAD1] bg-[#F6F5F1] text-[#5A626A]"
          }`}
        >
          <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-medium">Moderator Only</p>
            <p className="text-[10px] text-[#5A626A]">
              Restricted private review bucket
            </p>
          </div>
        </button>
      </div>

      {/* Drag & Drop Surface */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) processFile(f);
        }}
        className={`border-2 border-dashed p-6 text-center transition-colors space-y-3 ${
          dragging
            ? "border-[#0D7377] bg-[#0D7377]/10"
            : "border-[#DDDAD1] bg-[#F6F5F1]/60"
        }`}
      >
        <ImagePlus
          className="w-7 h-7 mx-auto text-[#0D7377]"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#0E1621]">
            Paste a photo (Cmd+V / Ctrl+V) or drop an image here
          </p>
          <p className="text-xs text-[#5A626A]">
            JPEG, PNG, or WebP up to 5 MB · Validated via binary magic bytes
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <label className="cursor-pointer border border-[#DDDAD1] hover:border-[#0D7377] bg-white py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-[0.1em]">
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Camera</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) processFile(f);
              }}
            />
          </label>
          <label className="cursor-pointer border border-[#DDDAD1] hover:border-[#0D7377] bg-white py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-[0.1em]">
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Browse File</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) processFile(f);
              }}
            />
          </label>
        </div>
      </div>

      {uploading && (
        <p className="text-xs text-[#0D7377] font-medium">
          Validating image bytes & uploading to PATH Evidence Store...
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-[#991B1B] bg-[#B91C1C]/10 p-2.5 border border-[#B91C1C]/30">
          {error}
        </p>
      )}

      {previewUrl && (
        <div className="border border-[#DDDAD1] overflow-hidden bg-white">
          <img
            src={previewUrl}
            alt="Added street accessibility evidence preview"
            className="w-full h-52 object-cover"
          />
          <div className="px-3 py-2 bg-[#ECEAE3] text-[11px] text-[#0E1621] flex justify-between">
            <span>Photo attached & verified</span>
            <span className="uppercase tracking-[0.08em] text-[#0D7377] font-medium">
              {visibility === "public_evidence" ? "Visible on Website" : "Private Only"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
