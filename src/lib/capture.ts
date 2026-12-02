/**
 * A job posting the browser extension read off the page the claimant had open
 * (ADR 0012). It arrives as `#capture?title=…&employer=…&url=…`. These three
 * fields are all a capture fills; widening them needs a new ADR.
 */
export interface CapturedJob {
  jobType: string
  employer: string
  address: string
}

export const CAPTURE_PREFIX = '#capture?'

/** Long enough for any real title or URL; stops a crafted link stuffing the form. */
const MAX_FIELD_LENGTH = 2000

function clean(value: string | null): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_FIELD_LENGTH)
}

/** Only a web address is kept as the posting URL; anything else is dropped. */
function cleanUrl(value: string | null): string {
  const url = clean(value)
  return /^https?:\/\//i.test(url) ? url : ''
}

/** Reads a capture link's fragment, or null when it isn't one or carries nothing. */
export function parseCaptureHash(hash: string): CapturedJob | null {
  if (!hash.startsWith(CAPTURE_PREFIX)) return null
  const params = new URLSearchParams(hash.slice(CAPTURE_PREFIX.length))
  const job: CapturedJob = {
    jobType: clean(params.get('title')),
    employer: clean(params.get('employer')),
    address: cleanUrl(params.get('url')),
  }
  return job.jobType || job.employer || job.address ? job : null
}

/** The host a capture came from, for the banner; empty when there's no URL. */
export function captureSourceHost(job: CapturedJob): string {
  try {
    return job.address ? new URL(job.address).host : ''
  } catch {
    return ''
  }
}
