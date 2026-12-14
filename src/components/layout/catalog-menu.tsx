"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { ArrowRight, ChevronDown, LayoutGrid, Percent } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { CategoryNode } from "@/lib/catalog-shared";

type Labels = {
  catalog: string;
  allProducts: string;
  saleTitle: string;
  saleText: string;
  saleCta: string;
};

/**
 * Кнопка «Каталог» в шапке (компьютер) с выпадающим меню категорий.
 *
 * Колонки — корневые категории (Девочки / Мальчики / Унисекс…), под ними
 * подкатегории; справа плитка «Скидки» на /catalog?sale=1. Всё дерево берётся
 * из админки, поэтому новая категория появляется в меню сама.
 *
 * Открывается наведением (с небольшой задержкой, чтобы не всплывало, когда мышь
 * просто проходит мимо) и нажатием — на тачскрине-ноутбуке наведения нет.
 * Состояние управляемое: по клику на ссылку меню закрываем сами, иначе при
 * клиентском переходе оно осталось бы висеть над новой страницей.
 */
export function CatalogMenu({
  tree,
  labels,
}: {
  tree: CategoryNode[];
  labels: Labels;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        openOnHover
        delay={120}
        closeDelay={200}
        className="group inline-flex items-center gap-2 rounded-full bg-primary-soft px-4 py-1.5 text-sm font-semibold text-foreground transition-colors outline-none hover:bg-primary-light focus-visible:ring-3 focus-visible:ring-ring/50 data-[popup-open]:bg-primary-light"
      >
        <LayoutGrid className="size-4 text-primary" aria-hidden />
        {labels.catalog}
        <ChevronDown
          className="size-3.5 text-primary transition-transform duration-200 group-data-[popup-open]:rotate-180"
          aria-hidden
        />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="start"
          sideOffset={12}
          collisionPadding={16}
          className="isolate z-50 outline-none"
        >
          <Popover.Popup className="flex w-[min(56rem,calc(100vw-2rem))] origin-(--transform-origin) gap-6 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-lg transition-[opacity,scale] duration-150 outline-none data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 motion-reduce:transition-none">
            <div className="flex min-w-0 flex-1 flex-col gap-5">
              {/* Колонок столько, сколько разделов влезает (сейчас 4 в ряд): новый
                  корневой раздел не уезжает на вторую строку с пустотой. */}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-6 gap-y-5">
                {tree.map((root) => (
                  <div key={root.slug} className="min-w-0">
                    <Link
                      href={`/catalog?category=${root.slug}`}
                      onClick={close}
                      className="font-heading text-base font-bold transition-colors hover:text-primary"
                    >
                      {root.name}
                    </Link>
                    {root.children.length > 0 && (
                      <ul className="mt-2 flex flex-col gap-1">
                        {root.children.map((child) => (
                          <li key={child.slug}>
                            <Link
                              href={`/catalog?category=${child.slug}`}
                              onClick={close}
                              className="block truncate rounded-md py-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
                            >
                              {child.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-auto border-t border-border pt-4">
                <Link
                  href="/catalog"
                  onClick={close}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
                >
                  {labels.allProducts}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>

            {/* Плитка скидок — розовая подложка, как у плиток категорий на главной. */}
            <Link
              href="/catalog?sale=1"
              onClick={close}
              className="group/sale flex w-48 shrink-0 flex-col justify-between gap-6 rounded-xl bg-secondary-light p-5 text-secondary-light-foreground transition-shadow hover:shadow-md"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-card text-secondary-light-foreground shadow-sm">
                <Percent className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-heading text-lg font-bold">
                  {labels.saleTitle}
                </span>
                <span className="mt-1 block text-sm opacity-80">
                  {labels.saleText}
                </span>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">
                  {labels.saleCta}
                  <ArrowRight
                    className="size-4 transition-transform group-hover/sale:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </span>
            </Link>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
