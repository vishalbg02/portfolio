"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { FormSkeleton } from "@/components/ui/IslandSkeletons";
import { useNear } from "@/lib/hooks/use-near";
import type { ContactForm as Form } from "./ContactForm";

const load = () => import("./ContactForm").then((m) => m.ContactForm);
const ContactForm = dynamic(load, { ssr: false, loading: () => <FormSkeleton /> });

export function ContactFormLoader(props: ComponentProps<typeof Form>) {
  const [ref, near] = useNear<HTMLDivElement>("2600px 0px", load);
  return (
    <div ref={ref} data-island="contact-form" className="island-form">
      {near ? <ContactForm {...props} /> : <FormSkeleton />}
    </div>
  );
}
