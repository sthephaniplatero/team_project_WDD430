import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { CATEGORIES } from "@/lib/constants";

export function FilterBar({
  q,
  category,
}: {
  q: string;
  category: string;
}) {
  const hasFilters = Boolean(q || category);

  return (
    <form
      action="/professionals"
      method="get"
      role="search"
      className="grid gap-3 rounded-2xl border border-outline-variant bg-card p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.65fr)_auto] sm:items-end sm:p-5"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="professional-search" className="text-sm font-semibold text-ink">
          Search by name
        </label>
        <Input
          id="professional-search"
          name="q"
          type="search"
          maxLength={100}
          placeholder="e.g. Amina Wanjiru"
          defaultValue={q}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="professional-category" className="text-sm font-semibold text-ink">
          Category
        </label>
        <Select id="professional-category" name="category" defaultValue={category}>
          <option value="">All categories</option>
          {CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item.charAt(0).toUpperCase() + item.slice(1)}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" className="w-full sm:w-auto">
          <Search aria-hidden="true" className="size-4" />
          Search
        </Button>
        {hasFilters && (
          <Link
            href="/professionals"
            className="inline-flex min-h-12 items-center justify-center rounded-md px-4 text-sm font-semibold text-brand hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            Clear
          </Link>
        )}
      </div>
    </form>
  );
}
