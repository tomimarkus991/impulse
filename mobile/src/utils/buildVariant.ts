/**
 * Tools for filming the library's exercises (the camera badge, the "No picture" filter):
 * every build but production. A missing variant counts as not production, like a local run.
 */
export const showFilmingTools = process.env.EXPO_PUBLIC_APP_VARIANT !== "production";
