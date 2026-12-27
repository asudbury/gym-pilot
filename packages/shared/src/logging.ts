import { TableNames } from "@gym-pilot/shared/src/dataServices/tableNames";
import type { AppSettingValue } from "./appSettings";
import { createUUID } from "./utils";

const loggerAppName = "gym-pilot";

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

export function addLog(entry: LogEntry) {
  logs.push(entry);
  if (logs.length > 500) {
    logs.shift();
  }
}

export function getLogs(): LogEntry[] {
  return [...logs];
}

export function clearLogs() {
  logs.length = 0;
}

export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "silent";

export const levels: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  trace: 0,
  silent: 0,
};

export function getTime(): string {
  const d = new Date();
  return d.toLocaleTimeString("en-GB", { hour12: false });
}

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
  const { getSupabaseClient } = await import("./supabase");
  const { loadAppSettings } = await import("./appSettingsService");
  const settings = await loadAppSettings();

  if (!shouldPersistErrorLogs(settings)) {
    return;
  }

  const client = getSupabaseClient();

  if (!client) {
    return;
  }

  try {
    const { error } = await client.from(TableNames.ErrorLog).insert({
      message,
      details: buildErrorLogDetails(details) ?? null,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.warn("[gym-pilot] Could not persist error log entry", error);
    }
  } catch (error) {
    console.warn("[gym-pilot] Could not persist error log entry", error);
  }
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
  const { getSupabaseClient } = await import("./supabase");
  const { loadAppSettings } = await import("./appSettingsService");
  const settings = await loadAppSettings();

  if (!shouldPersistAuditLogs(settings)) {
    return;
  }

  const client = getSupabaseClient();

  if (!client) {
    return;
  }

  try {
    const { error } = await client.from(TableNames.AuditLog).insert({
      message,
      details: buildErrorLogDetails(details) ?? null,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.warn("[gym-pilot] Could not persist audit log entry", error);
    }
  } catch (error) {
    console.warn("[gym-pilot] Could not persist audit log entry", error);
  }
}

export const currentLogLevel: LogLevel = "debug";

let singletonLogger: ILoggingService | null = null;

export function getLogger(): ILoggingService {
  singletonLogger ??= new LoggingService();

  return singletonLogger;
}

export async function createLogger(): Promise<ILoggingService> {
  return getLogger();
}

const enabled = (level: LogLevel) => levels[level] >= levels[currentLogLevel];

export class LoggingService implements ILoggingService {
  debug: (...args: unknown[]) => void = (...args) => {
    if (enabled("debug")) {
      const entry = createEntry("debug", args);
      addLog(entry);
      console.debug(...formatConsolePretty(loggerAppName, "debug", args));
    }
  };

  info: (...args: unknown[]) => void = (...args) => {
    if (enabled("info")) {
      const entry = createEntry("info", args);
      addLog(entry);
      console.info(...formatConsolePretty(loggerAppName, "info", args));
    }
  };

  warn: (...args: unknown[]) => void = (...args) => {
    if (enabled("warn")) {
      const entry = createEntry("warn", args);
      addLog(entry);
      console.warn(...formatConsolePretty(loggerAppName, "warn", args));
    }
  };

  error: (...args: unknown[]) => void = (...args) => {
    if (enabled("error")) {
      const entry = createEntry("error", args);
      addLog(entry);
      console.error(...formatConsolePretty(loggerAppName, "error", args));
      void persistErrorLog(
        describeLogMessage(args[0]),
        args.length > 1 ? args[1] : undefined,
      );
    }
  };

  log: (...args: unknown[]) => void = (...args) => {
    if (enabled("info")) {
      const entry = createEntry("info", args);
      addLog(entry);
      console.log(...formatConsolePretty(loggerAppName, "info", args));
    }
  };
}

export const logger: ILoggingService = getLogger();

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
