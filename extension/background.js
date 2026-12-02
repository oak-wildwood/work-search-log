// Reads the job posting in the active tab and opens the work search log with a
// capture link, which fills in a new entry for the claimant to check and save.
// No model and no network call: fixed rules over the page, see ADR 0012.

// The log this extension fills. For a self-hosted copy or `npm run dev`, change
// this and the matching entry in manifest.json's host_permissions.
const APP_URL = 'https://oak-wildwood.github.io/work-search-log/'

/** Tracking parameters that say nothing about the job. */
const TRACKING_PARAM = /^(utm_|gh_src$|gclid$|fbclid$|mc_)/i

chrome.action.onClicked.addListener(async (tab) => {
  let job = { title: '', employer: '' }
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: readJobPosting,
    })
    job = injection?.result ?? job
  } catch {
    // Chrome's own pages, the Web Store and PDFs can't be read. The URL still
    // comes through, and the claimant types the rest.
  }

  const params = new URLSearchParams({
    title: job.title,
    employer: job.employer,
    url: postingUrl(tab.url),
  })
  const target = `${APP_URL}#capture?${params}`

  // Reuse an open log, so two tabs never edit the same browser storage at once.
  const [logTab] = await chrome.tabs.query({ url: `${APP_URL}*` })
  if (logTab) {
    await chrome.tabs.update(logTab.id, { url: target, active: true })
    await chrome.windows.update(logTab.windowId, { focused: true })
  } else {
    await chrome.tabs.create({ url: target, index: tab.index + 1 })
  }
})

/** The tab's address without tracking parameters or a fragment; empty if not a web page. */
function postingUrl(address) {
  try {
    const url = new URL(address)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAM.test(key)) url.searchParams.delete(key)
    }
    url.hash = ''
    return url.toString()
  } catch {
    return ''
  }
}

/**
 * Runs inside the job posting's page, so it must not use anything from this file.
 * Prefers the schema.org JobPosting data most job boards publish for search
 * engines, then falls back to the page's own title tags.
 */
function readJobPosting() {
  const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')
  // JSON-LD values are sometimes HTML-escaped ("R&amp;D"). A textarea decodes
  // entities without running or loading anything.
  const decode = (value) => {
    const scratch = document.createElement('textarea')
    scratch.innerHTML = value
    return scratch.value
  }
  const isJobPosting = (node) => {
    const type = node?.['@type']
    return Array.isArray(type) ? type.includes('JobPosting') : type === 'JobPosting'
  }
  const findPosting = (node) => {
    if (!node || typeof node !== 'object') return null
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = findPosting(item)
        if (found) return found
      }
      return null
    }
    return isJobPosting(node) ? node : findPosting(node['@graph'])
  }
  const meta = (name) =>
    text(document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content)

  let posting = null
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      posting = findPosting(JSON.parse(script.textContent))
    } catch {
      // Malformed JSON-LD is common; try the next block.
    }
    if (posting) break
  }

  const org = posting?.hiringOrganization
  let title = decode(text(posting?.title))
  let employer = decode(text(typeof org === 'string' ? org : org?.name))

  // Greenhouse application pages: "Job Application for <title> at <employer>".
  const pageTitle = text(document.title)
  const application = pageTitle.match(/^Job Application for (.+) at (.+)$/i)
  if (application) {
    title ||= application[1]
    employer ||= application[2]
  }

  title ||= meta('og:title') || text(document.querySelector('h1')?.textContent) || pageTitle
  employer ||= meta('og:site_name')
  return { title, employer }
}
