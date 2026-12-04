import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import SubscribeForm from "./SubscribeForm.jsx";
import { SHOW_SUBSCRIBE_BUTTON } from "../config/features.js";

// ─────────────────────────────────────────────────────────────
// Pop-up window that plays a YouTube video. When the video ends, the same window
// shows the contact details (plain text, with email and phone links) instead.
//
// Props:
//   open       – show / hide
//   onClose    – called for the X button, a click outside, or Esc
//   videoId    – the YouTube id (the part after youtu.be/ or ?v=)
// ─────────────────────────────────────────────────────────────

// Shown when the video has finished. Change the wording / details here.
const END_HEADING =
  "Subscribe Now and Transform Your Data into Geographical Insights!";
const CONTACT_EMAIL = "post@mlinfomap.com";
const CONTACT_PHONE = "9810294592";

// Loads YouTube's player script once, and resolves with the YT object.
let youtubeApiPromise;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT);
    };

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      youtubeApiPromise = undefined;
      reject(new Error("YouTube player could not be loaded"));
    };
    document.head.appendChild(script);
  });

  return youtubeApiPromise;
}

export default function VideoModal({
  open,
  onClose,
  videoId,
  onSendOtp, // (email) => Promise: sends the OTP
  onVerifyOtp, // (email, otp) => Promise: checks the OTP
  onSubscribe, // (details) => Promise: saves the subscriber
}) {
  const hostRef = useRef(null);
  const [showForm, setShowForm] = useState(false); // subscribe form on the end screen
  const playerRef = useRef(null);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true); // true until the video starts playing
  const [playKey, setPlayKey] = useState(0); // changes to start the video again

  // Fresh start every time the window opens.
  useEffect(() => {
    if (open) {
      setEnded(false);
      setFailed(false);
      setShowForm(false);
      setPlayKey((k) => k + 1);
    }
  }, [open]);

  // Esc closes.
  useEffect(() => {
    if (!open) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Create the player while the video is showing; destroy it when it ends or closes
  // (this also stops the sound).
  useEffect(() => {
    if (!open || ended) return undefined;

    let cancelled = false;
    setLoading(true);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;

        // YouTube replaces this element with its iframe.
        const target = document.createElement("div");
        hostRef.current.innerHTML = "";
        hostRef.current.appendChild(target);

        playerRef.current = new YT.Player(target, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: 1, // starts straight away (the click on the button allows it)
            rel: 0, // no unrelated videos at the end
            playsinline: 1,
            modestbranding: 1,
          },
          events: {
            onReady: (event) => event.target.playVideo(),
            onStateChange: (event) => {
              // The first time it plays, the loader goes away.
              if (event.data === YT.PlayerState.PLAYING) setLoading(false);
              if (event.data === YT.PlayerState.ENDED) setEnded(true);
            },
            onError: () => {
              setFailed(true);
              setLoading(false);
            },
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        /* the player was already gone */
      }
      playerRef.current = null;
      if (hostRef.current) hostRef.current.innerHTML = "";
    };
  }, [open, ended, videoId, playKey]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Census 2011 Forerunner video"
        className="relative w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-[0_28px_60px_-12px_rgba(0,0,0,.6)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#0F2A4A] text-[#F2C078] shadow-md transition-all duration-200 hover:scale-110 hover:bg-[#16385E] active:scale-95"
        >
          <i className="ti ti-x" />
        </button>

        <div className="relative aspect-video w-full bg-black">
          {ended ? (
            // After the video: the contact details, with a way to watch again
            <div className="absolute inset-0 overflow-y-auto bg-white p-3 text-center sm:p-4">
              <div className="mx-auto flex min-h-full w-full flex-col items-center justify-center gap-3 sm:gap-4">
              {showForm ? (
                <SubscribeForm
                  onBack={() => setShowForm(false)}
                  onSendOtp={onSendOtp}
                  onVerifyOtp={onVerifyOtp}
                  onSubmit={onSubscribe}
                />
              ) : (
              <>
              <h3 className="max-w-[90%] text-[15px] font-extrabold leading-snug text-[#0F2A4A] sm:text-xl">
                {END_HEADING}
              </h3>

              {/* <p className="m-0 text-sm text-[#0F2A4A] sm:text-lg">
                Email:{" "}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-semibold text-[#0563C1] underline underline-offset-2 hover:text-[#0F2A4A]"
                >
                  {CONTACT_EMAIL}
                </a>
              </p> */}

              {/* <p className="m-0 text-sm text-[#0F2A4A] sm:text-lg">
                Connect with Us:{" "}
                <a
                  href={`tel:+91${CONTACT_PHONE}`}
                  className="font-semibold hover:underline"
                >
                  {CONTACT_PHONE}
                </a>
              </p> */}

              <button
                type="button"
                onClick={() => {
                  setEnded(false);
                  setPlayKey((k) => k + 1);
                }}
                className="mt-1 inline-flex items-center gap-2 rounded-full bg-[#0F2A4A] px-5 py-2 text-sm font-bold text-[#F2C078] shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#16385E] active:translate-y-0 active:scale-[0.98]"
              >
                <i className="ti ti-player-play" />
                Watch again
              </button>

              {SHOW_SUBSCRIBE_BUTTON && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="inline-flex items-center gap-2 rounded-full border border-[#0F2A4A] bg-white px-5 py-2 text-sm font-bold text-[#0F2A4A] shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#EEF2F8] active:translate-y-0 active:scale-[0.98]"
              >
                <i className="ti ti-mail" />
                Subscribe
              </button>
              )}
              </>
              )}
              </div>
            </div>
          ) : failed ? (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">
              The video could not be loaded. Please check your internet
              connection and try again.
            </div>
          ) : (
            <>
              <div
                ref={hostRef}
                className="absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full"
              />

              {/* Loader: shown until the video starts streaming */}
              {loading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="pointer-events-none absolute inset-0 z-[1] flex flex-col items-center justify-center gap-3 bg-[#0F2A4A]"
                >
                  <i className="ti ti-loader-2 animate-spin text-[40px] text-[#F2C078]" />
                  <span className="text-sm font-semibold text-[#F2C078]">
                    Loading video…
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}