import type { ReactNode } from "react";

export function PageHeader({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-1 max-w-prose text-slate-700">{intro}</p>
    </div>
  );
}

export function SampleStats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <section aria-labelledby="sample-heading">
      <h2 id="sample-heading" className="mb-2 text-sm font-medium text-slate-600">
        Sample data until the API is connected
      </h2>
      <dl className="divide-y divide-line rounded-md border border-line bg-white">
        {items.map((item) => (
          <div key={item.label} className="flex items-baseline justify-between px-4 py-3">
            <dt className="text-slate-700">{item.label}</dt>
            <dd className="text-xl font-semibold text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line bg-white p-8 text-center">
      <h2 className="font-medium text-ink">{title}</h2>
      <p className="mx-auto mt-1 max-w-prose text-sm text-slate-700">{children}</p>
    </div>
  );
}
