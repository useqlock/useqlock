/** Current unix time in seconds (server pages compute ages with it). */
export const unixNow = () => Math.floor(Date.now() / 1000);
