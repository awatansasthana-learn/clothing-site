export interface RailGarmentTransform {
  /** Horizontal parting offset in px when a neighboring garment is hovered/focused */
  partingX: number;
  /** Vertical arc offset in px along the subtly curved brushed-gold rail */
  curveY: number;
  /** Subtle 3D Y-axis turn angle in degrees (turns to 0 when focused) */
  rotateY: number;
  /** Pendulum Z-axis swing angle in degrees pivoting from the hanger hook */
  pendulumZ: number;
  /** Scale factor (elevates slightly when focused, tapers gently at edges) */
  scale: number;
  /** Vertical lift in px when hovered/focused */
  liftY: number;
  /** Z-index layer priority */
  zIndex: number;
  /** Floor shadow horizontal shift in px */
  shadowShiftX: number;
  /** Floor shadow opacity (0..1) */
  shadowOpacity: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Computes how much neighboring garments gently part sideways to create space
 * around the hovered or focused garment on the golden clothing rail.
 */
export function computeNeighborParting(
  index: number,
  activeIndex: number | null,
  maxShiftPx = 38,
): number {
  if (activeIndex === null || index === activeIndex) return 0;
  const delta = index - activeIndex;
  const absDelta = Math.abs(delta);
  const direction = delta > 0 ? 1 : -1;

  if (absDelta === 1) return direction * maxShiftPx;
  if (absDelta === 2) return direction * Math.round(maxShiftPx * 0.48);
  if (absDelta === 3) return direction * Math.round(maxShiftPx * 0.2);
  return 0;
}

/**
 * Computes the vertical drop (in px) along a gently sweeping curved rail
 * based on normalized distance from the center of the studio viewport (-1..1).
 */
export function computeRailCurveY(
  normalizedCenterOffset: number,
  arcDepthPx = 18,
): number {
  const clamped = clamp(normalizedCenterOffset, -1.6, 1.6);
  return clamped * clamped * arcDepthPx;
}

/**
 * Computes damped pendulum swing angle from rail velocity and ambient gentle studio air.
 */
export function computePendulumAngle(params: {
  railVelocity: number;
  timeSec: number;
  index: number;
  isHovered: boolean;
  reducedMotion: boolean;
}): number {
  const { railVelocity, timeSec, index, isHovered, reducedMotion } = params;
  if (reducedMotion) return 0;

  // Individual natural frequency & phase offset so garments never swing in robotic unison
  const freq = 1.05 + (index % 5) * 0.11;
  const phase = index * 1.17;
  const ambientAmplitude = isHovered ? 0.25 : 0.72;
  const ambientSwing = Math.sin(timeSec * freq + phase) * ambientAmplitude;

  // Inertial sway opposes rail travel velocity (moving rail right swings bottom left, i.e. positive Z)
  const velocityWeight = isHovered ? 0.08 : 0.26;
  const velocitySwing = clamp(railVelocity * velocityWeight, -10.5, 10.5);

  return clamp(ambientSwing + velocitySwing, -12, 12);
}

/**
 * Computes the complete GPU transform parameters for a hanging garment at `index`.
 */
export function computeGarmentTransform(params: {
  index: number;
  itemCenterX: number;
  viewportCenterX: number;
  viewportWidth: number;
  hoveredIndex: number | null;
  railVelocity: number;
  timeSec: number;
  reducedMotion: boolean;
  isCompact: boolean;
}): RailGarmentTransform {
  const {
    index,
    itemCenterX,
    viewportCenterX,
    viewportWidth,
    hoveredIndex,
    railVelocity,
    timeSec,
    reducedMotion,
    isCompact,
  } = params;

  const halfViewport = Math.max(viewportWidth * 0.5, 180);
  const normDist = (itemCenterX - viewportCenterX) / halfViewport;
  const absNorm = Math.abs(normDist);
  const isHovered = hoveredIndex === index;

  const partingX = computeNeighborParting(
    index,
    hoveredIndex,
    isCompact ? 20 : 40,
  );
  const curveY = computeRailCurveY(normDist, isCompact ? 10 : 15);

  const baseRotateY = clamp(normDist * -14, -22, 22);
  const rotateY = reducedMotion ? 0 : isHovered ? 0 : baseRotateY;

  const baseScale = clamp(1 - absNorm * 0.075, 0.88, 1);
  const scale = isHovered ? (reducedMotion ? 1.02 : 1.055) : baseScale;
  const liftY = isHovered ? (reducedMotion ? -3 : -7) : 0;

  const pendulumZ = computePendulumAngle({
    railVelocity,
    timeSec,
    index,
    isHovered,
    reducedMotion,
  });

  const zIndex = isHovered ? 40 : Math.max(1, 25 - Math.round(absNorm * 12));
  const shadowShiftX = pendulumZ * -2.2;
  const shadowOpacity = isHovered
    ? 0.26
    : clamp(0.19 - absNorm * 0.06, 0.08, 0.2);

  return {
    partingX,
    curveY,
    rotateY,
    pendulumZ,
    scale,
    liftY,
    zIndex,
    shadowShiftX,
    shadowOpacity,
  };
}

/**
 * Computes showroom scroll progress (0..1) and active centered garment index.
 */
export function computeRailProgress(
  scrollX: number,
  maxScrollX: number,
  itemCount: number,
): { progress: number; activeIndex: number } {
  if (itemCount <= 1 || maxScrollX <= 0) {
    return { progress: 0, activeIndex: 0 };
  }
  const progress = clamp(scrollX / maxScrollX, 0, 1);
  const activeIndex = clamp(
    Math.round(progress * (itemCount - 1)),
    0,
    itemCount - 1,
  );
  return { progress, activeIndex };
}
