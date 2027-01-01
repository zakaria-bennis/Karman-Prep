import Link from "next/link";

export default function PdfPipelineUploadClient() {
  return (
    <section className="wb-section" aria-labelledby="reviewed-import-title">
      <h2 id="reviewed-import-title">PDF files</h2>
      <p className="wb-note">
        This page no longer reads PDF files. Check the questions first, then bring them in as a CSV
        or JSON file below. The files uploaded before are still listed.
      </p>
      <div className="wb-toolbar" style={{ marginTop: 12 }}>
        <Link className="wb-btn" href="/admin/bank">
          Questions
        </Link>
        <Link className="wb-btn" href="/admin/jobs">
          Uploaded files
        </Link>
      </div>
    </section>
  );
}
