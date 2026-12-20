"use strict";

// Makes fake server logs. No network is used.
const createLog = (() => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const messages = {
    INFO: ["GET /api/users 200", "User signed in", "Cache warmed", "Job finished"],
    DEBUG: ["SQL query planned", "Cache miss for key", "Retry timer set", "Payload parsed"],
    WARN: ["Slow response from database", "Memory above 80%", "Rate limit close", "Deprecated API used"],
    ERROR: ["POST /api/pay 500", "Connection timeout", "Unhandled exception in worker", "Disk write failed"],
  };
  const levels = ["INFO", "INFO", "INFO", "INFO", "INFO", "DEBUG", "DEBUG", "DEBUG", "WARN", "ERROR"];
  const services = ["auth", "api", "billing", "worker", "search"];
  let id = 0;

  return (time = Date.now()) => {
    const level = pick(levels);
    id += 1;
    const stamp = new Date(time).toISOString().slice(11, 23);
    const message = `[${pick(services)}] ${pick(messages[level])} (req ${Math.floor(Math.random() * 90000) + 10000})`;
    return { level, text: `#${id} ${stamp} ${level.padEnd(5)} ${message}` };
  };
})();
