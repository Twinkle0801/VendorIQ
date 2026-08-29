import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { UploadDropzone } from '../components/UploadDropzone'
import { VendorRow } from '../components/VendorRow'
import { useAnalysis } from '../context/AnalysisContext'
import { api } from '../services/api'

export function IngestPage() {
  const { status: analysisStatus, runAnalysis, refetch: refetchAnalysis } = useAnalysis()
  const navigate = useNavigate()
  const [pendingFiles, setPendingFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadError, setUploadError] = useState(null)
  const [vendors, setVendors] = useState([])
  const [vendorsLoading, setVendorsLoading] = useState(true)
  const [backendStatus, setBackendStatus] = useState('checking')
  const [removingIds, setRemovingIds] = useState(() => new Set())
  const [removeError, setRemoveError] = useState(null)

  const analyzing = analysisStatus === 'running'

  useEffect(() => {
    api
      .listVendors()
      .then(setVendors)
      .catch(() => {
        // Non-fatal: the upload flow below still works even if this fails.
      })
      .finally(() => setVendorsLoading(false))
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .health()
      .then(() => {
        if (!cancelled) setBackendStatus('online')
      })
      .catch(() => {
        if (!cancelled) setBackendStatus('offline')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const readyVendors = vendors.filter((v) => v.processing_status === 'success')

  function handleAnalyze() {
    // Guards against duplicate requests from double-clicks or repeated
    // Enter/Space activation while a request is already in flight -- and,
    // since `analyzing` comes from the shared AnalysisContext, this also
    // blocks a second run if one was already started from the Analyze page.
    if (analyzing || backendStatus !== 'online' || readyVendors.length === 0) return
    // No vendor IDs are sent -- POST /analyze already analyzes every
    // vendor with processing_status "success" on the backend, so this one
    // call covers all uploaded-and-extracted vendors at once. Success/error
    // state is tracked by the shared context, not locally. Not awaited: the
    // guard above sets statusRef.current/status to 'running' synchronously
    // before the first await inside runAnalysis, so by the time navigate()
    // below runs, the shared status is already 'running' -- the Analyze
    // page will see it immediately on mount instead of a stale 'empty'.
    runAnalysis()
    navigate('/analyze')
  }

  function addFiles(files) {
    setPendingFiles((prev) => [...prev, ...files])
  }

  function removeFile(index) {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleUpload() {
    if (pendingFiles.length === 0) return
    setUploading(true)
    setProgress(0)
    setUploadError(null)
    try {
      const response = await api.uploadVendors(pendingFiles, setProgress)
      setVendors((prev) => [...response.vendors, ...prev])
      setPendingFiles([])
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
    }
  }

  async function handleRemoveVendor(vendor) {
    const vendorId = vendor.vendor_id ?? vendor.id
    if (!vendorId || removingIds.has(vendorId)) return

    const label = vendor.vendor_name ?? vendor.source_file
    if (!window.confirm(`Remove "${label}"? This deletes the uploaded file and cannot be undone.`)) {
      return
    }

    setRemoveError(null)
    setRemovingIds((prev) => new Set(prev).add(vendorId))
    try {
      await api.deleteVendor(vendorId)
      setVendors((prev) => prev.filter((v) => (v.vendor_id ?? v.id) !== vendorId))
      // The backend may have invalidated a stored analysis that referenced
      // this vendor (see DELETE /vendors/{id}) -- refresh the shared
      // analysis state so the Analyze page doesn't keep showing a now-stale
      // dashboard.
      await refetchAnalysis()
    } catch (err) {
      // Leave the vendor in the list on failure -- no partial UI update.
      setRemoveError(err.message)
    } finally {
      setRemovingIds((prev) => {
        const next = new Set(prev)
        next.delete(vendorId)
        return next
      })
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="01"
        label="INGEST"
        title={
          <>
            TURN VENDOR
            <br />
            PROPOSALS
            <br />
            INTO DECISIONS.
          </>
        }
        description="Upload vendor proposal PDFs. VendorIQ extracts the text and structures it into procurement intelligence."
      />

      <Reveal delay={0.1} className="mt-12">
        <UploadDropzone
          pendingFiles={pendingFiles}
          onAddFiles={addFiles}
          onRemoveFile={removeFile}
          onUpload={handleUpload}
          uploading={uploading}
          progress={progress}
          uploadError={uploadError}
          analyzeSlot={
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || backendStatus !== 'online' || readyVendors.length === 0}
              className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-mist disabled:opacity-100"
            >
              {analyzing ? 'ANALYZING…' : 'ANALYZE'}
            </button>
          }
        />
        {readyVendors.length === 0 && backendStatus === 'online' && (
          <p className="mt-3 font-mono text-xs text-mist">Upload vendor proposals first.</p>
        )}
      </Reveal>

      <Reveal delay={0.15} className="mt-16">
        <p className="font-mono text-xs tracking-widest text-mist">VENDORS</p>
        {removeError && (
          <p className="mt-3 font-mono text-xs text-danger" role="alert">
            {removeError}
          </p>
        )}
        <div className="mt-4">
          {vendorsLoading ? (
            <p className="py-8 font-mono text-xs text-mist">LOADING…</p>
          ) : vendors.length === 0 ? (
            <div className="border-t border-line py-10">
              <p className="font-mono text-xs tracking-widest text-paper">
                NO PROPOSALS INGESTED
              </p>
              <p className="mt-2 text-sm text-mist">
                Drop vendor proposal PDFs above to begin.
              </p>
            </div>
          ) : (
            <div className="border-t border-line">
              {vendors.map((vendor, index) => (
                <VendorRow
                  key={vendor.vendor_id ?? vendor.id ?? index}
                  vendor={vendor}
                  index={index}
                  onRemove={handleRemoveVendor}
                  removing={removingIds.has(vendor.vendor_id ?? vendor.id)}
                />
              ))}
            </div>
          )}
        </div>
      </Reveal>
    </div>
  )
}
