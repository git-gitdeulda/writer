# PWA Shell & Responsive Layout Spec
- **Vite / PWA**: `base: './'`, `registerType: 'autoUpdate'`, `manifest` (`WRITE`, `icon-192.png`, `icon-512.png`), Workbox `CacheFirst` for CDN `KoPubBatang` `.woff2`.
- **Root Shell**: `h-[100dvh] overflow-hidden` (`100vh` fallback).
- **Tablet / Mobile Keyboard**: Lock root `height` and `top` via `window.visualViewport` (`< 1024px`) so floating keyboard accessory bars never push the header off-screen.
- **Header & Scroll**: `<header>` is `shrink-0 sticky top-0 z-20`; only editor canvas scrolls (`flex-1 overflow-y-auto`).
- **Split-Screen**: `<main>` uses `min-w-0 flex-1 overflow-hidden`; sidebars are `lg:static` (1024–1279px) and `xl:fixed` (≥ 1280px).
