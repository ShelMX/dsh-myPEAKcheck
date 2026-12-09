/**
 * Peak Meter — Host half.
 *
 * The status is a pure function of the current instant and the DeepSeek price
 * calendar, so it runs entirely in the Client half: no webServer, no routes,
 * no filesystem, nothing to fetch. The Host row exists only because a bundle
 * patch mounts a Host half; keeping it empty means a broken network, a missing
 * webServer or a blocked port cannot take the pill down.
 */
export function apply() {}
