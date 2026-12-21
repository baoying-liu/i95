// ETA v1 is a complete public snapshot. It contains no device identifiers or coordinates.
const RoamlineETA = (() => {
  const duration = (v, fallback) =>
    (Number.isFinite(v) && v > 0 ? v : fallback) * 60000;
  function freshness(raw, plan, now = Date.now(), cfg = {}) {
    if (raw?.active === false) return { status: "off" };
    if (!raw) return { status: "offline" };
    if (
      raw.version !== 1 ||
      raw.active !== true ||
      raw.tripId !== plan.tripId ||
      raw.revision !== plan.revision
    )
      return { status: "mismatch" };
    const updated = instant(raw.updatedAt),
      expires = instant(raw.expiresAt),
      maxAge = duration(cfg.ttlMinutes, 25);
    if (!(
      updated <= now + 30000 &&
      updated < expires &&
      expires - updated <= maxAge
    ))
      return { status: "invalid" };
    if (expires <= now) return { status: "expired" };
    return {
      status: "active",
      updated,
      expires,
      delayed: now - updated > duration(cfg.delayMinutes, 15),
    };
  }
  const timePattern =
    /^(\d{4})-(\d\d)-(\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
  function instant(value) {
    const m = typeof value === "string" && value.match(timePattern);
    if (
      !m ||
      +m[2] < 1 ||
      +m[2] > 12 ||
      +m[3] < 1 ||
      +m[3] > new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate()
    )
      return NaN;
    return Date.parse(value);
  }
  function deltaText(n) {
    if (!n) return "准时";
    const minutes = Math.abs(n);
    return (
      (n > 0 ? "晚" : "早") +
      (minutes >= 60 ? Math.floor(minutes / 60) + "小时" : "") +
      (minutes % 60 ? (minutes % 60) + "分" : "")
    );
  }
  function read(raw, plan, now = Date.now(), cfg = {}) {
    const empty = (status) => ({ status, byId: new Map() });
    const live = freshness(raw, plan, now, cfg);
    if (live.status !== "active") return empty(live.status);
    const { updated, expires, delayed } = live;
    if (!Array.isArray(raw.arrivals) || raw.arrivals.length > plan.stops.length)
      return empty("invalid");
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: plan.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const stops = new Map(plan.stops.map((s) => [s.id, s]));
    const byId = new Map();
    for (const row of raw.arrivals) {
      const s = stops.get(row?.stopId),
        ts = instant(row?.eta);
      if (!s || byId.has(s.id) || !Number.isFinite(ts)) return empty("invalid");
      const p = Object.fromEntries(
        clock.formatToParts(ts).map((i) => [i.type, i.value]),
      );
      const time = p.hour + ":" + p.minute;
      const day = p.year + "-" + p.month + "-" + p.day;
      const planned = plan.startDate.slice(0, 8) + String(s.d).padStart(2, "0");
      // Compare local calendar minutes. This itinerary only covers December in the US East.
      const minutes =
        (Date.parse(day + "T" + time + ":00Z") -
          Date.parse(planned + "T" + s.t + ":00Z")) /
        60000;
      if (!Number.isFinite(minutes) || Math.abs(minutes) > 48 * 60)
        return empty("invalid");
      const date = Number(p.month) + "/" + Number(p.day);
      byId.set(s.id, {
        time,
        date,
        minutes,
        changedDay: day !== planned,
        short: (day !== planned ? date + " " : "") + time,
        text: deltaText(minutes),
        tone: minutes > 0 ? "late" : minutes < 0 ? "early" : "ontime",
      });
    }
    return {
      status: byId.size ? "active" : "empty",
      updated,
      expires,
      delayed,
      byId,
    };
  }
  return { read, freshness, instant };
})();
if (typeof module !== "undefined") module.exports = RoamlineETA;
