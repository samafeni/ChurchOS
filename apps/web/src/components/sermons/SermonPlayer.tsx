const BUNNY_LIBRARY_ID = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID;

// Plays a sermon from the church's YouTube channel (privacy-enhanced embed:
// no YouTube cookies until the viewer presses play) or from Bunny.net.
export function SermonPlayer({ title, youtubeVideoId, bunnyVideoId }: { title: string; youtubeVideoId?: string | null; bunnyVideoId?: string | null }) {
  const src = youtubeVideoId
    ? `https://www.youtube-nocookie.com/embed/${youtubeVideoId}?rel=0&modestbranding=1`
    : bunnyVideoId
      ? `https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${bunnyVideoId}`
      : null;
  if (!src) return null;
  return (
    <div className="aspect-video overflow-hidden rounded-2xl bg-ink">
      <iframe
        className="h-full w-full"
        src={src}
        title={title}
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}
