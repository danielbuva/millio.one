"use client";

import { NavBar, PageWrapper } from "@/components/original/Layout";
import { useReturnToJournal } from "./return";

const external = { target: "_blank", rel: "noopener noreferrer" };
export function About() {
  const back = useReturnToJournal();
  return (
    <PageWrapper onPageLeft={back} onPageRight={back}>
      <h1>about.</h1>
      <p>millio one.</p>
      <div className="divider" />
      <p>I made this in less than two weeks.</p>
      <p>
        this is a clone-ish of&nbsp;
        <a href="https://www.getstoic.com/" {...external}>
          stoic app
        </a>
      </p>
      <p>
        I saw the arrows on&nbsp;
        <a href="https://intracbr.com.au/" {...external}>
          intra
        </a>
        , but mine are cooler
      </p>
      <p>made this for fun, but also so I can pass my class</p>
      <p className="about-enjoy">
        enjoy &nbsp; <span>☺</span>
      </p>
      <NavBar
        left={
          <a
            className="auth-link"
            href="https://github.com/danielbuva/millio.one"
            {...external}
          >
            code
          </a>
        }
        middle={
          <a
            className="auth-link"
            href="https://github.com/danielbuva"
            {...external}
          >
            github
          </a>
        }
        right={
          <a
            className="auth-link"
            href="https://www.linkedin.com/in/daniel-valdecantos-14792a210/"
            {...external}
          >
            linkedin
          </a>
        }
      />
    </PageWrapper>
  );
}
