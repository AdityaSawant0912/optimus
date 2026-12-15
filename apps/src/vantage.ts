// Vantage analytics, sent to the self-hosted collector (vantage-collector.adityasawant.dev), where this
// site is its own source. Records pageviews with device/UTM context, time on page, scroll depth, section
// impressions, link clicks and copied text. Production host only: local dev and Vercel previews send nothing.
import { createTracker } from "@usevantage/tracker";
import { createItemTracker } from "@usevantage/tracker/items";

const ENDPOINT = "https://vantage-collector.adityasawant.dev/api/event";
const clip = (s: unknown, n = 200) => (s == null ? undefined : String(s).slice(0, n));

if (location.hostname.endsWith("adityasawant.dev")) {
  const t = createTracker({ endpoint: ENDPOINT, autoPageview: false, persistQueue: true });
  const props: Record<string, string | number | boolean | undefined> = {
    title: clip(document.title),
    screen: `${screen.width}x${screen.height}`,
    viewport: `${innerWidth}x${innerHeight}`,
    lang: navigator.language,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    dark: matchMedia("(prefers-color-scheme: dark)").matches,
  };
  const q = new URLSearchParams(location.search);
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref"]) props[k] = clip(q.get(k) || undefined);
  t.trackPageview(undefined, Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined)) as Record<string, string | number | boolean>);

  const items = createItemTracker(t, { idleMs: 30_000 });
  document.querySelectorAll<HTMLElement>("section, [data-vantage-type]").forEach((el, i) =>
    items.observe(el, {
      itemType: el.dataset.vantageType ?? "section",
      itemId: el.dataset.vantageId ?? (el.id || clip(el.querySelector("h1, h2, h3")?.textContent?.trim(), 80) || `section-${i}`),
      position: i,
    }),
  );
  items.trackClicks(document.body);

  const onLink = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a) return;
    const url = new URL(a.href, location.href);
    t.track("link.click", {
      href: clip(a.href, 500)!,
      text: clip(a.textContent?.trim(), 120) ?? "",
      kind: url.protocol === "mailto:" ? "email" : url.origin === location.origin ? "internal" : "outbound",
      button: e.button,
    });
  };
  addEventListener("click", onLink, true);
  addEventListener("auxclick", onLink, true);
  document.addEventListener("copy", () => {
    const text = clip(document.getSelection()?.toString(), 300);
    if (text) t.track("text.copy", { text });
  });
  // Copy buttons on code blocks write to the clipboard without a selection.
  document.addEventListener("click", (e) => {
    const b = (e.target as Element | null)?.closest?.("button");
    if (b && /copy/i.test(`${b.getAttribute("aria-label") ?? ""} ${b.title} ${b.className} ${b.dataset.code ?? ""}`)) {
      t.track("code.copy", { text: clip(b.dataset.code ?? b.closest("pre, figure, div")?.querySelector("code, pre")?.textContent, 300) ?? "" });
    }
  });
}
