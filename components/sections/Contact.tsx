import { ContactQR } from "@/components/sections/ContactQR";
import { LetsBuildBanner } from "@/components/sections/LetsBuildBanner";
import { ContactFormLoader } from "@/components/sections/ContactFormLoader";
import { LiveContactButton } from "@/components/live/LiveContactButton";
import { PixelAvatar } from "@/components/portrait/PixelAvatar";
import { CopyButton } from "@/components/ui/CopyButton";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { profile } from "@/content/profile";
import { VCARD_FILENAME, VCARD_PATH } from "@/lib/contact/vcard";
import { buttonClass } from "@/components/ui/Button";

const link = buttonClass("ghost", "md", "w-full justify-between");

export function Contact() {
  const { contact } = profile;
  const links = [
    { label: "Call", href: contact.phoneHref, external: false, wide: false },
    { label: "WhatsApp", href: contact.whatsapp, external: true, wide: false },
    { label: "LinkedIn", href: contact.linkedin, external: true, wide: false },
    { label: "GitHub", href: contact.github, external: true, wide: false },
    ...(contact.calLink
      ? [{ label: "Book a 15-min call", href: contact.calLink, external: true, wide: true }]
      : []),
    { label: "Save contact", href: VCARD_PATH, external: false, wide: true, download: VCARD_FILENAME },
  ];

  return (
    <section
      id="contact"
      data-scene="contact"
      aria-labelledby="contact-label"
      className="container-page section-y"
    >
      <SectionHeader chapter={6} prefix="@" label="Contact" id="contact-label" ask="How can I contact him?" />
      <LetsBuildBanner />
      <h2 className="mt-8 text-3xl font-semibold md:text-5xl">Let&apos;s build something.</h2>
      <p className="mt-4 max-w-xl text-lg text-muted">
        Hiring for SDE or full-stack roles, or looking for a hackathon teammate? Reach me however is easiest.
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-3">
          <LiveContactButton avatar={<PixelAvatar />} />
          <CopyButton label="Email" noun="Email" text={contact.email} event="copy_email" magnetic />
          <CopyButton label="Phone" noun="Phone" text={contact.phone} event="copy_phone" magnetic />
          <ul className="grid grid-cols-2 gap-3 pt-1">
            {links.map((l) => (
              <li key={l.label} className={l.wide ? "max-sm:col-span-2" : undefined}>
                <a
                  href={l.href}
                  data-cursor-magnetic=""
                  className={link}
                  {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  {...("download" in l ? { download: l.download } : {})}
                >
                  {l.label}
                  <span aria-hidden="true">{"download" in l ? "↓" : l.external ? "↗" : "→"}</span>
                </a>
              </li>
            ))}
          </ul>
          <ContactQR />
        </div>
        <ContactFormLoader toEmail={contact.email} />
      </div>
    </section>
  );
}
