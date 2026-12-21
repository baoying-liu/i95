"use strict";
const $ = (s) => document.getElementById(s),
  mobile = () => innerWidth <= 760;
const paths = {
  share: "M12 16V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2",
  loc: "M12 1v4m0 14v4M1 12h4m14 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  pin: "M12 22S4 15 4 10a8 8 0 1 1 16 0c0 5-8 12-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  fit: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 12h8m-4-4v8",
  expand: "M14 3h7v7m0-7-8 8M3 14v7h7m-7 0 8-8",
  close: "M5 5l14 14M19 5 5 19",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  bolt: "M14 2 4 14h7l-1 8 10-13h-7z",
  food: "M5 3v6q3 4 6 0V3M8 3v18M19 21V3q-5 2-4 11h4",
  bag: "M3 7h18l-1 14H4zM8 9V6a4 4 0 1 1 8 0v3",
  moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-i]")
  .forEach((b) => (b.innerHTML = icon(b.dataset.i)));
const esc = (x) =>
  String(x).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
let toastTimer;
function toast(t) {
  $("toast").textContent = t;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3600);
}
function modal(h) {
  $("body").innerHTML = h;
  $("detail").showModal();
  $("detail").scrollTop = 0;
}
$("detail").onclick = (e) => {
  if (e.target === $("detail")) $("detail").close();
};
const map = L.map("map", {
  attributionControl: false,
  zoomControl: false,
  zoomSnap: 0.1,
  zoomDelta: 1,
  minZoom: 1,
  maxZoom: 16,
  preferCanvas: true,
  worldCopyJump: true,
}).setView([32, -79], 5);
const attr = L.control
  .attribution({ prefix: false })
  .addAttribution(
    '<a href="https://www.naturalearthdata.com/">Natural Earth</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://project-osrm.org">OSRM</a>',
  )
  .addTo(map);
const layers = ["base", "place", "route", "pins", "visitors", "driver"].map(
  (k, i) => {
    let a = map.createPane(k);
    a.style.zIndex = 210 + 50 * i;
    if (i < 3) a.style.pointerEvents = "none";
    return L.layerGroup().addTo(map);
  },
);
const [base, places, lines, pins, visitor, driver] = layers;
const streets = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 16,
  minZoom: 8,
  opacity: 1,
  updateWhenIdle: true,
  keepBuffer: 1,
  pane: "place",
});
let plan,
  stops = [],
  days = [],
  selectedDay = 0,
  selected = "",
  showEV = false,
  query = "",
  manual = false,
  me = null,
  progress = null,
  config = {},
  credits = {},
  offline = false;
const allJSON = async (url) => {
  let r = await fetch(url, {
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.timeout ? AbortSignal.timeout(13000) : undefined,
  });
  if (!r.ok) throw Error(r.status);
  return r.json();
};
const cityNames = [
  [28.54, -81.38, "Orlando"],
  [27.95, -82.46, "Tampa"],
  [25.76, -80.19, "Miami"],
  [33.75, -84.39, "Atlanta"],
  [32.84, -83.63, "Macon"],
  [35.23, -80.84, "Charlotte"],
  [35.78, -78.64, "Raleigh"],
  [36.85, -76.29, "Norfolk"],
  [34, -81.04, "Columbia"],
  [30.33, -81.66, "Jacksonville"],
  [34.23, -77.94, "Wilmington"],
  [32.78, -79.93, "Charleston"],
  [39.29, -76.61, "Baltimore"],
  [39.95, -75.17, "Philadelphia"],
  [40.71, -74, "New York"],
  [30.44, -84.28, "Tallahassee"],
  [29.65, -82.33, "Gainesville"],
  [26.71, -80.05, "West Palm Beach"],
  [32.2, -75, "Atlantic Ocean"],
  [30, -78.3, "大 西 洋"],
];
function layerLabel(at, text, cls, group, pane, size = [0, 0]) {
  return L.marker(at, {
    icon: L.divIcon({ className: cls, html: text, iconSize: size }),
    interactive: false,
    keyboard: false,
    pane,
  }).addTo(group);
}
function land(g) {
  const renderer = L.canvas({ pane: "base", padding: 0.4 });
  const paint = (obj, style) =>
    L.geoJSON(obj, { style, renderer, interactive: false, pane: "base" }).addTo(
      base,
    );
  paint(g.area, {
    color: "#acbfb0",
    fillColor: "#f5f4e8",
    fillOpacity: 1,
    weight: 1.2,
  });
  paint(g.water, {
    color: "#afdae7",
    fillColor: "#c1e2ed",
    fillOpacity: 1,
    weight: 1,
  });
  paint(g.ways, { color: "#d5c4ab", weight: 1, opacity: 0.55 });
}
fetch("lib/land.json")
  .then((r) => r.json())
  .then(land)
  .catch(() => toast("底图加载失败，请刷新。路线仍可查看。"));
let streetError = false;
streets.on("tileerror", () => {
  if (!streetError) toast("街道底图暂不可用，可缩小查看全程");
  streetError = true;
});
function drawNames() {
  places.clearLayers();
  if (map.getZoom() >= 8 && !viewer) {
    if (!map.hasLayer(streets)) streets.addTo(map);
    return;
  }
  if (map.hasLayer(streets)) map.removeLayer(streets);
  cityNames.forEach(([x, y, t], i) => {
    if (i === 19 || (i === 0 && map.getZoom() < 5.4)) return;
    if (map.getZoom() < 4.8 && ![0, 3, 5, 15, 19].includes(i)) return;
    if (map.getZoom() < 6 && [2, 6, 7, 8, 9, 11, 16, 17].includes(i)) return;
    layerLabel(
      [x, y],
      t,
      i > 17 ? "ocean" : "city",
      places,
      "place",
      [106, 16],
    );
  });
}
const travel = new Map([
  ["drive",["自驾","#1769cb",null]], ["walk",["步行","#078456","2 7"]],
  ["train",["火车","#7544b5","13 4 2 4"]], ["subway",["地铁","#c63879","9 4"]],
  ["bus",["公交","#bb5709","4 6"]], ["taxi",["打车","#a67409","15 3"]],
  ["ferry",["轮渡","#097c91","3 4 10 4"]], ["bicycle",["骑行","#008475","5 4"]],
  ["flight",["飞机","#4b50c7","12 6"]], ["other",["其他","#606c78","6 5"]]
]);
const dt = (d) => typeof d === "string" ? new Date(d+"T12:00:00Z") :
  new Date(
    plan.startDate.slice(0, 8) + String(d).padStart(2, "0") + "T12:00:00Z",
  );
