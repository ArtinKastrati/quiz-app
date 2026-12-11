"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Check, ImageIcon, Plus, Star, Timer, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { changeQuestionType, isImageUrl } from "@/lib/quiz";
import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  QUESTION_TIME_LIMITS,
  type QuestionDraft,
  type QuestionPoints,
  type QuestionType,
} from "@/lib/types";

function formatSeconds(t: number) {
  if (t >= 60 && t % 60 === 0) return `${t / 60} minute${t === 60 ? "" : "s"}`;
  return `${t} seconds`;
}

const selectClass =
  "h-8 rounded-lg border border-border bg-surface px-2 text-xs font-medium text-fg shadow-card hover:border-border-strong focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10";

const LETTERS = "ABCDEF";

interface Props {
  question: QuestionDraft;
  index: number;
  total: number;
  errors?: string[];
  onChange: (q: QuestionDraft) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}

export function QuestionEditor({ question: q, index, total, errors, onChange, onRemove, onMove }: Props) {
  const hasErrors = !!errors?.length;
  const [showImage, setShowImage] = useState(!!q.imageUrl);
  const [imageFailed, setImageFailed] = useState(false);
  const image = q.imageUrl.trim();
  const timeOptions = [...new Set([...QUESTION_TIME_LIMITS, ...(q.timeLimit ? [q.timeLimit] : [])])].sort((a, b) => a - b);

  function setOption(i: number, value: string) {
    const options = [...q.options];
    options[i] = value;
    onChange({ ...q, options });
  }

  function removeOption(i: number) {
    const options = q.options.filter((_, idx) => idx !== i);
    let correctIndex = q.correctIndex;
    if (correctIndex === i) correctIndex = null;
    else if (correctIndex !== null && correctIndex > i) correctIndex -= 1;
    onChange({ ...q, options, correctIndex });
  }

  function addOption() {
    if (q.options.length >= MAX_OPTIONS) return;
    onChange({ ...q, options: [...q.options, ""] });
  }

  const typeButton = (type: QuestionType, label: string) => (
    <button
      type="button"
      onClick={() => onChange(changeQuestionType(q, type))}
      aria-pressed={q.type === type}
      className={cn(
        "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
        q.type === type ? "bg-surface text-fg shadow-card ring-1 ring-border" : "text-muted hover:text-fg",
      )}
    >
      {label}
    </button>
  );

  return (
    <Card id={`question-${index}`} className={cn("scroll-mt-24 p-4 sm:p-5", hasErrors && "border-red-300 ring-4 ring-red-500/5 dark:border-red-900")}>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold text-fg">Question {index + 1}</span>
          <div className="inline-flex gap-0.5 rounded-lg bg-surface-2 p-0.5" role="group" aria-label="Question type">
            {typeButton("multiple_choice", "Multiple choice")}
            {typeButton("true_false", "True / False")}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move question up">
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="Move question down">
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onRemove}
            disabled={total === 1}
            aria-label="Remove question"
            className="hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Textarea
        value={q.text}
        onChange={(e) => onChange({ ...q, text: e.target.value })}
        placeholder="Type your question…"
        aria-label={`Question ${index + 1} text`}
        rows={2}
        maxLength={1000}
        invalid={hasErrors && !q.text.trim()}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 text-xs text-muted">
          <Timer className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">Time limit</span>
          <select
            value={q.timeLimit ?? ""}
            onChange={(e) => onChange({ ...q, timeLimit: e.target.value ? Number(e.target.value) : null })}
            className={selectClass}
            aria-label={`Question ${index + 1} time limit`}
          >
            <option value="">Game default time</option>
            {timeOptions.map((t) => (
              <option key={t} value={t}>
                {formatSeconds(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-muted">
          <Star className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">Points</span>
          <select
            value={q.points}
            onChange={(e) => onChange({ ...q, points: Number(e.target.value) as QuestionPoints })}
            className={selectClass}
            aria-label={`Question ${index + 1} points`}
          >
            <option value={1}>Standard points</option>
            <option value={2}>Double points</option>
            <option value={0}>No points</option>
          </select>
        </label>
        {!showImage && (
          <Button variant="ghost" size="sm" onClick={() => setShowImage(true)}>
            <ImageIcon className="h-3.5 w-3.5" aria-hidden /> Add image
          </Button>
        )}
      </div>

      {showImage && (
        <div className="mt-3 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <input
                value={q.imageUrl}
                onChange={(e) => {
                  setImageFailed(false);
                  onChange({ ...q, imageUrl: e.target.value });
                }}
                placeholder="Paste an image link (https://…)"
                aria-label={`Question ${index + 1} image link`}
                maxLength={2000}
                className={cn(
                  "h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm text-fg shadow-card placeholder:text-muted/70 hover:border-border-strong focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10",
                  image && !isImageUrl(image) && "border-red-400",
                )}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  onChange({ ...q, imageUrl: "" });
                  setShowImage(false);
                }}
                aria-label="Remove image"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted">
              {imageFailed ? "That link didn't load as an image. Check that it points straight to a picture." : "Shown on the big screen during live games."}
            </p>
          </div>
          {image && isImageUrl(image) && !imageFailed && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-16 w-24 shrink-0 rounded-lg border border-border object-cover"
            />
          )}
        </div>
      )}

      <fieldset className="mt-4">
        <legend className="mb-2 text-[13px] font-medium text-fg">
          Answers <span className="font-normal text-muted">· click a letter to mark the correct answer</span>
        </legend>
        <div className="space-y-2">
          {q.options.map((option, i) => {
            const correct = q.correctIndex === i;
            return (
              <div key={i} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ ...q, correctIndex: i })}
                  aria-pressed={correct}
                  aria-label={`Mark option ${LETTERS[i]} as correct`}
                  title={correct ? "Correct answer" : "Mark as correct"}
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold transition-colors",
                    correct
                      ? "border-emerald-500 bg-emerald-500 text-white shadow-card"
                      : "border-border bg-surface text-muted hover:border-emerald-400 hover:text-emerald-600",
                  )}
                >
                  {correct ? <Check className="h-4 w-4" strokeWidth={3} /> : LETTERS[i]}
                </button>
                {q.type === "true_false" ? (
                  <div
                    className={cn(
                      "flex h-10 flex-1 items-center rounded-lg border px-3 text-sm",
                      correct ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300" : "border-border bg-surface-2/50",
                    )}
                  >
                    {option}
                  </div>
                ) : (
                  <>
                    <input
                      value={option}
                      onChange={(e) => setOption(i, e.target.value)}
                      placeholder={`Option ${LETTERS[i]}`}
                      aria-label={`Option ${LETTERS[i]}`}
                      maxLength={500}
                      className={cn(
                        "h-10 min-w-0 flex-1 rounded-lg border bg-surface px-3 text-sm text-fg shadow-card placeholder:text-muted/70 focus:outline-none focus:ring-4",
                        correct
                          ? "border-emerald-300 bg-emerald-50/50 focus:border-emerald-500 focus:ring-emerald-500/10 dark:border-emerald-800 dark:bg-emerald-950/20"
                          : "border-border hover:border-border-strong focus:border-indigo-500 focus:ring-indigo-500/10",
                        hasErrors && !option.trim() && "border-red-400",
                      )}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeOption(i)}
                      disabled={q.options.length <= MIN_OPTIONS}
                      aria-label={`Remove option ${LETTERS[i]}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {q.type === "multiple_choice" && q.options.length < MAX_OPTIONS && (
          <Button variant="ghost" size="sm" onClick={addOption} className="mt-2">
            <Plus className="h-4 w-4" aria-hidden /> Add option
          </Button>
        )}
      </fieldset>

      {hasErrors && (
        <ul className="mt-3 list-inside list-disc space-y-0.5 text-sm text-red-600 dark:text-red-400">
          {errors!.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
