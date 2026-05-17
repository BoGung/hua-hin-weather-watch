const REFRESH_MS = 10 * 60 * 1000;
const locale = "th-TH";

const tambons = [
  { name: "ตำบลหัวหิน", zone: "ชายฝั่ง/เมือง", lat: 12.5684, lon: 99.9577, note: "ย่านชายหาด ตลาด และศูนย์กลางเมือง" },
  { name: "ตำบลหนองแก", zone: "ชายฝั่ง/เมือง", lat: 12.5138, lon: 99.9728, note: "เขาตะเกียบ เขาเต่า และแนวชายทะเลตอนใต้" },
  { name: "ตำบลหินเหล็กไฟ", zone: "เชิงเขา", lat: 12.5882, lon: 99.8971, note: "พื้นที่สูง ลมเปลี่ยนไวและอากาศเย็นกว่าเมืองเล็กน้อย" },
  { name: "ตำบลทับใต้", zone: "ชานเมือง", lat: 12.4887, lon: 99.9126, note: "ชุมชนด้านในและพื้นที่เกษตร" },
  { name: "ตำบลหนองพลับ", zone: "ภูเขา/ชนบท", lat: 12.6622, lon: 99.8039, note: "พื้นที่ด้านตะวันตก ใกล้แนวเขา" },
  { name: "ตำบลห้วยสัตว์ใหญ่", zone: "ภูเขา/ป่า", lat: 12.5367, lon: 99.6709, note: "พื้นที่กว้างด้านตะวันตก มีโอกาสฝนจากแนวเขา" },
  { name: "ตำบลบึงนคร", zone: "ภูเขา/ชนบท", lat: 12.4265, lon: 99.7367, note: "พื้นที่ด้านใน อุณหภูมิกลางวันมักสูงกว่าแนวทะเล" }
];

const zoneDescriptions = {
  "ชายฝั่ง/เมือง": "ติดทะเล รับลมทะเลชัด เหมาะดูฝน ลม และคลื่นก่อนออกชายหาด",
  "เชิงเขา": "พื้นที่สูงกว่าเมืองเล็กน้อย เหมาะดูฝนและลมกระโชกช่วงบ่าย",
  "ชานเมือง": "พื้นที่อยู่อาศัยและเกษตรด้านใน อากาศร้อนสะสมง่ายกว่าริมทะเล",
  "ภูเขา/ชนบท": "พื้นที่ไกลทะเล อุณหภูมิแกว่งมากกว่าและฝนอาจก่อตัวตามแนวเขา",
  "ภูเขา/ป่า": "พื้นที่ตะวันตกของอำเภอ ใกล้แนวป่าเขา ควรดูฝนสะสมและลม"
};

const weatherCode = new Map([
  [0, "ท้องฟ้าแจ่มใส"],
  [1, "แดดจัด มีเมฆเล็กน้อย"],
  [2, "เมฆบางส่วน"],
  [3, "เมฆมาก"],
  [45, "หมอก"],
  [48, "หมอกน้ำค้างแข็ง"],
  [51, "ฝนปรอยเบา"],
  [53, "ฝนปรอย"],
  [55, "ฝนปรอยหนัก"],
  [61, "ฝนเบา"],
  [63, "ฝนปานกลาง"],
  [65, "ฝนหนัก"],
  [80, "ฝนซู่เบา"],
  [81, "ฝนซู่ปานกลาง"],
  [82, "ฝนซู่หนัก"],
  [95, "พายุฝนฟ้าคะนอง"]
]);

let timer;
let countdown;
let nextRefreshAt = Date.now() + REFRESH_MS;
const VISITOR_COUNT_KEY = "hua-hin-weather-visitor-count";

const $ = (id) => document.getElementById(id);

function fmtNumber(value, suffix = "", digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return `${Number(value).toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits })}${suffix}`;
}

