import { lookup } from "node:dns";
import { appendFileSync } from "node:fs";
import { get } from "node:https";
import { BlockList, isIP } from "node:net";
import { pathToFileURL } from "node:url";
import { parseDirectory } from "./parse.mjs";

const blocked = new BlockList();
for (const cidr of [
  "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16",
  "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16",
  "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/3",
]) {
  const [address, prefix] = cidr.split("/");
  blocked.addSubnet(address, Number(prefix));
}
blocked.addAddress("168.63.129.16"); // Azure platform endpoint on hosted runners

export function publicIPv4(address) {
  return isIP(address) === 4 && !blocked.check(address);
}

// Validate the address used by the socket itself, including after redirects.
function publicLookup(host, options, done) {
  lookup(host, { family: 4 }, (error, address) => {
    if (error) return done(error);
    if (!publicIPv4(address)) return done(new Error("Non-public address"));
    done(null, address, 4);
  });
}

function request(url) {
  return new Promise((resolve, reject) => {
    const options = {
      family: 4,
      lookup: publicLookup,
      agent: false,
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": "CuratedDesign-LinkChecker/1.0 (+https://design.ghuf.app/)" },
    };
    get(url, options, (response) => {
      resolve({ status: response.statusCode, location: response.headers.location });
      response.destroy();
    }).on("error", reject);
  });
}

export async function checkLink(raw, send = request) {
  try {
    let url = new URL(raw);
    for (let hop = 0; hop <= 5; hop++) {
      if (url.protocol !== "https:" || url.port || url.username || url.password ||
          isIP(url.hostname) || url.hostname.startsWith("[") || !url.hostname.includes(".")) {
        return "Skipped unsafe destination";
      }
      const { status, location } = await send(url);
      if (status >= 200 && status < 300) return "OK";
      if ([301, 302, 303, 307, 308].includes(status) && location) {
        url = new URL(location, url);
        continue;
      }
      if (status === 404 || status === 410) {
        const retry = await send(url);
        if (retry.status === status) return `Broken HTTP ${status}`;
      }
      return `Review HTTP ${status}`;
    }
    return "Redirect limit";
  } catch (error) {
    return error.code || error.name;
  }
}

async function main() {
  const files = Object.values(parseDirectory("resources"));
  const links = files.flatMap((file) => file.groups.flatMap((group) => group.items.map((item) => item.url)));
  const queue = links.values();
  const broken = [];
  const review = [];
  async function worker() {
    for (const link of queue) {
      const result = await checkLink(link);
      if (result === "OK") continue;
      const list = result.startsWith("Broken ") ? broken : review;
      list.push(`    ${result}   ${link}`);
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  const summary = [
    `## Checked ${links.length} catalog links`, "",
    `### Repeated 404 or 410 (${broken.length})`, "", ...broken.sort(), "",
    `### Needs review, including bot blocks and timeouts (${review.length})`, "", ...review.sort(), "",
  ].join("\n");
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (broken.length || !links.length || review.length === links.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