const md = (d) => dt(d).getUTCMonth() + 1 + "/" + dt(d).getUTCDate(),
  week = (d) => "周" + "日一二三四五六"[dt(d).getUTCDay()];
const label = (s) => s.city + (s.state === "DC" ? " DC" : "");
const markers = () =>
  stops.filter(
    (s) =>
      (!selectedDay || s.d === selectedDay) &&
      (!s.ev || showEV || query) &&
      (!query ||
        [s.city, s.cn, s.state, s.say, ...s.details.map((x) => x[1])]
          .join(" ")
          .toLowerCase()
          .includes(query)),
  );
function fit(user = false) {
  if (!plan) return;
  const pts = selectedDay
    ? plan.route[days.indexOf(selectedDay)]
    : plan.route.flat();
  const bounds = L.latLngBounds(pts);
  if (user && me) bounds.extend(me.ll);
  const h = map.getSize().y;
  map.fitBounds(bounds, {
    paddingTopLeft: [mobile() ? 40 : 125, mobile() ? 53 : 77],
    paddingBottomRight: [
      mobile() ? 40 : 125,
      user ? Math.min(132, h * 0.29) : mobile() ? 38 : 59,
    ],
    animate: false,
    maxZoom: 11,
  });
}
function paintRoute() {
  lines.clearLayers();
  if (!plan) return;
  plan.route.forEach((line, i) => {
    const on = !selectedDay || days[i] === selectedDay;
    const dayStops = stops.filter(s => s.d === days[i]);
    const k = passed();
    const geo = progress?.projection;
    if (on && (k >= 0 || geo)) {
      const last = stops[k],
        day = days[i];
      let upto = (geo?.day ?? last?.d) > day ? line.length - 1 : 0;
      if (geo && day === geo.day) {
        upto = geo.segment;
        line = [
          ...line.slice(0, upto),
          [geo.pt.lat, geo.pt.lng],
          ...line.slice(upto),
        ];
      } else if (!geo && last.d === day) {
        let dist = Infinity;
        line.forEach((q, j) => {
          const offset = L.latLng(q).distanceTo(last);
          if (offset < dist) {
            dist = offset;
            upto = j;
          }
        });
      }
      if (upto > 0)
        L.polyline(line.slice(0, upto + 1), {
          pane: "route",
          color: "#187767",
          weight: 5,
          interactive: false,
        }).addTo(lines);
      line = line.slice(upto);
      if (line.length < 2) return;
    }
    if (dayStops.some(s => travel.has(s.transport))) {
      const offset = plan.route[i].length - dayStops.length;
      const start = plan.route[i].length - line.length;
      for(let j=1;j<line.length;j++){
        const opt = travel.get(dayStops[j+start-offset]?.transport) ?? travel.get("drive");
        const points = [line[j-1],line[j]];
        L.polyline(points,{pane:"route",interactive:false,color:"#fff",weight:7,opacity:on?0.94:0.36}).addTo(lines);
        L.polyline(points,{pane:"route",interactive:false,color:on?opt[1]:"#83988e",weight:4.5,
          dashArray:opt[2],opacity:on?0.98:0.45,lineCap:"round"}).addTo(lines);
      }
      return;
    }
    for (const [color, weight] of [
      ["#fff", 8],
      [on ? "#eb5933" : "#83988e", 4.5],
    ])
      L.polyline(line, {
        pane: "route",
        interactive: false,
        color,
        weight,
        opacity: on ? 0.98 : 0.45,
        lineCap: "round",
      }).addTo(lines);
  });
}
function paintPins() {
  pins.clearLayers();
  const size = map.getSize(),
    z = map.getZoom(),
    h = size.y;
  const reserved = [
    [6, 3, mobile() ? 211 : 270, mobile() ? 50 : 72],
    [size.x - 66, h - 220, size.x, h],
  ];
  if (me) {
    const a = map.latLngToContainerPoint(me.ll);
    reserved.push([a.x - 10, a.y - 16, a.x + 93, a.y + 16]);
  }
  const all = markers();
  const priority = (s) =>
    s.id === selected
      ? 0
      : s === stops[0] || s === stops.at(-1)
        ? 1
        : s.ev
          ? 5
          : s.photo
            ? 2
            : 3;
  for (const s of all.sort((a, b) => priority(a) - priority(b))) {
    let pt = map.latLngToContainerPoint(s),
      x = pt.x,
      y = pt.y;
    if (x < -15 || x > size.x + 15 || y < -15 || y > h + 15) continue;
    let terminal = priority(s) === 1 || s === stops[0] || s === stops.at(-1),
      side = "",
      name = label(s),
      time = (s.ev ? "≈" : "") + (currentEstimate(s)?.short ?? s.t);
    if (s.state === "DC" && mobile()) name = "DC";
    if (!s.ev || z >= 6 || s.id === selected || selectedDay || query) {
      const width =
        name.length * (mobile() ? 6.2 : 7.4) +
        (!mobile() || z > 5.7 ? 55 + Math.max(0, time.length - 5) * 6 : 12);
      const left = [
        "port-orange",
        "savannah",
        "rocky-mount",
        "fredericksburg",
        "rincon",
      ].includes(s.id);
      for (const dir of left ? [-1, 1] : [1, -1]) {
        let a = x + (dir === 1 ? 11 : -11 - width),
          b = a + width;
        if (
          a < 1 ||
          b > size.x - 1 ||
          reserved.some(
            ([l, t, r, u]) => a < r && b > l && y - 12 < u && y + 12 > t,
          )
        )
          continue;
        reserved.push([a, y - 13, b, y + 13]);
        side =
          '<span class="place ' +
          (dir < 0 ? "left " : "") +
          (terminal ? "dark" : "") +
          '">' +
          esc(name) +
          (!mobile() || z > 5.7 ? "<em>" + esc(time) + "</em>" : "") +
          "</span>";
        break;
      }
    }
    const html =
      '<span class="pin ' +
      (s.ev ? "ev " : "") +
      (terminal ? "terminal " : "") +
      (selected === s.id ? "selected" : "") +
      '"></span>' +
      side;
    const m = L.marker(s, {
      pane: "pins",
      icon: L.divIcon({ className: "dot", html, iconSize: [0, 0] }),
      title: name + " " + time,
      zIndexOffset: 1000 - 100 * priority(s),
      keyboard: !!side,
      riseOnHover: true,
    }).addTo(pins);
    m.on("click", () => (manual ? showMe(s, "手动选点") : choose(s, true)));
  }
}
function refreshMap() {
  drawNames();
  paintPins();
}
map.on("moveend", refreshMap);
$("fit").onclick = () => {
  selected = "";
  fit();
  paintPins();
};
$("zoomIn").onclick = () => map.zoomIn();
$("zoomOut").onclick = () => map.zoomOut();
$("expand").onclick = () => {
  document.body.classList.toggle("big");
  map.invalidateSize();
  fit(!!me);
};
new ResizeObserver(() => {
  map.invalidateSize();
  if (!selected && !plan) fit(!!me);
  refreshMap();
}).observe($("geo"));
function dates() {
  $("dates").replaceChildren();
  [0, ...days].forEach((d) => {
    let btn = document.createElement("button");
    btn.textContent = d ? md(d) : "全程";
    btn.className = selectedDay === d ? "sel" : "";
    btn.setAttribute("aria-pressed", d === selectedDay);
    btn.onclick = () => switchDay(d);
    $("dates").append(btn);
  });
}
let etaState = RoamlineETA.read({ active: false }),
  lastEta = 0,
  highWater = -Infinity;
