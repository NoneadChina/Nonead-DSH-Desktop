/* Shared viewer for every language edition of the Nonead DSH Desktop User Manual.
 *
 * Wide screens keep the paginated A4 preview. Phones (and other narrow or
 * touch-first browsers) read the same document as a reflowed single column;
 * the switch is driven by the same media query as Nonead-DSH-Desktop-User-Manual.mobile.css.
 */
(() => {
  const BASE_WIDTH = 794;
  const BASE_HEIGHT = 1123;
  const SIDE_GAP = 28;
  const MIN_SCALE = 0.58;
  const MAX_SCALE = 1.28;
  const TWO_COLUMN_SCALE = 0.74;
  const READER_QUERY = "screen and (max-width: 820px), screen and (hover: none) and (pointer: coarse) and (max-width: 1180px)";
  const source = document.getElementById("source");
  const coverSource = document.getElementById("cover-source");
  const pages = document.getElementById("pages");
  const viewerTools = document.querySelector(".viewer-tools");
  const zoomValue = document.getElementById("zoom-value");
  const readerMedia = window.matchMedia(READER_QUERY);
  let userScale = null;
  let zoomToolsTimer = 0;
  let readerMode = null;

  // Diagrams are drawn at A4 width. On a phone they keep a legible size and scroll
  // sideways inside their own box instead of shrinking their labels into illegibility.
  // The wrapper is an unstyled block on desktop and in print, so the page layout is unchanged.
  source.querySelectorAll(".figure-block > svg").forEach((svg) => {
    if (svg.parentElement.classList.contains("figure-scroll")) return;
    const scroller = document.createElement("div");
    scroller.className = "figure-scroll";
    svg.parentElement.insertBefore(scroller, svg);
    scroller.appendChild(svg);
  });

  // Each table cell remembers its column header. The reader layout turns rows into cards
  // and shows that header as the field label; the desktop table ignores the attribute.
  source.querySelectorAll("table").forEach((table) => {
    const headers = Array.from(table.querySelectorAll("thead tr:first-child th"));
    if (!headers.length) return;
    table.querySelectorAll("tbody tr").forEach((row) => {
      let column = 0;
      row.querySelectorAll("th, td").forEach((cell) => {
        const span = Number(cell.getAttribute("colspan")) || 1;
        const label = headers[column]?.textContent.replace(/\s+/g, " ").trim() || "";
        cell.setAttribute("data-label", label);
        column += span;
      });
    });
  });

  function hasCover() {
    return Boolean(coverSource?.classList.contains("has-cover") && coverSource.innerHTML.trim());
  }

  function createCover() {
    if (!hasCover()) return;
    const frame = document.createElement("div");
    frame.className = "page-frame cover-frame";
    const page = document.createElement("article");
    page.className = "page";
    page.innerHTML = coverSource.innerHTML;
    frame.appendChild(page);
    pages.appendChild(frame);
  }

  function createPage(index) {
    const frame = document.createElement("div");
    frame.className = "page-frame";
    const page = document.createElement("article");
    page.className = "page";
    const content = document.createElement("div");
    content.className = "page-content";
    const slice = document.createElement("div");
    slice.className = "doc-flow column-flow page-slice";
    slice.style.setProperty("--slice-index", index);
    slice.innerHTML = source.innerHTML;
    const folio = document.createElement("div");
    folio.className = "folio";
    const folioMark = document.createElement("img");
    folioMark.src = "assets/nonead-ai-mark.png";
    folioMark.alt = "";
    const folioNum = document.createElement("span");
    folioNum.textContent = String(index + 1);
    folio.append(folioMark, folioNum);
    content.appendChild(slice);
    page.append(content, folio);
    frame.appendChild(page);
    pages.appendChild(frame);
  }

  function createMeasure() {
    const measure = document.createElement("div");
    measure.className = "doc-flow column-flow measure-flow";
    measure.innerHTML = source.innerHTML;
    document.body.appendChild(measure);
    return measure;
  }

  function pageCountFor(measure) {
    const contentHeight = document.querySelector(".page-content")?.clientHeight || measure.clientHeight;
    const sourceHeight = source.scrollHeight;
    const byHeight = Math.ceil(sourceHeight / contentHeight);
    const colWidth = measure.getBoundingClientRect().width || 0;
    const gap = parseFloat(getComputedStyle(measure).columnGap) || 0;
    const stride = colWidth + gap;
    const byColumn = stride > 0 ? Math.ceil(measure.scrollWidth / stride) : byHeight;
    return Math.max(1, byHeight, byColumn);
  }

  function detectDownloadTarget() {
    const data = navigator.userAgentData;
    const raw = String((data && data.platform) || navigator.platform || "").toLowerCase();
    if (raw.includes("win")) return "https://www.nonead.com/software/ndsh-desktop/downloads/windows";
    if (raw.includes("mac") || raw.includes("iphone") || raw.includes("ipad")) return "https://www.nonead.com/software/ndsh-desktop/downloads/mac";
    if (raw.includes("linux") || raw.includes("x11")) return "https://www.nonead.com/software/ndsh-desktop/downloads/linux";
    return null;
  }

  function applyDownloadLinks() {
    const target = detectDownloadTarget();
    if (!target) return;
    document.querySelectorAll('[data-download="auto"]').forEach((link) => {
      link.setAttribute("href", target);
    });
  }

  function paginate() {
    pages.innerHTML = "";
    createCover();
    const measure = createMeasure();
    const count = pageCountFor(measure);
    measure.remove();
    for (let index = 0; index < count; index += 1) createPage(index);
    applyDownloadLinks();
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function fitScale() {
    return Math.min(1, Math.max(MIN_SCALE, (window.innerWidth - SIDE_GAP) / BASE_WIDTH));
  }

  function pageColumns(scale) {
    const twoColumnWidth = BASE_WIDTH * scale * 2 + 18 + SIDE_GAP;
    return scale <= TWO_COLUMN_SCALE && pages.children.length > 1 && window.innerWidth >= twoColumnWidth ? 2 : 1;
  }

  function applyScale(scale) {
    document.documentElement.style.setProperty("--page-scale", scale.toFixed(4));
    document.documentElement.style.setProperty("--page-columns", pageColumns(scale));
    document.querySelectorAll(".page-frame").forEach((frame) => {
      frame.style.width = `${BASE_WIDTH * scale}px`;
      frame.style.height = `${BASE_HEIGHT * scale}px`;
    });
    zoomValue.textContent = `${Math.round(scale * 100)}%`;
  }

  function fitPages() {
    if (readerMedia.matches) return;
    applyScale(userScale ?? fitScale());
  }

  function showZoomTools() {
    viewerTools.classList.add("is-visible");
    clearTimeout(zoomToolsTimer);
    zoomToolsTimer = setTimeout(() => {
      viewerTools.classList.remove("is-visible");
    }, 1050);
  }

  function zoomBy(delta) {
    if (readerMedia.matches) return;
    const current = userScale ?? fitScale();
    userScale = clamp(current + delta, MIN_SCALE, MAX_SCALE);
    applyScale(userScale);
    showZoomTools();
  }

  function resetZoom() {
    if (readerMedia.matches) return;
    userScale = null;
    fitPages();
    showZoomTools();
  }

  function setReaderMode(on) {
    if (readerMode === on) return;
    readerMode = on;
    document.documentElement.classList.toggle("reader-mode", on);
    clearTimeout(zoomToolsTimer);
    viewerTools?.classList.remove("is-visible");
    if (on) {
      // Drop the A4 clones so assistive tech and search only see one copy of the manual.
      pages.innerHTML = "";
      coverSource?.removeAttribute("aria-hidden");
      source?.removeAttribute("aria-hidden");
      userScale = null;
      applyDownloadLinks();
      return;
    }
    coverSource?.setAttribute("aria-hidden", "true");
    source?.setAttribute("aria-hidden", "true");
    paginate();
    fitPages();
  }

  function onReaderQueryChange() {
    setReaderMode(readerMedia.matches);
  }

  setReaderMode(readerMedia.matches);
  if (typeof readerMedia.addEventListener === "function") {
    readerMedia.addEventListener("change", onReaderQueryChange);
  } else if (typeof readerMedia.addListener === "function") {
    readerMedia.addListener(onReaderQueryChange);
  }
  window.addEventListener("resize", fitPages);
  window.addEventListener("wheel", (event) => {
    if (readerMedia.matches) return;
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoomBy(event.deltaY > 0 ? -0.04 : 0.04);
  }, { passive: false });
  window.addEventListener("keydown", (event) => {
    if (readerMedia.matches) return;
    if (!event.ctrlKey && !event.metaKey) return;
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomBy(0.08);
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoomBy(-0.08);
    }
    if (event.key === "0") {
      event.preventDefault();
      resetZoom();
    }
  });
  viewerTools?.addEventListener("click", (event) => {
    const action = event.target?.dataset?.zoom;
    if (action === "in") zoomBy(0.08);
    if (action === "out") zoomBy(-0.08);
    if (action === "reset") resetZoom();
    event.target?.blur?.();
  });
  window.addEventListener("beforeprint", () => {
    document.documentElement.style.setProperty("--page-scale", "1");
    document.documentElement.style.setProperty("--page-columns", "1");
    document.querySelectorAll(".page-frame").forEach((frame) => {
      frame.style.width = "";
      frame.style.height = "";
    });
  });
  window.addEventListener("afterprint", fitPages);
})();
