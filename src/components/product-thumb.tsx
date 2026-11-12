import type { Product } from "@/lib/types";

type Props = {
  product: Pick<Product, "name" | "image" | "emoji" | "section">;
  className?: string;
  sizes?: string;
};

export function ProductThumb({ product, className = "", sizes = "160px" }: Props) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-peach ${className}`}
      aria-hidden={product.image ? undefined : true}
    >
      {product.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.image}
          alt={product.name}
          width={400}
          height={400}
          loading="lazy"
          decoding="async"
          sizes={sizes}
          className="size-full object-cover"
        />
      ) : (
        <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_30%_25%,#f8e9d9,#e8c0a5_78%)]">
          <span className="text-[clamp(1.4rem,8vw,2.6rem)]" role="img" aria-label={product.name}>
            {product.emoji ?? "🍽️"}
          </span>
        </div>
      )}
    </div>
  );
}
