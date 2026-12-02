import { useNavigate } from "react-router-dom";
import { Sparkles, MessageCircle, ShieldCheck, X } from "lucide-react";
import { useNotifications } from "../context/NotificationContext";

const looks = {
  match: { title: "Possible match found", Icon: Sparkles, cls: "bg-emerald-100 text-emerald-600" },
  claim: { title: "Claim update", Icon: ShieldCheck, cls: "bg-amber-100 text-amber-600" },
  message: { title: "New message", Icon: MessageCircle, cls: "bg-indigo-100 text-indigo-600" },
  system: { title: "Notice", Icon: Sparkles, cls: "bg-slate-100 text-slate-600" },
};

export default function Toast() {
  const { toast, dismissToast, markRead } = useNotifications();
  const navigate = useNavigate();

  if (!toast) return null;

  const { title, Icon, cls } = looks[toast.type] || looks.system;

  const view = () => {
    markRead(toast._id);
    dismissToast();
    if (toast.item) navigate(`/items/${toast.item}`);
  };

  return (
    <div className="fixed right-4 top-20 z-60 w-80 animate-slide-in rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cls}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-1 text-sm text-slate-600">{toast.message}</p>
          <button onClick={view} className="mt-2 text-sm font-semibold text-indigo-600 hover:underline">
            View item
          </button>
        </div>
        <button onClick={dismissToast} aria-label="Dismiss" className="text-slate-400 hover:text-slate-600">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}