function currentEstimate(s) {
  return !records.has(s.id) && etaState.expires > Date.now()
    ? etaState.byId.get(s.id)
    : undefined;
}
function arrivalTime(s) {
  const a = currentEstimate(s);
  if (!a) return esc(s.t);
  return (
    (a.changedDay ? '<span class="newDate">' + a.date + "</span>" : "") +
    a.time +
    (a.minutes
      ? '<span class="original" aria-label="原计划 ' +
        esc(s.t) +
        '">' +
        esc(s.t) +
        "</span>"
      : "")
  );
}
function tag(s) {
  if (fact(s)) return '<span class="etaTag ontime">' + esc(fact(s)) + "</span>";
  const a = currentEstimate(s);
  return a
    ? '<span class="etaTag ' + a.tone + '">预计 · ' + a.text + "</span>"
    : "";
}
function arrivalDate(s) {
  const a = currentEstimate(s);
  return a ? a.date + " " + a.time : md(s.d) + " " + s.t;
}
function etaDetail(s) {
  if (fact(s)) return '<div class="etaBox">' + esc(fact(s)) + "</div>";
  const a = currentEstimate(s);
  if (!a)
    return etaState.status === "active"
      ? "<p>本站暂未收到更新，显示原计划。</p>"
      : "";
  return (
    '<div class="etaBox ' +
    a.tone +
    '"><strong>最新预计 ' +
    arrivalDate(s) +
    " · " +
    a.text +
    "</strong><small>" +
    esc(zoneName()) +
    " · " +
    esc(eastern(etaState.updated)) +
    " 更新</small></div>"
  );
}
function etaSummary() {
  const reason = {
    off: "暂未开启实时预计时间",
    offline: "暂时无法获取预计时间",
    expired: "上次预计时间已过期",
    empty: "暂无新的预计时间",
    mismatch: "预计时间与当前行程版本不匹配",
    invalid: "预计时间数据无效",
    old: "收到较早的预计时间",
  };
  const active = etaState.status === "active";
  return (
    '<div class="etaBox"><strong>预计到达时间</strong>' +
    (active
      ? etaState.byId.size +
        " 站已更新 · " +
        esc(eastern(etaState.updated)) +
        "<small>早晚差按原计划计算。未标注的站点仍显示计划时间。日期筛选按原计划分组。</small>"
      : reason[etaState.status] + "，当前显示原计划。") +
    "</div>"
  );
}
function closestText(s) {
  return (
    label(s) +
    " · " +
    (currentEstimate(s) ? "最新预计 " : "计划 ") +
    arrivalDate(s)
  );
}
function arrivalHeader() {
  const active = etaState.status === "active";
  $("liveText").textContent = active
    ? "到站更新"
    : progress
      ? "进度已更新"
      : "行程动态";
  $("live").classList.toggle("on", !!progress || active);
  $("timeMode").textContent = zoneName() + (active ? " · 实时预计" : " · 计划");
  $("timeMode").classList.toggle("active", active);
  if ($("showLive") && $("detail").open) liveBody();
}
function setEstimates(next) {
  if (next.updated < highWater) {
    if (etaState.expires > Date.now()) return;
    next = { status: "old", byId: new Map() };
  }
  if (next.updated) highWater = next.updated;
  const redraw = true;
  etaState = next;
  arrivalHeader();
  if (!redraw) return;
  // Patch the visible times in place so an update never resets a visitor's scroll or focus.
  for (const s of stops) {
    const row = $("to-" + s.id);
    if (row) {
      row.querySelector("time").innerHTML = arrivalTime(s);
      row.querySelector(".etaCell").innerHTML = tag(s);
    }
    if ($("closest")?.dataset.stop === s.id)
      $("closest").textContent = closestText(s);
    if ($("etaDetail")?.dataset.stop === s.id) {
      $("etaDetail").innerHTML = etaDetail(s);
      $("copyMsg").textContent = "复制同行私信";
    }
  }
  paintPins();
}

