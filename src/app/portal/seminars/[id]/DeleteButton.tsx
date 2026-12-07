"use client";

// Submit button that asks for confirmation first. Optional formAction lets it live
// inside another form (e.g. the request editor).
export default function DeleteButton({
  message, action, label = "წაშლა", className = "",
}: {
  message: string;
  action?: (fd: FormData) => void | Promise<void>;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="submit"
      formAction={action}
      onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}
      className={`rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 hover:border-red-300 ${className}`}
    >
      {label}
    </button>
  );
}
