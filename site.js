const $ = id => document.getElementById(id);
// T holds the sentences of the page language, written by build_portfolio.py
const say = (key, values = {}) => T[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);

if ($("offers")) {
  // Figure 1: offers leaving the market, in a fixed shuffled order
  const offers = [...$("offers").children], LEFT = [100, 66, 45, 29, 21];
  let seed = 7;
  const order = offers.map((_, i) => i);
  for (let i = 99; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  function showWeek() {
    const week = Number($("weeks").value), left = LEFT[week];
    offers.forEach((dot, i) => dot.classList.toggle("gone", order[i] >= left));
    $("w-title").textContent = say(week > 1 ? "weeks" : `week${week}`, { week, left });
  }
  $("weeks").oninput = showWeek;
  showWeek();
}

if ($("questions")) {
  // Figure 2: the ten questions put to the agent
  const questions = [...$("questions").children];
  for (const dot of questions) dot.onclick = () => {
    for (const other of questions) other.setAttribute("aria-pressed", String(other === dot));
    $("q-title").textContent = dot.dataset.q;
    $("q-text").textContent = dot.dataset.a + ".";
  };
  $("q-title").parentElement.setAttribute("aria-live", "polite");
}

if ($("errors")) {
  // Figure 3: errors found by each version of the control
  const versions = [...document.querySelectorAll(".switch button")];
  for (const button of versions) button.onclick = () => {
    const found = button.dataset.found.split(",").map(Number);
    for (const other of versions) other.setAttribute("aria-pressed", String(other === button));
    document.querySelectorAll("#errors .dots").forEach((row, level) =>
      [...row.children].forEach((dot, i) => dot.classList.toggle("open", i >= found[level])));
    $("e-title").textContent = say("errors", { n: found.reduce((a, b) => a + b) });
  };
}

// Drawings: the point nearest to the pointer names itself
for (const figure of document.querySelectorAll("[data-points]")) {
  const svg = figure.querySelector("svg"), ring = figure.querySelector(".ring"), caption = figure.querySelector("p");
  const list = JSON.parse(figure.dataset.points), axis = figure.dataset.axis, rest = caption.textContent;
  const reset = () => { ring.classList.remove("live"); caption.textContent = rest; caption.className = ""; };
  svg.onpointermove = e => {
    const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const gap = p => axis === "x" ? Math.abs(p[0] - at.x) : axis === "y" ? Math.abs(p[1] - at.y) : Math.hypot(p[0] - at.x, p[1] - at.y);
    const best = list.reduce((a, b) => gap(b) < gap(a) ? b : a);
    if (gap(best) > 24) return reset();
    ring.setAttribute("cx", best[0]); ring.setAttribute("cy", best[1]); ring.classList.add("live");
    caption.textContent = best[2]; caption.className = "live";
  };
  svg.onpointerleave = reset;
}

if ($("field")) {
  // The field: scattered points line up near the pointer, raw data becoming reliable.
  // Each project owns a vertical band: its points take its color, and it names itself.
  const canvas = $("field"), ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GAP = 22, REACH = 150;
  let points = [], width, height, pointer = null, running = false, sweep = still ? 1 : 0, colors, current = -1;
  const bands = JSON.parse(canvas.dataset.bands), named = $("named");
  const bandAt = x => Math.max(0, Math.min(bands.length - 1, Math.floor(x / width * bands.length)));
  function readColors() {
    const style = getComputedStyle(document.documentElement);
    colors = { ink: style.getPropertyValue("--ink") };
  }
  readColors();
  function layout() {
    const ratio = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = width * ratio; canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    points = [];
    for (let x = GAP; x < width; x += GAP) for (let y = GAP; y < height; y += GAP) {
      const angle = Math.random() * 6.283, distance = 6 + Math.random() * 20;
      points.push({ x, y, dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance, order: 0 });
    }
    wake();
  }
  function draw() {
    // One slow pass on arrival shows what the pointer does
    let source = pointer;
    if (!source && sweep < 1) { sweep += .0065; source = { x: sweep * (width + 2 * REACH) - REACH, y: height * .5 }; }
    let moving = sweep < 1;
    ctx.clearRect(0, 0, width, height);
    for (const p of points) {
      const near = source ? Math.max(0, 1 - Math.hypot(p.x - source.x, p.y - source.y) / REACH) : 0;
      const target = Math.min(1, near * 2.2);
      p.order += (target - p.order) * (target > p.order ? .16 : .035);
      if (Math.abs(target - p.order) > .004) moving = true;
      const loose = 1 - p.order, edge = Math.min(1, p.x / (width * .3)), size = 2.2 + 1.8 * p.order;
      ctx.globalAlpha = (.38 + .62 * p.order) * edge;
      ctx.fillStyle = p.order > .3 ? bands[bandAt(p.x)][3] : colors.ink;
      ctx.beginPath();
      ctx.arc(p.x + p.dx * loose, p.y + p.dy * loose, size / 1.8, 0, 6.283);
      ctx.fill();
    }
    running = moving;
    if (moving) requestAnimationFrame(draw);
  }
  function wake() { if (!running) { running = true; requestAnimationFrame(draw); } }
  $("top").addEventListener("pointermove", e => {
    const box = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - box.left, y: e.clientY - box.top }; sweep = 1; wake();
    if (pointer.x < 0) return;
    const band = bandAt(pointer.x);
    if (band === current) return;
    current = band;
    const [slug, name, title, color] = bands[band];
    named.hidden = false; named.href = `projets/${slug}.html`; named.style.setProperty("--c", color);
    named.innerHTML = `<b>${name}</b>${title}`;
  });
  $("top").addEventListener("pointerleave", () => { pointer = null; wake(); });
  new ResizeObserver(layout).observe(canvas);
  document.addEventListener("themechange", () => { readColors(); wake(); });
  // The points are clickable too: the band under the pointer opens its project
  canvas.style.cursor = "pointer";
  canvas.onclick = () => { if (current >= 0) location.href = named.href; };
}

// Project list: one tool at a time
if ($("list")) {
  const rows = [...$("list").children], buttons = [...document.querySelectorAll(".filters button")];
  for (const button of buttons) button.onclick = () => {
    const tool = button.dataset.f;
    for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
    for (const row of rows) row.hidden = !!tool && !row.dataset.skills.split(" ").includes(tool);
    const shown = rows.filter(row => !row.hidden).length;
    $("count").textContent = tool ? say("count", { n: shown, tool: button.textContent }) : "";
  };
}

// Navigation: the section on screen is marked
const links = [...document.querySelectorAll(".menu a")].filter(a => $(a.hash.slice(1)));
if (links.length) {
  const watcher = new IntersectionObserver(seen => {
    for (const s of seen) if (s.isIntersecting) for (const a of links) a.classList.toggle("here", a.hash === "#" + s.target.id);
  }, { rootMargin: "-30% 0px -60%" });
  document.querySelectorAll("main > section").forEach(s => watcher.observe(s));
}

const root = document.documentElement, themeButton = $("theme");
function nameTheme() { const [full, short] = root.dataset.theme === "dark" ? T.light : T.dark; themeButton.innerHTML = `<span class="full">${full}</span><span class="short">${short}</span>`; }
themeButton.hidden = false;
nameTheme();
themeButton.onclick = () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  // Storage can be blocked: the theme then lasts until the page closes
  try { localStorage.setItem("theme", root.dataset.theme); } catch {}
  nameTheme(); document.dispatchEvent(new Event("themechange"));
};
