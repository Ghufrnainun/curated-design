import { test } from "node:test";
import assert from "node:assert/strict";
import { checkLink, publicIPv4 } from "../scripts/check-links.mjs";

const site = "https://example.org/";

test("only public IPv4 addresses may reach the socket", () => {
  for (const address of ["127.0.0.1", "169.254.169.254", "10.1.2.3", "172.16.1.2", "192.168.0.1", "168.63.129.16", "::1"]) {
    assert.equal(publicIPv4(address), false);
  }
  assert.equal(publicIPv4("1.1.1.1"), true);
});

test("redirects cannot change protocol, add credentials, use IP literals or custom ports", async () => {
  for (const location of ["http://example.org", "https://foo@example.org", "//[::1]", "//2130706433", "//example.org:444"]) {
    let calls = 0;
    const result = await checkLink(site, () => {
      calls++;
      return { status: 302, location };
    });
    assert.equal(result, "Skipped unsafe destination");
    assert.equal(calls, 1);
  }
});

test("follows relative redirects and stops loops", async () => {
  const redirect = { status: 301, location: "/new" };
  assert.equal(await checkLink(site, (url) => url.pathname === "/new" ? { status: 200 } : redirect), "OK");
  assert.equal(await checkLink(site, () => redirect), "Redirect limit");
});

test("only repeated missing responses count as broken", async () => {
  for (const status of [404, 410]) {
    assert.equal(await checkLink(site, () => ({ status })), `Broken HTTP ${status}`);
  }
  for (const status of [403, 429, 503]) {
    assert.equal(await checkLink(site, () => ({ status })), `Review HTTP ${status}`);
  }
  const sequence = [404, 200];
  assert.equal(await checkLink(site, () => ({ status: sequence.shift() })), "Review HTTP 404");
});
