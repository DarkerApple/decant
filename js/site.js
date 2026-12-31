// Decant's website: languages, the app's colors, the real-time comparison and the installation guide.
(() => {
  // About the installer that people download. The scan belongs to exactly this file.
  const FILE = {
    hash: "bd857f333a73b316eeaf6b4165287879680f1a28dc2bc22f3997ce8dcd47269e",
    scan: { scanners: 62, found: 0, date: "2026-12-30", report: "https://www.virustotal.com/gui/file/bd857f333a73b316eeaf6b4165287879680f1a28dc2bc22f3997ce8dcd47269e" },
  };

  // The private preview on Claude can't hand out files.
  const isPreview = /claude/.test(location.hostname);
  const root = document.documentElement;
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const by = (id) => document.getElementById(id);
  const remember = (key, value) => { try { localStorage.setItem("decant." + key, value); } catch {} };
  const recall = (key) => { try { return localStorage.getItem("decant." + key); } catch { return null; } };

  // Languages
  const LANGUAGES = Object.keys(TEXTS);
  const match = (tag) => {
    const t = tag.toLowerCase();
    if (t.startsWith("zh")) return /hant|tw|hk|mo/.test(t) ? "zh-Hant" : "zh-Hans";
    return LANGUAGES.find((language) => language === t.split("-")[0]);
  };
  const asked = new URLSearchParams(location.search).get("lang");
  let language = [asked, recall("language"), ...(navigator.languages || [])].filter(Boolean).map(match).find(Boolean) || "en";
  const text = (key, values = {}) =>
    (TEXTS[language][key] ?? TEXTS.en[key] ?? "").replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");

  // Pretendard, for Korean only: its files come in small parts, as the page needs them.
  function loadKoreanFont() {
    if (by("korean-font")) return;
    document.head.append(Object.assign(document.createElement("link"), {
      id: "korean-font", rel: "stylesheet",
      href: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
    }));
  }

  function speak() {
    root.lang = language;
    if (language === "ko") loadKoreanFont();
    by("language").value = language;
    document.title = text("page_title");
    all("[data-t]").forEach((el) => { el.textContent = text(el.dataset.t); });
    all("[data-alt]").forEach((el) => { el.alt = text(el.dataset.alt); });
    all("[data-label]").forEach((el) => el.setAttribute("aria-label", text(el.dataset.label)));
    all("[data-pic]").forEach((el) => { el.src = `images/${language}/${el.dataset.pic}.jpg`; });
    const day = new Date(FILE.scan.date + "T12:00:00").toLocaleDateString(language, { dateStyle: "long" });
    by("scan-result").textContent = text(FILE.scan.found ? "scan_found" : "scan_clean", { m: FILE.scan.scanners, n: FILE.scan.found, d: day });
    all(".row").forEach((row) => showSeconds(row, +row.dataset.seconds));
    if (racing) stopRace();
    showProgress();
  }
  by("language").addEventListener("change", (event) => {
    language = event.target.value;
    remember("language", language);
    speak();
  });

  // The app's colors
  const swatches = all("[data-color]");
  function paint(color) {
    root.style.setProperty("--accent", color);
    document.querySelector('meta[name="theme-color"]').content = color;
    swatches.forEach((swatch) => swatch.setAttribute("aria-pressed", swatch.dataset.color === color));
  }
  swatches.forEach((swatch) => {
    swatch.style.setProperty("--c", swatch.dataset.color);
    swatch.addEventListener("click", () => { paint(swatch.dataset.color); remember("color", swatch.dataset.color); });
  });
  const color = recall("color");
  if (swatches.some((swatch) => swatch.dataset.color === color)) paint(color);

  // Start times, in real time
  let racing = null;
  function showSeconds(row, seconds) {
    const number = seconds.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    row.querySelector("b").textContent = text("seconds", { n: number });
  }
  function stopRace() {
    cancelAnimationFrame(racing);
    racing = null;
    by("race").textContent = text("speed_play");
    all(".row").forEach((row) => { row.querySelector("i").style.width = ""; showSeconds(row, +row.dataset.seconds); });
  }
  by("race").addEventListener("click", () => {
    if (racing) return stopRace();
    by("race").textContent = text("speed_stop");
    const rows = all(".row"), start = performance.now();
    const longest = Math.max(...rows.map((row) => +row.dataset.seconds));
    const step = (now) => {
      const passed = Math.max(0, now - start) / 1000;
      rows.forEach((row) => {
        const seconds = Math.min(passed, +row.dataset.seconds);
        row.querySelector("i").style.width = `${(seconds / longest) * 100}%`;
        showSeconds(row, seconds);
      });
      if (passed >= longest) stopRace(); else racing = requestAnimationFrame(step);
    };
    racing = requestAnimationFrame(step);
  });

  // Installing
  const steps = all("#steps > li");
  let done = new Set((recall("steps") || "").split(",").filter(Boolean).map(Number).filter((n) => n < steps.length));
  let open = steps.findIndex((_, n) => !done.has(n));
  function showProgress() {
    steps.forEach((step, n) => {
      step.classList.toggle("done", done.has(n));
      step.classList.toggle("open", n === open);
      step.querySelector(".tick").setAttribute("aria-expanded", n === open);
    });
    const line = text("progress", { n: done.size, m: steps.length });
    by("progress-text").textContent = line;
    by("progress").setAttribute("aria-valuenow", done.size);
    by("progress").setAttribute("aria-valuetext", line);
    by("ring").style.strokeDasharray = `${(done.size / steps.length) * 100} 100`;
    by("finished").hidden = done.size < steps.length;
  }
  function finish(n) {
    done.add(n);
    open = steps.findIndex((_, other) => !done.has(other));
    remember("steps", [...done].join(","));
    showProgress();
  }
  steps.forEach((step, n) => {
    step.querySelector(".tick").addEventListener("click", () => { open = open === n ? -1 : n; showProgress(); });
    step.querySelector(".next").addEventListener("click", () => {
      finish(n);
      if (open >= 0) steps[open].querySelector(".tick").focus({ preventScroll: true });
    });
  });
  by("again").addEventListener("click", () => { done = new Set(); open = 0; remember("steps", ""); showProgress(); });

  // Downloads
  let toastTimer;
  function toast(message) {
    by("toast").textContent = message;
    by("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { by("toast").hidden = true; }, 5000);
  }
  all("[data-download]").forEach((link) => link.addEventListener("click", (event) => {
    if (isPreview) { event.preventDefault(); toast(text("preview_note")); return; }
    if (!link.getAttribute("href").endsWith(".dmg")) return;
    finish(0);
    setTimeout(() => by("install").scrollIntoView(), 400);
  }));

  // The fingerprint
  by("hash").textContent = FILE.hash;
  by("scan-link").href = FILE.scan.report;
  by("copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText("shasum -a 256 ~/Downloads/Decant-1.0.0.dmg"); } catch { return; }
    by("copy").textContent = text("copied");
    setTimeout(() => { by("copy").textContent = text("copy"); }, 2000);
  });

  speak();
})();
