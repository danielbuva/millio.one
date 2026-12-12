"use client";

import { useEffect, useRef } from "react";
import CircleArrow from "./icons/CircleArrow";
import { NavBar, PageWrapper } from "./Layout";
import "@/styles/original/tiles.css";
import "@/styles/original/mood.css";

export type Overview = "home" | "mood" | "journey";

export function JournalNav({ page }: { page?: Overview }) {
  function link(target: Overview) {
    const active = page === target;
    return (
      <a
        className={active ? "nav-link-active" : "nav-link"}
        href={`#${target}`}
        aria-current={active ? "page" : undefined}
      >
        {target}
      </a>
    );
  }
  return (
    <NavBar left={link("home")} middle={link("mood")} right={link("journey")} />
  );
}

function ReflectionTile({
  morning,
  available,
}: {
  morning: boolean;
  available: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    function update() {
      if (!element?.isConnected) return;
      if (!visible || document.hidden || reduced.matches) {
        element.pause();
        if (reduced.matches && element.hasAttribute("src")) {
          // Restore the poster when motion is disabled during playback.
          element.removeAttribute("src");
          element.load();
        }
        return;
      }
      if (!element.hasAttribute("src")) {
        element.src = morning
          ? "/original/Clouds.mp4"
          : "/original/Sparkles.mp4";
      }
      element.playbackRate = element.closest("a:hover") ? 6 : 1;
      // Muted playback can still be denied or interrupted by a page turn.
      void element.play().catch(() => {});
    }

    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
      element.pause();
      // Pending loads keep the detached page alive. A React effect replay
      // can run cleanup on a mounted tile, which should retain its source.
      if (!element.isConnected) {
        element.removeAttribute("src");
        element.load();
      }
    };
  }, [morning]);

  return (
    <a
      className="check-in-tile"
      href={morning ? "#morning/check-in" : "#evening/check-in"}
      onMouseEnter={() => {
        if (video.current?.src) video.current.playbackRate = 6;
      }}
      onMouseLeave={() => {
        if (video.current) video.current.playbackRate = 1;
      }}
    >
      <div className="check-in-tile-header">
        {morning ? "morning" : "evening"}
        <br />
        {morning ? "preparation" : "reflection"}
        <br />
        <span>{morning ? "let’s start your day" : "how was your day"}</span>
      </div>
      {available && <p className="begin">begin</p>}
      <div className="video-container">
        <video
          ref={video}
          playsInline
          muted
          loop
          preload="none"
          tabIndex={-1}
          poster={morning ? "/original/Clouds.jpg" : "/original/Sparkles.jpg"}
          className="tile-video"
        />
      </div>
    </a>
  );
}

export function JournalHome({
  name,
  hasDaily,
  hasNightly,
  lastEntryAt,
  go,
  now,
}: {
  name?: string;
  hasDaily: boolean;
  hasNightly: boolean;
  lastEntryAt?: number;
  go: (page: string) => void;
  now: Date | null;
}) {
  const hour = now?.getHours();
  const greeting =
    hour === undefined || hour < 12
      ? "good morning"
      : hour < 17
        ? "good afternoon"
        : "good evening";
  let welcome = "";
  if (now && lastEntryAt) {
    const away = now.getTime() - lastEntryAt;
    if (hasNightly && now.getHours() >= 17) welcome = "rest well tonight.";
    else if (hasDaily && now.getHours() >= 17)
      welcome = "how did your morning plans turn out?";
    else if (away >= 7 * 86_400_000) welcome = "it’s good to see you again.";
    else if (away < 3_600_000) welcome = "welcome back.";
    else if (now.getHours() < 12 && away < 86_400_000)
      welcome = "a new day, a fresh page.";
  }
  return (
    <PageWrapper
      onPageLeft={() => go("journey")}
      onPageRight={() => go("mood")}
      onPageUp={() => go("write")}
      hideVerticalArrows
      scrollLayout={{
        label: "daily reflections",
        footer: <JournalNav page="home" />,
        header: (
          <>
            <h1>
              {greeting}
              {name ? ` ${name}` : "."}
            </h1>
            {welcome && <p className="home-welcome">{welcome}</p>}
            <p className="home-date">
              {now && (
                <a href="#write" title="write freely">
                  {now.toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                  <span className="millio-sr-only">write freely</span>
                </a>
              )}
            </p>
            <div className="divider" />
          </>
        ),
      }}
    >
      <p className="reflections">DAILY REFLECTIONS</p>
      <div id="check-ins">
        <ReflectionTile morning available={!hasDaily} />
        <ReflectionTile morning={false} available={!hasNightly} />
      </div>
    </PageWrapper>
  );
}

export function MoodOverview({
  average,
  loading,
  go,
}: {
  average: number | null;
  loading: boolean;
  go: (page: string) => void;
}) {
  const mood =
    average === null
      ? null
      : ["terrible", "bad", "neutral", "good", "excellent"][
          Math.floor(average)
        ];
  return (
    <PageWrapper
      onPageLeft={() => go("home")}
      onPageRight={() => go("journey")}
      onPageUp={() => go("insights")}
      onPageDown={() => go("sit")}
      hideVerticalArrows
      scrollLayout={{
        label: "mood reflections",
        footer: <JournalNav page="mood" />,
        header: (
          <>
            <h1>{mood ? `${mood} mood.` : "mood."}</h1>
            <a className="avg-mood" href="#insights" title="open insights">
              {average === null ? (
                <span>
                  {loading
                    ? "opening your mood history…"
                    : "mood trends here, but no data yet."}
                </span>
              ) : (
                <>
                  <CircleArrow up={average >= 3} />
                  <span className="avg-mood-text">
                    {average.toFixed(Number.isInteger(average) ? 1 : 2)} average
                    mood
                  </span>
                </>
              )}
              <span className="millio-sr-only">open insights</span>
            </a>
            <div className="divider" />
          </>
        ),
      }}
    >
      <p className="reflections">MOOD REFLECTIONS</p>
      <div className="tiles">
        <a className="check-in-tile" href="#mood/check-in">
          <div className="check-in-tile-header">
            mood
            <br />
            <span>check-in</span>
          </div>
          {/* biome-ignore lint/performance/noImgElement: The original local art is already optimized and available offline. */}
          <img className="tile-img" alt="" src="/original/Mood.png" />
        </a>
        <a className="check-in-tile" href="#breathe">
          <div className="check-in-tile-header">
            breathe
            <br />
            <span>
              clear your mind, relax your body, and improve your focus
            </span>
          </div>
          {/* biome-ignore lint/performance/noImgElement: The original local art is already optimized and available offline. */}
          <img className="tile-img" alt="" src="/original/Breathe.png" />
        </a>
      </div>
      <button type="button" className="sit-button" onClick={() => go("sit")}>
        sit.
      </button>
    </PageWrapper>
  );
}
