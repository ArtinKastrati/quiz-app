"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import { cn } from "@/lib/cn";
import { buildGradebook, gradebookBetween, type GradebookData } from "@/lib/gradebook";
import { DEFAULT_LIMITS, gradeFor, loadLimits, type GradeLimits } from "@/lib/grades";

const STATE_TEXT = { missed: "Mungoi", excused: "Mungoi me arsye", new: "Ende jo në klasë", open: "Ende i hapur", played: "" };

/** A printable page per student with their results, for the student or parents. */
export function StudentSheets({ data, studentId, from, to }: { data: GradebookData; studentId?: string; from: string; to: string }) {
  const [limits, setLimits] = useState<GradeLimits>(DEFAULT_LIMITS);
  // Saved on this device, so only known in the browser.
  useEffect(() => setLimits(loadLimits()), []);
  const [classAverage, setClassAverage] = useState(true);
  const [signature, setSignature] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const book = useMemo(() => buildGradebook(gradebookBetween(data, from, to)), [data, from, to]);
  const rows = studentId ? book.rows.filter((r) => r.id === studentId) : book.rows;

  return (
    <div className="min-h-screen bg-neutral-100 text-black print:bg-white">
      <div className="sticky top-0 z-10 border-b border-neutral-300 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[52rem] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-[14px]">
          <span className="font-display text-lg font-semibold">{rows.length === 1 ? "Fleta e nxënësit" : `Fletët e nxënësve (${rows.length})`}</span>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={classAverage} onChange={(e) => setClassAverage(e.target.checked)} className="h-4 w-4" /> Mesatarja e klasës
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={signature} onChange={(e) => setSignature(e.target.checked)} className="h-4 w-4" /> Nënshkrimi i prindit
          </label>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.close()} title="Mbyll këtë faqe">
              <X className="h-4 w-4" aria-hidden /> Mbyll
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden /> Printo ose ruaj PDF
            </Button>
          </div>
        </div>
      </div>

      {rows.map((r, n) => {
        const note = notes[r.id] ?? "";
        return (
          <article
            key={r.id}
            className={cn("mx-auto my-6 max-w-[52rem] bg-white px-6 py-8 shadow-sm sm:px-10 sm:py-10 print:my-0 print:max-w-none print:p-0 print:shadow-none", n > 0 && "print:break-before-page")}
          >
            <header className="flex items-end justify-between gap-6 border-b-2 border-black pb-4">
              <div>
                <p className="text-[14px] text-neutral-600">{data.name}</p>
                <h1 className="text-3xl font-bold text-black">{r.name}</h1>
              </div>
              <p className="text-right text-[14px] text-neutral-600">
                {book.games.length > 0 && (
                  <>
                    <LocalTime iso={book.games[0].created_at} withTime={false} />
                    {book.games[0].created_at.slice(0, 10) !== book.games[book.games.length - 1].created_at.slice(0, 10) && (
                      <>
                        {" – "}
                        <LocalTime iso={book.games[book.games.length - 1].created_at} withTime={false} />
                      </>
                    )}
                  </>
                )}
              </p>
            </header>

            <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3">
              {[
                ["Nota mesatare", r.average === null ? "—" : gradeFor(r.average, limits)],
                ["Përgjigje të sakta", r.average === null ? "—" : `${r.average}%`],
                ["Kuize dhe teste", r.cells.filter((c) => c.state === "played").length],
                ["Mungesa", r.excused ? `${r.missed} (${r.excused} me arsye)` : r.missed],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[13px] text-neutral-600">{label}</dt>
                  <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            <table className="mt-6 w-full text-[13px] sm:text-[14.5px] print:text-[14.5px]">
              <thead>
                <tr className="border-b border-black text-left text-[13px]">
                  <th className="py-2 pr-3 font-semibold">Kuizi ose testi</th>
                  <th className="px-1.5 py-2 sm:px-3 print:px-3 font-semibold">Data</th>
                  <th className="px-1.5 py-2 sm:px-3 print:px-3 text-center font-semibold">Nota</th>
                  <th className="px-1.5 py-2 sm:px-3 print:px-3 text-right font-semibold">Të sakta</th>
                  {classAverage && <th className="py-2 pl-3 text-right font-semibold">Klasa</th>}
                </tr>
              </thead>
              <tbody>
                {book.games.map((g, i) => {
                  const c = r.cells[i];
                  return (
                    <tr key={g.id} className="break-inside-avoid border-b border-neutral-300">
                      <td className="py-2 pr-3">{g.quiz_title}</td>
                      <td className="whitespace-nowrap px-1.5 py-2 sm:px-3 print:px-3">
                        <LocalTime iso={g.created_at} withTime={false} />
                      </td>
                      {c.pct === null ? (
                        <td colSpan={2} className="px-1.5 py-2 sm:px-3 print:px-3 text-center italic text-neutral-600">
                          {STATE_TEXT[c.state]}
                        </td>
                      ) : (
                        <>
                          <td className="px-1.5 py-2 sm:px-3 print:px-3 text-center font-bold">{gradeFor(c.pct, limits)}</td>
                          <td className="px-1.5 py-2 sm:px-3 print:px-3 text-right tabular-nums">{c.pct}%</td>
                        </>
                      )}
                      {classAverage && <td className="py-2 pl-3 text-right tabular-nums text-neutral-600">{book.gameAverages[i] === null ? "—" : `${book.gameAverages[i]}%`}</td>}
                    </tr>
                  );
                })}
                {book.games.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-neutral-600">
                      Asnjë kuiz në këtë periudhë.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <section className={cn("mt-6 break-inside-avoid", !note.trim() && "print:hidden")}>
              <label htmlFor={`note-${r.id}`} className="text-[14px] font-semibold">
                Shënimi i mësuesit <span className="font-normal text-neutral-600 print:hidden">(opsional, nuk ruhet)</span>
              </label>
              <textarea
                id={`note-${r.id}`}
                value={note}
                onChange={(e) => setNotes((all) => ({ ...all, [r.id]: e.target.value }))}
                rows={2}
                className="mt-1 block w-full rounded-lg border border-neutral-300 bg-white p-2 text-[14.5px] print:hidden"
              />
              <p className="mt-1 hidden whitespace-pre-wrap text-[14.5px] print:block">{note}</p>
            </section>

            {signature && (
              <div className="mt-10 grid break-inside-avoid grid-cols-2 gap-10 text-[14px]">
                <span className="border-t border-black pt-1">Mësuesi</span>
                <span className="border-t border-black pt-1">Prindi</span>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
