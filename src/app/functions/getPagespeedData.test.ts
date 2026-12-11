import { afterEach, beforeEach, expect, mock, test } from "bun:test";

const insert = mock(() => ({
  values: () => ({ onConflictDoNothing: async () => undefined }),
}));

mock.module("@/db", () => ({ db: { insert } }));

const { getPageSpeedData } = await import("./getPagespeedData");
const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.__pageSpeedNextRequestAt = undefined;
  insert.mockClear();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.__pageSpeedNextRequestAt = undefined;
});

test("retries a per-minute quota response and stores the successful result", async () => {
  const request = mock()
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            message:
              "Quota exceeded for quota metric 'Queries' and limit 'Queries per minute'",
          },
        }),
        { status: 429, headers: { "Retry-After": "0" } },
      ),
    )
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ lighthouseResult: { categories: {} } }), {
        status: 200,
      }),
    );
  globalThis.fetch = request;

  await getPageSpeedData("https://example.com", "desktop");

  expect(request).toHaveBeenCalledTimes(2);
  expect(insert).toHaveBeenCalledTimes(1);
});

test("does not retry an unrelated API failure", async () => {
  const request = mock().mockResolvedValue(
    new Response(JSON.stringify({ error: { message: "Bad URL" } }), {
      status: 400,
    }),
  );
  globalThis.fetch = request;

  await expect(
    getPageSpeedData("https://example.com", "desktop"),
  ).rejects.toThrow("Bad URL");
  expect(request).toHaveBeenCalledTimes(1);
  expect(insert).not.toHaveBeenCalled();
});
