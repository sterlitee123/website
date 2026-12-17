export type SavedEnquiry = {
  fname: string
  email: string
  cc: string
  mobile: string
  source: string
  page: string
  attribution: Record<string, string>
}

const FORWARDED_ATTRIBUTION = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"] as const

export type CrmPayload = {
  name: string
  email: string
  countryCode: string
  mobile: string
  source: string
  pageUrl: string
} & Partial<Record<(typeof FORWARDED_ATTRIBUTION)[number], string>>

/** Maps a saved enquiry to the CRM webhook body; only the marketing keys the CRM understands are passed on. */
export function toCrmPayload(enquiry: SavedEnquiry): CrmPayload {
  const attribution = Object.fromEntries(FORWARDED_ATTRIBUTION.flatMap(key => (enquiry.attribution[key] ? [[key, enquiry.attribution[key]]] : [])))
  return {
    name: enquiry.fname,
    email: enquiry.email,
    countryCode: enquiry.cc.replace(/^\+/, ""),
    mobile: enquiry.mobile,
    source: enquiry.source,
    pageUrl: enquiry.page,
    ...attribution,
  }
}
