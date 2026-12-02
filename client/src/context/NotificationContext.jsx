import { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import api from "../api";
import { useAuth } from "./AuthContext";

const NotificationContext = createContext();

export const useNotifications = () => useContext(NotificationContext);

const SOCKET_URL = import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "");

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);
  const [socket, setSocket] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnread(0);
      return;
    }

    api
      .get("/notifications")
      .then((res) => {
        setNotifications(res.data.notifications);
        setUnread(res.data.unread);
      })
      .catch(() => {});

    const s = io(SOCKET_URL, {
      auth: { token: localStorage.getItem("token") },
    });
    setSocket(s);

    s.on("notification", (n) => {
      setNotifications((prev) => [n, ...prev]);
      setUnread((count) => count + 1);
      setToast(n);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), 6000);
    });

    return () => {
      clearTimeout(timer.current);
      s.disconnect();
      setSocket(null);
    };
  }, [user?.id]);

  const markRead = async (id) => {
    const target = notifications.find((n) => n._id === id);
    if (!target || target.read) return;
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
      setUnread((count) => Math.max(0, count - 1));
    } catch {
      /* ignore */
    }
  };

  const markAllRead = async () => {
    try {
      await api.put("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnread(0);
    } catch {
      /* ignore */
    }
  };

  const dismissToast = () => setToast(null);

  return (
    <NotificationContext.Provider
      value={{ notifications, unread, toast, socket, markRead, markAllRead, dismissToast }}
    >
      {children}
    </NotificationContext.Provider>
  );
}