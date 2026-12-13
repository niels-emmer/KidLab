import type { Certificate } from "@/lib/api";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Deterministic UTC date, so a server-rendered and a local view agree. */
export function certificateDate(iso: string): string {
  const date = new Date(iso);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/**
 * The printable keepsake. Deliberately theme-independent: always black on white
 * so dark mode, print CSS and every printer agree. `certificate-sheet` is the
 * hook the print stylesheet sizes to fit one A4 or Letter page.
 */
export function CertificateSheet({ certificate }: { certificate: Certificate }) {
  const payload = certificate.payload;
  return (
    <article
      className="certificate-sheet relative mx-auto flex w-full max-w-[186mm] flex-col overflow-hidden border-[6px] border-[#1b1206] bg-white px-7 py-6 text-[#1b1206] shadow-e3 sm:px-11 sm:py-9"
      aria-label={
        payload.kind === "final"
          ? `Final certificate for ${certificate.childName}`
          : `Certificate for ${certificate.childName}, ${payload.chapterTitle}`
      }
    >
      <div className="pointer-events-none absolute inset-3 border border-[#1b1206]/35" aria-hidden />

      <header className="relative flex items-start justify-between gap-4 border-b-2 border-[#1b1206] pb-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.32em] text-[#1b1206]/70">
            KidLab
          </p>
          <p className="mt-1 text-2xl font-black leading-none tracking-tight sm:text-3xl">
            Family Certificate
          </p>
        </div>
        <div className="rotate-[-6deg] border-2 border-[#1b1206] px-2 py-1 text-center">
          <p className="text-[9px] font-black uppercase tracking-[0.18em]">Road to</p>
          <p className="text-sm font-black uppercase leading-none tracking-[0.12em]">Coding</p>
        </div>
      </header>

      <div className="relative mt-5">
        <p className="text-[12px] font-bold uppercase tracking-[0.26em] text-[#1b1206]/65">
          This certificate is awarded to
        </p>
        <p className="mt-2 break-words text-[34px] font-black leading-[1.05] tracking-tight sm:text-[42px]">
          {certificate.childName}
        </p>
      </div>

      {/* On paper the sheet has a fixed page height, so the awarded body sits in
          the middle and the serial/date footer stays at the bottom. */}
      <div className="relative flex flex-1 flex-col justify-center py-4">
        {payload.kind === "chapter" ? (
          <ChapterBody payload={payload} statusName={certificate.statusName} />
        ) : (
          <FinalBody payload={payload} statusName={certificate.statusName} />
        )}
      </div>

      <footer className="relative mt-auto pt-4">
        <div className="mb-3 border-t border-[#1b1206]/40" />
        <p className="max-w-[92%] text-[10px] font-semibold leading-snug text-[#1b1206]/75">
          A KidLab family certificate — a keepsake of work done at home, not an official
          qualification.
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-2 text-[11px] font-bold">
          <span className="tracking-[0.16em]">No. {certificate.serial}</span>
          <span>{certificateDate(certificate.issuedAt)}</span>
        </div>
      </footer>
    </article>
  );
}

function ChapterBody({
  payload,
  statusName,
}: {
  payload: Extract<Certificate["payload"], { kind: "chapter" }>;
  statusName: string;
}) {
  return (
    <div className="relative mt-5">
      <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#1b1206]/65">
        for completing Chapter {payload.chapterOrder}
      </p>
      <p className="mt-1 text-[27px] font-black leading-tight tracking-tight sm:text-[32px]">
        {payload.chapterTitle}
      </p>
      <p className="mt-1 text-[13px] font-semibold italic text-[#1b1206]/75">{payload.themeLine}</p>

      <div className="mt-4 inline-flex items-center gap-2 border-2 border-[#1b1206] px-3 py-1">
        <span className="text-[10px] font-black uppercase tracking-[0.18em]">Status earned</span>
        <span className="text-[15px] font-black">{statusName}</span>
      </div>

      <div className="mt-4">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#1b1206]/60">
          {payload.lessonCount} {payload.lessonCount === 1 ? "lesson" : "lessons"} mastered
        </p>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {payload.lessons.map((lesson) => (
            <li key={lesson.slug} className="flex items-start gap-2 text-[12px] font-semibold">
              <span aria-hidden className="mt-[5px] size-2 shrink-0 bg-[#1b1206]" />
              <span>{lesson.title}</span>
            </li>
          ))}
        </ul>
      </div>

      {payload.nextChapterTitle ? (
        <p className="mt-4 text-[12px] font-bold">
          Next chapter: <span className="font-black">{payload.nextChapterTitle}</span>
        </p>
      ) : null}
    </div>
  );
}

function FinalBody({
  payload,
  statusName,
}: {
  payload: Extract<Certificate["payload"], { kind: "final" }>;
  statusName: string;
}) {
  return (
    <div className="relative mt-5">
      <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#1b1206]/65">
        for completing the whole
      </p>
      <p className="mt-1 text-[30px] font-black leading-tight tracking-tight sm:text-[36px]">
        {payload.roadTitle}
      </p>
      <p className="mt-1 text-[13px] font-semibold">
        Six chapters, {payload.lessonCount} lessons and {payload.exerciseCount} exercises — every
        step of the road, finished.
      </p>

      <div className="mt-4 inline-flex items-center gap-2 border-2 border-[#1b1206] px-3 py-1">
        <span className="text-[10px] font-black uppercase tracking-[0.18em]">Final status</span>
        <span className="text-[15px] font-black">{statusName}</span>
      </div>

      <ul className="mt-4 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {payload.chapters.map((chapter) => (
          <li key={chapter.slug} className="flex items-start gap-2 text-[12px] font-semibold">
            <span aria-hidden className="mt-[2px] w-4 shrink-0 text-[11px] font-black">
              {chapter.order}.
            </span>
            <span>
              {chapter.title}
              <span className="block text-[10px] font-medium italic text-[#1b1206]/60">
                {chapter.lessons.length} lessons
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
