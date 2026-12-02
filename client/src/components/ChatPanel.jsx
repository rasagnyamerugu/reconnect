import { useEffect, useRef, useState } from "react";
import { Send, MessageCircle, Lock } from "lucide-react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";

const clock = (d) =>
  new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

export default function ChatPanel({ item }) {
  const { user } = useAuth();
  const { socket } = useNotifications();
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const closed = item.status === "returned";

  useEffect(() => {
    let alive = true;
    api
      .get(`/chat/item/${item._id}`)
      .then(async (res) => {
        const list = await api.get(`/chat/${res.data.claimId}/messages`);
        if (alive) {
          setChat(res.data);
          setMessages(list.data);
        }
      })
      .catch(() => alive && setChat(null));
    return () => {
      alive = false;
    };
  }, [item._id]);

  useEffect(() => {
    if (!socket || !chat) return;
    const onMessage = (m) => {
      if (String(m.claim) !== String(chat.claimId)) return;
      setMessages((prev) => (prev.some((x) => x._id === m._id) ? prev : [...prev, m]));
    };
    socket.on("message", onMessage);
    return () => socket.off("message", onMessage);
  }, [socket, chat]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length]);

  if (!chat) return null;

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setError("");
    setSending(true);
    try {
      const { data } = await api.post(`/chat/${chat.claimId}/messages`, { text: body });
      setMessages((prev) => (prev.some((x) => x._id === data._id) ? prev : [...prev, data]));
      setText("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not send the message");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mt-12">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-slate-900">
        <MessageCircle className="h-6 w-6 text-indigo-600" /> Private chat with {chat.partner}
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Your phone number and email stay hidden. Agree on a safe public place and time to meet.
      </p>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div ref={listRef} className="h-80 space-y-3 overflow-y-auto bg-slate-50 p-4">
          {messages.length === 0 ? (
            <p className="mt-24 text-center text-sm text-slate-400">No messages yet. Say hello.</p>
          ) : (
            messages.map((m) => {
              const mine = String(m.sender) === String(user.id);
              return (
                <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2 ${
                      mine ? "rounded-br-sm bg-indigo-600 text-white" : "rounded-bl-sm bg-white text-slate-800 shadow-sm"
                    }`}
                  >
                    <p className="wrap-break-word whitespace-pre-wrap">{m.text}</p>
                    <p className={`mt-1 text-right text-xs ${mine ? "text-indigo-200" : "text-slate-400"}`}>
                      {clock(m.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {closed ? (
          <p className="flex items-center justify-center gap-2 border-t border-slate-100 p-4 text-sm text-slate-500">
            <Lock className="h-4 w-4" /> This chat is closed because the item was returned.
          </p>
        ) : (
          <form onSubmit={send} className="border-t border-slate-100 p-3">
            {error && <p className="mb-2 rounded-xl bg-red-50 p-2 text-sm text-red-700">{error}</p>}
            <div className="flex gap-3">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type a message"
                maxLength={1000}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
              <button
                disabled={sending || !text.trim()}
                aria-label="Send message"
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Send
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}