import type { APIRoute } from "astro";
import * as v from "valibot";

import {
  ContactSchema,
  HONEYPOT_FIELD,
  INQUIRY_TYPE_LABELS,
} from "@/lib/contact";
import { sendToInbox } from "@/lib/mailer";

export const prerender = false;

const LOGO_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/svg+xml": "svg",
  "image/webp": "webp",
};

const SENT = { message: "Message sent." };

/**
 * Emails a contact form submission to the Shadcn Labs inbox. Astro's
 * `security.checkOrigin` already rejects form posts from other sites.
 */
export const POST: APIRoute = async ({ request }) => {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return Response.json(
      { message: "Send the contact form as form data." },
      { status: 400 }
    );
  }

  const text = (name: string) => {
    const value = data.get(name);
    return typeof value === "string" ? value : "";
  };

  if (text(HONEYPOT_FIELD)) {
    return Response.json(SENT);
  }

  const logo = data.get("attachment");
  const result = v.safeParse(ContactSchema, {
    _subject: text("_subject"),
    // Browsers submit an empty file when nothing was chosen.
    attachment: logo instanceof File && logo.size > 0 ? logo : undefined,
    company_name: text("company_name"),
    company_website: text("company_website"),
    email: text("email"),
    inquiry_type: text("inquiry_type"),
    logo_url: text("logo_url"),
    message: text("message"),
    name: text("name"),
    no_emails: text("no_emails") === "yes",
    project: text("project"),
    scope: text("scope"),
  });
  if (!result.success) {
    return Response.json(
      { message: result.issues[0].message },
      { status: 400 }
    );
  }

  const { attachment, ...contact } = result.output;
  const details = [
    ["Name", contact.name],
    ["Email", contact.email],
    ["Inquiry type", INQUIRY_TYPE_LABELS[contact.inquiry_type]],
    ["Project", contact.project],
    ["Company", contact.company_name],
    ["Website", contact.company_website],
    ["Logo", attachment ? "Attached" : contact.logo_url],
    ["Scope", contact.scope],
    ["Emails about Shadcn Labs", contact.no_emails ? "No" : "Yes"],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n");

  try {
    await sendToInbox({
      attachments: attachment
        ? [
            {
              content: Buffer.from(await attachment.arrayBuffer()),
              contentType: attachment.type,
              filename: `logo.${LOGO_EXTENSIONS[attachment.type]}`,
            },
          ]
        : [],
      replyTo: { address: contact.email, name: contact.name },
      senderName: `${contact.name} (Shadcn Labs contact)`,
      subject: contact._subject,
      text: `${contact.message}\n\n---\n${details}\n`,
    });
    return Response.json(SENT);
  } catch (error) {
    console.error("[contact] Sending failed", error);
    return Response.json(
      {
        message:
          "Your message could not be sent. Please try again or email us directly.",
      },
      { status: 502 }
    );
  }
};
