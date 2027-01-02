"use client";

// ============================================================
// QuestionEditor — dark-themed, drag-reorderable, with hint field.
// ============================================================

import { Reorder } from "framer-motion";
import { useMemo, useState, useTransition } from "react";
import { Plus } from "lucide-react";
import type { QuizDifficulty, QuizDifficultyLevel, QuizQuestionWithChoices } from "@/types/quiz";
import { useSure } from "@/app/admin/_portal/sure";
import { leaving } from "@/app/admin/_portal/unsaved";
import {
  actionDeleteQuestion,
  actionReorderQuestions,
  actionUpdateQuestionDifficultyLevel,
} from "@/app/admin/actions";
import type { Subject } from "@/data/curriculum";
import { QuestionCard } from "./question-editor/QuestionCard";
import { AddQuestionForm } from "./question-editor/AddQuestionForm";
import { TabsView } from "./question-editor/TabsView";

interface Props {
  nodeId: string;
  subject: Subject;
  topicCluster: string;
  initialQuestions: QuizQuestionWithChoices[];
}

const DIFFICULTIES: QuizDifficulty[] = ["foundational", "intermediate", "advanced", "mastery"];

/** The four bands that the seven levels make, as the database keeps them (updateQuestionDifficultyLevel). */
const bandOf = (level: QuizDifficultyLevel): QuizDifficulty =>
  level <= 2 ? "foundational" : level <= 4 ? "intermediate" : level <= 6 ? "advanced" : "mastery";

type ViewMode = "list" | "tabs";

