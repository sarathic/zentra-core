import { useEffect, useState } from "react";

export type MarketingPage = "home" | "privacy" | "terms";

export function marketingPageFromPath(pathname: string): MarketingPage {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/privacy") return "privacy";
  if (path === "/terms") return "terms";
  return "home";
}

export function pathForMarketingPage(page: MarketingPage): "/" | "/privacy" | "/terms" {
  if (page === "privacy") return "/privacy";
  if (page === "terms") return "/terms";
  return "/";
}

export function navigateTo(path: "/" | "/privacy" | "/terms"): void {
  if (window.location.pathname !== path) {
    window.history.pushState({}, "", path);
  }
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, left: 0 });
}

export function useMarketingPage(): MarketingPage {
  const [page, setPage] = useState<MarketingPage>(() =>
    typeof window === "undefined" ? "home" : marketingPageFromPath(window.location.pathname),
  );

  useEffect(() => {
    const sync = () => setPage(marketingPageFromPath(window.location.pathname));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  return page;
}
