/** "jpg" or "png" for an allowed photo, from its MIME type or else its file name; null otherwise. */
export const photoType = (mimeType: string | null | undefined, uri: string) => {
  const type = mimeType?.toLowerCase() ?? `image/${uri.split(".").pop()?.toLowerCase()}`;
  if (type === "image/jpeg" || type === "image/jpg") return "jpg";
  if (type === "image/png") return "png";
  return null;
};
