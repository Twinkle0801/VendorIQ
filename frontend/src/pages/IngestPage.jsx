import { useEffect, useState } from 'react'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { UploadDropzone } from '../components/UploadDropzone'
import { VendorRow } from '../components/VendorRow'
import { api } from '../services/api'

export function IngestPage() {
  const [pendingFiles, setPendingFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadError, setUploadError] = useState(null)
  const [vendors, setVendors] = useState([])
  const [vendorsLoading, setVendorsLoading] = useState(true)

  useEffect(() => {
    api
      .listVendors()
      .then(setVendors)
      .catch(() => {
        // Non-fatal: the upload flow below still works even if this fails.
      })
      .finally(() => setVendorsLoading(false))
  }, [])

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
        />
      </Reveal>

      <Reveal delay={0.15} className="mt-16">
        <p className="font-mono text-xs tracking-widest text-mist">VENDORS</p>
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
                <VendorRow key={vendor.vendor_id ?? vendor.id ?? index} vendor={vendor} index={index} />
              ))}
            </div>
          )}
        </div>
      </Reveal>
    </div>
  )
}
