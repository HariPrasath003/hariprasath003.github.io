(() => {
  "use strict";

  const GRID_SPEED = 2.8;
  const GRID_ROWS = 48;
  const PERSPECTIVE = 0.055;
  const MAX_PIXEL_RATIO = 1.5;
  const MAX_CANVAS_PIXELS = 3_200_000;
  const STAR_DRIFT_MARGIN = 16;
  const STAR_BRIGHTNESS = [0.18, 0.31, 0.49];

  const canvas = document.querySelector("#sky");
  const context = canvas.getContext("2d");
  if (!context) return;

  const scene = canvas.parentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const projectionStep = Math.log1p(1 / PERSPECTIVE) / GRID_ROWS;
  const rowFactors = Array.from({ length: GRID_ROWS }, (_, row) => Math.exp(row * projectionStep));

  let width = 1;
  let height = 1;
  let horizon = 0;
  let gridDepth = 0;
  let gridInk;
  let gridRays;
  let pixelRatioQuery;
  let starGroups = [];
  let needsLayout = true;
  let frameId = null;
  let previousTimestamp = null;
  let elapsed = 0;

  const pointer = { x: 0, y: 0 };
  const parallax = { x: 0, y: 0 };

  function layoutScene() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      MAX_PIXEL_RATIO,
      Math.sqrt(MAX_CANVAS_PIXELS / (width * height))
    );
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

    const styles = getComputedStyle(scene);
    horizon = height * (Number.parseFloat(styles.getPropertyValue("--horizon")) / 100);
    const vanishingX = width * (Number.parseFloat(styles.getPropertyValue("--glow-x")) / 100);
    const gridBlue = styles.getPropertyValue("--grid").trim();
    const gridHighlight = styles.getPropertyValue("--grid-highlight").trim();
    gridDepth = height - horizon + 32;
    const nearDepth = gridDepth * PERSPECTIVE;
    // Start rays inside the horizon fade to avoid drawing the densest part of the mesh.
    const rayStart = gridDepth * 0.025;
    const rayScale = (nearDepth + rayStart) / (nearDepth + gridDepth);
    const spacing = Math.max(72, width / 14);
    const leftRays = Math.ceil((vanishingX + 20) / (spacing * rayScale));
    const rightRays = Math.ceil((width - vanishingX + 20) / (spacing * rayScale));

    gridRays = new Path2D();
    for (let ray = -leftRays; ray <= rightRays; ray++) {
      const offset = ray * spacing;
      gridRays.moveTo(vanishingX + offset * rayScale, horizon + rayStart);
      gridRays.lineTo(vanishingX + offset, horizon + gridDepth);
    }

    gridInk = context.createLinearGradient(0, horizon, 0, horizon + gridDepth);
    gridInk.addColorStop(0, gridBlue + "00");
    gridInk.addColorStop(0.08, gridBlue + "16");
    gridInk.addColorStop(0.35, gridBlue + "68");
    gridInk.addColorStop(0.72, gridBlue + "9e");
    gridInk.addColorStop(1, gridHighlight + "70");

    starGroups = STAR_BRIGHTNESS.map(() => []);
    const starCount = Math.max(34, Math.min(105, Math.round(width * horizon / 5400)));
    for (let i = 1; i <= starCount; i++) {
      starGroups[i % starGroups.length].push({
        x: (i * 0.618034 % 1) * width,
        y: (i * i * 0.1739 % 1) * Math.max(0, horizon - 12),
        size: 0.7 + (i * 0.37 % 1) * 0.85
      });
    }

    needsLayout = false;
  }

  function drawStars(time) {
    const driftRange = width + STAR_DRIFT_MARGIN * 2;
    context.fillStyle = "#b9cbe1";

    for (let group = 0; group < starGroups.length; group++) {
      const depth = group + 1;
      const drift = (time * (0.00075 * depth)) % driftRange + STAR_DRIFT_MARGIN;
      const offsetX = parallax.x * depth * 4 - STAR_DRIFT_MARGIN;
      const offsetY = parallax.y * depth * 2;
      context.globalAlpha = STAR_BRIGHTNESS[group] + Math.sin(time / 1500 + group * 2) * 0.04;
      context.beginPath();

      for (const star of starGroups[group]) {
        const x = (star.x + drift) % driftRange + offsetX;
        context.rect(x, star.y + offsetY, star.size, star.size);
      }

      context.fill();
    }

    context.globalAlpha = 1;
  }

  function drawGrid(time) {
    // A whole row step is visually identical after the farthest row wraps to the horizon.
    const progress = (time / 1000) * GRID_SPEED;
    const phaseFactor = Math.exp((progress % 1) * projectionStep);
    const perspectiveDepth = gridDepth * PERSPECTIVE;

    context.save();
    context.translate(parallax.x * 9, parallax.y * 4);
    context.strokeStyle = gridInk;
    context.lineWidth = 0.8;
    context.stroke(gridRays);
    context.beginPath();

    for (const rowFactor of rowFactors) {
      const y = horizon + perspectiveDepth * (rowFactor * phaseFactor - 1);
      context.moveTo(-12, y);
      context.lineTo(width + 12, y);
    }

    context.stroke();
    context.restore();
  }

  function requestFrame() {
    if (frameId === null && !document.hidden) {
      frameId = requestAnimationFrame(renderFrame);
    }
  }

  function renderFrame(timestamp) {
    frameId = null;
    if (document.hidden) return;
    if (needsLayout) layoutScene();

    if (!motion.matches) {
      const delta = previousTimestamp === null ? 0 : timestamp - previousTimestamp;
      elapsed += delta;
      previousTimestamp = timestamp;
      const easing = 1 - Math.exp(-delta / 180);
      parallax.x += (pointer.x - parallax.x) * easing;
      parallax.y += (pointer.y - parallax.y) * easing;
    }

    context.clearRect(0, 0, width, height);
    drawStars(elapsed);
    drawGrid(elapsed);

    if (!motion.matches) requestFrame();
  }

  function centerPointer() {
    pointer.x = 0;
    pointer.y = 0;
  }

  function syncMotion() {
    previousTimestamp = null;
    if (document.hidden) {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      centerPointer();
      return;
    }

    if (motion.matches) {
      centerPointer();
      parallax.x = 0;
      parallax.y = 0;
    }

    requestFrame();
  }

  function requestLayout() {
    needsLayout = true;
    requestFrame();
  }

  function watchPixelRatio() {
    pixelRatioQuery?.removeEventListener("change", watchPixelRatio);
    pixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    pixelRatioQuery.addEventListener("change", watchPixelRatio);
    requestLayout();
  }

  window.addEventListener("resize", requestLayout, { passive: true });

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || motion.matches) return;
    pointer.x = event.clientX / width * 2 - 1;
    pointer.y = event.clientY / height * 2 - 1;
  }, { passive: true });

  document.documentElement.addEventListener("pointerleave", centerPointer);
  window.addEventListener("blur", centerPointer);
  document.addEventListener("visibilitychange", syncMotion);
  motion.addEventListener("change", syncMotion);

  watchPixelRatio();
})();
