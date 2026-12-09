import Image from "next/image";
import { Play } from "lucide-react";
import type { ListingImageDto } from "@/types";

export function ListingMedia({
  media,
  className,
  alt = "Media tin đăng",
  thumbnail = false,
}: {
  media: Pick<ListingImageDto, "imageUrl" | "mediaType" | "thumbnailUrl">;
  className?: string;
  alt?: string;
  thumbnail?: boolean;
}) {
  const normalizeSrc = (raw: string) =>
    /^(https?:\/\/|data:|blob:|\/)/.test(raw) ? raw : `/${raw}`;

  if (media.mediaType === "VIDEO") {
    if (thumbnail) {
      const thumbSrc = media.thumbnailUrl ? normalizeSrc(media.thumbnailUrl) : null;
      return thumbSrc ? (
        <Image
          src={thumbSrc}
          alt={alt}
          width={240}
          height={150}
          sizes="160px"
          unoptimized={!thumbSrc.startsWith("http://") && !thumbSrc.startsWith("https://")}
          className={className}
        />
      ) : (
        <span
          className={`flex items-center justify-center gap-1.5 bg-stone-800 text-white text-xs font-semibold ${className || ""}`}
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Video</span>
        </span>
      );
    }
    return (
      <video
        src={media.imageUrl}
        poster={media.thumbnailUrl || undefined}
        controls
        playsInline
        preload="metadata"
        aria-label={alt}
        className={className}
      />
    );
  }
  const safeImageSrc = normalizeSrc(media.imageUrl);
  return (
    <Image
      src={safeImageSrc}
      alt={alt}
      width={thumbnail ? 240 : 1200}
      height={thumbnail ? 150 : 800}
      sizes={thumbnail ? "160px" : "(max-width: 1024px) 100vw, 800px"}
      loading={thumbnail ? "lazy" : undefined}
      unoptimized={!safeImageSrc.startsWith("http://") && !safeImageSrc.startsWith("https://")}
      className={className}
    />
  );
}
