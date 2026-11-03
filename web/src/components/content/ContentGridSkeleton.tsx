import { Skeleton } from '@/components/ui/skeleton';

import { gridClassName } from './ContentGrid';

/** Placeholder grid shown while results stream in. Hidden from screen readers. */
export function ContentGridSkeleton() {
  return (
    <div aria-hidden className={gridClassName}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex flex-col gap-3 p-2">
          <Skeleton className="aspect-video rounded-xl" />
          <div className="flex gap-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2 pt-0.5">
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
