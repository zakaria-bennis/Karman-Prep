"use client";

// ============================================================
// NodeTabs — client-side tab container for the per-node editor.
// ============================================================

import { useState } from "react";
import { HelpCircle, BookOpenText, Video, Upload } from "lucide-react";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import type { Subject } from "@/data/curriculum";
import { leaving, useAskBeforeLeaving } from "@/app/admin/_portal/unsaved";
import QuestionEditor from "./QuestionEditor";
import TextbookEditor from "./TextbookEditor";
import VideoUploader from "./VideoUploader";
import BulkImportPanel from "./BulkImportPanel";

type Tab = "questions" | "textbook" | "video" | "import";

interface Props {
  nodeId: string;
  subject: Subject;
  topicCluster: string;
  initialTab: Tab;
  initialQuestions: QuizQuestionWithChoices[];
  initialTextbook: string;
  initialVideoUrl: string | null;
  initialVideoStoragePath: string | null;
  initialVideoDuration: number | null;
}

const TABS: { key: Tab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "questions", label: "Questions", Icon: HelpCircle },
  { key: "textbook", label: "Textbook", Icon: BookOpenText },
  { key: "video", label: "Video", Icon: Video },
  { key: "import", label: "Import", Icon: Upload },
];

export default function NodeTabs({
  nodeId,
  subject,
  topicCluster,
  initialTab,
  initialQuestions,
  initialTextbook,
  initialVideoUrl,
  initialVideoStoragePath,
  initialVideoDuration,
}: Props) {
  const [active, setActive] = useState<Tab>(initialTab);
  const { sheet } = useAskBeforeLeaving();

  return (
    <div>
      {sheet}
      <div className="wb-tabs mb-6" role="group" aria-label="Parts of the lesson">
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => key !== active && leaving(() => setActive(key))}
            type="button"
            className="wb-tab"
            aria-current={active === key ? "page" : undefined}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
            {key === "questions" && initialQuestions.length > 0 && (
              <span className="text-xs text-[color:var(--mute)]">({initialQuestions.length})</span>
            )}
          </button>
        ))}
      </div>

      {active === "questions" && (
        <QuestionEditor
          nodeId={nodeId}
          subject={subject}
          topicCluster={topicCluster}
          initialQuestions={initialQuestions}
        />
      )}
      {active === "textbook" && <TextbookEditor nodeId={nodeId} initial={initialTextbook} />}
      {active === "video" && (
        <VideoUploader
          nodeId={nodeId}
          initialVideoUrl={initialVideoUrl}
          initialStoragePath={initialVideoStoragePath}
          initialDurationSeconds={initialVideoDuration}
        />
      )}
      {active === "import" && (
        <BulkImportPanel nodeId={nodeId} subject={subject} topicCluster={topicCluster} />
      )}
    </div>
  );
}
