import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { toCrmPayload } from "./crmPayload";

initializeApp();
const db = getFirestore();

const CRM_KEY = defineSecret("CRM_WEBHOOK_KEY");
const CRM_URL = "https://asia-south1-regal-park-crm.cloudfunctions.net/websiteLead";
const CRM_TIMEOUT_MS = 8000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ATTRIBUTION_KEY = /^(utm_\w+|cstm_ppc_\w+|srd|gclid|gbraid)$/;

const text = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

/**
 * Receives enquiry-form submissions from the website and stores them in Firestore (`leads`).
 * Only known fields are saved, so a caller cannot write arbitrary data.
 */
// invoker "private" because the org policy blocks allUsers; the deploy opens the Cloud Run service with --no-invoker-iam-check.
export const lead = onRequest({ region: "asia-south1", maxInstances: 5, cors: true, invoker: "private", secrets: [CRM_KEY] }, async (req, res) => {
  if (req.method !== "POST") {
    res.set("Allow", "POST").status(405).json({ ok: false });
    return;
  }

  const body: Record<string, unknown> = typeof req.body === "object" && req.body !== null ? req.body : {};
  const fname = text(body.fname, 100);
  const email = text(body.email, 200);
  const cc = text(body.cc, 6);
  const mobile = text(body.mobile, 15);

  if (!fname || !EMAIL.test(email) || !/^\+\d{1,4}$/.test(cc) || !/^\d{6,15}$/.test(mobile)) {
    res.status(400).json({ ok: false, error: "Invalid enquiry" });
    return;
  }

  const attribution = Object.fromEntries(
    Object.entries(body)
      .filter(([key]) => ATTRIBUTION_KEY.test(key))
      .map(([key, value]) => [key, text(value, 200)]),
  );

  const saved = {
    fname,
    email,
    cc,
    mobile,
    source: text(body.source, 100),
    page: text(body.page, 500),
    attribution,
    createdAt: FieldValue.serverTimestamp(),
  };
  const ref = await db.collection("leads").add(saved);

  // The visitor's response never depends on the CRM: any failure is recorded on the saved enquiry instead.
  const crm = await forwardToCrm({ fname, email, cc, mobile, source: saved.source, page: saved.page, attribution });
  await ref.update({ crm }).catch(() => undefined);

  res.status(200).json({ ok: true });
});

type CrmResult = { ok: boolean; leadId?: string; status?: number; error?: string };

async function forwardToCrm(enquiry: Parameters<typeof toCrmPayload>[0]): Promise<CrmResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CRM_TIMEOUT_MS);
  try {
    const response = await fetch(CRM_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-key": CRM_KEY.value() },
      body: JSON.stringify(toCrmPayload(enquiry)),
      signal: controller.signal,
    });
    const body = (await response.json().catch(() => null)) as { leadId?: unknown } | null;
    return { ok: response.ok, status: response.status, ...(typeof body?.leadId === "string" ? { leadId: body.leadId } : {}), ...(response.ok ? {} : { error: `CRM answered ${response.status}` }) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message.slice(0, 200) : "CRM request failed" };
  } finally {
    clearTimeout(timer);
  }
}
