import { useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Send, Sparkles } from "lucide-react";
import AiNotice from "@/components/ai/AiNotice";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useStudioData } from "@/hooks/useStudioData";
import { careerAssistant } from "@/lib/server-fns";
import { STATUS_META } from "@/lib/constants";

export const Route = createFileRoute("/_authed/studio/assistant")({
  head: () => ({ meta: [{ title: "Career assistant — JobPilot" }] }),
  component: AssistantPage,
});

const SUGGESTIONS = [
  "What should I focus on this week?",
  "Which of my applications needs a follow-up?",
  "How do I explain a career change in interviews?",
  "Draft a short follow-up message to a recruiter.",
];

function AssistantPage() {
  const { profileText, resumes, applications, jobOptions, loading } = useStudioData();
  const runAssistant = useServerFn(careerAssistant);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  const context = useMemo(() => {
    const resumeBlocks = resumes
      .map((resume) => `${resume.name}:\n${(resume.text_content || "").slice(0, 3500)}`)
      .join("\n\n");

    const applicationLines = applications
      .slice(0, 40)
      .map(
        (application) =>
          `- ${application.job_title} at ${application.company} — ${STATUS_META[application.status]?.label || application.status}${
            application.next_follow_up_date ? `, follow-up ${new Date(application.next_follow_up_date).toDateString()}` : ""
          }`,
      )
      .join("\n");

    return [
      profileText,
      `RÉSUMÉS:\n${resumeBlocks || "(none saved)"}`,
      `APPLICATIONS:\n${applicationLines || "(none)"}`,
      `JOBS ON THE BOARD:\n${jobOptions.map((option) => `- ${option.label}`).join("\n") || "(none)"}`,
    ]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 13500);
  }, [profileText, resumes, applications, jobOptions]);

  const send = async (text) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setError("");
    setInput("");
    const history = messages.slice(-8);
    setMessages((current) => [...current, { role: "user", content: message }]);
    setSending(true);
    try {
      const result = await runAssistant({
        data: { message, context, history: history.map(({ role, content }) => ({ role, content })) },
      });
      setMessages((current) => [...current, { role: "assistant", content: result.reply }]);
    } catch (err) {
      setError(err?.message || "The assistant could not reply. Please try again.");
    } finally {
      setSending(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
    }
  };

  return (
    <div>
      <PageHeader
        title="Career assistant"
        description="Answers using only your own profile, résumés, saved jobs and applications. Nothing is shared with anyone else."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="flex h-[560px] flex-col rounded-2xl border border-border bg-card">
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-brand-violet/12 text-brand-violet">
                    <Sparkles className="h-5 w-5" />
                  </span>
                  <p className="text-[13px] font-semibold">Ask about your search</p>
                  <p className="mt-1 max-w-[320px] text-[11.5px] leading-relaxed text-muted-foreground">
                    I can see your profile, résumés and tracked applications. I cannot see your inbox or anything
                    outside JobPilot.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    {SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => send(suggestion)}
                        className="rounded-full border border-border px-2.5 py-1 text-[10.5px] font-medium text-muted-foreground transition hover:border-brand-violet/40 hover:text-foreground"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed ${
                        message.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-secondary/50 text-foreground"
                      }`}
                    >
                      {message.content}
                    </div>
                  </div>
                ))
              )}
              {sending ? (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-border bg-secondary/50 px-3.5 py-2.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-violet" />
                  </div>
                </div>
              ) : null}
              {messages.length ? <AiNotice feature="career_assistant" /> : null}
              <div ref={bottomRef} />
            </div>

            {error ? (
              <p className="mx-4 mb-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11.5px] text-destructive">
                {error}
              </p>
            ) : null}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                send();
              }}
              className="flex items-end gap-2 border-t border-border p-3"
            >
              <Textarea
                rows={2}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    send();
                  }
                }}
                placeholder="Ask about your search…"
                className="min-h-[46px] resize-none text-[12.5px]"
              />
              <Button type="submit" disabled={sending || !input.trim()} className="h-[46px] gap-1.5 bg-primary px-3 text-primary-foreground">
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </div>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">What the assistant can see</h2>
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
              <li>• Your profile and job preferences</li>
              <li>• The text of your saved résumés</li>
              <li>• Your applications and their statuses</li>
              <li>• Jobs on your board</li>
            </ul>
            <p className="mt-3 text-[10.5px] text-muted-foreground">
              It has no access to your inbox, your files, or any other user's data.
            </p>
          </section>
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-2 text-[13px] font-bold">Good to know</h2>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              {loading ? "Loading your data…" : `${resumes.length} résumé(s) and ${applications.length} application(s) in context.`}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}