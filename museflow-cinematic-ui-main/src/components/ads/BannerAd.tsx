import apiService from "@/services/api";

type Props = {
  imageUrl?: string | null;
  href?: string | null;
  className?: string;
};

export default function BannerAd({ imageUrl, href, className }: Props) {
  if (!imageUrl) return null;

  const src = apiService.getImageUrl(imageUrl);
  const content = (
    <img
      src={src}
      alt="Advertisement"
      className={
        className ||
        "w-full max-w-5xl mx-auto rounded-lg border border-white/10 object-cover"
      }
      loading="lazy"
    />
  );

  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="block">
        {content}
      </a>
    );
  }

  return <div className="block">{content}</div>;
}
