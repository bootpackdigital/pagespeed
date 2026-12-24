import { db } from "@/db";
import { pagesTable } from "@/db/schema";

declare global {
  var __pageSpeedNextRequestAt: number | undefined;
}

// Next builds the preload and dashboard routes separately. Keep their Google
// API reservations on the process global so both routes share one pace.
const REQUEST_INTERVAL_MS = 2_000;
const QUOTA_RETRY_DELAY_MS = 60_000;

async function waitForRequestSlot() {
  const now = Date.now();
  const requestAt = Math.max(now, globalThis.__pageSpeedNextRequestAt ?? now);
  globalThis.__pageSpeedNextRequestAt = requestAt + REQUEST_INTERVAL_MS;

  if (requestAt > now) {
    await new Promise<void>((resolve) => setTimeout(resolve, requestAt - now));
  }
}

export async function getPageSpeedData(
  url: string,
  strategy: "mobile" | "desktop" = "mobile"
) {
  const urlObject = new URL(
    "https://www.googleapis.com/pagespeedonline/v5/runPagespeed"
  );
  urlObject.searchParams.append("url", url);
  urlObject.searchParams.append("key", process.env.GOOGLE_API_KEY || "");
  urlObject.searchParams.append("category", "performance");
  urlObject.searchParams.append("category", "accessibility");
  urlObject.searchParams.append("category", "best-practices");
  urlObject.searchParams.append("category", "seo");
  urlObject.searchParams.append("strategy", strategy);

  let res: Response;
  for (let attempt = 0; ; attempt++) {
    await waitForRequestSlot();

    try {
      res = await fetch(urlObject.toString(), {
        headers: {
          "Content-Type": "application/json",
          cache: "force-cache",
        },
      });
    } catch (error) {
      // The request URL carries the API key in its query string, and some
      // runtimes (Bun) attach that URL to fetch errors. Rethrow a clean error
      // so callers that log the raw error cannot leak the key.
      const reason =
        error instanceof Error ? `${error.name}: ${error.message}` : "unknown";
      const apiKey = process.env.GOOGLE_API_KEY;
      throw new Error(
        `PageSpeed request failed: ${
          apiKey ? reason.replaceAll(apiKey, "[REDACTED]") : reason
        }`,
      );
    }

    if (res.ok) break;

    const body = await res.text();

    // Surface PageSpeed's own reason (e.g. "Lighthouse returned error:
    // FAILED_DOCUMENT_REQUEST ...") so the caller's log line says why it failed.
    let message = "Failed to fetch data";
    try {
      message = JSON.parse(body)?.error?.message ?? message;
    } catch {
      // not JSON; keep the generic message
    }

    const minuteQuotaExceeded =
      res.status === 429 || message.includes("Queries per minute");
    if (attempt > 0 || !minuteQuotaExceeded) throw new Error(message);

    const retryAfterHeader = res.headers.get("Retry-After");
    const retryAfter =
      retryAfterHeader === null ? NaN : Number(retryAfterHeader);
    const delay =
      Number.isFinite(retryAfter) && retryAfter >= 0
        ? Math.min(retryAfter * 1_000, QUOTA_RETRY_DELAY_MS)
        : QUOTA_RETRY_DELAY_MS;
    await new Promise<void>((resolve) => setTimeout(resolve, delay));
  }

  const returnData = await res.json();

  // A fetched result is only preloaded after it is stored. Let write failures
  // reach the caller so the preload job does not log them as successes.
  await db
    .insert(pagesTable)
    .values({
      url,
      strategy,
      performanceScore:
        returnData?.lighthouseResult?.categories?.performance?.score ?? 0,
      accessibilityScore:
        returnData?.lighthouseResult?.categories?.accessibility?.score ?? 0,
      bestPracticesScore:
        returnData?.lighthouseResult?.categories?.["best-practices"]?.score ??
        0,
      seoScore: returnData?.lighthouseResult?.categories?.seo?.score ?? 0,
    })
    .onConflictDoNothing();

  return {
    lighthouseResult: {
      categories: {
        performance: {
          score:
            returnData?.lighthouseResult?.categories?.performance?.score ?? 0,
        },
        accessibility: {
          score:
            returnData?.lighthouseResult?.categories?.accessibility?.score ?? 0,
        },
        "best-practices": {
          score:
            returnData?.lighthouseResult?.categories?.["best-practices"]
              ?.score ?? 0,
        },
        seo: {
          score: returnData?.lighthouseResult?.categories?.seo?.score ?? 0,
        },
      },
      fullPageScreenshot: {
        screenshot:
          returnData?.lighthouseResult?.fullPageScreenshot?.screenshot,
      },
    },
    updatedAt: new Date().toISOString(),
  };
}
