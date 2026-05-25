import React, { useState } from "react";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "../ui/sidebar";
import { RiAddLine, RiFileTextLine, RiDeleteBinLine, RiLoader5Fill, RiUploadCloud2Line } from "@remixicon/react";
import { useCreateNote, useNotes, useDeleteNote } from "@/features/use-note";
import LoaderOverlay from "../loader-overlay";
import useNoteId from "@/hooks/use-note-id";
import { ConfirmModal } from "../ui/confirm-modal";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const NavNotes = () => {
  const queryClient = useQueryClient();
  const { noteId, setNoteId } = useNoteId();
  const { data, isPending } = useNotes();
  const { mutate, isPending: isLoading } = useCreateNote();
  const { mutate: deleteNote } = useDeleteNote();

  // Appwrite upload states
  const [isBulkUploading, setIsBulkUploading] = useState(false);

  // State for confirm delete modal
  const [noteToDeleteId, setNoteToDeleteId] = useState<string | null>(null);

  const notes = data?.data ?? [];

  const onCreate = () => {
    mutate({
      title: "Untitled",
      content: "",
    });
  };

  const onClick = (id: string) => {
    setNoteId(id);
  };

  const handleDeleteClick = (id: string) => {
    setNoteToDeleteId(id);
  };

  const handleConfirmDelete = () => {
    if (noteToDeleteId) {
      deleteNote(noteToDeleteId);
      setNoteToDeleteId(null);
    }
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsBulkUploading(true);
    const toastId = toast.loading(`Uploading ${files.length} files securely to Appwrite...`);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/upload-appwrite", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || "Failed to upload file to Appwrite");
        }

        const data = await res.json();
        const fileUrl = data.url;

        // Save note with the appwrite link
        const markdownLink = `[${file.name}](${fileUrl})`;
        await fetch("/api/note/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: file.name,
            content: markdownLink,
          }),
        });
      }
      toast.success(`Successfully uploaded all ${files.length} files as notes!`, { id: toastId });
      queryClient.invalidateQueries({ queryKey: ["notes"] });
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to upload files to Appwrite", { id: toastId });
    } finally {
      setIsBulkUploading(false);
      e.target.value = "";
    }
  };

  return (
    <>
      <LoaderOverlay text="Creating note..." show={isLoading} />
      <ConfirmModal
        isOpen={noteToDeleteId !== null}
        onClose={() => setNoteToDeleteId(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Note"
        description="Are you sure you want to delete this note? This action is permanent and cannot be undone."
        confirmText="Delete"
        isDestructive
      />
      <SidebarGroup>
        <SidebarGroupLabel className="flex items-center justify-between gap-2">
          <div className="flex flex-col leading-tight">
            <h5 className="font-semibold text-xs text-muted-foreground">Notes</h5>
          </div>
          <div className="flex items-center gap-1">
            <input
              type="file"
              id="sidebar-bulk-upload"
              multiple
              className="hidden"
              onChange={handleBulkUpload}
              disabled={isBulkUploading || isLoading}
            />
            <button
              className="flex items-center justify-center size-7 rounded-md border border-border/60 bg-background hover:bg-accent text-muted-foreground transition-colors cursor-pointer"
              onClick={() => document.getElementById("sidebar-bulk-upload")?.click()}
              disabled={isBulkUploading || isLoading}
              title="Upload files as notes"
            >
              {isBulkUploading ? (
                <RiLoader5Fill className="size-3.5 animate-spin" />
              ) : (
                <RiUploadCloud2Line className="size-3.5" />
              )}
            </button>
            <button
              className="flex items-center justify-center size-7 rounded-md border border-border/60 bg-background hover:bg-accent text-muted-foreground transition-colors cursor-pointer"
              onClick={onCreate}
              title="Add Note"
            >
              <RiAddLine className="size-3.5" />
            </button>
          </div>
        </SidebarGroupLabel>
        <SidebarGroupContent className="w-full h-auto min-h-32 max-h-90 overflow-y-auto pr-1">
          <SidebarMenu>
            {isPending ? (
              <div className="space-y-3 px-1 py-1">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3 animate-pulse">
                    <div className="w-8 h-8 bg-neutral-200/60 dark:bg-neutral-800/60 rounded-lg shrink-0" />
                    <div className="flex-1 h-3.5 bg-neutral-200/60 dark:bg-neutral-800/60 rounded w-2/3" />
                  </div>
                ))}
              </div>
            ) : notes?.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 px-3 py-5 text-center">
                <div className="text-sm font-medium text-foreground">No notes yet</div>
                <div className="text-xs text-muted-foreground mt-1">Create one or upload files to turn them into notes.</div>
              </div>
            ) : (
              notes?.map((note) => {
                const isActive = note.id === noteId;
                return (
                  <SidebarMenuItem key={note.id} className="group/note relative flex items-center pr-2 mb-1">
                    <SidebarMenuButton
                      className="flex items-center w-full pr-9 rounded-lg"
                      isActive={isActive}
                      onClick={() => onClick(note.id)}
                    >
                      <span className="w-8 h-8 bg-secondary rounded-lg flex items-center justify-center shrink-0 shadow-sm">
                        <RiFileTextLine className="w-4 h-4 text-primary" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col items-start text-left">
                        <h5 className="truncate text-sm font-medium">{note.title}</h5>
                        <span className="text-[10px] text-muted-foreground/70">Open note</span>
                      </div>
                    </SidebarMenuButton>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteClick(note.id);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-0 group-hover/note:opacity-100 p-1 hover:text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-muted-foreground/60 transition-opacity cursor-pointer border-0 bg-transparent z-10"
                      title="Delete Note"
                    >
                      <RiDeleteBinLine className="w-4 h-4" />
                    </button>
                  </SidebarMenuItem>
                );
              })
            )}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </>
  );
};

export default NavNotes;
