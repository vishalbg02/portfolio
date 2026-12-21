import { ViewTransition, type ReactNode } from "react";

export const NAV_FORWARD = ["nav-forward"];
export const NAV_BACK = ["nav-back"];

const DIRECTION = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

export function PageSlide({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={DIRECTION} exit={DIRECTION} default="none">
      {children}
    </ViewTransition>
  );
}

export const TOP_SECTION = "main section:not(main section section)";
