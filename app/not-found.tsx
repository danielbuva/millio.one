"use client";

import { useEffect, useState } from "react";
import { PageWrapper } from "@/components/original/Layout";
import { useReturnToJournal } from "@/components/original/public/return";

const faces = [
  "(-’๏_๏’-)",
  "˚⌇˚",
  "(╯︵╰,)",
  "‘︿’",
  "(ㄒoㄒ)",
  "v( ‘.’ )v",
  "┐(‘～`；)┌",
  "v(ಥ ̯ ಥ)v",
  "ﾟ｡･ﾟヾ(ﾟ｀ｪ´ﾟ)ﾉ｡ﾟ･｡",
  "( -̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥᷄◞ω◟-̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥̥᷅ )",
  "૮(꒦ິཅ꒦ິ)ა",
  "︵‿︵(´ ͡༎ຶ ͜ʖ ͡༎ຶ `)︵‿︵",
  "(｡•́︿•̀｡)",
  "｡○(ᐢ´•̥ ×•̥ `ᐢ)○｡",
  "(っ˘̩╭╮˘̩)っ",
  "(つ﹏<。)",
  "(☭ ͜ʖ ☭)",
  "▂▅▇█▓▒░(‘ω’)░▒▓█▇▅",
  "༼☯﹏☯༽",
  "(´°ω°`)",
  "(*꒦ິㅂ꒦ີ)",
  "(੭ ˃̣̣̥ ω˂̣̣̥)੭ु⁾⁾",
  "(-̩̩̩-̩̩̩-̩̩-̩̩̩_-̩̩̩-̩-̩̩̩-̩̩̩)",
  ".·´¯`(>▂<)´¯`·.",
  "(っ◞‸◟c)",
];

export default function NotFound() {
  const back = useReturnToJournal();
  const [face, setFace] = useState(faces[0]);
  useEffect(() => setFace(faces[Math.floor(Math.random() * faces.length)]), []);
  return (
    <PageWrapper onPageLeft={back} onPageRight={back}>
      <h1>page not found.</h1>
      <p>return now!</p>
      <div className="divider" />
      <p className="face" aria-hidden="true">
        {face}
      </p>
    </PageWrapper>
  );
}
