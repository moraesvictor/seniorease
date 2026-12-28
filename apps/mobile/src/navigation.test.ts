import { destinationOf } from "./navigation";

const SITE = "https://seniorease-web.onrender.com";

it.each([
  [`${SITE}/today`, "inside"],
  [SITE.toUpperCase(), "inside"],
  [`${SITE}:443/pair`, "inside"],
  ["https://example.com", "outside"],
  ["tel:192", "outside"],
  ["mailto:a@b.c", "outside"],
  [`${SITE}@evil.com/`, "blocked"],
  [`https://user:pass@evil.com/`, "blocked"],
  ["http://seniorease-web.onrender.com", "blocked"],
  ["https://accounts.google.com/gsi/button", "blocked"],
  ["intent://scan#Intent;end", "blocked"],
  ["file:///sdcard/x.html", "blocked"],
  ["javascript:alert(1)", "blocked"],
])("sends %s %s", (url, destination) => {
  expect(destinationOf(url, SITE)).toBe(destination);
});
