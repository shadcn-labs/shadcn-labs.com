import { LINKS } from "@/constants/links";
import { ROUTES } from "@/constants/routes";
import { SITE } from "@/constants/site";
import { SOCIALS } from "@/constants/social";

/** schema.org Organization JSON-LD rendered in every page head. */
export const buildOrganizationSchema = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  contactPoint: {
    "@type": "ContactPoint",
    availableLanguage: "English",
    contactType: "general inquiries",
    email: LINKS.EMAIL,
    url: new URL(ROUTES.CONTACT, SITE.URL).href,
  },
  description: SITE.DESCRIPTION.SHORT,
  logo: `${SITE.URL}/favicon.svg`,
  name: SITE.NAME,
  sameAs: SOCIALS.map((s) => s.url),
  url: SITE.URL,
});
