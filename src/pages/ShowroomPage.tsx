import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ProductRecord } from '../types/shop';
import { formatPaise } from '../utils/commerce';
import {
  clamp,
  computeGarmentTransform,
  computeRailProgress,
} from '../utils/railPhysics';
import { LuxuryImage } from '../components/LuxuryImage';

interface RailFilterOption {
  id: string;
  label: string;
  matches: (p: ProductRecord) => boolean;
}

const RAIL_FILTERS: RailFilterOption[] = [
  { id: 'all', label: 'All Creations', matches: () => true },
  {
    id: 'kurti-bangles',
    label: 'Kurti + Bangles',
    matches: (p) => p.setCategorySlug === 'kurti-bangles',
  },
  {
    id: 'kurti-palazzo-dupatta',
    label: 'Three-Piece Sets',
    matches: (p) => p.setCategorySlug === 'kurti-palazzo-dupatta',
  },
  {
    id: 'kurti-palazzo',
    label: 'Kurti + Palazzo',
    matches: (p) => p.setCategorySlug === 'kurti-palazzo',
  },
  {
    id: 'kurti-earrings',
    label: 'Kurti + Earrings',
    matches: (p) => p.setCategorySlug === 'kurti-earrings',
  },
  {
    id: 'top-official-earrings',
    label: 'Office Wear',
    matches: (p) =>
      p.setCategorySlug === 'top-official-earrings' ||
      p.occasion === 'Official',
  },
  {
    id: 'earrings-bangles',
    label: 'Earrings + Bangles',
    matches: (p) => p.setCategorySlug === 'earrings-bangles',
  },
];

function getSetShortLabel(slug: string): string {
  switch (slug) {
    case 'kurti-bangles':
      return 'Kurti + Bangles';
    case 'kurti-palazzo-dupatta':
      return '3-Piece Ensemble';
    case 'kurti-palazzo':
      return 'Kurti + Palazzo';
    case 'kurti-earrings':
      return 'Kurti + Earrings';
    case 'top-official-earrings':
      return 'Top + Office Earrings';
    case 'earrings-bangles':
      return 'Earrings + Bangles';
    default:
      return 'Matched Set';
  }
}

/**
 * Precision brushed-gold boutique hanger SVG anchored right onto the golden rail.
 * Jewelry-only sets receive a suspended gold-bar & silk-ribbon presentation hanger.
 */