function events() {
  let list = $("list");
  list.replaceChildren();
  const all = markers();
  if (!all.length)
    list.innerHTML =
      '<p class="info">暂时没有这座城市的停靠记录。点「地图选点」看看附近哪一站方便。</p>';
  for (const d of days) {
    let a = all.filter((s) => s.d === d);
    if (!a.length) continue;
    let dtHead = document.createElement("div");
    dtHead.className = "day";
    dtHead.innerHTML =
      md(d) +
      "　" +
      week(d) +
      " <span>" +
      esc(a[0].state) +
      (a[0].state !== a.at(-1).state ? " → " + esc(a.at(-1).state) : "") +
      "</span>";
    list.append(dtHead);
    a.forEach((s, i) => {
      let b = document.createElement("button");
      b.id = "to-" + s.id;
      b.className =
        "item" +
        (s.ev ? " ev" : "") +
        (i === a.length - 1 ? " end" : "") +
        (s.id === selected ? " sel" : "");
      b.innerHTML =
        "<time>" +
        arrivalTime(s) +
        '</time><span class="mark"></span><span class="main"><strong>' +
        esc(s.city) +
        "<em>" +
        esc(s.state) +
        "</em></strong><small>" +
        esc([...(s.modes ?? [s.transport]).map(m=>travel.get(m)?.[0]).filter(Boolean), s.say].join(" · ")) +
        '</small><span class="etaCell">' +
        tag(s) +
        "</span></span>" +
        (s.photo
          ? '<img loading="lazy" src="img/' + s.photo + '.jpg" alt="">'
          : '<span class="placeholder">' +
            icon(
              s.ev
                ? "bolt"
                : s.id === "rocky-mount"
                  ? "bag"
                  : s.id === "enfield"
                    ? "moon"
                    : "food",
            ) +
            "</span>") +
        '<span class="chev">›</span>';
      b.onclick = () => choose(s, true);
      list.append(b);
    });
  }
  $("count").textContent = stops.filter(
    (s) => s.ev && (!selectedDay || s.d === selectedDay),
  ).length;
  $("ev").setAttribute("aria-pressed", showEV);
}
function switchDay(d) {
  selectedDay = d;
  selected = "";
  dates();
  events();
  $("scroll").scrollTop = 0;
  paintRoute();
  fit();
  paintPins();
}
$("ev").onclick = () => {
  showEV = !showEV;
  events();
  paintPins();
};
function search(on) {
  $("dates").hidden = on;
  $("query").hidden = !on;
  $("word").value = query = "";
  switchDay(0);
  if (on) $("word").focus();
}
$("search").onclick = () => search($("query").hidden);
$("done").onclick = () => search(false);
$("word").oninput = () => {
  query = $("word").value.trim().toLowerCase();
  events();
  paintPins();
  $("scroll").scrollTop = 0;
};
function photo(k) {
  let c = credits[k];
  if (!c) return "";
  return (
    '<figure><img alt="目的地参考照片" loading="lazy" src="img/' +
    k +
    '.jpg"><figcaption><a href="' +
    esc(c[1]) +
    '" target="_blank" rel="noopener noreferrer">' +
    esc(c[0]) +
    '</a> · Wikimedia Commons · <a href="' +
    esc(c[3]) +
    '" target="_blank" rel="noopener noreferrer">' +
    esc(c[2]) +
    "</a> · 缩放展示</figcaption></figure>"
  );
}
function choose(s, info) {
  if (!s) return;
  if (!markers().includes(s)) {
    if (s.ev) showEV = true;
    search(false);
  }
  selected = s.id;
  events();
  paintPins();
  let b = $("to-" + s.id);
  if (b)
    $("scroll").scrollTop +=
      b.getBoundingClientRect().top -
      $("scroll").getBoundingClientRect().top -
      45;
  if (!info) return;
  const t =
    md(s.d) +
    " " +
    week(s.d) +
    " · " +
    s.t +
    (s.end ? " – " + s.end : "") +
    " " +
    zoneName();
  modal(
    "<h2>" +
      esc(label(s)) +
      '</h2><div class="time">' +
      "原计划 " +
      esc(t) +
      '</div><div id="etaDetail" aria-live="polite" data-stop="' +
      s.id +
      '">' +
      etaDetail(s) +
      "</div><small>" +
      esc(s.cn) +
      " · " +
      esc(s.state) +
      (s.ev ? " · 预计补电" : " · 计划停靠") +
      "</small>" +
      (s.details.length ? '<div class="eventTitle">计划安排</div>' : "") +
      s.details
        .map(
          ([t, w, k]) =>
            '<div class="event"><b>' +
            esc(t) +
            "</b>" +
            esc(w) +
            "</div>" +
            photo(k),
        )
        .join("") +
      "<p>" +
      (s.ev
        ? "电量和路况会影响充电站选择及到站时间，可能会跳过这一站。"
        : "地点为路线参考，碰头前请先私信确认时间和公共集合地点。") +
      '</p><button id="focus">在地图上查看</button><button id="copyMsg">复制同行私信</button>',
  );
  $("focus").onclick = () => {
    $("detail").close();
    map.setView(s, 11, { animate: false });
    paintPins();
  };
  $("copyMsg").onclick = async () => {
    if (
      await copy(
        "你好！我想在 " +
          label(s) +
          " 附近搭一段，看到" +
          (currentEstimate(s) ? "最新预计 " : "计划 ") +
          arrivalDate(s) +
          " 到。方便聊聊在哪里碰头吗？",
      )
    )
      $("copyMsg").textContent = "已复制，到小红书粘贴即可";
  };
}
async function copy(t) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    window.prompt("请复制这段文字", t);
    return false;
  }
}
$("share").onclick = async () => {
  let url =
    location.origin +
    location.pathname +
    (tripKey === "i95-2026" ? "" : "?trip=" + encodeURIComponent(tripKey));
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  if (await copy(url)) toast("行程网址已复制，不含你的位置");
};
function result(t) {
  $("result").hidden = false;
  $("result").innerHTML =
    t + '<button class="remove" aria-label="清除位置">×</button>';
  $("result").querySelector(".remove").onclick = clearMe;
}
let request = 0;
function clearMe() {
  request++;
  me = null;
  visitor.clearLayers();
  manual = false;
  $("map").classList.remove("pick");
  $("pick").classList.remove("active");
  $("meLegend").hidden = $("result").hidden = true;
  paintPins();
}
function nearest(p) {
  let min = Infinity,
    pt = null,
    day,
    segment,
    cos = Math.cos((p.lat * Math.PI) / 180);
  plan.route.forEach((a, j) => {
    for (let i = 1; i < a.length; i++) {
      let [y, x] = a[i - 1],
        dy = a[i][0] - y,
        dx = (a[i][1] - x) * cos;
      let f = Math.min(
        1,
        Math.max(
          0,
          ((p.lat - y) * dy + (p.lng - x) * cos * dx) /
            (dx * dx + dy * dy || 1),
        ),
      );
      let q = L.latLng(y + dy * f, x + (a[i][1] - x) * f);
      const dist = p.distanceTo(q);
      if (dist < min) {
        min = dist;
        pt = q;
        day = days[j];
        segment = i;
      }
    }
  });
  return { pt, day, min, segment };
}
function showMe(point, txt, accuracy, preserve = false) {
  if (!plan) return;
  clearMe();
  let ll = L.latLng(point);
  me = { ll, txt, accuracy };
  const { pt, day, min } = nearest(ll);
  const near = stops.reduce((a, b) =>
    ll.distanceTo(a) < ll.distanceTo(b) ? a : b,
  );
  const dist = (m) =>
    m < 80 ? "不足 0.1 mi" : (m / 1609.344).toFixed(m < 16093 ? 1 : 0) + " mi";
  const note = min > 321869 ? "离这条路线较远。" : "";
  $("meLegend").hidden = false;
  layerLabel(
    ll,
    '<span class="pin me"></span><span class="place visitor">' +
      txt +
      "</span>",
    "dot",
    visitor,
    "visitors",
  );
  L.polyline([ll, pt], {
    pane: "visitors",
    color: "#1972d0",
    dashArray: "5 6",
    weight: 2,
    interactive: false,
  }).addTo(visitor);
  L.circleMarker(pt, {
    pane: "visitors",
    color: "white",
    fillColor: "#1972d0",
    fillOpacity: 1,
    radius: 5,
    weight: 2,
    interactive: false,
  }).addTo(visitor);
  if (!preserve && near.ev) showEV = true;
  if (!preserve) search(false);
  result(
    "<strong>" +
      txt +
      " · 距路线 " +
      (min < 80
        ? "不足 0.1 mi"
        : "约 " + dist(min) + " / " + (min / 1000).toFixed(1) + " km") +
      "</strong>" +
      note +
      "直线距离，非行车里程。" +
      (accuracy > 1000 ? "定位误差较大。" : "") +
      "<br>最近" +
      (near.ev ? "预计充电点" : "计划站") +
      ' <button class="link" id="closest">' +
      esc(closestText(near)) +
      "</button>",
  );
  $("closest").dataset.stop = near.id;
  $("closest").onclick = () => choose(near, true);
  if (!preserve)
    map.fitBounds(L.latLngBounds([ll, pt, near]), {
      paddingTopLeft: [49, 67],
      paddingBottomRight: [60, Math.min(150, map.getSize().y * 0.39)],
      maxZoom: 10,
      animate: false,
    });
  paintPins();
}
function pick() {
  let on = !manual;
  clearMe();
  manual = on;
  if (on) {
    $("map").classList.add("pick");
    $("pick").classList.add("active");
    result("在地图上点一下你的大致位置，查看离路线有多远。");
  }
}
$("pick").onclick = pick;
map.on("click", (e) => {
  if (manual) showMe(e.latlng, "所选位置");
});
$("locate").onclick = () => {
  if (!plan) return toast("行程加载中");
  clearMe();
  const id = request;
  function fail() {
    if (id !== request) return;
    result(
      '未能定位。用 Safari 或 Chrome 打开并允许定位，或 <button class="link" id="manualHelp">手动选点</button>。',
    );
    $("manualHelp").onclick = pick;
  }
  if (!navigator.geolocation) return fail();
  result("定位中… 距离仅在本机计算，放大时会加载附近街道底图。");
  try {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (id === request)
          showMe(
            [p.coords.latitude, p.coords.longitude],
            "我的位置",
            p.coords.accuracy,
          );
      },
      fail,
      { enableHighAccuracy: false, timeout: 11000, maximumAge: 60000 },
    );
  } catch {
    fail();
  }
};

