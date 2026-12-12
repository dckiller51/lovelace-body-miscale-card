/* eslint-disable @typescript-eslint/no-explicit-any */
import { formatTime } from 'custom-card-helpers';

import { body_kg, body_lb } from './const';

/**
 * Format the last measurement timestamp in a compact, locale-aware way
 * (abbreviated month, e.g. "22 oct. 2026 09:53" / "Oct 22, 2026 9:53 AM")
 * so it fits in the narrow columns of the card on mobile (#236).
 * Returns the original value if it can't be parsed.
 */
export function formatMeasurementTime(value: string, locale: any): string {
  const parsedDate = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(parsedDate.getTime())) return value;
  try {
    const date = new Intl.DateTimeFormat(locale?.language, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(parsedDate);
    return `${date} ${formatTime(parsedDate, locale)}`;
  } catch {
    return value;
  }
}
export function deepMerge(...sources: any[]): Record<string, any> {
  const overrideArrays = ['severity']; // Clés dont les tableaux doivent être écrasés
  const isObject = (obj: any): obj is Record<string, any> =>
    obj && typeof obj === 'object';

  const target: Record<string, any> = {};

  sources
    .filter((source) => isObject(source))
    .forEach((source) => {
      Object.keys(source).forEach((key) => {
        const sourceValue = source[key];

        if (key in target) {
          const targetValue = target[key];

          if (Array.isArray(targetValue) && Array.isArray(sourceValue)) {
            if (!overrideArrays.includes(key))
              target[key] = targetValue.concat(sourceValue);
          } else if (isObject(targetValue) && isObject(sourceValue)) {
            target[key] = deepMerge({ ...targetValue }, sourceValue);
          }
        } else {
          target[key] = sourceValue;
        }
      });
    });

  return target;
}

export function filterByImpedance<T extends { 
  impedance_required?: boolean;
  dual_impedance_required?: boolean;
}>(
  data: Record<string, T>,
  model: boolean,
  dual_impedance?: boolean,
): T[] {
  return Object.values(data).filter((item) => {
    if (!model) {
      return !item.impedance_required && !item.dual_impedance_required;
    }
    if (!dual_impedance) {
      return item.dual_impedance_required !== true;
    }
    // mode dual
    return item.dual_impedance_required !== false;
  });
}

const sameThresholds = (a: any[], b: any[]): boolean =>
  a.length === b.length &&
  a.every(
    (seg, i) =>
      Number(seg?.from) === Number(b[i]?.from) &&
      Number(seg?.to) === Number(b[i]?.to),
  );

/**
 * Return the severity to use for a body element in the selected unit (#234).
 *
 * The stub config written when the card is added contains the kg thresholds.
 * When the card is then switched to lbs, those kg thresholds would win over the
 * lbs defaults while the value is converted to lbs, so the marker leaves the bar.
 * If the configured thresholds are exactly the defaults of the *other* unit, they
 * are replaced by the defaults of the selected unit (custom colors/labels are kept).
 * Any other custom severity is returned unchanged.
 */
export function resolveBodySeverity(
  key: string,
  severity: any,
  unitLb: boolean | undefined,
): any {
  const target = (unitLb ? body_lb : body_kg)[key]?.severity;
  const other = (unitLb ? body_kg : body_lb)[key]?.severity;

  if (severity === undefined) return target;

  if (
    Array.isArray(severity) &&
    Array.isArray(target) &&
    Array.isArray(other) &&
    !sameThresholds(target, other) &&
    sameThresholds(severity, other)
  ) {
    return target.map((seg, i) => ({
      ...seg,
      color: severity[i]?.color ?? seg.color,
      label: severity[i]?.label ?? seg.label,
    }));
  }

  return severity;
}

/**
 * True when `severity` has the same thresholds as the card defaults
 * (kg or lbs) for this body element, i.e. the user did not customize it.
 */
export function isDefaultSeverity(key: string, severity: any): boolean {
  if (!Array.isArray(severity)) return false;
  return [body_kg[key]?.severity, body_lb[key]?.severity].some(
    (def) => Array.isArray(def) && sameThresholds(severity, def),
  );
}

/**
 * Keep the colors / labels the user changed on default thresholds (#72).
 * `configured` has the default thresholds (see isDefaultSeverity); when a
 * segment's color or label differs from the default one, it is applied to the
 * same segment of `computed` (only when both have the same number of segments).
 */
export function keepCustomStyle(key: string, configured: any, computed: any[]): any[] {
  if (!Array.isArray(configured) || configured.length !== computed.length) return computed;
  const def = [body_kg[key]?.severity, body_lb[key]?.severity].find(
    (d) => Array.isArray(d) && sameThresholds(configured, d),
  ) as any[] | undefined;
  if (!def) return computed;

  return computed.map((seg, i) => ({
    ...seg,
    color: configured[i]?.color && configured[i].color !== def[i]?.color ? configured[i].color : seg.color,
    label: configured[i]?.label && configured[i].label !== def[i]?.label ? configured[i].label : seg.label,
  }));
}

/* ------------------------------------------------------------------------
 * Smooth color gradient for the color bars (`color_gradient`, #268).
 * Each segment's color is placed at the middle of the segment, so the
 * colors blend across the thresholds instead of changing abruptly.
 * --------------------------------------------------------------------- */
export interface GradientStop {
  percent: number;
  color: string; // #rrggbb
}

const HEX_COLOR = /^#([0-9a-f]{6})$/i;

const hexToRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const rgbToHex = (rgb: number[]): string =>
  '#' + rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');

/** Stops at the middle of each segment; undefined if a color is not a #rrggbb value. */
export function gradientStops(
  segments: { from: number; to: number; color: string }[],
  min: number,
  max: number,
): GradientStop[] | undefined {
  const range = max - min;
  if (range <= 0 || segments.length < 2) return undefined;
  if (!segments.every((seg) => HEX_COLOR.test(seg.color))) return undefined;
  return segments.map((seg) => ({
    percent: (((seg.from + seg.to) / 2 - min) / range) * 100,
    color: seg.color,
  }));
}

/** CSS linear-gradient for the whole bar. */
export function gradientCss(stops: GradientStop[]): string {
  const parts = stops.map((s) => `${s.color} ${s.percent.toFixed(2)}%`);
  return `linear-gradient(to right, ${stops[0].color} 0%, ${parts.join(', ')}, ${
    stops[stops.length - 1].color
  } 100%)`;
}

/** Color of the gradient at `percent` (0-100). */
export function gradientColorAt(stops: GradientStop[], percent: number): string {
  if (percent <= stops[0].percent) return stops[0].color;
  const last = stops[stops.length - 1];
  if (percent >= last.percent) return last.color;
  const i = stops.findIndex((s) => s.percent >= percent);
  const a = stops[i - 1];
  const b = stops[i];
  const t = (percent - a.percent) / (b.percent - a.percent || 1);
  const ca = hexToRgb(a.color);
  const cb = hexToRgb(b.color);
  return rgbToHex(ca.map((c, k) => c + (cb[k] - c) * t));
}
