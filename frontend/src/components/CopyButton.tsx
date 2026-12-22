import { useState } from "react";
import { Icon } from "./Icon";
import { useToast } from "./Toast";

interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
  compact?: boolean;
}

function fallbackCopy(text: string): boolean {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CopyButton({
  text,
  label = "复制",
  className = "",
  compact = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  async function handleCopy() {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) ok = fallbackCopy(text);
    if (ok) {
      setCopied(true);
      toast.push("已复制到剪贴板", "success");
      window.setTimeout(() => setCopied(false), 1600);
    } else {
      toast.push("复制失败，请手动选择文本复制", "error");
    }
  }

  return (
    <button
      type="button"
      className={`btn btn-ghost btn-sm copy-btn ${compact ? "btn-icon" : ""} ${className}`.trim()}
      onClick={handleCopy}
      title={label}
    >
      <Icon name={copied ? "check" : "copy"} size={15} />
      {!compact && <span>{copied ? "已复制" : label}</span>}
    </button>
  );
}