let liveStatus = "尚未开启共享",
  busy = false,
  lastOk = 0,
  lastLive = 0;
let records = new Map(),
  phase = "",
  nextDeparture = "",
  lastPosition = -Infinity;
const tripKey = new URLSearchParams(location.search).get("trip") || "i95-2026";
let viewer = new URLSearchParams(location.hash.slice(1)).get("view");
if (viewer) {
  history.replaceState(null, "", location.pathname + location.search);
  if (!/^[A-Za-z0-9_-]{40,96}$/.test(viewer)) viewer = null;
}
function fact(s) {
  const row = records.get(s.id);
  if (!row) return "";
  if (row.skipped) return "已跳过";
  return [
    row.arrived ? "实到 " + eastern(row.arrived) : "",
    row.departed ? "已离开 " + eastern(row.departed) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
function setHistory(h) {
  phase = h?.phase || "";
  nextDeparture = Number.isFinite(RoamlineETA.instant(h?.nextDeparture))
    ? h.nextDeparture
    : "";
  const known = new Set(stops.map((s) => s.id));
  records = new Map();
  for (const r of Array.isArray(h?.records) ? h.records : []) {
    if (
      known.has(r.stopId) &&
      (r.skipped === true || r.arrived || r.departed) &&
      [r.arrived, r.departed]
        .filter((x) => x != null)
        .every(
          (v) =>
            Number.isFinite(RoamlineETA.instant(v)) &&
            Date.parse(v) <= Date.now() + 30000,
        )
    )
      records.set(r.stopId, r);
  }
}
function passed() {
  return stops.reduce((k, s, i) => {
    const r = records.get(s.id);
    return r?.arrived || r?.departed || progress?.s?.id === s.id ? i : k;
  }, -1);
}
function drawStatus() {
  const k = passed(),
    upcoming = stops.find(
      (s, i) => i > k && !records.get(s.id)?.skipped && currentEstimate(s),
    );
  const info = [];
  if (phase === "overnight")
    info.push(
      "当日行程结束" +
        (nextDeparture ? " · 下次预计出发 " + eastern(nextDeparture) : ""),
    );
  else if (phase === "finished") info.push("本次行程已结束");
  else if (upcoming)
    info.push("下一站预计 " + label(upcoming) + " " + arrivalDate(upcoming));
  if (progress?.projection && phase !== "finished") {
    const { pt, day, segment } = progress.projection;
    const path = [
      pt,
      ...plan.route[days.indexOf(day)].slice(segment),
      ...plan.route.slice(days.indexOf(day) + 1).flat(),
    ];
    let remaining = 0;
    for (let i = 1; i < path.length; i++)
      remaining += L.latLng(path[i - 1]).distanceTo(path[i]);
    info.push(
      "距终点约 " + Math.round(remaining / 1609.344) + " mi（按公开路线）",
    );
  } else if (k >= 0 && phase !== "finished") {
    const line = plan.route.flat();
    let nearest = 0,
      dist = Infinity;
    line.forEach((q, i) => {
      const d = L.latLng(q).distanceTo(stops[k]);
      if (d < dist) {
        nearest = i;
        dist = d;
      }
    });
    let remaining = 0;
    for (let i = nearest + 1; i < line.length; i++)
      remaining += L.latLng(line[i - 1]).distanceTo(line[i]);
    info.push(
      "从 " +
        label(stops[k]) +
        " 至终点约 " +
        Math.round(remaining / 1609.344) +
        " mi（按公开路线）",
    );
  }
  if (progress) info.push(liveStatus + " · " + eastern(progress.at));
  const aged = [etaState.updated, progress?.at].some(
    (t) => Date.now() - t > (config.delayMinutes || 15) * 60000,
  );
  if (aged) info.push("数据可能延迟");
  if (
    etaState.status === "expired" ||
    liveStatus.includes("失效") ||
    config.expired
  )
    info.push("实时数据已失效");
  const box = $("tripStatus");
  box.hidden = !info.length;
  box.textContent = info.join("　");
  box.classList.toggle("aged", aged);
}
function setProgress(v) {
  const f = RoamlineETA.freshness(v, plan, Date.now(), config);
  if (f.updated < lastPosition && progress?.until > Date.now()) return;
  driver.clearLayers();
  progress = null;
  const s = stops.find((x) => x.id === v?.stopId);
  if (f.status === "active") {
    const geo = v.mode === "blur" || (v.mode === "precise" && viewer);
    const pt =
      geo &&
      Number.isFinite(v.lat) &&
      Number.isFinite(v.lng) &&
      Math.abs(v.lat) <= 85 &&
      Math.abs(v.lng) <= 180
        ? [v.lat, v.lng]
        : !v.mode || v.mode === "station"
          ? s
          : null;
    if (pt && phase !== "overnight" && phase !== "finished") {
      progress = { s: geo ? null : s, pt, at: f.updated, until: f.expires };
      if (geo) {
        const projected = nearest(L.latLng(pt));
        if (projected.min < 12000) progress.projection = projected;
      }
      lastPosition = f.updated;
      liveStatus = geo
        ? v.mode === "blur"
          ? "大致位置 · 约 5–10 公里"
          : "私密位置"
        : "最近经过 " + label(s);
      if (travel.has(v.transport)) liveStatus += " · " + travel.get(v.transport)[0];
      if (v.mode === "blur")
        L.circle(pt, {
          radius: 8000,
          pane: "driver",
          color: "#785ac0",
          weight: 1,
          interactive: false,
        }).addTo(driver);
      layerLabel(
        pt,
        '<span class="pin driver"></span><span class="place live">' +
          esc(liveStatus) +
          "</span>",
        "dot",
        driver,
        "driver",
      );
    } else liveStatus = "位置无效";
  } else
    liveStatus =
      f.status === "off"
        ? "尚未开启共享"
        : f.status === "offline"
          ? "暂时无法读取动态"
          : "位置已失效或版本不匹配";
  arrivalHeader();
  paintRoute();
  drawStatus();
}
const eastern = (ts) =>
  new Date(ts).toLocaleString("zh-CN", {
    timeZone: plan.timezone,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
function liveBody() {
  $("body").innerHTML =
    '<h2 id="showLive">行程动态</h2>' +
    etaSummary() +
    "<p>车主位置 · <b>" +
    esc(liveStatus) +
    "</b></p>" +
    (progress
      ? "<p>" +
        esc(zoneName()) +
        " " +
        esc(eastern(progress.at)) +
        ' 更新</p><button id="viewLive">查看最近进度</button>'
      : "<p>地图展示计划路线。车主未共享位置时，网页不会按时间猜测车辆位置。蓝点只代表你自己的定位或手动选点。</p>") +
    "<p>行程版本 " +
    plan.revision +
    " · " +
    esc(eastern(plan.updatedAt)) +
    ' 更新</p><button id="reload">检查更新</button>';
  if (progress)
    $("viewLive").onclick = () => {
      $("detail").close();
      if (progress.s) choose(progress.s, false);
      map.setView(progress.pt, 9);
    };
  $("reload").onclick = async () => {
    await sync(true);
    if ($("reload"))
      $("reload").textContent = offline
        ? "更新失败，请稍后重试"
        : "已检查最新行程";
  };
}
$("live").onclick = () => {
  if (!plan) return;
  expire();
  modal("");
  liveBody();
};
$("about").onclick = () =>
  modal(
    '<h2>关于这张路线图</h2><p>各站时间采用行程标注的时区。多日旅行计划供约伴参考，充电站根据电量和路况调整。路线按公开地点重新绘制，起终点和休息区域只标到城市附近，请提前私信确认。</p><p>点击「我的位置」后才会请求一次定位。网页在本机计算直线距离，不保存访客坐标，也不把坐标发给车主。点击结果旁的 × 即可清除蓝点。放大到街道级时，OpenStreetMap 会收到可见地图区域的瓦片请求。托管与地图服务可以看到请求 IP。</p><p>底图来自 <a href="https://www.naturalearthdata.com">Natural Earth</a> 和 <a href="https://www.openstreetmap.org/copyright">OpenStreetMap 贡献者</a>。初版线路由 <a href="https://project-osrm.org/">OSRM</a> 计算，交互地图使用 <a href="https://leafletjs.com/">Leaflet</a>。各站参考照片来自 Wikimedia Commons，作者及许可详见各站详情。</p>',
  );
function zoneName() {
  return !plan || plan.timezone === "America/New_York"
    ? "美东时间"
    : plan.timezone;
}
function valid(p) {
  const point = (a) =>
    Array.isArray(a) &&
    a.length === 2 &&
    a.every(Number.isFinite) &&
    Math.abs(a[0]) <= 85 &&
    Math.abs(a[1]) <= 180;
  return (
    p?.version === 1 &&
    p.tripId === tripKey &&
    typeof p.timezone === "string" &&
    Number.isSafeInteger(p.revision) &&
    p.revision > 0 &&
    Number.isFinite(Date.parse(p.updatedAt)) &&
    Number.isFinite(Date.parse(p.startDate)) &&
    Number.isFinite(Date.parse(p.returnDate)) &&
    Array.isArray(p.stops) &&
    p.stops.length >= 2 &&
    p.stops.every(
      (s) =>
        /^[a-z0-9-]+$/.test(s.id) &&
        typeof s.city === "string" &&
        Number.isInteger(s.d) &&
        s.d > 0 &&
        s.d <= 31 &&
        (s.date === undefined || (typeof s.date==="string" && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && Number(s.date.slice(-2)) === s.d)) &&
        (s.transport === undefined || travel.has(s.transport)) &&
        (s.modes === undefined || (Array.isArray(s.modes) && s.modes.every(m=>travel.has(m)))) &&
        point([s.lat, s.lng]) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(s.t) &&
        (!s.photo || /^[0-9ab]+$/.test(s.photo)) &&
        Array.isArray(s.details) &&
        s.details.every(
          (a) => Array.isArray(a) && (!a[2] || /^[0-9ab]+$/.test(a[2])),
        ),
    ) &&
    new Set(p.stops.map((s) => s.id)).size === p.stops.length &&
    Array.isArray(p.route) &&
    p.route.length === new Set(p.stops.map((s) => s.date ?? s.d)).size &&
    p.route.every((a) => Array.isArray(a) && a.length > 1 && a.every(point))
  );
}
function apply(p) {
  const old = !!plan;
  const scroll = $("scroll").scrollTop,
    detail = $("detail").open && $("etaDetail")?.dataset.stop;
  plan = p;
  stops = p.stops.map(s => s.date ? {...s,d:s.date} : s);
  days = [...new Set(stops.map((s) => s.d))];
  $("title").textContent =
    (stops[0].id === "tamarac" ? "南佛州" : label(stops[0])) +
    " → " +
    (stops.at(-1).id === "washington" ? "华盛顿 DC" : label(stops.at(-1)));
  const mixed = stops.some(s=>s.transport && s.transport!=="drive" || s.modes?.length);
  document.title = $("title").textContent + (mixed ? " · 行程地图" : " · 自驾地图");
  $("subtitle").textContent =
    (mixed ? "多方式出行 · " : tripKey === "i95-2026" ? "圣诞自驾 · " : "自驾 · ") +
    p.startDate.replaceAll("-", ".") +
    " – " +
    md(days.at(-1)).replace("/", ".");
  const [y, m, d] = p.returnDate.split("-");
  $("south").textContent =
    Number(m) +
    " 月 " +
    Number(d) +
    (tripKey === "i95-2026" ? " 日 · 从 DC 往南开" : " 日 · 预计返程");
  if (!days.includes(selectedDay)) selectedDay = 0;
  if (!stops.some((s) => s.id === selected)) selected = "";
  dates();
  events();
  paintRoute();
  paintPins();
  if (!old) fit();
  if (me) showMe(me.ll, me.txt, me.accuracy, true);
  if (detail) {
    const match = markers().find((s) => s.id === detail);
    if (match) {
      const pos = $("detail").scrollTop;
      choose(match, true);
      $("detail").scrollTop = pos;
    } else $("detail").close();
  }
  $("scroll").scrollTop = scroll;
  if (old) toast("行程已更新，请核对新的停靠时间");
}

function removeTrip() {
  if ($("detail").open) $("detail").close();
  if ($("detail").open) $("detail").close();
  $("timeMode").textContent = "未共享";
  $("south").textContent = "";
  plan = null;
  stops = [];
  days = [];
  selectedDay = 0;
  selected = "";
  progress = null;
  setHistory(null);
  driver.clearLayers();
  lines.clearLayers();
  pins.clearLayers();
  clearMe();
  $("dates").replaceChildren();
  $("list").replaceChildren();
  $("tripStatus").hidden = true;
  $("title").textContent = "行程未公开";
  $("subtitle").textContent = "";
  $("liveText").textContent = "行程动态";
  $("notice").hidden = false;
  $("notice").textContent = "该行程未发布或已停止共享。";
}
async function sync(force = false) {
  if (busy) return busy;
  const now = Date.now();
  if (
    !force &&
    now - lastOk < Math.max(15, Number(config.refreshSeconds) || 60) * 1000
  )
    return;
  lastOk = now;
  busy = (async () => {
    try {
      const cfg = await allJSON("./config.json");
      if (!/^[a-z0-9-]{1,64}$/.test(tripKey)) throw Error("trip");
      let bundle;
      if (cfg.apiBase) {
        const base = cfg.apiBase.replace(/\/$/, "") + "/" + tripKey + "/";
        if (
          !base.startsWith("https://") &&
          !base.startsWith("http://127.0.0.1:")
        )
          throw Error("scheme");
        cfg.planURL = base + "plan";
        cfg.progressURL = base + "progress";
        cfg.etaURL = base + "eta";
        const r = await fetch(base + "bundle", {
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.timeout(13000),
        });
        if (r.status === 410 || r.status === 404) {
          removeTrip();
          return;
        }
        if (!r.ok) throw Error("offline");
        bundle = await r.json();
        if (viewer) {
          const r = await fetch(base + "private", {
            headers: { "X-View": viewer },
            cache: "no-store",
            redirect: "error",
            credentials: "omit",
            signal: AbortSignal.timeout(12000),
          });
          if (r.status === 403) {
            viewer = null;
            toast("私密授权已失效");
          }
          if (r.ok) bundle.progress = await r.json();
        } else if (bundle.progress?.mode === "precise") bundle.progress = null;
      } else {
        if (tripKey !== "i95-2026") {
          removeTrip();
          return;
        }
        const [p, e, g, h] = await Promise.all(
          [cfg.planURL, cfg.etaURL, cfg.progressURL, cfg.historyURL].map((u) =>
            u ? allJSON(u).catch(() => null) : { active: false },
          ),
        );
        bundle = { plan: p, eta: e, progress: g, history: h };
      }
      const p = bundle.plan;
      if (!valid(p) || (plan && p.revision < plan.revision))
        throw Error("plan");
      const changed = !plan || p.revision !== plan.revision;
      cfg.expired = bundle.expired === true;
      config = cfg;
      if (changed) {
        lastPosition = highWater = -Infinity;
        progress = null;
        etaState = RoamlineETA.read({ active: false });
        setHistory(null);
        apply(p);
      }
      const saved = $("scroll").scrollTop;
      setHistory(bundle.history);
      setEstimates(RoamlineETA.read(bundle.eta, p, Date.now(), cfg));
      setProgress(bundle.progress);
      events();
      paintPins();
      $("scroll").scrollTop = saved;
      offline = false;
      $("notice").hidden = true;
    } catch {
      offline = true;
      $("notice").hidden = false;
      $("notice").textContent = plan
        ? "暂未取得行程更新，显示上次加载的计划。"
        : "未能载入行程，请检查网络后点击「检查行程更新」。";
      if (plan) {
        setProgress(null);
        setEstimates(RoamlineETA.read(null));
        drawStatus();
      } else $("list").replaceChildren();
    }
  })();
  try {
    await busy;
  } finally {
    busy = false;
  }
}
$("update").onclick = async () => {
  await sync(true);
  toast(
    offline
      ? "暂未取得最新行程"
      : etaState.status === "active"
        ? "已更新预计到达时间"
        : "已检查行程，当前显示计划时间",
  );
};
function expire() {
  if (!plan) return;
  if (etaState.expires <= Date.now())
    setEstimates({ status: "expired", byId: new Map() });
  if (progress?.until <= Date.now()) setProgress({});
  if (etaState.status === "expired" || etaState.updated || progress) {
    const age = Math.floor(Date.now() / 1000);
    if (age !== lastLive) {
      drawStatus();
      lastLive = age;
    }
  }
}
setInterval(() => {
  expire();
  if (!document.hidden) sync();
}, 1000);
document.addEventListener("visibilitychange", () => {
  expire();
  if (!document.hidden) sync();
});
fetch("img/credits.json")
  .then((r) => r.json())
  .then((c) => (credits = c))
  .catch(() => {});
sync();
