let ready = false;

/** In-memory flag so health checks can report the DB state without querying MySQL. */
export const markDatabaseReady = () => {
  ready = true;
};

export const isDatabaseReady = () => ready;
