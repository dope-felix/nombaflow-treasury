const logger = {
  info(event, data = {}) {
    console.log(
      JSON.stringify({
        level: "info",
        event,
        timestamp: new Date().toISOString(),
        ...data,
      })
    );
  },

  error(event, data = {}) {
    console.error(
      JSON.stringify({
        level: "error",
        event,
        timestamp: new Date().toISOString(),
        ...data,
      })
    );
  },

  warn(event, data = {}) {
    console.warn(
      JSON.stringify({
        level: "warn",
        event,
        timestamp: new Date().toISOString(),
        ...data,
      })
    );
  },
};

export default logger;