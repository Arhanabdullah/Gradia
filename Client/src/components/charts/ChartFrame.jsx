import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Download, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { Button, Empty, InlineError, Skeleton } from "../ui";

const CONTROL_CLASS = "min-h-9 min-w-9 px-2.5 py-1.5";

function safeFileName(name) {
  return String(name || "gradia-chart")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "gradia-chart";
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function resolveCssVariables(value, computedStyle) {
  return String(value).replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_match, name, fallback) => {
    const resolved = computedStyle.getPropertyValue(name).trim();
    return resolved || (fallback ? fallback.trim() : "currentColor");
  });
}

function serializeSvg(root) {
  const svg = root?.querySelector("svg");
  if (!svg) return null;

  const clone = svg.cloneNode(true);
  const sourceElements = [svg, ...svg.querySelectorAll("*")];
  const clonedElements = [clone, ...clone.querySelectorAll("*")];

  sourceElements.forEach((source, index) => {
    const target = clonedElements[index];
    if (!target) return;
    const computed = window.getComputedStyle(source);
    const attributes = ["fill", "stroke", "stop-color", "color"];

    attributes.forEach((attribute) => {
      const value = target.getAttribute(attribute);
      if (value) target.setAttribute(attribute, resolveCssVariables(value, computed));
    });

    const style = target.getAttribute("style");
    if (style) target.setAttribute("style", resolveCssVariables(style, computed));
  });

  const rect = svg.getBoundingClientRect();
  const width = rect.width || Number(svg.getAttribute("width")) || 800;
  const height = rect.height || Number(svg.getAttribute("height")) || 450;
  const computedSvg = window.getComputedStyle(svg);

  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("viewBox", svg.getAttribute("viewBox") || `0 0 ${width} ${height}`);
  clone.setAttribute("font-family", computedSvg.fontFamily || "sans-serif");

  return { source: new XMLSerializer().serializeToString(clone), width, height };
}

function downloadSvg(root, fileName) {
  const serialized = serializeSvg(root);
  if (!serialized) return;
  const blob = new Blob([serialized.source], { type: "image/svg+xml;charset=utf-8" });
  downloadBlob(blob, `${safeFileName(fileName)}.svg`);
}

function downloadPng(root, fileName) {
  const serialized = serializeSvg(root);
  if (!serialized) return;

  const svgBlob = new Blob([serialized.source], { type: "image/svg+xml;charset=utf-8" });
  const sourceUrl = URL.createObjectURL(svgBlob);
  const image = new Image();
  image.decoding = "async";

  image.onload = () => {
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(serialized.width * scale));
    canvas.height = Math.max(1, Math.round(serialized.height * scale));
    const context = canvas.getContext("2d");
    if (!context) {
      URL.revokeObjectURL(sourceUrl);
      return;
    }

    context.scale(scale, scale);
    context.drawImage(image, 0, 0, serialized.width, serialized.height);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${safeFileName(fileName)}.png`);
      URL.revokeObjectURL(sourceUrl);
    }, "image/png");
  };

  image.onerror = () => URL.revokeObjectURL(sourceUrl);
  image.src = sourceUrl;
}

function ChartFrame({
  title,
  subtitle,
  ariaLabel,
  filename,
  children,
  loading = false,
  empty = false,
  emptyMessage = "No chart data yet.",
  error = "",
  heightClass = "h-55",
  className = "",
  enableExport = true,
  onReset,
}) {
  const rootRef = useRef(null);
  const [resetKey, setResetKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const chartName = ariaLabel || title || "Chart";
  const exportName = filename || chartName;

  useEffect(() => {
    const element = rootRef.current;
    if (!element) return;

    const onFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === element);
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const element = rootRef.current;
    if (!element) return;

    if (isFullscreen) {
      if (document.fullscreenElement === element && document.exitFullscreen) {
        await document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
      return;
    }

    if (element.requestFullscreen) {
      try {
        await element.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch {
        // fall back to CSS fullscreen below
      }
    }
    setIsFullscreen(true);
  }, [isFullscreen]);

  const resetView = useCallback(() => {
    setResetKey((value) => value + 1);
    onReset?.();
  }, [onReset]);

  const fullscreenClass = isFullscreen ? "fixed inset-0 z-50 overflow-auto bg-(--background) p-4" : "";

  return (
    <figure
      ref={rootRef}
      className={`relative rounded-xl ${fullscreenClass} ${className}`}
      aria-label={chartName}
    >
      <figcaption className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {title ? <p className="text-xs font-medium text-(--foreground)">{title}</p> : null}
          {subtitle ? <p className="mt-0.5 text-xs text-(--muted-foreground)">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="subtle"
            className={CONTROL_CLASS}
            onClick={resetView}
            disabled={loading}
            aria-label="Reset view"
            title="Reset view"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="subtle"
            className={CONTROL_CLASS}
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            aria-pressed={isFullscreen}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
          </Button>
          {enableExport ? (
            <>
              <Button
                type="button"
                variant="subtle"
                className={CONTROL_CLASS}
                onClick={() => downloadSvg(rootRef.current, exportName)}
                disabled={loading || empty || !!error}
                aria-label="Export SVG"
                title="Export SVG"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs">SVG</span>
              </Button>
              <Button
                type="button"
                variant="subtle"
                className={CONTROL_CLASS}
                onClick={() => downloadPng(rootRef.current, exportName)}
                disabled={loading || empty || !!error}
                aria-label="Export PNG"
                title="Export PNG"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs">PNG</span>
              </Button>
            </>
          ) : null}
        </div>
      </figcaption>

      {error ? (
        <InlineError>{error}</InlineError>
      ) : loading ? (
        <Skeleton className={`${heightClass} w-full`} />
      ) : empty ? (
        <Empty>{emptyMessage}</Empty>
      ) : (
        <div key={resetKey} className={`${heightClass} w-full`} role="img" aria-label={chartName}>
          {children}
        </div>
      )}
    </figure>
  );
}

export default memo(ChartFrame);
