"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageWrapper } from "@/components/original/Layout";
import "@/styles/original/public.css";

// Omit next/image's inline alt-text color so Dark Reader leaves these
// decorative layers untouched before hydration.
const eyeImageStyle = { color: undefined };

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
        style={eyeImageStyle}
        src="/original/eye/Eyeball.png"
        alt=""
        width={801}
        height={630}
        preload
        unoptimized
      />
      <Image
        className="pupil"
        style={eyeImageStyle}
        src="/original/eye/Pupil.png"
        alt=""
        width={246}
        height={246}
        unoptimized
      />
      <Image
        className="iris"
        style={eyeImageStyle}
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
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(true);
      return;
    }
    const timeout = window.setTimeout(() => setRevealed(true), 3000);
    return () => clearTimeout(timeout);
  }, []);
  return (
    <PageWrapper
      onPageRight={() => router.push("/sign-in")}
      hideLeft
      hideRight={!revealed}
      rightLabel="Continue to sign in"
    >
      <div className="opening-pages">
        <LandingEye />
      </div>
    </PageWrapper>
  );
}
