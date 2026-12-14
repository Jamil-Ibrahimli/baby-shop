import { Skeleton } from "@/components/ui/skeleton";

// Скелетон карточки — совпадает по раскладке с ProductCard (фото 4:5 со
// скруглением, текст под ним без рамки), чтобы сетка не «прыгала» при загрузке.
export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col">
      <Skeleton className="aspect-[4/5] w-full rounded-2xl" />
      <div className="flex flex-col gap-2 px-0.5 pt-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="mt-1 h-5 w-1/3" />
      </div>
    </div>
  );
}
