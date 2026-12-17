import assert from "node:assert/strict"
import { test } from "node:test"
import { toCrmPayload, type SavedEnquiry } from "./crmPayload"

const enquiry: SavedEnquiry = { fname: "Asha Rao", email: "asha@example.com", cc: "+91", mobile: "9876500001", source: "hero-form", page: "https://sterliteeregalpark.in/", attribution: {} }

test("maps the saved fields and drops the plus from the country code", () => {
  assert.deepEqual(toCrmPayload(enquiry), { name: "Asha Rao", email: "asha@example.com", countryCode: "91", mobile: "9876500001", source: "hero-form", pageUrl: "https://sterliteeregalpark.in/" })
})

test("a country code without a plus is left as it is", () => {
  assert.equal(toCrmPayload({ ...enquiry, cc: "971" }).countryCode, "971")
})

test("passes only the utm keys and gclid that are present", () => {
  const payload = toCrmPayload({ ...enquiry, attribution: { utm_source: "google", utm_campaign: "launch", gclid: "abc123", srd: "x", gbraid: "y", cstm_ppc_adset: "z", utm_term: "" } })
  assert.equal(payload.utm_source, "google")
  assert.equal(payload.utm_campaign, "launch")
  assert.equal(payload.gclid, "abc123")
  for (const key of ["srd", "gbraid", "cstm_ppc_adset", "utm_term", "utm_medium", "utm_content"]) assert.equal(key in payload, false, key)
})

test("missing optional fields stay empty strings rather than being invented", () => {
  const payload = toCrmPayload({ ...enquiry, source: "", page: "" })
  assert.equal(payload.source, "")
  assert.equal(payload.pageUrl, "")
})