function fmtTime(iso) {
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

function condition(code) {
  return weatherCode.get(code) || "ไม่ทราบสภาพอากาศ";
}

function forecastUrl(place) {
  const params = new URLSearchParams({
    latitude: place.lat,
    longitude: place.lon,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m",
    hourly: "temperature_2m,precipitation_probability,precipitation,wind_speed_10m",
    timezone: "Asia/Bangkok",
    forecast_days: "2"
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

function marineUrl() {
  const params = new URLSearchParams({
    latitude: "12.5684",
    longitude: "99.9577",
    current: "wave_height,sea_surface_temperature",
    hourly: "sea_level_height_msl,wave_height,sea_surface_temperature",
    timezone: "Asia/Bangkok",
    forecast_days: "2"
  });
  return `https://marine-api.open-meteo.com/v1/marine?${params.toString()}`;
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`API error ${response.status}`);
  return response.json();
}

function renderOverview(data) {
  const main = data.find((item) => item.place.name === "ตำบลหัวหิน") || data[0];
  const avgTemp = data.reduce((sum, item) => sum + item.current.temperature_2m, 0) / data.length;
  const nextRainChance = main.hourly.precipitation_probability?.slice(0, 6).filter((value) => value !== null);
  const maxChance = nextRainChance?.length ? Math.max(...nextRainChance) : null;
  setMetricState("mainTemp", tempClass(avgTemp));
  setMetricState("mainWind", windClass(main.current.wind_speed_10m));
  setMetricState("mainRainChance", rainChanceClass(maxChance));
  setMetricState("mainCondition", weatherClass(main.current.weather_code));
  setMetricState("mainRain", rainAmountClass(main.current.precipitation));
  $("mainTemp").textContent = `${tempEmoji(avgTemp)} ${fmtNumber(avgTemp, "°C", 1)}`;
  $("mainWind").textContent = `${windEmoji(main.current.wind_speed_10m)} ${fmtNumber(main.current.wind_speed_10m, " กม./ชม.", 0)}`;
  $("mainRainChance").textContent = `${rainChanceEmoji(maxChance)} ${fmtNumber(maxChance, "%", 0)}`;
  $("mainCondition").textContent = `${weatherEmoji(main.current.weather_code)} ${condition(main.current.weather_code)}`;
  $("mainRain").textContent = `${rainAmountEmoji(main.current.precipitation)} ${fmtNumber(main.current.precipitation, " มม.", 1)}`;
}

function tempClass(temp) {
  if (temp >= 34) return "temp-hot";
  if (temp >= 31) return "temp-warm";
  if (temp <= 27) return "temp-cool";
  return "temp-mild";
}

function setMetricState(id, stateClass) {
  const metric = $(id).closest(".metric");
  metric.className = `metric ${stateClass}`;
}

function windClass(speed) {
  if (speed >= 35) return "wind-strong";
  if (speed >= 22) return "wind-breezy";
  if (speed >= 12) return "wind-light";
  return "wind-calm";
}

function rainChanceClass(chance) {
  if (chance >= 80) return "rain-chance-very-high";
  if (chance >= 60) return "rain-chance-high";
  if (chance >= 35) return "rain-chance-medium";
  if (chance >= 15) return "rain-chance-low";
  return "rain-chance-clear";
}

function rainAmountClass(amount) {
  if (amount >= 10) return "rain-heavy";
  if (amount >= 3) return "rain-medium";
  if (amount > 0) return "rain-light";
  return "rain-none";
}

function weatherClass(code) {
  if ([61, 63, 65, 80, 81, 82, 95].includes(code)) return "weather-rain";
  if ([45, 48].includes(code)) return "weather-fog";
  if ([2, 3].includes(code)) return "weather-cloud";
  return "weather-clear";
}

function tempEmoji(temp) {
  if (temp >= 34) return "🔥";
  if (temp >= 31) return "🌤️";
  if (temp <= 27) return "🌿";
  return "🌊";
}

function windEmoji(speed) {
  if (speed >= 35) return "💨";
  if (speed >= 22) return "🌬️";
  return "🍃";
}

function rainChanceEmoji(chance) {
  if (chance >= 70) return "☔";
  if (chance >= 35) return "🌦️";
  return "💧";
}

function rainAmountEmoji(amount) {
  if (amount >= 10) return "⛈️";
  if (amount > 0) return "🌧️";
  return "💧";
}

function weatherEmoji(code) {
  if ([61, 63, 65, 80, 81, 82].includes(code)) return "🌧️";
  if (code === 95) return "⛈️";
  if ([45, 48].includes(code)) return "🌫️";
  if ([2, 3].includes(code)) return "☁️";
  return "☀️";
}

function renderZones(data) {
  const groups = data.reduce((acc, item) => {
    acc[item.place.zone] ||= [];
    acc[item.place.zone].push(item);
    return acc;
  }, {});

  $("zones").innerHTML = Object.entries(groups).map(([zone, items]) => {
    const avgTemp = items.reduce((sum, item) => sum + item.current.temperature_2m, 0) / items.length;
    const maxRain = Math.max(...items.map((item) => item.current.precipitation || 0));
    const maxWind = Math.max(...items.map((item) => item.current.wind_speed_10m || 0));
    const tambonNames = items.map((item) => item.place.name.replace(/^ตำบล/, ""));
    return `
      <article class="zone-card">
        <h3>${zone}</h3>
        <p>${zoneDescriptions[zone]}</p>
        <div class="reading">
          <strong>${fmtNumber(avgTemp, "°C", 1)}</strong>
          <span>${items.length} ตำบล</span>
        </div>
        <div class="zone-tambons" aria-label="ตำบลในโซน ${zone}">
          ${tambonNames.map((name) => `<span>${name}</span>`).join("")}
        </div>
        <div class="chips">
          <span class="chip">ลมสูงสุด ${fmtNumber(maxWind, " กม./ชม.")}</span>
          <span class="chip">ฝนล่าสุด ${fmtNumber(maxRain, " มม.", 1)}</span>
        </div>
      </article>
    `;
  }).join("");
}

function renderTambons(data) {
  $("tambons").innerHTML = data.map(({ place, current, hourly }) => {
    const nextRainChance = hourly.precipitation_probability?.slice(0, 6).filter((v) => v !== null);
    const maxChance = nextRainChance?.length ? Math.max(...nextRainChance) : null;
    const isRainy = current.precipitation > 0 || maxChance >= 60;
    return `
      <article class="tambon-card ${isRainy ? "alert" : ""}">
        <span>${place.zone}</span>
        <h3>${place.name}</h3>
        <p>${place.note}</p>
        <div class="reading">
          <strong>${fmtNumber(current.temperature_2m, "°C", 1)}</strong>
          <span>${condition(current.weather_code)}</span>
        </div>
        <div class="chips">
          <span class="chip">รู้สึก ${fmtNumber(current.apparent_temperature, "°C", 1)}</span>
          <span class="chip">ชื้น ${fmtNumber(current.relative_humidity_2m, "%")}</span>
          <span class="chip">ลม ${fmtNumber(current.wind_speed_10m, " กม./ชม.")}</span>
          <span class="chip">โอกาสฝน 6 ชม. ${fmtNumber(maxChance, "%")}</span>
        </div>
      </article>
    `;
  }).join("");
}

function findTurns(times, levels) {
  const points = [];
  for (let i = 1; i < levels.length - 1; i += 1) {
    const prev = levels[i - 1];
    const value = levels[i];
    const next = levels[i + 1];
    if ([prev, value, next].some((v) => v === null || v === undefined)) continue;
    if (value >= prev && value >= next) points.push({ type: "high", time: times[i], value });
    if (value <= prev && value <= next) points.push({ type: "low", time: times[i], value });
  }
  return points.filter((point) => new Date(point.time) > new Date());
}

function renderMarine(data) {
  const hourly = data.hourly || {};
  const levels = hourly.sea_level_height_msl || [];
  const times = hourly.time || [];
  const nowIndex = Math.max(0, times.findIndex((time) => new Date(time) > new Date()) - 1);
  const turns = findTurns(times, levels);
  const high = turns.find((point) => point.type === "high");
  const low = turns.find((point) => point.type === "low");

  $("seaLevel").textContent = fmtNumber(levels[nowIndex], " ม.", 2);
  $("nextHigh").textContent = high ? fmtTime(high.time) : "--";
  $("nextHighValue").textContent = high ? `ประมาณ ${fmtNumber(high.value, " ม.", 2)}` : "ยังไม่มีข้อมูลในช่วงพยากรณ์";
  $("nextLow").textContent = low ? fmtTime(low.time) : "--";
  $("nextLowValue").textContent = low ? `ประมาณ ${fmtNumber(low.value, " ม.", 2)}` : "ยังไม่มีข้อมูลในช่วงพยากรณ์";
  $("waveHeight").textContent = fmtNumber(data.current?.wave_height, " ม.", 2);
  $("seaTemp").textContent = `อุณหภูมิน้ำทะเล ${fmtNumber(data.current?.sea_surface_temperature, "°C", 1)}`;

  $("tideTimeline").innerHTML = times.slice(nowIndex, nowIndex + 12).map((time, i) => {
    const index = nowIndex + i;
    return `
      <div class="tick">
        <strong>${fmtTime(time)}</strong>
        <span>ระดับน้ำ ${fmtNumber(levels[index], " ม.", 2)}</span>
        <span>คลื่น ${fmtNumber(hourly.wave_height?.[index], " ม.", 2)}</span>
      </div>
    `;
  }).join("");
}

function setLoading(isLoading) {
  document.body.classList.toggle("is-loading", isLoading);
}

function updateCountdown() {
  const remaining = Math.max(0, nextRefreshAt - Date.now());
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  $("nextUpdate").textContent = `รอบถัดไปใน ${minutes}:${String(seconds).padStart(2, "0")} นาที`;
}

function getVisitorCount() {
  return Number(localStorage.getItem(VISITOR_COUNT_KEY) || 0);
}

function setVisitorCount(count) {
  localStorage.setItem(VISITOR_COUNT_KEY, String(count));
  $("visitorCount").textContent = count.toLocaleString(locale);
}

function initVisitorCounter() {
  if (!$("visitorCount")) return;
  setVisitorCount(getVisitorCount() + 1);
}

async function loadAll() {
  setLoading(true);
  try {
    const [weather, marine] = await Promise.all([
      Promise.all(tambons.map(async (place) => ({ place, ...(await getJson(forecastUrl(place))) }))),
      getJson(marineUrl())
    ]);
    renderOverview(weather);
    renderZones(weather);
    renderTambons(weather);
    renderMarine(marine);
    $("lastUpdated").textContent = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date());
    nextRefreshAt = Date.now() + REFRESH_MS;
  } catch (error) {
    $("lastUpdated").textContent = "โหลดข้อมูลไม่สำเร็จ";
    $("tambons").innerHTML = `<article class="tambon-card alert"><h3>เกิดข้อผิดพลาด</h3><p>${error.message}</p></article>`;
  } finally {
    setLoading(false);
    updateCountdown();
  }
}

document.querySelectorAll(".accordion").forEach((section) => {
  section.open = false;
});

initVisitorCounter();
loadAll();
timer = window.setInterval(loadAll, REFRESH_MS);
countdown = window.setInterval(updateCountdown, 1000);
