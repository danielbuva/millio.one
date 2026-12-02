"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageWrapper } from "@/components/original/Layout";
import "@/styles/original/public.css";

function LandingEye() {
  const eye = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = eye.current;
    if (!element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function follow(event: PointerEvent) {
      if (!element || reduced.matches || event.pointerType === "touch") return;
      const bounds = element.getBoundingClientRect();
      const dx = event.clientX - bounds.left - bounds.width / 2;
      const dy = event.clientY - bounds.top - bounds.height / 2;
      const limit = bounds.width / 7;
      function offset(value: number, divisor: number) {
        return `${Math.max(-limit, Math.min(limit, value / divisor))}px`;
      }
      element.style.setProperty("--pupil-x", offset(dx, 6));
      element.style.setProperty("--pupil-y", offset(dy, 6));
      element.style.setProperty("--iris-x", offset(dx, 4.5));
      element.style.setProperty("--iris-y", offset(dy, 4.5));
    }
    document.addEventListener("pointermove", follow);
    return () => document.removeEventListener("pointermove", follow);
  }, []);
  return (
    <div
      className="original-eye"
      ref={eye}
      role="img"
      aria-label="Millio’s eye"
    >
      <Image
        className="eyeball"
        src="/original/eye/Eyeball.png"
        alt=""
        width={801}
        height={630}
        preload
        unoptimized
      />
      <Image
        className="pupil"
        src="/original/eye/Pupil.png"
        alt=""
        width={246}
        height={246}
        unoptimized
      />
      <Image
        className="iris"
        src="/original/eye/Iris.png"
        alt=""
        width={144}
        height={144}
        unoptimized
      />
    </div>
  );
}

export function Landing() {
  const router = useRouter();
  const [intro, setIntro] = useState(false);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    function readPage() {
      setIntro(location.hash === "#intro");
    }
    readPage();
    window.addEventListener("hashchange", readPage);
    const timeout = window.setTimeout(() => setRevealed(true), 3000);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("hashchange", readPage);
    };
  }, []);
  return (
    <PageWrapper
      onPageLeft={() => {
        location.hash = "";
      }}
      onPageRight={() => {
        if (intro) router.push("/sign-up");
        else {
          setRevealed(true);
          location.hash = "intro";
        }
      }}
      hideLeft={!intro}
      hideRight={!intro && !revealed}
      leftLabel="Back"
      rightLabel="Next page"
    >
      <div className="opening-pages" onPointerDown={() => setRevealed(true)}>
        {intro ? (
          <div className="opening-page">
            <h1 id="land-text-1">
              millio one.
              <br />
              <span>
                Build better habits and take care of your mental well-being
              </span>
            </h1>
          </div>
        ) : (
          <LandingEye />
        )}
      </div>
    </PageWrapper>
  );
}
