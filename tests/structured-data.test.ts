import { describe, expect, it } from "vitest";

import { buildOrganizationSchema } from "@/lib/structured-data";

describe("buildOrganizationSchema", () => {
  it("includes a contact point agents can use", () => {
    expect(buildOrganizationSchema().contactPoint).toMatchObject({
      "@type": "ContactPoint",
      contactType: "general inquiries",
      email: "hello@shadcn-labs.com",
    });
  });
});
