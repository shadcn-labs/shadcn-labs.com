import * as v from "valibot";

import { PROJECTS } from "@/constants/projects";

export const INQUIRY_TYPES = [
  { label: "General", value: "general" },
  { label: "Support", value: "support" },
  { label: "Feature request", value: "feature-request" },
  { label: "Bug report", value: "bug-report" },
  { label: "Partnership", value: "partnership" },
  { label: "Sponsorship", value: "sponsorship" },
  { label: "Press", value: "press" },
  { label: "Other", value: "other" },
] as const;

export const INQUIRY_TYPE_LABELS = Object.fromEntries(
  INQUIRY_TYPES.map(({ label, value }) => [value, label])
);

export const CONTACT_PROJECTS = PROJECTS.filter(
  ({ name }) => name !== "skills" && name !== "startercn"
);

/** Vercel rejects request bodies over 4.5 MB, so this leaves room for the other fields. */
const MAX_LOGO_SIZE = 4_000_000;
export const LOGO_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
] as const;

export type InquiryType = (typeof INQUIRY_TYPES)[number]["value"];

export const getHostname = (value: string) => {
  const trimmed = value.trim();

  if (!trimmed || /\s/u.test(trimmed)) {
    return null;
  }

  if (trimmed.includes("://") && !/^https?:\/\//iu.test(trimmed)) {
    return null;
  }

  try {
    const url = new URL(
      /^https?:\/\//iu.test(trimmed) ? trimmed : `https://${trimmed}`
    );

    return url.username || url.password ? null : url.hostname;
  } catch {
    return null;
  }
};

export const needsCompany = (inquiryType: string) =>
  inquiryType === "sponsorship" || inquiryType === "partnership";

export const LogoSchema = v.pipe(
  v.file(),
  v.mimeType(LOGO_TYPES, "Choose a PNG, JPG, WebP, or SVG image."),
  v.maxSize(MAX_LOGO_SIZE, "Your logo must be 4 MB or smaller.")
);

export const ContactSchema = v.pipe(
  v.object({
    _subject: v.pipe(v.string(), v.trim(), v.nonEmpty("Enter a subject.")),
    attachment: v.optional(LogoSchema),
    company_name: v.string(),
    company_website: v.string(),
    email: v.pipe(
      v.string(),
      v.trim(),
      v.email("Enter a valid email address.")
    ),
    inquiry_type: v.picklist(INQUIRY_TYPES.map(({ value }) => value)),
    logo_url: v.string(),
    message: v.pipe(v.string(), v.trim(), v.nonEmpty("Enter a message.")),
    name: v.pipe(v.string(), v.trim(), v.nonEmpty("Enter your name.")),
    no_emails: v.boolean(),
    project: v.string(),
    scope: v.string(),
  }),
  v.forward(
    v.partialCheck(
      [["inquiry_type"], ["scope"], ["project"]],
      (input) =>
        input.inquiry_type !== "sponsorship" ||
        input.scope !== "project" ||
        CONTACT_PROJECTS.some(({ name }) => name === input.project),
      "Select the project you sponsor."
    ),
    ["project"]
  ),
  v.forward(
    v.partialCheck(
      [["inquiry_type"], ["company_website"]],
      (input) =>
        !needsCompany(input.inquiry_type) ||
        Boolean(getHostname(input.company_website)),
      "Enter a valid HTTP or HTTPS website URL."
    ),
    ["company_website"]
  ),
  v.forward(
    v.partialCheck(
      [["inquiry_type"], ["company_name"]],
      (input) =>
        !needsCompany(input.inquiry_type) || Boolean(input.company_name.trim()),
      "Enter your company name."
    ),
    ["company_name"]
  ),
  v.forward(
    v.partialCheck(
      [["inquiry_type"], ["attachment"], ["logo_url"]],
      (input) =>
        !needsCompany(input.inquiry_type) ||
        Boolean(input.attachment || input.logo_url),
      "Upload a company logo or use your website favicon."
    ),
    ["attachment"]
  )
);

/** Hidden field people never see; only bots fill it in. */
export const HONEYPOT_FIELD = "_honey";
