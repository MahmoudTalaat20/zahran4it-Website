export interface WorkingHour {
  id: number;
  rowNo: number;
  day_Ar: string;
  day_En: string;
  fromHour: string;
  toHour: string;
  photoURL?: string | null;
  photoTitle?: string | null;
  photoDiscription?: string | null;
  insertedDate?: string | null;
}

export interface WorkingHoursResponse {
  items: WorkingHour[];
}

/** A processed, display-ready row for the UI */
export interface WorkingHourGroup {
  label: string;   // e.g. "السبت – الخميس" or "Friday"
  range: string;   // e.g. "9 ص – 5 م"
}
