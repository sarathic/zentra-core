import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import type { WidgetThemeMode } from "@zentra/widget";

const THEME_MODES = ["light", "dark", "system"] as const satisfies readonly WidgetThemeMode[];

const THEME_LABELS: Record<WidgetThemeMode, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

type LegalPath = "/privacy" | "/terms";

export function SettingsMenu({
  themeMode,
  onThemeMode,
  currentPage,
  onOpenPage,
}: {
  themeMode: WidgetThemeMode;
  onThemeMode: (mode: WidgetThemeMode) => void;
  currentPage: "home" | "privacy" | "terms";
  onOpenPage: (path: LegalPath) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !rootRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const openLegal = (path: LegalPath) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setOpen(false);
    onOpenPage(path);
  };

  return (
    <div className="mkt-settings" ref={rootRef}>
      <button
        type="button"
        className="mkt-btn-ghost mkt-settings-trigger group"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="inline-flex transition-transform duration-300 group-hover:rotate-45">
          <GearIcon />
        </span>
        Settings
      </button>
      {open ? (
        <div id={panelId} className="mkt-settings-panel animate-scale-in" role="region" aria-label="Settings">
          <div>
            <div className="mkt-settings-label">Theme</div>
            <div className="mkt-theme-switch" role="group" aria-label="Theme preference">
              {THEME_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onThemeMode(mode)}
                  className={`mkt-theme-btn ${themeMode === mode ? "active" : ""}`}
                  aria-pressed={themeMode === mode}
                >
                  {THEME_LABELS[mode]}
                </button>
              ))}
            </div>
          </div>
          <div className="mkt-settings-links">
            <a href="/privacy" onClick={openLegal("/privacy")} aria-current={currentPage === "privacy" ? "page" : undefined}>
              Privacy Policy
            </a>
            <a href="/terms" onClick={openLegal("/terms")} aria-current={currentPage === "terms" ? "page" : undefined}>
              Terms of Use
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function GearIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6.6 1.6h2.8l.35 1.55a5.2 5.2 0 0 1 1.15.67l1.48-.55 1.4 2.42-1.13 1.05c.05.4.05.82 0 1.22l1.13 1.05-1.4 2.42-1.48-.55a5.2 5.2 0 0 1-1.15.67L9.4 14.4H6.6l-.35-1.55a5.2 5.2 0 0 1-1.15-.67l-1.48.55-1.4-2.42 1.13-1.05a5.4 5.4 0 0 1 0-1.22L2.22 5.99l1.4-2.42 1.48.55c.35-.28.74-.5 1.15-.67L6.6 1.6Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="1.7" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
