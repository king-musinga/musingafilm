import apiService from "@/services/api";

type Props = {
  imageUrl?: string | null;
  href?: string | null;
};

export default function SidebarAd({ imageUrl, href }: Props) {
  if (!imageUrl) return null;

  const src = apiService.getImageUrl(imageUrl);

  const img = (
    <img
      src={src}
      alt="Advertisement"
      className="w-full rounded-lg border border-white/10 object-cover"
      loading="lazy"
    />
  );

  return (
    <div className="hidden lg:block w-[320px]">
      <div className="sticky top-24 space-y-3">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="block">
            {img}
          </a>
        ) : (
          <div className="block">{img}</div>
        )}
      </div>
    </div>
  );
}
