import { SectionHeader } from "@/components/ui/SectionHeader";
import { buildStackGroups, buildUseNodes } from "@/lib/stack/usage";
import { StackLoader } from "./StackLoader";
import { Shard } from "@/components/collection/Shard";

export function Stack() {
  return (
    <section id="stack" data-scene="stack" aria-labelledby="stack-label" className="container-page section-y">
      <SectionHeader
        chapter={3}
        prefix="[ ]"
        label="Stack"
        id="stack-label"
        title="What I build with"
        ask="What are his strongest skills, and where is the proof?"
      />
      <StackLoader groups={buildStackGroups()} nodes={buildUseNodes()} />
      <p className="relative h-0">
        <Shard id="stack" className="absolute top-2 right-0" />
      </p>
    </section>
  );
}
