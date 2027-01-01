import { getSecret } from "astro:env/server";
import { createTransport } from "nodemailer";
import type { SendMailOptions } from "nodemailer";

/**
 * Sends a message to the Shadcn Labs inbox through Gmail SMTP. Gmail only
 * sends as the signed-in account, so visitors belong in `replyTo`.
 */
export const sendToInbox = async (
  message: Pick<
    SendMailOptions,
    "attachments" | "replyTo" | "subject" | "text"
  > & { senderName: string }
) => {
  const user = getSecret("GMAIL_USER");
  const pass = getSecret("GMAIL_APP_PASSWORD");
  if (!user || !pass) {
    throw new Error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
  }

  const { senderName, ...mail } = message;
  const transport = createTransport({
    auth: { pass, user },
    connectionTimeout: 10_000,
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    socketTimeout: 20_000,
  });

  await transport.sendMail({
    ...mail,
    from: { address: user, name: senderName },
    to: getSecret("CONTACT_EMAIL_TO") || user,
  });
};