function BoutiqueHangerSvg({ isJewelryOnly }: { isJewelryOnly: boolean }) {
  if (isJewelryOnly) {
    return (
      <svg
        viewBox="0 0 220 62"
        className="w-full h-[54px] sm:h-[60px] block pointer-events-none select-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="goldHookJewel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#947644" />
            <stop offset="45%" stopColor="#E6CF9E" />
            <stop offset="70%" stopColor="#B89962" />
            <stop offset="100%" stopColor="#7C6033" />
          </linearGradient>
        </defs>
        {/* Hook gripping the curved gold rail */}
        <path
          d="M 110 26 L 110 14 C 110 5, 121 5, 121 12 C 121 16, 117 18, 114 17"
          fill="none"
          stroke="url(#goldHookJewel)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Brass collar */}
        <rect
          x="105"
          y="24"
          width="10"
          height="5"
          rx="1.5"
          fill="url(#goldHookJewel)"
        />
        {/* Silk suspension cords */}
        <line
          x1="110"
          y1="29"
          x2="46"
          y2="56"
          stroke="#B69A68"
          strokeWidth="1.35"
          strokeOpacity="0.85"
        />
        <line
          x1="110"
          y1="29"
          x2="174"
          y2="56"
          stroke="#B69A68"
          strokeWidth="1.35"
          strokeOpacity="0.85"
        />
        {/* Brushed gold velvet-frame hanging bar */}
        <rect
          x="32"
          y="54"
          width="156"
          height="5.5"
          rx="2.75"
          fill="url(#goldHookJewel)"
        />
        <circle cx="32" cy="56.75" r="4" fill="url(#goldHookJewel)" />
        <circle cx="188" cy="56.75" r="4" fill="url(#goldHookJewel)" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 220 62"
      className="w-full h-[54px] sm:h-[60px] block pointer-events-none select-none overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="goldHook" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8E703E" />
          <stop offset="40%" stopColor="#EAD4A6" />
          <stop offset="68%" stopColor="#BA9B65" />
          <stop offset="100%" stopColor="#775C30" />
        </linearGradient>
        <linearGradient id="hangerBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E4CBA0" />
          <stop offset="50%" stopColor="#C1A16B" />
          <stop offset="100%" stopColor="#8B6E3F" />
        </linearGradient>
      </defs>
      {/* Brushed brass hook resting over rail */}
      <path
        d="M 110 27 L 110 14 C 110 5, 121 5, 121 12 C 121 16, 117 18, 114 17"
        fill="none"
        stroke="url(#goldHook)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Sculpted boutique hanger shoulders */}
      <path
        d="M 110 26 C 98 28, 72 41, 28 53 C 22 54.5, 20 58, 26 59 L 44 59 C 47 59, 49 56, 52 56 L 168 56 C 171 56, 173 59, 176 59 L 194 59 C 200 58, 198 54.5, 192 53 C 148 41, 122 28, 110 26 Z"
        fill="url(#hangerBody)"
        stroke="#7D6134"
        strokeWidth="0.7"
      />
      {/* Specular brushed-gold rim highlight */}
      <path
        d="M 34 53.5 C 74 42, 98 30, 110 28.5 C 122 30, 146 42, 186 53.5"
        fill="none"
        stroke="#FFF6E2"
        strokeOpacity="0.65"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ShowroomPage() {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const {
    allProducts,
    loadingCatalog,
    quickViewProduct,
    setQuickViewProduct,
    cartOpen,
    setCartOpen,
    cart,
  } = useStore();
  const isOverlayOpen = Boolean(quickViewProduct) || cartOpen;

  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [activeCenterIdx, setActiveCenterIdx] = useState<number>(0);
  const [progressRatio, setProgressRatio] = useState<number>(0);
  const [isClosing, setIsClosing] = useState<boolean>(false);
  const [hasEntered, setHasEntered] = useState<boolean>(prefersReducedMotion);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );

  // Filter live PostgreSQL products cleanly
  const displayedProducts = useMemo(() => {
    const rule =
      RAIL_FILTERS.find((f) => f.id === activeFilter) ?? RAIL_FILTERS[0];
    const filtered = allProducts.filter(rule.matches);
    return filtered.length > 0 ? filtered : allProducts;
  }, [allProducts, activeFilter]);

  const isCompact = viewportWidth < 640;
  const slotWidth = isCompact ? 236 : viewportWidth < 1024 ? 264 : 284;
  const maxScroll = Math.max(0, (displayedProducts.length - 1) * slotWidth);

  // Refs for 60fps zero-re-render physics loop
  const stageRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([]);

  const physicsRef = useRef({
    scrollX: 0,
    targetScrollX: 0,
    velocity: 0,
    smoothedVelocity: 0,
    isDragging: false,
    pointerId: -1,
    dragStartX: 0,
    dragStartScrollX: 0,
    lastPointerX: 0,
    lastPointerTime: 0,
    dragMoved: false,
    hoveredIdx: null as number | null,
    lastReportedIdx: -1,
    lastReportedProgress: -1,
  });

  // Sync hoveredIdx into physicsRef without restarting RAF
  useEffect(() => {
    physicsRef.current.hoveredIdx = hoveredIdx;
  }, [hoveredIdx]);

  // Trigger entrance sweep on mount
  useEffect(() => {
    if (prefersReducedMotion) {
      setHasEntered(true);
      return;
    }
    const timer = window.setTimeout(() => setHasEntered(true), 60);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  // Responsive viewport listener
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Reset rail gracefully when filter changes
  useEffect(() => {
    const p = physicsRef.current;
    p.scrollX = 0;
    p.targetScrollX = 0;
    p.velocity = prefersReducedMotion ? 0 : 12; // Gentle entrance settle sway
    setHoveredIdx(null);
    setActiveCenterIdx(0);
    setProgressRatio(0);
  }, [activeFilter, prefersReducedMotion]);

  // Jump cleanly to a specific garment index along the golden rail
  const glideToIndex = useCallback(
    (idx: number) => {
      const clampedIdx = clamp(idx, 0, Math.max(0, displayedProducts.length - 1));
      const target = clampedIdx * slotWidth;
      physicsRef.current.targetScrollX = target;
      if (prefersReducedMotion) {
        physicsRef.current.scrollX = target;
        physicsRef.current.velocity = 0;
      }
    },
    [displayedProducts.length, slotWidth, prefersReducedMotion],
  );

  // Main 60fps GPU-compositor physics & pendulum loop
  useEffect(() => {
    if (isOverlayOpen) return;
    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const p = physicsRef.current;
      const timeSec = (now - startTime) / 1000;

      if (!p.isDragging) {
        if (prefersReducedMotion) {
          p.scrollX = clamp(p.targetScrollX, 0, maxScroll);
          p.velocity = 0;
          p.smoothedVelocity = 0;
        } else {
          // Apply inertial coasting velocity then spring-pull back inside rail boundaries
          p.targetScrollX += p.velocity;
          p.velocity *= 0.91;
          if (Math.abs(p.velocity) < 0.04) p.velocity = 0;

          if (p.targetScrollX < 0) {
            p.targetScrollX += (0 - p.targetScrollX) * 0.22;
            p.velocity *= 0.65;
          } else if (p.targetScrollX > maxScroll) {
            p.targetScrollX += (maxScroll - p.targetScrollX) * 0.22;
            p.velocity *= 0.65;
          }

          const prevScroll = p.scrollX;
          p.scrollX += (p.targetScrollX - p.scrollX) * 0.14;
          const frameVelocity = p.scrollX - prevScroll;
          p.smoothedVelocity += (frameVelocity - p.smoothedVelocity) * 0.16;
        }
      } else {
        const frameVelocity = (p.targetScrollX - p.scrollX) * 0.45;
        p.scrollX += frameVelocity;
        p.smoothedVelocity += (frameVelocity - p.smoothedVelocity) * 0.24;
      }

      const stageWidth = stageRef.current?.clientWidth ?? viewportWidth;
      const viewportCenterX = stageWidth * 0.5;
      const trackLeadX = viewportCenterX - slotWidth * 0.5 - p.scrollX;

      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${trackLeadX.toFixed(2)}px, 0, 0)`;
      }

      // Subtle architectural parallax on the studio sandstone arches behind the rail
      if (backdropRef.current && !prefersReducedMotion) {
        const parallaxX = clamp(-p.scrollX * 0.08, -220, 40);
        backdropRef.current.style.transform = `translate3d(${parallaxX.toFixed(2)}px, 0, 0)`;
      }

      // Update each hanging garment's 3D curve, neighbor parting, hover turn, and pendulum swing
      for (let i = 0; i < displayedProducts.length; i += 1) {
        const el = itemRefs.current[i];
        if (!el) continue;

        const itemCenterX = trackLeadX + i * slotWidth + slotWidth * 0.5;
        const tf = computeGarmentTransform({
          index: i,
          itemCenterX,
          viewportCenterX,
          viewportWidth: stageWidth,
          hoveredIndex: p.hoveredIdx,
          railVelocity: p.smoothedVelocity,
          timeSec,
          reducedMotion: prefersReducedMotion,
          isCompact,
        });

        el.style.zIndex = String(tf.zIndex);
        el.style.transform = `translate3d(${tf.partingX.toFixed(2)}px, ${(tf.curveY + tf.liftY).toFixed(2)}px, 0) rotateZ(${tf.pendulumZ.toFixed(2)}deg) rotateY(${tf.rotateY.toFixed(2)}deg) scale(${tf.scale.toFixed(4)})`;

        const shadowEl = shadowRefs.current[i];
        if (shadowEl) {
          shadowEl.style.opacity = tf.shadowOpacity.toFixed(3);
          shadowEl.style.transform = `translate3d(${(tf.partingX + tf.shadowShiftX).toFixed(2)}px, 0, 0) scaleX(${(tf.scale * 0.96).toFixed(3)})`;
        }
      }

      // Throttled state sync for bottom showroom position indicator
      const { progress, activeIndex } = computeRailProgress(
        p.scrollX,
        maxScroll,
        displayedProducts.length,
      );
      if (
        activeIndex !== p.lastReportedIdx ||
        Math.abs(progress - p.lastReportedProgress) > 0.008
      ) {
        p.lastReportedIdx = activeIndex;
        p.lastReportedProgress = progress;
        setActiveCenterIdx(activeIndex);
        setProgressRatio(progress);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    displayedProducts.length,
    isCompact,
    isOverlayOpen,
    maxScroll,
    prefersReducedMotion,
    slotWidth,
    viewportWidth,
  ]);

  // Smooth wheel scroll (vertical or horizontal wheel maps directly to horizontal rail travel)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const p = physicsRef.current;
      if (prefersReducedMotion) {
        p.targetScrollX = clamp(p.targetScrollX + delta * 1.1, 0, maxScroll);
      } else {
        p.velocity = clamp(p.velocity + delta * 0.22, -46, 46);
      }
    };

    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [maxScroll, prefersReducedMotion]);

  // Keyboard navigation along the rail
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.querySelector('[role="dialog"]') ||
        isClosing
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        glideToIndex(activeCenterIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        glideToIndex(activeCenterIdx - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        glideToIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        glideToIndex(displayedProducts.length - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCenterIdx, displayedProducts.length, glideToIndex, isClosing]);

  // Touch & mouse pointer drag with momentum inertia
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow interactive buttons inside cards to fire clicks normally while still tracking drags
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const p = physicsRef.current;
    p.isDragging = true;
    p.pointerId = e.pointerId;
    p.dragStartX = e.clientX;
    p.dragStartScrollX = p.scrollX;
    p.lastPointerX = e.clientX;
    p.lastPointerTime = performance.now();
    p.dragMoved = false;
    p.velocity = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;
    if (!p.isDragging || p.pointerId !== e.pointerId) return;

    const dxFromStart = e.clientX - p.dragStartX;
    if (Math.abs(dxFromStart) > 8) {
      p.dragMoved = true;
    }

    const now = performance.now();
    const dt = Math.max(8, now - p.lastPointerTime);
    const stepDx = e.clientX - p.lastPointerX;
    p.lastPointerX = e.clientX;
    p.lastPointerTime = now;

    // Gentle rubber-band resistance beyond rail edges
    let desired = p.dragStartScrollX - dxFromStart;
    if (desired < 0) desired *= 0.35;
    if (desired > maxScroll) desired = maxScroll + (desired - maxScroll) * 0.35;
    p.targetScrollX = desired;

    if (!prefersReducedMotion) {
      p.velocity = clamp((-stepDx / dt) * 16, -42, 42);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;
    if (!p.isDragging || p.pointerId !== e.pointerId) return;
    p.isDragging = false;
    p.pointerId = -1;
    // Clear dragMoved right after click event tick
    window.setTimeout(() => {
      physicsRef.current.dragMoved = false;
    }, 40);
  };

  // Click on progress bar scrubs smoothly to that position on the rail
  const handleProgressTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const nextIdx = Math.round(ratio * Math.max(0, displayedProducts.length - 1));
    glideToIndex(nextIdx);
  };

  // Premium closing animation back to the main storefront
  const handleBackToStore = () => {
    if (prefersReducedMotion) {
      navigate('/');
      return;
    }
    setIsClosing(true);
    window.setTimeout(() => {
      navigate('/');
    }, 360);
  };

  const activeProduct =
    displayedProducts[activeCenterIdx] ?? displayedProducts[0] ?? null;

  return (
    <div className="fixed inset-0 z-30 flex flex-col overflow-hidden bg-[#FAF7F2] text-[#30251F] select-none">
      {/* Studio Architectural Backdrop (Warm Ivory Plaster, Sandstone Arches & Overhead Lighting) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          background:
            'linear-gradient(180deg, #FBF8F3 0%, #F4ECE0 52%, #EADAC5 78%, #DFCBB1 100%)',
        }}
      >
        {/* Soft recessed gallery ceiling spotlights */}
        <div
          className="absolute inset-x-0 top-0 h-[58%]"
          style={{
            background:
              'radial-gradient(ellipse 42% 55% at 24% 0%, rgba(255,252,245,0.92) 0%, transparent 72%), radial-gradient(ellipse 46% 60% at 50% 0%, rgba(255,250,240,0.96) 0%, transparent 74%), radial-gradient(ellipse 42% 55% at 76% 0%, rgba(255,252,245,0.9) 0%, transparent 72%)',
          }}
        />

        {/* Subtle Architectural Boutique Arches with gentle parallax */}
        <div
          ref={backdropRef}
          className="absolute inset-x-[-14%] top-[8%] bottom-[22%] flex items-end justify-around opacity-40 will-change-transform"
        >
          {[0, 1, 2, 3, 4].map((arch) => (
            <div
              key={arch}
              className="w-[240px] sm:w-[300px] lg:w-[340px] h-[88%] rounded-t-full border border-[#C9B393]/70 bg-gradient-to-b from-[#FFFCF8]/45 via-[#F4E9DA]/25 to-transparent"
            />
          ))}
        </div>

        {/* Honed Travertine Boutique Floor Plane */}
        <div
          className="absolute inset-x-0 bottom-0 h-[23%] border-t border-[#CEB89A]/70"
          style={{
            background:
              'linear-gradient(180deg, #E5D4BD 0%, #EFE4D4 42%, #E8D9C5 100%)',
          }}
        />
      </div>

      {/* Top Showroom Header (Compact <= 56px mobile, 3-zone clarity) */}
      <header className="relative z-30 shrink-0 h-14 sm:h-16 px-4 sm:px-8 border-b border-[#E2D1BA]/80 bg-[#FAF7F2]/85 backdrop-blur-md flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleBackToStore}
          className="inline-flex items-center gap-2 min-h-[40px] px-3 sm:px-4 border border-[#D8C3A5] bg-[#FFFCF8]/90 text-xs font-medium tracking-[0.12em] uppercase text-[#30251F] hover:border-[#B69A68] hover:text-[#8E703E] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Store</span>
        </button>

        <div className="hidden sm:flex items-center gap-3 min-w-0">
          <span className="font-serif text-xl lg:text-2xl tracking-[0.06em] text-[#30251F] whitespace-nowrap">
            Zari &amp; Loom
          </span>
          <span aria-hidden="true" className="text-[#B69A68]">
            ·
          </span>
          <span className="text-[11px] tracking-[0.2em] uppercase text-[#30251F]/65 whitespace-nowrap">
            The Golden Rail Showroom
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label={`Open shopping bag (${cart.totals.itemCount} items)`}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 sm:px-4 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.08em] hover:bg-[#49382F] transition-colors whitespace-nowrap shrink-0"
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#E8D9C5]" />
          <span className="tabular-nums">Bag ({cart.totals.itemCount})</span>
        </button>
      </header>

      {/* Editorial Category Rail Tabs */}
      <nav
        aria-label="Filter garments on the showroom rail"
        className="relative z-20 shrink-0 px-4 sm:px-8 py-2.5 border-b border-[#E6D6C1]/70 bg-[#FAF7F2]/70 backdrop-blur-sm"
      >
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar">
            {RAIL_FILTERS.map((filter) => {
              const isActive = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveFilter(filter.id)}
                  aria-pressed={isActive}
                  className={`relative py-1 text-xs tracking-[0.08em] whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#30251F] font-semibold'
                      : 'text-[#30251F]/60 hover:text-[#30251F]'
                  }`}
                >
                  {filter.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-2.5 h-[2px] bg-[#B69A68]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <span className="hidden lg:inline text-[11px] tracking-[0.14em] uppercase text-[#30251F]/55 tabular-nums whitespace-nowrap shrink-0">
            {displayedProducts.length} Matched Sets on Rail
          </span>
        </div>
      </nav>

      {/* Full-Screen Interactive Golden Clothing Rail Studio */}
      <main
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="Interactive luxury clothing rail showroom"
        className="relative z-10 flex-1 min-h-0 overflow-hidden cursor-grab active:cursor-grabbing touch-none"
        style={{ perspective: '1300px' }}
      >
        {/* Curved Brushed-Gold Clothing Rail & Ceiling Suspension Rods */}
        <motion.div
          aria-hidden="true"
          initial={prefersReducedMotion ? false : { opacity: 0, y: -16 }}
          animate={{ opacity: isClosing ? 0 : 1, y: isClosing ? -12 : 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-x-0 top-0 h-[112px] sm:h-[126px] z-10"
        >
          <svg
            viewBox="0 0 1440 128"
            preserveAspectRatio="none"
            className="w-full h-full block overflow-visible"
          >
            <defs>
              <linearGradient id="brushedGoldRail" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#856837" />
                <stop offset="28%" stopColor="#EBD6A8" />
                <stop offset="52%" stopColor="#FAF0D7" />
                <stop offset="76%" stopColor="#B69A68" />
                <stop offset="100%" stopColor="#6D5328" />
              </linearGradient>
              <linearGradient id="dropRodGold" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8C6E3D" />
                <stop offset="50%" stopColor="#EFE0BC" />
                <stop offset="100%" stopColor="#7C6032" />
              </linearGradient>
              <filter id="railShadow" x="-5%" y="-20%" width="110%" height="220%">
                <feDropShadow
                  dx="0"
                  dy="6"
                  stdDeviation="5"
                  floodColor="#4A3721"
                  floodOpacity="0.22"
                />
              </filter>
            </defs>

            {/* Slender brushed-gold vertical ceiling suspension rods */}
            <rect x="178" y="0" width="4" height="72" fill="url(#dropRodGold)" />
            <rect x="171" y="0" width="18" height="5" fill="#9E804B" />
            <rect x="718" y="0" width="4" height="56" fill="url(#dropRodGold)" />
            <rect x="711" y="0" width="18" height="5" fill="#9E804B" />
            <rect x="1258" y="0" width="4" height="72" fill="url(#dropRodGold)" />
            <rect x="1251" y="0" width="18" height="5" fill="#9E804B" />

            {/* Subtle swept curved brushed-gold clothing bar */}
            <path
              d="M -20 79 Q 720 44, 1460 79"
              fill="none"
              stroke="url(#brushedGoldRail)"
              strokeWidth="9.5"
              strokeLinecap="round"
              filter="url(#railShadow)"
            />
            {/* Specular metallic sheen line */}
            <path
              d="M -20 77.5 Q 720 42.5, 1460 77.5"
              fill="none"
              stroke="#FFF9EB"
              strokeOpacity="0.72"
              strokeWidth="1.6"
            />
          </svg>
        </motion.div>

        {/* Loading State */}
        {loadingCatalog && displayedProducts.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="font-serif text-xl text-[#30251F]/70">
              Preparing the atelier rail…
            </p>
          </div>
        ) : (
          /* Horizontal Gliding Garment Rail Track */
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{
              opacity: isClosing ? 0 : hasEntered ? 1 : 0,
              y: isClosing ? 14 : hasEntered ? 0 : 20,
            }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.55,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="absolute inset-0"
          >
            <div
              ref={trackRef}
              className="absolute left-0 top-[44px] sm:top-[52px] bottom-[20px] flex items-start will-change-transform"
              style={{
                transformStyle: 'preserve-3d',
              }}
            >
              {displayedProducts.map((product, index) => {
                const isHovered = hoveredIdx === index;
                const isCentered = activeCenterIdx === index;
                const isJewelryOnly =
                  product.setCategorySlug === 'earrings-bangles';
                const setLabel = getSetShortLabel(product.setCategorySlug);
                const cardWidth = isCompact ? 196 : viewportWidth < 1024 ? 218 : 234;
                const cardHeight = isCompact ? 268 : viewportWidth < 1024 ? 304 : 332;

                return (
                  <div
                    key={product.id}
                    style={{ width: `${slotWidth}px` }}
                    className="relative shrink-0 h-full flex flex-col items-center"
                  >
                    {/* Hanging Garment Unit (Pivots from Hanger Hook at 50% 6px) */}
                    <div
                      ref={(el) => {
                        itemRefs.current[index] = el;
                      }}
                      style={{
                        width: `${cardWidth}px`,
                        transformOrigin: '50% 8px',
                        transformStyle: 'preserve-3d',
                      }}
                      onMouseEnter={() => setHoveredIdx(index)}
                      onMouseLeave={() =>
                        setHoveredIdx((prev) => (prev === index ? null : prev))
                      }
                      className="relative will-change-transform transition-[filter] duration-200"
                    >
                      {/* Brushed-Gold Boutique Hanger */}
                      <BoutiqueHangerSvg isJewelryOnly={isJewelryOnly} />

                      {/* Interactive Hanging Garment Presentation Button */}
                      <button
                        type="button"
                        onFocus={() => {
                          setHoveredIdx(index);
                          glideToIndex(index);
                        }}
                        onBlur={() =>
                          setHoveredIdx((prev) => (prev === index ? null : prev))
                        }
                        onClick={() => {
                          if (physicsRef.current.dragMoved) return;
                          setQuickViewProduct(product);
                        }}
                        aria-label={`Inspect ${product.name}, ${formatPaise(product.pricePaise)}`}
                        className="group relative block w-full -mt-1.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B69A68] focus-visible:ring-offset-4 focus-visible:ring-offset-[#FAF7F2]"
                      >
                        {/* Draped Couture Frame */}
                        <div
                          style={{ height: `${cardHeight}px` }}
                          className={`relative w-full overflow-hidden bg-[#FFFCF8] border transition-all duration-300 ${
                            isHovered
                              ? 'border-[#B69A68] shadow-[0_26px_44px_-14px_rgba(48,37,31,0.34)]'
                              : isCentered
                                ? 'border-[#D8C3A3] shadow-[0_18px_32px_-12px_rgba(48,37,31,0.24)]'
                                : 'border-[#E5D6C2] shadow-[0_12px_22px_-12px_rgba(48,37,31,0.18)]'
                          }`}
                        >
                          <LuxuryImage
                            src={product.imageUrl}
                            alt={product.name}
                            loading={index < 5 ? 'eager' : 'lazy'}
                            className="w-full h-full object-cover pointer-events-none transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                          />

                          {/* Subtle vertical textile studio sheen */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(105deg, rgba(255,252,248,0.14) 0%, transparent 28%, transparent 72%, rgba(48,37,31,0.12) 100%)',
                            }}
                          />

                          {/* Measured editorial bottom scrim with hover inspection cue */}
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#241A14]/82 via-[#241A14]/35 to-transparent transition-opacity duration-300 ${
                              isHovered || isCentered
                                ? 'opacity-100'
                                : 'opacity-75'
                            }`}
                          />

                          {/* Clean Unboxed Atelier Caption Inside Lower Frame */}
                          <div className="absolute inset-x-0 bottom-0 p-3.5 text-[#FFFCF8]">
                            <p className="text-[10px] tracking-[0.16em] uppercase text-[#E8D9C5] truncate">
                              {setLabel} · {product.components.length} pcs
                            </p>
                            <h2 className="mt-0.5 font-serif text-base sm:text-lg leading-snug line-clamp-1">
                              {product.name}
                            </h2>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold tabular-nums text-[#FFFCF8]">
                                {formatPaise(product.pricePaise)}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] tracking-[0.14em] uppercase text-[#E8D9C5] transition-opacity duration-200 ${
                                  isHovered || isCentered
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                <Eye className="w-3 h-3" />
                                <span>Inspect</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Dangling Ivory Linen Atelier Price & Swatch Hang-Tag */}
                        <div className="mx-auto mt-2.5 flex items-center justify-center gap-2 text-[11px] text-[#30251F]/70">
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full border border-[#30251F]/25 shrink-0"
                            style={{ backgroundColor: product.colorHex }}
                          />
                          <span className="truncate max-w-[130px]">
                            {product.colorName}
                          </span>
                          <span aria-hidden="true" className="text-[#B69A68]">
                            ·
                          </span>
                          <span className="tabular-nums text-[#30251F]/55">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                        </div>
                      </button>
                    </div>

                    {/* Soft Cast Studio Floor Shadow Beneath Hanging Garment */}
                    <div
                      ref={(el) => {
                        shadowRefs.current[index] = el;
                      }}
                      aria-hidden="true"
                      style={{ width: `${Math.round(cardWidth * 0.76)}px` }}
                      className="pointer-events-none mt-auto mb-1 h-4 rounded-full bg-[#30251F] blur-lg will-change-transform"
                    />
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Quiet Edge Vignettes to Frame the Sweeping Rail */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#FAF7F2]/80 to-transparent z-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[#FAF7F2]/80 to-transparent z-20"
        />
      </main>

      {/* Bottom Architectural Showroom Position & Navigation Bar */}
      <footer className="relative z-30 shrink-0 px-4 sm:px-8 py-3.5 border-t border-[#DECBB2]/90 bg-[#FAF7F2]/92 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-2.5">
          {/* Active Centered Creation Summary + Controls */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-medium tracking-[0.14em] tabular-nums text-[#8E703E] shrink-0">
                {String(activeCenterIdx + 1).padStart(2, '0')} /{' '}
                {String(Math.max(1, displayedProducts.length)).padStart(2, '0')}
              </span>
              {activeProduct && (
                <>
                  <span aria-hidden="true" className="text-[#B69A68]/60">
                    ·
                  </span>
                  <p className="font-serif text-base sm:text-lg text-[#30251F] truncate">
                    {activeProduct.name}
                  </p>
                  <span className="hidden md:inline text-xs font-semibold tabular-nums text-[#30251F]/75 shrink-0">
                    {formatPaise(activeProduct.pricePaise)}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeProduct && (
                <button
                  type="button"
                  onClick={() => setQuickViewProduct(activeProduct)}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-9 border border-[#D8C3A5] bg-[#FFFCF8] text-[11px] font-medium tracking-[0.12em] uppercase text-[#30251F] hover:border-[#B69A68] transition-colors whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5 text-[#B69A68]" />
                  <span>Quick View</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => glideToIndex(activeCenterIdx - 1)}
                disabled={activeCenterIdx <= 0}
                aria-label="Glide rail left to previous garment"
                className="w-9 h-9 flex items-center justify-center border border-[#D8C3A5] bg-[#FFFCF8] text-[#30251F] hover:border-[#B69A68] disabled:opacity-35 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => glideToIndex(activeCenterIdx + 1)}
                disabled={activeCenterIdx >= displayedProducts.length - 1}
                aria-label="Glide rail right to next garment"
                className="w-9 h-9 flex items-center justify-center border border-[#D8C3A5] bg-[#FFFCF8] text-[#30251F] hover:border-[#B69A68] disabled:opacity-35 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Subtle Showroom Position Progress Indicator */}
          <div className="flex items-center gap-4">
            <div
              role="slider"
              tabIndex={0}
              aria-label="Showroom rail position"
              aria-valuemin={1}
              aria-valuemax={Math.max(1, displayedProducts.length)}
              aria-valuenow={activeCenterIdx + 1}
              onClick={handleProgressTrackClick}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') glideToIndex(activeCenterIdx + 1);
                if (e.key === 'ArrowLeft') glideToIndex(activeCenterIdx - 1);
              }}
              className="relative flex-1 h-5 flex items-center cursor-pointer group"
            >
              {/* Hairline champagne rail track */}
              <div className="w-full h-[2px] bg-[#E2D1BA] relative overflow-hidden">
                <div
                  className="h-full bg-[#B69A68] transition-[width] duration-150"
                  style={{
                    width: `${Math.max(6, Math.round(progressRatio * 100))}%`,
                  }}
                />
              </div>
              {/* Brushed-gold position marker */}
              <div
                aria-hidden="true"
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[#30251F] border border-[#B69A68] transition-[left] duration-150 group-hover:scale-125"
                style={{ left: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>

            <span className="hidden md:inline text-[11px] text-[#30251F]/55 whitespace-nowrap shrink-0">
              Scroll, drag rail, or click any creation to inspect
            </span>
          </div>
        </div>
      </footer>

      {/* Entrance & Premium Closing Atelier Curtain Overlay */}
      <AnimatePresence>
        {isClosing && !prefersReducedMotion && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            aria-hidden="true"
            className="fixed inset-0 z-50 bg-[#FAF7F2] flex items-center justify-center"
          >
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="font-serif text-2xl tracking-[0.08em] text-[#30251F]"
            >
              Returning to Zari &amp; Loom Boutique
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
