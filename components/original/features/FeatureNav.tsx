import { NavBar } from "../Layout";
import type { ShelfPage } from "./shelf";

export function FeatureNav({ page }: { page: ShelfPage }) {
  function link(target: ShelfPage) {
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
    <NavBar
      left={link("write")}
      middle={link("sit")}
      right={link("insights")}
    />
  );
}