export default function QuestionEditor({ nodeId, subject, topicCluster, initialQuestions }: Props) {
  const [questions, setQuestions] = useState<QuizQuestionWithChoices[]>(initialQuestions);
  const [showAddForm, setShowAddForm] = useState(false);
  const [filter, setFilter] = useState<QuizDifficulty | "all">("all");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  // a failed delete says so with the admin portal's failure line (_portal/client.tsx useAction)
  const [failed, setFailed] = useState(false);
  // what a delete did, in the server's words: a question in a practice exam stays
  const [taken, setTaken] = useState<{ out: boolean; say: string } | null>(null);
  const [imageMissed, setImageMissed] = useState(false);
  const [, startTransition] = useTransition();

  const counts = useMemo(() => {
    const c: Record<QuizDifficulty, number> = {
      foundational: 0,
      intermediate: 0,
      advanced: 0,
      mastery: 0,
    };
    for (const q of questions) c[q.difficulty]++;
    return c;
  }, [questions]);

  const filteredQuestions = useMemo(
    () => (filter === "all" ? questions : questions.filter((q) => q.difficulty === filter)),
    [questions, filter]
  );

  function handleReorder(next: QuizQuestionWithChoices[]) {
    const before = questions;
    setQuestions(next);
    setFailed(false);
    startTransition(async () => {
      try {
        await actionReorderQuestions(
          next.map((q) => q.id),
          nodeId
        );
      } catch (err) {
        console.error(err);
        setQuestions(before);
        setMoved("");
        setFailed(true);
      }
    });
  }

  // the arrows: the way to change the order without dragging. React keeps the keyboard on the arrow while its card
  // moves (the cards are keyed by question), and the new place is said.
  const [moved, setMoved] = useState("");
  function move(id: string, by: 1 | -1) {
    const from = questions.findIndex((q) => q.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= questions.length) return;
    const next = [...questions];
    [next[from], next[to]] = [next[to], next[from]];
    setMoved(`Question ${from + 1} is now number ${to + 1} of ${questions.length}.`);
    handleReorder(next);
  }

  async function handleLevelChange(qid: string, level: QuizDifficultyLevel) {
    const was = questions.find((q) => q.id === qid);
    if (!was) return;
    const put = (to: Pick<QuizQuestionWithChoices, "difficulty" | "difficulty_level">) =>
      setQuestions((qs) => qs.map((q) => (q.id === qid ? { ...q, ...to } : q)));
    setFailed(false);
    put({ difficulty_level: level, difficulty: bandOf(level) });
    try {
      await actionUpdateQuestionDifficultyLevel(qid, level);
    } catch (err) {
      console.error(err);
      put({ difficulty_level: was.difficulty_level, difficulty: was.difficulty });
      setFailed(true);
    }
  }

  const { sure, sheet } = useSure();
  async function handleDelete(qid: string) {
    const yes = await sure({
      title: "Delete this question?",
      say: "You can put it back from Rejected. One that students have answered or reported is archived instead.",
      yes: "Delete it",
    });
    if (!yes) return;
    setFailed(false);
    setTaken(null);
    try {
      const r = await actionDeleteQuestion(qid, nodeId);
      const out = r.done.includes(qid);
      if (out) setQuestions((qs) => qs.filter((q) => q.id !== qid));
      setTaken({ out, say: r.say });
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
  }

  function handleQuestionAdded(q: QuizQuestionWithChoices, imageFailed = false) {
    setQuestions((qs) => [...qs, q]);
    setShowAddForm(false);
    setImageMissed(imageFailed);
  }

  return (
    <section>
      {sheet}
      {failed && (
        <p className="wb-alert mb-4" role="alert">
          That did not go through. Try again.
        </p>
      )}
      {/* always here, so a screen reader hears the words when they arrive */}
      <p
        role="status"
        className={
          taken ? (taken.out ? "mb-4 text-sm text-[color:var(--ink)]" : "wb-alert mb-4") : "sr-only"
        }
      >
        {taken?.say}
      </p>
      {imageMissed && (
        <p className="wb-alert mb-4" role="alert">
          The question was saved, but its image did not go through. Attach it from the question.
        </p>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[color:var(--ink)]">
            {questions.length} question{questions.length !== 1 ? "s" : ""}
          </h2>
          <p className="mt-0.5 text-xs text-[color:var(--mute)]">
            The goal is 100.{" "}
            {viewMode === "tabs"
              ? "Pick a number to open its question."
              : filter === "all"
                ? "To change the order, drag one or press its arrows."
                : "Show all of them to change the order."}
          </p>
        </div>
        <div className="flex items-center gap-2 max-sm:flex-wrap">
          {/* View mode toggle */}
          <div className="wb-tabs" role="group" aria-label="How to show them">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className="wb-tab"
              aria-current={viewMode === "list" ? "page" : undefined}
            >
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tabs")}
              className="wb-tab"
              aria-current={viewMode === "tabs" ? "page" : undefined}
            >
              One at a time
            </button>
          </div>
          <button
            onClick={() =>
              showAddForm ? leaving(() => setShowAddForm(false)) : setShowAddForm(true)
            }
            type="button"
            className="wb-btn"
            data-variant={showAddForm ? undefined : "primary"}
          >
            {!showAddForm && <Plus className="h-3.5 w-3.5" />}
            {showAddForm ? "Cancel" : "New question"}
          </button>
        </div>
      </div>

      {showAddForm && (
        <AddQuestionForm
          nodeId={nodeId}
          subject={subject}
          topicCluster={topicCluster}
          currentCount={questions.length}
          onAdded={handleQuestionAdded}
          onCancel={() => leaving(() => setShowAddForm(false))}
        />
      )}

      {/* Difficulty filter chips */}
      {questions.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-[color:var(--mute)]">
            Filter:
          </span>
          <FilterChip
            label={`All ${questions.length}`}
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />
          {DIFFICULTIES.map((d) => (
            <FilterChip
              key={d}
              label={`${d} ${counts[d]}`}
              active={filter === d}
              onClick={() => setFilter(d)}
            />
          ))}
          {filter !== "all" && (
            <span className="ml-2 text-[color:var(--mute)]">
              Showing {filteredQuestions.length} of {questions.length}
            </span>
          )}
        </div>
      )}

      {questions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[color:var(--line)] p-10 text-center text-sm text-[color:var(--mute)]">
          No questions yet. Add one above or import a file.
        </div>
      ) : viewMode === "tabs" ? (
        <TabsView
          questions={filteredQuestions}
          questionNumberMap={new Map(questions.map((q, i) => [q.id, i + 1]))}
          nodeId={nodeId}
          activeId={activeTabId ?? filteredQuestions[0]?.id ?? null}
          onActiveChange={setActiveTabId}
          onLevelChange={handleLevelChange}
          onDelete={handleDelete}
          onImageChanged={(qid, url, path) => {
            setQuestions((qs) =>
              qs.map((x) => (x.id === qid ? { ...x, image_url: url, image_storage_path: path } : x))
            );
          }}
        />
      ) : filter === "all" ? (
        <div>
          <p className="sr-only" role="status">
            {moved}
          </p>
          <Reorder.Group
            axis="y"
            values={questions}
            onReorder={handleReorder}
            className="space-y-3"
          >
            {questions.map((q, i) => (
              <Reorder.Item key={q.id} value={q} className="list-none">
                <QuestionCard
                  question={q}
                  questionNumber={i + 1}
                  nodeId={nodeId}
                  onMove={(by) => move(q.id, by)}
                  last={questions.length}
                  onLevelChange={(l) => handleLevelChange(q.id, l)}
                  onDelete={() => handleDelete(q.id)}
                  onImageChanged={(url, path) => {
                    setQuestions((qs) =>
                      qs.map((x) =>
                        x.id === q.id ? { ...x, image_url: url, image_storage_path: path } : x
                      )
                    );
                  }}
                />
              </Reorder.Item>
            ))}
          </Reorder.Group>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[color:var(--line)] p-8 text-center text-sm text-[color:var(--mute)]">
              No <strong className="text-[color:var(--ink)]">{filter}</strong> questions yet.
            </div>
          ) : (
            filteredQuestions.map((q) => {
              const idx = questions.findIndex((x) => x.id === q.id);
              return (
                <QuestionCard
                  key={q.id}
                  question={q}
                  questionNumber={idx + 1}
                  nodeId={nodeId}
                  onLevelChange={(l) => handleLevelChange(q.id, l)}
                  onDelete={() => handleDelete(q.id)}
                  onImageChanged={(url, path) => {
                    setQuestions((qs) =>
                      qs.map((x) =>
                        x.id === q.id ? { ...x, image_url: url, image_storage_path: path } : x
                      )
                    );
                  }}
                  dragDisabled
                />
              );
            })
          )}
        </div>
      )}
    </section>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="wb-tab capitalize"
      aria-pressed={active}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
