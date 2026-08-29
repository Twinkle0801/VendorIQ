import { useRef, useState } from 'react'
import { formatBytes } from '../utils/format'

function isPdf(file) {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}

export function UploadDropzone({
  pendingFiles,
  onAddFiles,
  onRemoveFile,
  onUpload,
  uploading,
  progress,
  uploadError,
  analyzeSlot,
}) {
  const [dragActive, setDragActive] = useState(false)
  const inputRef = useRef(null)

  const uploadLabel = uploading
    ? `UPLOADING… ${progress}%`
    : pendingFiles.length > 0
      ? `UPLOAD ${pendingFiles.length} PDF${pendingFiles.length === 1 ? '' : 'S'}`
      : 'UPLOAD'

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragActive(false)
          onAddFiles(Array.from(e.dataTransfer.files).filter(isPdf))
        }}
        className={`border p-10 text-center transition-colors sm:p-16 ${
          dragActive ? 'border-accent bg-accent/5' : 'border-line'
        }`}
      >
        <p className="font-mono text-xs tracking-widest text-mist">DROP PDFS HERE</p>
        <p className="mt-2 text-sm text-mist">Vendor proposal PDFs only, up to 20MB each.</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-6 border border-paper px-5 py-2.5 font-mono text-xs tracking-widest text-paper transition-colors hover:border-accent hover:text-accent"
        >
          BROWSE FILES
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="sr-only"
          aria-label="Browse for vendor proposal PDFs"
          onChange={(e) => {
            onAddFiles(Array.from(e.target.files).filter(isPdf))
            e.target.value = ''
          }}
        />
      </div>

      {pendingFiles.length > 0 && (
        <ul className="mt-4 divide-y divide-line border border-line">
          {pendingFiles.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <span className="truncate text-paper">{file.name}</span>
              <div className="flex shrink-0 items-center gap-4">
                <span className="font-mono text-xs text-mist">{formatBytes(file.size)}</span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(index)}
                  disabled={uploading}
                  className="text-mist transition-colors hover:text-danger disabled:opacity-40"
                  aria-label={`Remove ${file.name}`}
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={onUpload}
          disabled={pendingFiles.length === 0 || uploading}
          className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-mist disabled:opacity-100"
        >
          {uploadLabel}
        </button>
        {analyzeSlot}
        {uploading && (
          <div className="h-[3px] w-32 bg-line">
            <div
              className="h-[3px] bg-accent transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
        {uploadError && (
          <span className="font-mono text-xs text-danger" role="alert">
            {uploadError}
          </span>
        )}
      </div>
    </div>
  )
}
