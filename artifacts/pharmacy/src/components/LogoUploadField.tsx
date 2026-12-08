import { useRef, useState } from "react";
import { Upload, Trash2, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface LogoUploadFieldProps {
  value: string;
  onChange: (dataUrl: string) => void;
  label?: string;
  helperText?: string;
}

function resizeImageToDataUrl(file: File, maxSize = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => {
      const result = reader.result as string;
      if (file.type === "image/svg+xml") {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/png", 0.9));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function LogoUploadField({
  value,
  onChange,
  label = "Pharmacy Logo",
  helperText = "Upload a PNG, JPG, WEBP, or SVG photo (max 2MB) for receipts and headers.",
}: LogoUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({
        variant: "destructive",
        title: "Invalid file",
        description: "Please select an image file (PNG, JPG, WEBP, or SVG).",
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Please upload an image smaller than 2MB.",
      });
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onChange(dataUrl);
    } catch {
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: "Could not process the selected image.",
      });
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-foreground block">{label}</label>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {value ? (
        <div className="flex items-center justify-between gap-4 p-3.5 border border-border rounded-xl bg-muted/30">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={value}
              alt="Pharmacy Logo Preview"
              className="h-14 w-14 object-contain rounded-lg border border-border bg-white p-1 shrink-0 shadow-xs"
            />
            <div className="min-w-0">
              <span className="text-xs font-semibold text-foreground block">Logo Uploaded</span>
              <span className="text-[11px] text-muted-foreground block truncate">
                Displayed on sidebar, headers, and printed invoices.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              className="gap-1.5 text-xs"
            >
              <Upload className="h-3.5 w-3.5" /> Change Photo
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange("")}
              className="text-destructive hover:text-destructive hover:bg-destructive/10 px-2"
              title="Remove logo"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`w-full rounded-xl border-2 border-dashed p-5 text-center transition-colors flex flex-col items-center gap-2 cursor-pointer ${
            dragging
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/50 hover:bg-muted/30"
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div className="text-xs font-semibold text-foreground">
            Click to upload photo or drag and drop
          </div>
          <div className="text-[11px] text-muted-foreground">{helperText}</div>
        </button>
      )}
    </div>
  );
}
