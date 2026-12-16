import type { Metadata } from "next";
import { ContactHub } from "@/components/contact/ContactHub";
import { JsonLd } from "@/components/seo/JsonLd";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { profile } from "@/content/profile";
import { CONTACT_PATH } from "@/lib/contact/panel";
import { contactJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Let's talk",
  description: `Reach ${profile.name}: send a message, book a 15-minute call, or use email, WhatsApp, LinkedIn or GitHub. ${profile.status}.`,
  path: CONTACT_PATH,
});

export default function ContactPage() {
  return (
    <div className="container-page py-12 md:py-20">
      <JsonLd data={contactJsonLd(CONTACT_PATH)} />
      <SectionHeader prefix="@" label="Contact" id="contact-page-label" />
      <h1 className="page-title">Let&apos;s talk</h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">
        Hiring, a freelance project, a hackathon team, or just hello: pick whatever is easiest.{" "}
        {profile.status}.
      </p>
      <div className="mt-8 max-w-xl">
        <ContactHub idPrefix="page" />
      </div>
      <noscript>
        <p className="mt-6 text-sm text-muted">
          Without JavaScript the form can&apos;t send, but email works:{" "}
          <a href={`mailto:${profile.contact.email}`} className="text-link">
            {profile.contact.email}
          </a>
          .
        </p>
      </noscript>
    </div>
  );
}
