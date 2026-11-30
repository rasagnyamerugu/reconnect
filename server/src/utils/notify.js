import Notification from "../models/Notification.js";
import { emitToUser } from "../socket.js";

export const notify = async (userId, itemId, type, message) => {
  const n = await Notification.create({ user: userId, item: itemId, type, message });
  emitToUser(userId, "notification", n);
  return n;
};