import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RaahiHeader } from "@/components/RaahiHeader";
import { RaahiFooter } from "@/components/RaahiFooter";
import { PathLogo } from "@/components/PathLogo";

const STORIES = [
  {
    id: "aarav",
    name: "Aarav · Daily Campus Commuter",
    profileLabel: "MANUAL WHEELCHAIR",
    routeTitle: "IITB Main Gate Bus Stop → Lecture Hall Complex",
    image: "/images/wheelchair-promenade.jpg",
    alt: "Manual wheelchair user navigating a continuous sunlit campus ramp with tactile paving",
    challenge:
      "Ordinary map apps direct pedestrians over the 16-step Main Gate Footbridge because it is 179 meters shorter. A single unmapped staircase forces an unsafe detour along busy vehicular traffic.",
    howPathHelps:
      "PATH disqualifies the footbridge stair segment under Manual Wheelchair hard constraints and routes Aarav through the 1:17 Y-Point Garden Ramp and covered Infinite Corridor.",
    actionHref:
      "/navigate?origin=node-main-gate&dest=node-infinite-east&profile=manual_wheelchair",
    actionLabel: "Simulate Aarav's Route",
  },
  {
    id: "meera",
    name: "Meera · Research Scholar",
    profileLabel: "POWERED WHEELCHAIR",
    routeTitle: "Main Gate Plaza → IITB Campus Hospital",
    image: "/images/powered-mobility.jpg",
    alt: "Person in a powered wheelchair travelling along a wide shaded pedestrian corridor",
    challenge:
      "Powered wheelchairs require >= 1.05 m clear passage for turning radius and flush kerb transitions. Even one broken sidewalk slab or narrow bollard blocks access to essential healthcare.",
    howPathHelps:
      "PATH evaluates every corridor end-to-end for minimum measured width and flags the Campus Hospital Entry Spur as a critical single-link bridge in City Intelligence.",
    actionHref:
      "/navigate?origin=node-main-gate&dest=node-hospital&profile=powered_wheelchair",
    actionLabel: "Simulate Meera's Route",
  },
  {
    id: "raghavji",
    name: "Raghavji · Senior Resident (74)",
    profileLabel: "LIMITED-MOBILITY PEDESTRIAN",
    routeTitle: "Convocation Hall Promenade → Central Library",
    image: "/images/elderly-crossing.jpg",
    alt: "Elderly Indian pedestrian with a walking cane crossing a level zebra crossing with flush kerb ramp",
    challenge:
      "Steep unshaded ramps, uneven paving stones, and high kerbs without dropped transitions turn a short library visit into an exhausting hazard.",
    howPathHelps:
      "PATH prioritizes even surfaces, level crossings, resting benches, and manageable gradients configured in Raghavji's personal mobility profile.",
    actionHref:
      "/navigate?origin=node-convocation-plaza&dest=node-library&profile=limited_mobility",
    actionLabel: "Simulate Raghavji's Route",
  },
  {
    id: "ananya",
    name: "Ananya · Civic Street Auditor",
    profileLabel: "COMMUNITY CONTRIBUTOR",
    routeTitle: "Powai Market & Campus Approach Audit",
    image: "/images/civic-survey.jpg",
    alt: "Young Indian civic volunteer photographing a pavement kerb ramp with a smartphone",
    challenge:
      "Construction barricades, dug-up footpaths, and missing kerb ramps appear overnight across Indian neighbourhoods, leaving accessibility data stale.",
    howPathHelps:
      "Ananya pastes or snaps a street photo in PATH Vision, marks unmeasured fields honestly as UNKNOWN, and City Intelligence moderators verify and reroute travelers within minutes.",
    actionHref: "/report",
    actionLabel: "Open PATH Vision Reporting",
  },
];

export default function StoriesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#0E1621]">
      <RaahiHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        <div className="grid lg:grid-cols-12 gap-8 items-end border-b border-[#DDDAD1] pb-8">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center gap-3">
              <PathLogo size={20} variant="dark" markOnly />
              <span className="label-caps text-[#027E90]">
                PEOPLE & REAL-LIFE JOURNEYS
              </span>
              <span className="w-6 h-px bg-[#E9AE58]" aria-hidden="true" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-light tracking-tight">
              Built for real people navigating real Indian streets.
            </h1>
            <p className="text-[15px] text-[#5A626A] max-w-2xl leading-relaxed">
              Every threshold in PATH reflects the physical realities of manual
              wheelchair riders, powered chair commuters, senior pedestrians,
              and civic auditors. Launch any journey below directly on the live
              map.
            </p>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 rounded-full border border-[#0E1621] px-5 py-2.5 label-caps hover:bg-[#0E1621] hover:text-white transition-colors"
            >
              <span>Customize Your Profile</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-10">
          {STORIES.map((story) => (
            <article
              key={story.id}
              className="group bg-white border border-[#DDDAD1] flex flex-col overflow-hidden"
            >
              <div className="relative h-72 overflow-hidden bg-[#ECEAE3]">
                <img
                  src={story.image}
                  alt={story.alt}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <span className="absolute top-4 left-4 bg-[#0E1621]/90 text-[#F6F5F1] px-3 py-1 label-caps text-[10px]">
                  {story.profileLabel}
                </span>
              </div>

              <div className="p-7 flex-1 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <p className="label-caps text-[11px] text-[#027E90]">
                    {story.routeTitle}
                  </p>
                  <h2 className="text-2xl font-light tracking-tight">
                    {story.name}
                  </h2>
                  <p className="text-sm text-[#5A626A] leading-relaxed">
                    <strong className="text-[#0E1621]">The Barrier:</strong>{" "}
                    {story.challenge}
                  </p>
                  <p className="text-sm text-[#5A626A] leading-relaxed">
                    <strong className="text-[#0E1621]">How PATH Solves It:</strong>{" "}
                    {story.howPathHelps}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#DDDAD1]">
                  <Link
                    href={story.actionHref}
                    className="group/btn inline-flex items-center gap-2.5 rounded-full bg-[#0E1621] text-white px-5 py-2.5 label-caps hover:bg-[#027E90] transition-colors"
                  >
                    <span>{story.actionLabel}</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>
      <RaahiFooter />
    </div>
  );
}
