import type { TimetableSession } from './timetableView'

/** Timetable requests already made, by club id, so none is sent twice. */
export const timetableCache = new Map<string, Promise<TimetableSession[]>>()
