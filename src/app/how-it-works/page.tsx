import Link from "next/link";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Pedestrian Graph Construction",
    body: "OpenStreetMap pedestrian tags (footway, sidewalk, surface, width, incline, kerb, tactile_paving) and field surveys are normalized into connected GRAPH_NODE and GRAPH_SEGMENT records. Missing values stay UNKNOWN.",
  },
  {
    step: "02",
    title: "Hard-Constraint Continuity Routing",
    body: "Instead of averaging segment scores, PATH runs two-pass constrained Yen K-shortest paths. Verified stairs, broken surfaces, or pinch points narrower than your profile minimum disqualify incompatible segments immediately.",
  },
  {
    step: "03",
    title: "PATH Vision Evidence & Corroboration",
    body: "Field reports capture photographs and measurements. Amazon Bedrock visual triage (with honest manual fallback when unavailable) suggests categories, while human moderators verify evidence before graph state changes.",
  },
  {
    step: "04",
    title: "City Intelligence & Bottlenecks",
    body: "Tarjan's Bridge algorithm identifies single-point-of-failure segments disconnecting essential destinations like hospitals and transit gates, powering explainable maintenance prioritisation.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="space-y-3 border-b border-[#DDDAD1] pb-6">
          <p className="label-caps text-[#0D7377]">PRODUCT WORKFLOWS</p>
          <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
            How the Journey Continuity Engine works.
          </h1>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {WORKFLOW_STEPS.map((w) => (
            <div
              key={w.step}
              className="bg-white border border-[#DDDAD1] p-7 space-y-3"
            >
              <span className="label-caps text-[#0D7377]">{w.step}</span>
              <h2 className="text-2xl font-light tracking-tight">{w.title}</h2>
              <p className="text-sm text-[#5A626A] leading-relaxed">{w.body}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-4">
          <Link
            href="/navigate"
            className="px-6 py-3 rounded-full bg-[#0E1621] text-white label-caps hover:bg-[#0D7377]"
          >
            Launch PATH Navigate
          </Link>
          <Link
            href="/report"
            className="px-6 py-3 rounded-full border border-[#DDDAD1] bg-white label-caps hover:border-[#0E1621]"
          >
            Submit Barrier Report
          </Link>
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
