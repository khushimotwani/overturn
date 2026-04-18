import { config } from "./config";

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const minLevel = LEVEL_ORDER[config.LOG_LEVEL];

interface LogEntry {
  level: LogLevel;
  agent: string;
  msg: string;
  [key: string]: unknown;
}

function shouldLog(level: LogLevel): boolean {
  return LEVEL_ORDER[level] >= minLevel;
}

function emit(entry: LogEntry): void {
  const { level, ...rest } = entry;
  const line = JSON.stringify({ ts: new Date().toISOString(), level, ...rest });

  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function createLogger(agent: string) {
  return {
    debug(msg: string, data?: Record<string, unknown>) {
      if (shouldLog("debug")) emit({ level: "debug", agent, msg, ...data });
    },
    info(msg: string, data?: Record<string, unknown>) {
      if (shouldLog("info")) emit({ level: "info", agent, msg, ...data });
    },
    warn(msg: string, data?: Record<string, unknown>) {
      if (shouldLog("warn")) emit({ level: "warn", agent, msg, ...data });
    },
    error(msg: string, data?: Record<string, unknown>) {
      if (shouldLog("error")) emit({ level: "error", agent, msg, ...data });
    },
  };
}
