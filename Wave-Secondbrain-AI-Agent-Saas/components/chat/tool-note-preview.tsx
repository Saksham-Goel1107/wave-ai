import useNoteId from "@/hooks/use-note-id";
import { RiFileTextLine } from "@remixicon/react";
import { FC, memo } from "react";

interface NoteCardProps {
  noteId: string;
  title: string;
  content: string;
}

export const NoteCardPreview: FC<NoteCardProps> = memo(
  ({ title, content, noteId }) => {
    const { setNoteId } = useNoteId();
    return (
      <div
        role="button"
        className="group flex flex-col gap-2 rounded-xl border border-border/60 bg-background p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
        onClick={() => setNoteId(noteId)}
      >
        <div className="flex items-center justify-between gap-3">
          <h4 className="font-semibold text-base line-clamp-1">{title}</h4>
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground/60">Note</span>
        </div>
        <p className="text-sm text-muted-foreground line-clamp-3 leading-6">{content}</p>
      </div>
    );
  }
);

NoteCardPreview.displayName = "NoteCardPreview";

interface NoteItemProps {
  noteId: string;
  title: string;
}

export const NoteItemPreview: FC<NoteItemProps> = memo(({ noteId, title }) => {
  const { setNoteId } = useNoteId();

  return (
    <button
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-foreground/90 transition-colors hover:bg-accent"
      onClick={() => setNoteId(noteId)}
    >
      <RiFileTextLine className="h-4 w-4 shrink-0 text-primary" />
      <span className="truncate">{title}</span>
    </button>
  );
});

NoteItemPreview.displayName = "NoteItemPreview";
