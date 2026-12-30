import { TableNames } from "@gym-pilot/shared/src/dataServices/tableNames";
import type { AppSettingValue } from "./appSettings";
import { createUUID } from "./utils";

const loggerAppName = "gym-pilot";

/**
 * Adds the signed-in user, read from session storage, to a log entry's details.
 */
function buildErrorLogDetails(details?: unknown) {
  const currentUserContext =
    typeof window === "undefined"
      ? null
      : (() => {
          try {
            const storedUser = globalThis.sessionStorage?.getItem(
              "gym-pilot-auth-session",
            );

            if (!storedUser) {
              return null;
            }

            const parsedUser = JSON.parse(storedUser) as Record<
              string,
              unknown
            > | null;

            if (!parsedUser || typeof parsedUser !== "object") {
              return null;
            }

            return {
              userId: typeof parsedUser.id === "string" ? parsedUser.id : null,
              friendlyName:
                typeof parsedUser.name === "string" ? parsedUser.name : null,
            };
          } catch {
            return null;
          }
        })();

  if (!currentUserContext && !details) {
    return undefined;
  }

  if (!details) {
    return currentUserContext;
  }

  if (typeof details === "object" && !Array.isArray(details)) {
    return {
      ...currentUserContext,
      ...details,
    };
  }

  return {
    userContext: currentUserContext,
    details,
  };
}

/** A log call kept in memory. */
export interface LogEntry {
  id: string;
  level: "trace" | "debug" | "info" | "warn" | "error" | "silent";
  timestamp: number;
  args: unknown[];
}

const logs: LogEntry[] = [];

/** Turns the first argument of a log call into the stored error message. */
function describeLogMessage(value: unknown): string {
  if (value instanceof Error) {
    return value.message;
  }
  if (typeof value === "string") {
    return value;
  }
  if (value === null || value === undefined) {
    return "";
  }
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    // Circular or otherwise unserialisable values: store the type instead.
    return Object.prototype.toString.call(value);
  }
}

/** Builds a log entry with an id and the current time. */
export function createEntry(
  level: LogEntry["level"],
  args: unknown[],
): LogEntry {
  return {
    id: createUUID(),
    level,
    timestamp: Date.now(),
    args,
  };
}

/** Keeps an entry in memory. Only the latest 500 are kept. */
export function addLog(entry: LogEntry) {
  logs.push(entry);
  if (logs.length > 500) {
    logs.shift();
  }
}

/** The log entries in memory, oldest first. */
export function getLogs(): LogEntry[] {
  return [...logs];
}

/** Removes the log entries from memory. */
export function clearLogs() {
  logs.length = 0;
}

/** How serious a log entry is. */
export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "silent";

/** Rank of each level, for deciding which ones to log. */
export const levels: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  trace: 0,
  silent: 0,
};

/** The current time as HH:MM:SS. */
export function getTime(): string {
  const d = new Date();
  return d.toLocaleTimeString("en-GB", { hour12: false });
}

/** Puts the app name, time and level in front of the logged values. */
export function formatConsolePretty(
  appName: string,
  level: LogLevel,
  args: unknown[],
): unknown[] {
  return [
    `[${appName}]`,
    `[${getTime()}]`,
    `[${level.toUpperCase()}]`,
    ...args,
  ];
}

/** What a logger can do. */
export interface ILoggingService {
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
  log: (...args: unknown[]) => void;
}

/** Returns true when error log persistence is enabled in app settings. Defaults to true. */
export function shouldPersistErrorLogs(
  settings?: Record<string, AppSettingValue> | null,
): boolean {
  const value = settings?.error_logging_enabled;
  return typeof value === "boolean" ? value : true;
}

/** Returns true when audit log persistence is enabled in app settings. Defaults to true. */
export function shouldPersistAuditLogs(
  settings?: Record<string, AppSettingValue> | null,
): boolean {
  const value = settings?.audit_logging_enabled;
  return typeof value === "boolean" ? value : true;
}

/**
 * Inserts one row into a log table, adding the current user's details.
 *
 * Does nothing when `shouldPersist` says the log is switched off in the app
 * settings. Failures, including a missing Supabase configuration, only reach the
 * console: sending them to `logger` would try to persist them again.
 */
