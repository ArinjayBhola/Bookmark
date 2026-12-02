export function getMediaUrl(media: { url: string; key?: string }) {
  if (!media.url.includes(".r2.cloudflarestorage.com")) return media.url;
  if (media.key) return `/api/media?key=${encodeURIComponent(media.key)}`;
  try {
    const parts = new URL(media.url).pathname.split("/").filter(Boolean);
    return `/api/media?key=${encodeURIComponent(parts.slice(1).join("/"))}`;
  } catch {
    return media.url;
  }
}

// The original visual fallback, used only for presentation, never as an uploaded attachment.
export const discoveryFallbackImage = {
  id: "default-mountain-image",
  fileType: "IMAGE",
  name: "Default mountain image",
  url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=1600&auto=format&fit=crop",
};
