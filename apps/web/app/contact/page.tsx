import type { Metadata } from "next";
import { ContactLine, LegalPage } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";

export const metadata: Metadata = { title: "Contact · OwnStream" };

export default async function Contact() {
  const l = await legalInfo();
  return (
    <LegalPage title="Contact us" updated={l.updated}>
      <p>
        <b>{l.entity}</b>
      </p>
      <p>
        Email: <ContactLine email={l.email} />
      </p>
      {l.phone && <p>Phone: {l.phone}</p>}
      {l.address && <p>Address: {l.address}</p>}
      <p className="text-sm text-muted">
        For payment issues, please include the amount, date, creator handle and your UPI/bank reference so we can find the
        transaction quickly.
      </p>
    </LegalPage>
  );
}
