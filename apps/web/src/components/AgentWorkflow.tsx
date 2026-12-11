import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  GitPullRequest,
  Loader2,
  Play,
  Wand2,
  XCircle,
} from "lucide-react";
import {
  api,
  type AgentDiff,
  type AgentPlanStep,
  type AgentTest,
  type ProjectFiles,
} from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface AgentWorkflowProps {
  profileId: string;
  projectId?: string;
  files: ProjectFiles;
  consoleOutput: string;
  onApply: (files: ProjectFiles) => void;
}

const FILE_LABELS: Record<Exclude<keyof ProjectFiles, "state">, string> = {
  html: "HTML",
  css: "CSS",
  js: "JavaScript",
};

function StepHeader({
  index,
  title,
  done,
}: {
  index: number;
  title: string;
  done: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-full text-sm font-bold",
          done ? "bg-success text-success-foreground" : "bg-primary/15 text-primary",
        )}
      >
        {done ? <CheckCircle2 className="size-4" /> : index}
      </span>
      <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{title}</h3>
    </div>
  );
}

export function AgentWorkflow({ profileId, projectId, files, consoleOutput, onApply }: AgentWorkflowProps) {
  const { toast } = useToast();
  const [spec, setSpec] = React.useState("");
  const [plan, setPlan] = React.useState<AgentPlanStep[] | null>(null);
  const [questions, setQuestions] = React.useState<string[]>([]);
  const [diffs, setDiffs] = React.useState<AgentDiff[] | null>(null);
  const [approved, setApproved] = React.useState<Set<string>>(new Set());
  const [tests, setTests] = React.useState<AgentTest[] | null>(null);
  const [testsPassed, setTestsPassed] = React.useState(false);
  const [busy, setBusy] = React.useState<null | "plan" | "diff" | "apply" | "test">(null);

  function fail(err: unknown) {
    toast({
      title: "The agent couldn't finish",
      description: err instanceof Error ? err.message : "Please try again.",
      variant: "error",
    });
  }

  async function makePlan() {
    if (!spec.trim()) {
      toast({ title: "Describe what you want to build first", variant: "warning" });
      return;
    }
    setBusy("plan");
    try {
      const response = await api.agent({ profileId, projectId, stage: "plan", spec });
      if (response.stage === "plan") {
        setPlan(response.plan);
        setQuestions(response.questions);
        setDiffs(null);
        setTests(null);
        setApproved(new Set());
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function proposeChanges() {
    setBusy("diff");
    try {
      const response = await api.agent({ profileId, projectId, stage: "diff", spec, code: files });
      if (response.stage === "diff") {
        setDiffs(response.diffs);
        setApproved(new Set());
        setTests(null);
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  function toggleApprove(id: string) {
    setApproved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function applyApproved() {
    if (!diffs) return;
    const chosen = diffs.filter((diff) => approved.has(diff.id));
    if (chosen.length === 0) {
      toast({ title: "Approve at least one change first", variant: "warning" });
      return;
    }
    const nextFiles: ProjectFiles = { ...files };
    for (const diff of chosen) {
      nextFiles[diff.file] = diff.newContent;
    }
    setBusy("apply");
    onApply(nextFiles);
    setBusy(null);
    toast({
      title: `${chosen.length} change${chosen.length === 1 ? "" : "s"} applied`,
      description: "Run the tests to check your project.",
      variant: "success",
    });
  }

  async function runTests() {
    setBusy("test");
    try {
      const response = await api.agent({
        profileId,
        projectId,
        stage: "test",
        spec,
        code: files,
        approvedDiffIds: Array.from(approved),
        consoleOutput,
      });
      if (response.stage === "test") {
        setTests(response.tests);
        setTestsPassed(response.passed);
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="scrollbar-thin h-full overflow-y-auto p-4">
      <div className="mb-4 flex items-center gap-2">
        <Wand2 className="size-5 text-primary" />
        <div>
          <p className="font-bold">Build with the agent</p>
          <p className="text-sm text-muted-foreground">
            Describe a goal, review the plan, approve changes one by one, then run tests.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        <section className="space-y-2">
          <StepHeader index={1} title="Describe your goal" done={plan !== null} />
          <label htmlFor="agent-spec" className="sr-only">
            What do you want to build?
          </label>
          <Textarea
            id="agent-spec"
            value={spec}
            onChange={(event) => setSpec(event.target.value)}
            placeholder="Example: add a score counter and make the character sparkle when it collects a coin."
            className="min-h-[90px]"
          />
          <Button onClick={() => void makePlan()} disabled={busy !== null}>
            {busy === "plan" ? <Loader2 className="size-4 animate-spin" /> : <ClipboardList className="size-4" />}
            Make a plan
          </Button>
        </section>

        {plan ? (
          <section className="space-y-2">
            <StepHeader index={2} title="Review the plan" done={diffs !== null} />
            <ol className="space-y-2">
              {plan.map((step, index) => (
                <li key={step.id} className="rounded-lg border border-border bg-card p-3">
                  <p className="text-sm font-bold">
                    <span className="mr-1.5 text-primary">{index + 1}.</span>
                    {step.title}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{step.detail}</p>
                </li>
              ))}
            </ol>
            {questions.length > 0 ? (
              <div className="rounded-lg border border-warning/40 bg-warning/10 p-3">
                <p className="text-sm font-bold text-warning-foreground dark:text-warning">
                  The agent has questions
                </p>
                <ul className="mt-1 list-disc pl-5 text-sm text-foreground">
                  {questions.map((question, index) => (
                    <li key={index}>{question}</li>
                  ))}
                </ul>
               </div>
            ) : null}
            <Button variant="outline" onClick={() => void proposeChanges()} disabled={busy !== null}>
              {busy === "diff" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <GitPullRequest className="size-4" />
              )}
              Propose changes
              <ArrowRight className="size-4" />
            </Button>
          </section>
        ) : null}

        {diffs ? (
          <section className="space-y-2">
            <StepHeader index={3} title="Approve each change" done={approved.size > 0} />
            <p className="text-sm text-muted-foreground">
              Nothing is applied until you tick it. Review the diff, then approve what you want.
            </p>
            <ul className="space-y-2">
              {diffs.map((diff) => {
                const isApproved = approved.has(diff.id);
                return (
                  <li
                    key={diff.id}
                    className={cn(
                      "rounded-xl border bg-card p-3",
                      isApproved ? "border-success/50" : "border-border",
                    )}
                  >
                    <label className="flex min-h-12 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isApproved}
                        onChange={() => toggleApprove(diff.id)}
                        className="mt-0.5 size-6 shrink-0 accent-[hsl(var(--accent-coral))]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">{FILE_LABELS[diff.file]}</Badge>
                          <span className="text-sm font-semibold">{diff.summary}</span>
                        </span>
                        <pre className="scrollbar-thin mt-2 max-h-60 overflow-auto rounded-xl border border-border bg-muted p-3 font-mono text-[15px] leading-relaxed text-foreground">
                          {diff.unifiedDiff}
                        </pre>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <Button onClick={applyApproved} disabled={approved.size === 0 || busy !== null}>
              <CheckCircle2 className="size-4" />
              Apply {approved.size} approved change{approved.size === 1 ? "" : "s"}
            </Button>
          </section>
        ) : null}

        <section className="space-y-2">
          <StepHeader index={4} title="Run tests" done={tests !== null} />
          <Button
            variant="outline"
            onClick={() => void runTests()}
            disabled={busy !== null}
          >
            {busy === "test" ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            Run tests
          </Button>
          {tests ? (
            <div
              className={cn(
                "rounded-xl border p-3",
                testsPassed ? "border-success/50 bg-success/10" : "border-warning/40 bg-warning/10",
              )}
            >
              <p className="mb-2 flex items-center gap-2 text-sm font-bold">
                <FlaskConical className="size-4" />
                {testsPassed ? "All tests passed" : "Some tests need attention"}
              </p>
              <ul className="space-y-1.5">
                {tests.map((test) => (
                  <li key={test.id} className="flex items-start gap-2 text-sm">
                    {test.passed ? (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    ) : (
                      <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                    )}
                    <span>
                      <span className="font-semibold">{test.description}</span>
                      {test.detail ? (
                        <span className="block text-xs text-muted-foreground">{test.detail}</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
