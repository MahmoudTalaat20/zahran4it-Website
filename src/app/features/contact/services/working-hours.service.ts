import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { WorkingHour, WorkingHoursResponse, WorkingHourGroup } from '../models/working-hour.model';

// ─── Pure helpers ──────────────────────────────────────────────────────────────

/**
 * Format a single numeric hour string as "9 ص"/"9 AM" etc.
 * @param num  trimmed hour value (e.g. "9")
 * @param meridiem  'am' | 'pm'
 * @param isAr  Arabic mode
 */
export function formatMeridiem(num: string, meridiem: 'am' | 'pm', isAr: boolean): string {
  const suffix = isAr
    ? meridiem === 'am' ? ' ص' : ' م'
    : meridiem === 'am' ? ' AM' : ' PM';
  return num + suffix;
}

/**
 * Format a fromHour/toHour pair into a localised range string.
 * Rules:
 *  – Trim both values.
 *  – Parse to int; if either is NaN or they are equal, return raw trimmed values joined by " – ".
 *  – If toInt < fromInt → toHour is PM (afternoon), fromHour is AM.
 *  – Otherwise both are assumed AM unless toInt > 12 (edge case → show raw).
 */
export function formatHourRange(from: string, to: string, isAr: boolean): string {
  const f = from.trim();
  const t = to.trim();
  const fi = parseInt(f, 10);
  const ti = parseInt(t, 10);

  if (isNaN(fi) || isNaN(ti) || fi === ti) {
    return `${f} – ${t}`;
  }

  if (ti < fi) {
    // Classic 9 AM – 5 PM pattern
    return `${formatMeridiem(f, 'am', isAr)} – ${formatMeridiem(t, 'pm', isAr)}`;
  }

  // Both AM (or unknown — show raw)
  return `${formatMeridiem(f, 'am', isAr)} – ${formatMeridiem(t, 'am', isAr)}`;
}

/**
 * Sort by rowNo, then group consecutive rows whose formatHourRange output is identical
 * into a single label (e.g. "السبت – الخميس").
 */
export function groupWorkingHours(hours: WorkingHour[], isAr: boolean): WorkingHourGroup[] {
  if (!hours.length) return [];

  const sorted = [...hours].sort((a, b) => a.rowNo - b.rowNo);
  const groups: WorkingHourGroup[] = [];

  let groupStart = sorted[0];
  let groupRange = formatHourRange(groupStart.fromHour, groupStart.toHour, isAr);
  let groupFirstLabel = isAr ? groupStart.day_Ar.trim() : groupStart.day_En.trim();
  let groupLastLabel = groupFirstLabel;

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i];
    const range = formatHourRange(item.fromHour, item.toHour, isAr);
    const label = isAr ? item.day_Ar.trim() : item.day_En.trim();

    if (range === groupRange) {
      groupLastLabel = label;
    } else {
      groups.push({
        label: groupFirstLabel === groupLastLabel
          ? groupFirstLabel
          : `${groupFirstLabel} – ${groupLastLabel}`,
        range: groupRange,
      });
      groupStart = item;
      groupRange = range;
      groupFirstLabel = label;
      groupLastLabel = label;
    }
  }

  // Push last group
  groups.push({
    label: groupFirstLabel === groupLastLabel
      ? groupFirstLabel
      : `${groupFirstLabel} – ${groupLastLabel}`,
    range: groupRange,
  });

  return groups;
}

// ─── Service ───────────────────────────────────────────────────────────────────

@Injectable({ providedIn: 'root' })
export class WorkingHoursService {
  private readonly http = inject(HttpClient);

  /** Single shared observable — one HTTP request regardless of how many components subscribe. */
  private readonly hours$ = this.http
    .get<WorkingHoursResponse>(`${environment.apiBase}/api/WorkingHours`)
    .pipe(
      map((r) => r.items ?? []),
      shareReplay(1),
    );

  /** Returns the raw sorted items. */
  getWorkingHours(): Observable<WorkingHour[]> {
    return this.hours$;
  }

  /** Returns grouped, display-ready rows for the given language. */
  getGroupedHours(isAr: boolean): Observable<WorkingHourGroup[]> {
    return this.hours$.pipe(
      map((items) => groupWorkingHours(items, isAr)),
    );
  }
}
