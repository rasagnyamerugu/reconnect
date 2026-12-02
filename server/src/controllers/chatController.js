import mongoose from "mongoose";
import Claim from "../models/Claim.js";
import Item from "../models/Item.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import { emitToUser } from "../socket.js";
import { notify } from "../utils/notify.js";

const MAX_LENGTH = 1000;

const fail = (res, code, message) => res.status(code).json({ message });

const loadChat = async (claimId, userId) => {
  if (!mongoose.isValidObjectId(claimId)) return { error: [400, "Invalid chat id"] };

  const claim = await Claim.findById(claimId);
  if (!claim || claim.status !== "approved") return { error: [404, "Chat not available"] };

  const item = await Item.findById(claim.item);
  if (!item) return { error: [404, "Item not found"] };

  const finderId = String(item.reportedBy);
  const claimantId = String(claim.claimant);
  const me = String(userId);

  if (me !== finderId && me !== claimantId) {
    return { error: [403, "You are not part of this chat"] };
  }

  return { claim, item, recipientId: me === finderId ? claimantId : finderId };
};

export const getChatForItem = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.itemId)) return fail(res, 400, "Invalid item id");

    const item = await Item.findById(req.params.itemId).populate("reportedBy", "name");
    if (!item) return fail(res, 404, "Item not found");

    const claim = await Claim.findOne({ item: item._id, status: "approved" }).populate("claimant", "name");
    if (!claim) return fail(res, 404, "No chat yet");

    const me = String(req.user._id);
    const isFinder = me === String(item.reportedBy._id);
    const isClaimant = me === String(claim.claimant._id);
    if (!isFinder && !isClaimant) return fail(res, 403, "You are not part of this chat");

    res.json({
      claimId: claim._id,
      partner: isFinder ? claim.claimant.name : item.reportedBy.name,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { error } = await loadChat(req.params.claimId, req.user._id);
    if (error) return fail(res, error[0], error[1]);

    const messages = await Message.find({ claim: req.params.claimId }).sort({ createdAt: 1 }).limit(200);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { item, recipientId, error } = await loadChat(req.params.claimId, req.user._id);
    if (error) return fail(res, error[0], error[1]);

    if (item.status !== "claimed") {
      return fail(res, 400, "The chat is closed because the item was returned");
    }

    const text = (req.body.text || "").trim();
    if (!text) return fail(res, 400, "Message cannot be empty");
    if (text.length > MAX_LENGTH) return fail(res, 400, `Message is too long (max ${MAX_LENGTH} characters)`);

    const message = await Message.create({
      claim: req.params.claimId,
      sender: req.user._id,
      text,
    });

    emitToUser(recipientId, "message", message);
    emitToUser(req.user._id, "message", message);

    const waiting = await Notification.findOne({
      user: recipientId,
      item: item._id,
      type: "message",
      read: false,
    });
    if (!waiting) {
      await notify(recipientId, item._id, "message", `New message from ${req.user.name} about "${item.title}"`);
    }

    res.status(201).json(message);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};