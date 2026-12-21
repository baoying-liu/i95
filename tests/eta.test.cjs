const test = require("node:test");
const assert = require("node:assert/strict");
const { read } = require("../eta.js");
const plan = {
  tripId: "test",
  revision: 4,
  timezone: "America/New_York",
  startDate: "2026-12-24",
  stops: [
    { id: "a", d: 25, t: "10:00" },
    { id: "b", d: 25, t: "15:00" },
    { id: "c", d: 27, t: "20:00" },
  ],
};
const base = {
  version: 1,
  tripId: "test",
  revision: 4,
  active: true,
  updatedAt: "2026-12-25T09:00:00-05:00",
  expiresAt: "2026-12-25T14:05:00Z",
  arrivals: [
    { stopId: "a", eta: "2026-12-25T15:15:00Z" },
    { stopId: "b", eta: "2026-12-25T14:50:30-05:00" },
  ],
};
const now = Date.parse(base.updatedAt) + 15000;
const check = (patch) => read({ ...base, ...patch }, plan, now);
test("independent snapshot in Eastern time, partial coverage, original times unchanged", () => {
  const { byId } = check({});
  assert.equal(byId.get("a").minutes, 15);
  assert.equal(byId.get("a").short, "10:15");
  assert.equal(byId.get("b").minutes, -10);
  assert.equal(byId.get("b").tone, "early");
  assert.ok(!byId.has("c"));
  assert.equal(plan.stops[0].t, "10:00");
});
test("midnight and on-time reports", () => {
  const { byId } = check({
    arrivals: [
      { stopId: "a", eta: "2026-12-25T15:00:00.123Z" },
      { stopId: "c", eta: "2026-12-28T05:12:00Z" },
    ],
  });
  assert.equal(byId.get("a").text, "准时");
  assert.equal(byId.get("c").minutes, 252);
  assert.equal(byId.get("c").short, "12/28 00:12");
});
test("expiry, shutdown, wrong revision, invalid source and wrong trip all clear estimates", () => {
  assert.equal(read(base, plan, Date.parse(base.expiresAt)).status, "expired");
  assert.equal(read(null, plan, now).status, "offline");
  assert.equal(read({ active: false }, plan, now).status, "off");
  for (const patch of [
    { tripId: "wrong" },
    { revision: 3 },
    { version: 2 },
    { updatedAt: "2026-12-25T14:03:00Z" },
    { expiresAt: "2026-12-25T14:26:00Z" },
    { expiresAt: "not a date" },
    { arrivals: [] },
    { arrivals: null },
  ])
    assert.equal(check(patch).byId.size, 0);
});
test("reject ambiguous, malformed and duplicate entries", () => {
  for (const entry of [
    null,
    base.arrivals[0],
    { stopId: "other", eta: base.arrivals[1].eta },
    ...[
      "2026-12-25T15:05:00",
      "2026-12-35T15:05:00Z",
      "2026-12-05T09:00:00Z",
      "",
    ].map((eta) => ({ stopId: "b", eta })),
  ])
    assert.equal(
      check({ arrivals: [base.arrivals[0], entry] }).status,
      "invalid",
    );
});

test("15 minutes delayed and 25 minutes expired for both feeds", () => {
  const { freshness } = require("../eta.js");
  const start = Date.parse(base.updatedAt);
  const v = { ...base, expiresAt: new Date(start + 25 * 60000).toISOString() };
  for (const parse of [freshness, read]) {
    assert.equal(parse(v, plan, start + 900000).delayed, false);
    assert.equal(parse(v, plan, start + 900001).delayed, true);
    assert.equal(parse(v, plan, start + 1500000).status, "expired");
    assert.equal(
      parse(
        { ...v, expiresAt: new Date(start + 1500001).toISOString() },
        plan,
        start,
      ).status,
      "invalid",
    );
  }
});

test("Newark return after New Year uses the stop's complete local date", () => {
  const projection = { ...plan, stops: [{id:"path", d:1, date:"2027-01-01", t:"00:45"}] };
  const result = read({...base, transport:"train", arrivals:[{stopId:"path",eta:"2027-01-01T05:55:00Z"}]},projection,now);
  assert.equal(result.byId.get("path").minutes,10);
});