async function insertLogRow(
  tableName: typeof TableNames.ErrorLog | typeof TableNames.AuditLog,
  kind: "error" | "audit",
  shouldPersist: typeof shouldPersistErrorLogs,
  message: string,
  details?: unknown,
): Promise<void> {
  try {
    // Imported on use because both modules import this one.
    const { getSupabaseClient } = await import("./supabase");
    const { loadAppSettings } = await import("./appSettingsService");
    const settings = await loadAppSettings();

    if (!shouldPersist(settings)) {
      return;
    }

    const client = getSupabaseClient();

    if (!client) {
      return;
    }

    const { error } = await client.from(tableName).insert({
      message,
      details: buildErrorLogDetails(details) ?? null,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.warn(`[gym-pilot] Could not persist ${kind} log entry`, error);
    }
  } catch (error) {
    console.warn(`[gym-pilot] Could not persist ${kind} log entry`, error);
  }
}

/**
 * Persists an error log entry to the `gym_pilot_error_log` Supabase table.
 * Enriches the payload with the current user context when available.
 * No-ops when error logging is disabled in app settings or the client is unavailable.
 *
 * @param message - Human-readable error message.
 * @param details - Optional structured details (object or primitive) to store alongside the message.
 */
export async function persistErrorLog(
  message: string,
  details?: unknown,
): Promise<void> {
  await insertLogRow(
    TableNames.ErrorLog,
    "error",
    shouldPersistErrorLogs,
    message,
    details,
  );
}

/**
 * Persists an audit log entry to the `gym_pilot_audit_log` Supabase table.
 * Enriches the payload with the current user context when available.
 * No-ops when audit logging is disabled in app settings or the client is unavailable.
 *
 * @param message - Human-readable audit message.
 * @param details - Optional structured details to store alongside the message.
 */
export async function persistAuditLog(
  message: string,
  details?: unknown,
): Promise<void> {
  await insertLogRow(
    TableNames.AuditLog,
    "audit",
    shouldPersistAuditLogs,
    message,
    details,
  );
}

/** The lowest level that is logged. */
export const currentLogLevel: LogLevel = "debug";

let singletonLogger: ILoggingService | null = null;

/** Returns the shared logger, creating it on first use. */
export function getLogger(): ILoggingService {
  singletonLogger ??= new LoggingService();

  return singletonLogger;
}

/** `getLogger`, for callers that expect a promise. */
export async function createLogger(): Promise<ILoggingService> {
  return getLogger();
}

const enabled = (level: LogLevel) => levels[level] >= levels[currentLogLevel];

/** Records a log call in memory and prints it, unless its level is disabled. */
function writeLog(
  level: "debug" | "info" | "warn" | "error",
  consoleMethod: "debug" | "info" | "warn" | "error" | "log",
  args: unknown[],
): void {
  if (!enabled(level)) {
    return;
  }
  addLog(createEntry(level, args));
  console[consoleMethod](...formatConsolePretty(loggerAppName, level, args));
}

/** Logs to the console and to memory. Errors are also saved to Supabase. */
export class LoggingService implements ILoggingService {
  debug = (...args: unknown[]): void => writeLog("debug", "debug", args);

  info = (...args: unknown[]): void => writeLog("info", "info", args);

  warn = (...args: unknown[]): void => writeLog("warn", "warn", args);

  error = (...args: unknown[]): void => {
    writeLog("error", "error", args);
    if (enabled("error")) {
      void persistErrorLog(
        describeLogMessage(args[0]),
        args.length > 1 ? args[1] : undefined,
      );
    }
  };

  log = (...args: unknown[]): void => writeLog("info", "log", args);
}

/** The shared logger. */
export const logger: ILoggingService = getLogger();

/** A logger that does nothing. */
export class NoLoggingService implements ILoggingService {
  debug: () => void = () => {
    /* empty */
  };
  info: () => void = () => {
    /* empty */
  };
  warn: () => void = () => {
    /* empty */
  };
  error: () => void = () => {
    /* empty */
  };
  log: () => void = () => {
    /* empty */
  };
}
