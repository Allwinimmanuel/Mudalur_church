/**
 * Returns today's local date as YYYY-MM-DD (avoids UTC off-by-one-day issues).
 */
export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns current local time as HH:MM (24-hour).
 */
export function getCurrentTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Validates that a date (YYYY-MM-DD) and optional time (HH:MM or datetime-local)
 * are not in the past. Returns an error message string, or null if valid.
 */
export function validateFutureDateTime(dateOrDateTime: string, timeStr?: string): string | null {
  if (!dateOrDateTime) return null;
  const datePart = dateOrDateTime.slice(0, 10);
  const today = getTodayDateStr();
  if (datePart < today) {
    return 'This date is already over. Please select today or a future date.';
  }
  const extractedTime =
    timeStr?.trim() || (dateOrDateTime.includes('T') ? dateOrDateTime.split('T')[1]?.slice(0, 5) : '');
  if (datePart === today && extractedTime) {
    const match24 = extractedTime.match(/^(\d{2}):(\d{2})$/);
    if (match24 && extractedTime <= getCurrentTimeStr()) {
      return 'This time is already over. Please select a future time.';
    }
  }
  return null;
}

/**
 * Formats 24-hour HH:MM (or YYYY-MM-DDTHH:MM) into 12-hour format with AM/PM.
 */
export function formatTime12h(timeOrDateTime: string): string {
  if (!timeOrDateTime) return '';
  const raw = timeOrDateTime.includes('T') ? timeOrDateTime.split('T')[1]?.slice(0, 5) : timeOrDateTime.trim();
  const match = raw?.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return timeOrDateTime;
  const hour24 = Number(match[1]);
  const minute = match[2];
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${minute} ${period}`;
}
