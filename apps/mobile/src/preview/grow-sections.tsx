import { Card, Heading, Small, Title } from "@/components/ui";
import { daysBetween, struggles, today, visitsLeft } from "./content";
import { usePreview } from "./store";
import { LinkRow, PreviewNote } from "./ui";

/** The Grow tab's preview sections, above the ten principles. */
export function GrowSections() {
  const { state } = usePreview();
  const path = state.path ? struggles.find((s) => s.id === state.path?.struggle) : null;
  const pathDay = state.path ? Math.min(7, state.path.done.length + 1) : 0;
  const goalDay = state.goal ? daysBetween(state.goal.start, today()) + 1 : 0;
  const yes = state.goal ? Object.values(state.goal.answers).filter(Boolean).length : 0;
  const mom = state.people[0];
  return (
    <>
      <Title>Grow</Title>
      <PreviewNote text="Preview · new features use sample data" />
      <Small>🔒 Everything here is private to you unless you choose to share it.</Small>

      <Card>
        <Small>Your path</Small>
        <Heading>{path ? `${path.name} · day ${pathDay} of 7` : "Start a 7-day path"}</Heading>
        {path && <Small>Today: {path.days[pathDay - 1]}</Small>}
        <LinkRow
          icon="➝"
          title={path ? "Continue today's step" : "What's weighing on you?"}
          href={path ? "/grow/path" : "/grow/paths"}
        />
        <LinkRow icon="↺" title="Choose another path" href="/grow/paths" />
      </Card>

      <Card>
        <Heading>Practise</Heading>
        <LinkRow
          icon="◔"
          title="21-day goal"
          detail={state.goal ? `Day ${goalDay} · ${yes} yes so far` : "One yes-or-no target"}
          href="/grow/goal"
        />
        <LinkRow
          icon="✎"
          title="Feelings diary"
          detail={`${state.emotions.length} entries · how I feel, how I want to feel`}
          href="/grow/feelings"
        />
        <LinkRow
          icon="≋"
          title="Calm down in five steps"
          detail="Name it, breathe, reframe"
          href="/coach/calm"
        />
        <LinkRow
          icon="❦"
          title="Daily wisdom"
          detail="A passage and what it means"
          href="/today/wisdom"
        />
      </Card>

      <Card>
        <Heading>Know yourself</Heading>
        <LinkRow
          icon="♡"
          title="Love profile"
          detail={
            state.love ? "Your profile and manual" : "Attachment, love language, conflict style"
          }
          href="/grow/love"
        />
        <LinkRow
          icon="✦"
          title="Life direction"
          detail="Values, North Star and this week's action"
          href="/grow/direction"
        />
        <LinkRow
          icon="◷"
          title="Cycle care"
          detail={state.cycle.on ? "On · you choose what to share" : "Off · optional"}
          href="/grow/cycle"
        />
      </Card>

      <Card>
        <Heading>Family and progress</Heading>
        {mom && (
          <LinkRow
            icon="⌂"
            title="Visits left"
            detail={`~${visitsLeft(mom)} with ${mom.name}`}
            href="/grow/visits"
          />
        )}
        <LinkRow
          icon="▤"
          title="What's working"
          detail="Which habits lift your mood"
          href="/grow/insights"
        />
        <LinkRow
          icon="★"
          title="Milestones"
          detail="7, 21, 63 and 365 days"
          href="/grow/milestones"
        />
      </Card>
    </>
  );
}
