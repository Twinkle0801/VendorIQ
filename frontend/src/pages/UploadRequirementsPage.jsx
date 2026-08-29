export function UploadRequirementsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-10">
      <section className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Upload Vendor Proposals</h2>
        <p className="mt-2 text-sm text-slate-500">
          PDF upload and AI extraction land in Phase 1.
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-8">
        <h2 className="text-lg font-semibold text-slate-900">Define Requirements</h2>
        <p className="mt-2 text-sm text-slate-500">
          The requirement builder (numeric + textual, weighted, mandatory) lands in Phase 3.
        </p>
      </section>
    </div>
  )
}
