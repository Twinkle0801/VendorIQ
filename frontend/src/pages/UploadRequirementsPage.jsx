import { useEffect, useState } from 'react'
import { VendorResultCard } from '../components/VendorResultCard'
import { api } from '../services/api'
import { formatBytes } from '../utils/format'

function isPdf(file) {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}

export function UploadRequirementsPage() {
  const [pendingFiles, setPendingFiles] = useState([])
  const [dragActive, setDragActive] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(null)
  const [results, setResults] = useState([])

  useEffect(() => {
    api
      .listVendors()
      .then(setResults)
      .catch(() => {
        // Non-fatal: the upload flow below still works even if this fails.
      })
  }, [])

  function addFiles(fileList) {
    const incoming = Array.from(fileList).filter(isPdf)
    setPendingFiles((prev) => [...prev, ...incoming])
  }

  function removeFile(index) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleUpload() {
    if (pendingFiles.length === 0) return
    setUploading(true)
    setUploadError(null)
    try {
      const response = await api.uploadVendors(pendingFiles)
      setResults((prev) => [...response.vendors, ...prev])
      setPendingFiles([])
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const uploadLabel = uploading
    ? 'Processing…'
    : pendingFiles.length > 0
      ? `Upload ${pendingFiles.length} PDF${pendingFiles.length === 1 ? '' : 's'}`
      : 'Upload'

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-10">
      <section>
        <h2 className="text-lg font-semibold text-slate-900">Upload Vendor Proposals</h2>

        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragActive(false)
            addFiles(e.dataTransfer.files)
          }}
          className={`mt-4 rounded-lg border-2 border-dashed p-10 text-center transition-colors ${
            dragActive ? 'border-indigo-400 bg-indigo-50' : 'border-slate-300 bg-white'
          }`}
        >
          <p className="text-sm text-slate-500">Drag and drop vendor proposal PDFs here, or</p>
          <label className="mt-3 inline-block cursor-pointer rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Browse files
            <input
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>

        {pendingFiles.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {pendingFiles.map((file, index) => (
              <li
                key={`${file.name}-${index}`}
                className="flex items-center justify-between px-4 py-2 text-sm"
              >
                <span className="truncate text-slate-700">{file.name}</span>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-slate-400">{formatBytes(file.size)}</span>
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    className="text-slate-400 hover:text-red-600"
                    aria-label={`Remove ${file.name}`}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={handleUpload}
            disabled={pendingFiles.length === 0 || uploading}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploadLabel}
          </button>
          {uploadError && <span className="text-sm text-red-600">{uploadError}</span>}
        </div>
      </section>

      {results.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Vendor Proposals</h2>
          {results.map((result, index) => (
            <VendorResultCard key={result.vendor_id ?? result.id ?? index} result={result} />
          ))}
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-8">
        <h2 className="text-lg font-semibold text-slate-900">Define Requirements</h2>
        <p className="mt-2 text-sm text-slate-500">
          The requirement builder (numeric + textual, weighted, mandatory) lands in Phase 3.
        </p>
      </section>
    </div>
  )
}
