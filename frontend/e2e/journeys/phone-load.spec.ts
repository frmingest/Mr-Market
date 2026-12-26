import { FAKE_API } from "../../playwright.auth";
import { expect, modelsState, test } from "../support/fixtures";

/**
 * S312-AC2: what a phone fetches before the yard is whole, with an empty cache. The bytes are the ones on the wire, headers
 * included, as the browser's own network log counts them.
 */
const LIMIT = 1_250_000;

test("S312-AC2, S314-AC6: a cold phone load fetches 1.25 MB or less @phone", async ({ page, isMobile }, info) => {
  test.skip(FAKE_API, "no gated server, so nothing is compressed");
  test.skip(!isMobile, "phone project only");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.clearBrowserCache");
  let bytes = 0;
  let files = 0;
  cdp.on("Network.loadingFinished", (e) => {
    bytes += e.encodedDataLength;
    files += 1;
  });
  await page.goto("/");
  await expect.poll(() => modelsState(page), { message: "every model is in", timeout: 60_000 }).toBe("drawn");
  info.annotations.push({ type: "first-load", description: `practice-yard phone: ${bytes} of ${LIMIT} bytes, ${files} requests` });
  expect(files, "the page, its scripts, the world answer and five models").toBeGreaterThan(8);
  expect(bytes).toBeLessThanOrEqual(LIMIT);
});
