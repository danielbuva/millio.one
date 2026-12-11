"use client";

import { useEffect, useRef, useState } from "react";
import CircleArrow from "./icons/CircleArrow";
import { NavBar, PageWrapper } from "./Layout";
import "@/styles/original/tiles.css";
import "@/styles/original/mood.css";

export type Overview = "home" | "mood" | "journey";

export function JournalNav({ page }: { page: Overview }) {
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
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      setMotion(!query.matches);
    }
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return (
    <a
      className="check-in-tile"
      href={morning ? "#morning/check-in" : "#evening/check-in"}
      onMouseEnter={() => {
        if (video.current && motion) video.current.playbackRate = 6;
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
          autoPlay={motion}
          playsInline
          muted
          loop
          preload={motion ? "auto" : "none"}
          src={morning ? "/original/Clouds.mp4" : "/original/Sparkles.mp4"}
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
  go,
  now,
  onPageUp,
  onPageDown,
}: {
  onPageUp?: () => void;
  onPageDown?: () => void;
  name?: string;
  hasDaily: boolean;
  hasNightly: boolean;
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
  return (
    <PageWrapper
      onPageLeft={() => go("journey")}
      onPageRight={() => go("mood")}
      onPageUp={onPageUp}
      onPageDown={onPageDown}
      hideUp
      downLabel="turn down to write, sit and insights"
      scrollLayout={{
        label: "daily reflections",
        footer: <JournalNav page="home" />,
        header: (
          <>
            <h1>
              {greeting}
              {name ? ` ${name}` : "."}
            </h1>
            <p className="home-date">
              {now?.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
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
  onPageUp,
  onPageDown,
}: {
  onPageUp?: () => void;
  onPageDown?: () => void;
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
      onPageUp={onPageUp}
      onPageDown={onPageDown}
      hideUp
      downLabel="turn down to write, sit and insights"
      scrollLayout={{
        label: "mood reflections",
        footer: <JournalNav page="mood" />,
        header: (
          <>
            <h1>{mood ? `${mood} mood.` : "mood."}</h1>
            <div className="avg-mood">
              {average === null ? (
                <p>
                  {loading
                    ? "opening your mood history…"
                    : "mood trends here, but no data yet."}
                </p>
              ) : (
                <>
                  <CircleArrow up={average >= 3} />
                  <p className="avg-mood-text">
                    {average.toFixed(Number.isInteger(average) ? 1 : 2)} average
                    mood
                  </p>
                </>
              )}
            </div>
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
    </PageWrapper>
  );
}
