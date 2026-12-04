import Button from "./Button.jsx";
import StatCard from "./StatCard.jsx";
import { fmt } from "../utils.js";
import useCountUp from "../hooks/useCountUp.js";
import { useState } from "react";
import VideoModal from "./VideoModal.jsx";
import {
  SHOW_EXPLORE_DIRECTORY,
  SHOW_CENSUS_VIDEO_BUTTON,
} from "../config/features.js";
import {
  sendSubscribeOtp,
  verifySubscribeOtp,
  saveSubscriber,
} from "../api.js";

// The Census 2011 Forerunner video (the contact details shown when it ends are in
// VideoModal.jsx).
const CENSUS_VIDEO_ID = "CVQYMdmxxYs"; // youtu.be/CVQYMdmxxYs

const HERO_STATS = [
  { icon: "ti-flag", key: "states_uts", label: "States & UTs" },
  { icon: "ti-map", key: "districts", label: "Districts" },
  { icon: "ti-map-2", key: "sub_districts", label: "Sub-Districts" },
  {
    icon: "ti-building",
    key: "development_blocks",
    label: "Development Blocks",
  },
];

export default function Hero({ onScrollToCensus, onScrollToDirectory, stats }) {
  const [videoOpen, setVideoOpen] = useState(false);

  const villageCount = useCountUp(fmt(stats?.villages), {
    duration: 1400,
  });

  return (
    <section className="bg-gradient-to-b from-[#F8FAFD] to-bgApp py-4 lg:py-[30px]">
      <div className="mx-auto w-full max-w-wrap px-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-[1.06fr_.94fr] md:items-stretch md:gap-[54px]">
          {/* ─────────── LEFT: Text content ─────────── */}
          <div className="flex flex-col space-y-1 sm:space-y-2 lg:space-y-3 md:justify-center">
            {/* Eyebrow label */}
            <div className="mb-1 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.1em] text-[#0F2A4A] before:h-0.5 before:w-[25px] before:bg-saffron before:content-[''] sm:w-full lg:mb-[15px] lg:w-full">
              India Administrative Geography
            </div>

            <h1 className="max-w-[650px] font-serif text-[28px] font-semibold leading-[1.12] tracking-[-.025em] text-navy sm:text-[38px] lg:text-[60px]">
              <span className="block">Census India 2027</span>

              <span className="block text-[24px] text-[#06534d] sm:text-[32px] lg:text-[45px]">
                Maps, Apps &amp; Data
              </span>
            </h1>

            <div className="mt-[17px] w-full text-[18px] font-bold leading-[1.45] text-blue lg:text-[25px]">
              Integrated geographic information from State to Village level
            </div>

            <p className="mt-2.5 max-w-[650px] text-[10px] leading-[1.7] text-muted lg:text-[16px]">
              Explore administrative hierarchy, location records and Census 2027
              information through a single, structured public-facing map data
              portal
            </p>

            {/* Explore Directory button */}
            <div
              className={`mt-[25px] flex flex-wrap items-center gap-2.5 ${
                SHOW_EXPLORE_DIRECTORY ? "" : "justify-center"
              }`}
            >
              {SHOW_EXPLORE_DIRECTORY && (
                <a
                  href="#directory"
                  onClick={(e) => {
                    e.preventDefault();
                    onScrollToDirectory();
                  }}
                  className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-[#0F2A4A] px-8 py-3.5 text-sm font-bold text-[#F2C078] shadow-md shadow-[#0F2A4A]/15 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-[#16385E] hover:shadow-lg hover:shadow-[#0F2A4A]/25 active:translate-y-0 active:scale-[0.98] focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent] sm:w-[270px] sm:px-6 sm:text-base"
                >
                  <i className="ti ti-compass text-medium" />
                  <span>Explore Directory</span>
                  <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">
                    →
                  </span>
                </a>
              )}

              {/* Census 2011 Forerunner: opens the video in a pop-up window.
                  Two soft rings pulse outward from the button, one after the other. */}
              {SHOW_CENSUS_VIDEO_BUTTON && (
                <div className="relative my-3 h-[52px] w-full max-w-[350px] flex-shrink-0">
                  <style>{`
                  @keyframes censusPulse {
                    0%   { box-shadow: 0 0 0 0 rgba(214, 150, 52, .95); }
                    70%  { box-shadow: 0 0 0 24px rgba(214, 150, 52, 0); }
                    100% { box-shadow: 0 0 0 24px rgba(214, 150, 52, 0); }
                  }
                  .census-pulse { animation: censusPulse 3.2s ease-out infinite; }
                  .census-pulse-late { animation-delay: 1.6s; }
                  @media (prefers-reduced-motion: reduce) { .census-pulse { animation: none; } }
                `}</style>

                  <span
                    aria-hidden="true"
                    className="census-pulse pointer-events-none absolute inset-0 rounded-full"
                  />
                  <span
                    aria-hidden="true"
                    className="census-pulse census-pulse-late pointer-events-none absolute inset-0 rounded-full"
                  />

                  <button
                    type="button"
                    onClick={() => setVideoOpen(true)}
                    aria-label="Watch the Census 2011 Forerunner video"
                    title="Watch the Census 2011 Forerunner video"
                    className="group relative inline-flex h-full w-full cursor-pointer items-center justify-center overflow-hidden rounded-full bg-[#0F2A4A] shadow-md shadow-[#0F2A4A]/15 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-[#16385E] hover:shadow-lg hover:shadow-[#0F2A4A]/25 active:translate-y-0 active:scale-[0.98] focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]"
                  >
                    <img
                      src="/images/census-2011.jpeg"
                      alt="Census 2011 Forerunner"
                      className="h-full w-full object-fill transition-[filter] duration-300 ease-out group-hover:brightness-125 group-active:brightness-90"
                    />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ─────────── RIGHT: Snapshot card ─────────── */}
          <div className="flex h-full flex-col rounded-2xl border border-line bg-card p-[22px] shadow-card">
            {/* Snapshot heading and Census logo */}
            <div className="mb-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mt-1 text-[15px] font-bold tracking-[.11em] text-[#0F2A4A]">
                  ADMINISTRATIVE SNAPSHOT
                </div>

                <h3 className="font-sans text-[18px] font-extrabold text-navy">
                  India at a glance
                </h3>
              </div>

              {/* Census 2011 Forerunner Logo */}
            </div>

            {/* Villages highlight card */}
            <div className="flex items-center gap-3 rounded-xl bg-gradient-to-br from-navy to-navy2 p-4 text-white">
              <div className="grid h-[42px] w-[42px] flex-shrink-0 place-items-center rounded-[10px] bg-white/[.13] text-[30px] font-extrabold">
                <i className="ti ti-building-community" />
              </div>

              <div className="min-w-0">
                <div className="font-serif text-[32px] leading-[.95] sm:text-[39px]">
                  {villageCount}
                </div>

                <div className="mt-[5px] text-[13px] font-extrabold text-[#F2C078]">
                  Villages
                </div>

                <div className="mt-[3px] text-[10px] text-[#C9D7E7]">
                  Primary location records for Census-ready navigation
                </div>
              </div>
            </div>

            {/* Administrative statistics */}
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {HERO_STATS.map((s) => (
                <StatCard
                  key={s.label}
                  icon={s.icon}
                  value={fmt(stats?.[s.key])}
                  label={s.label}
                  animate
                />
              ))}
            </div>

            {/* Source information */}
            <div className="px-1 py-3 text-xs leading-relaxed hover:underline">
              <a
                href="https://lgdirectory.gov.in/"
                target="_blank"
                rel="noreferrer noopener"
              >
                Source: <b>Local Government Directory</b>
              </a>
            </div>
          </div>
        </div>
      </div>

      {SHOW_CENSUS_VIDEO_BUTTON && (
        <VideoModal
          open={videoOpen}
          onClose={() => setVideoOpen(false)}
          videoId={CENSUS_VIDEO_ID}
          onSendOtp={sendSubscribeOtp}
          onVerifyOtp={verifySubscribeOtp}
          onSubscribe={saveSubscriber}
        />
      )}
    </section>
  );
}
