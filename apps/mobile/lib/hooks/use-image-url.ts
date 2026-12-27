import { useSignedIn } from "./use-signed-in";

/**
 * The full address of a photo, which `<Image>` needs. The server sends its own photos as a path
 * (`/api/uploads/recipes/1.jpg`), and photos from elsewhere with their full address.
 */
export function useImageUrl(imageUrl: string | null | undefined): string | null {
  const serverUrl = useSignedIn((s) => s.serverUrl);
  if (!imageUrl) return null;
  if (!imageUrl.startsWith("/")) return imageUrl;
  return serverUrl && serverUrl.replace(/\/$/, "") + imageUrl;
}
