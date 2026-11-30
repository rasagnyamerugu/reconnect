import mongoose from "mongoose";
import Claim from "../models/Claim.js";
import Item from "../models/Item.js";
import User from "../models/User.js";
import { notify } from "../utils/notify.js";

const MAX_ATTEMPTS = 3;
const clean = (text = "") => text.trim().toLowerCase().replace(/\s+/g, " ");

const fail = (res, code, message) => res.status(code).json({ message });

export const createClaim = async (req, res) => {
  try {
    const { itemId, answer } = req.body;

    if (!mongoose.isValidObjectId(itemId)) return fail(res, 400, "Invalid item id");
    if (!answer?.trim()) return fail(res, 400, "Please answer the question");

    const item = await Item.findById(itemId).select("+verificationAnswer");
    if (!item) return fail(res, 404, "Item not found");
    if (item.type !== "found") return fail(res, 400, "Only found items can be claimed");
    if (String(item.reportedBy) === String(req.user._id)) {
      return fail(res, 400, "You cannot claim your own report");
    }
    if (!["open", "matched"].includes(item.status)) {
      return fail(res, 400, "This item is no longer available");
    }

    const previous = await Claim.find({ item: item._id, claimant: req.user._id });
    if (previous.some((c) => c.status === "pending")) {
      return fail(res, 400, "You already have a claim waiting for review");
    }
    if (previous.length >= MAX_ATTEMPTS) {
      return fail(res, 400, "You have used all attempts for this item");
    }

    const answerMatches = clean(answer) === clean(item.verificationAnswer);

    const claim = await Claim.create({
      item: item._id,
      claimant: req.user._id,
      answer: answer.trim(),
      answerMatches,
    });

    await notify(
      item.reportedBy,
      item._id,
      "claim",
      `${req.user.name} claimed your found item "${item.title}"${answerMatches ? " and the answer matches" : ""}`
    );

    res.status(201).json({ _id: claim._id, status: claim.status });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getMyClaims = async (req, res) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .select("-answerMatches")
      .sort({ createdAt: -1 });
    res.json(claims);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getItemClaims = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.itemId)) return fail(res, 400, "Invalid item id");
    const item = await Item.findById(req.params.itemId);
    if (!item) return fail(res, 404, "Item not found");
    if (String(item.reportedBy) !== String(req.user._id)) {
      return fail(res, 403, "Only the finder can see claims");
    }

    const claims = await Claim.find({ item: item._id })
      .populate("claimant", "name trustScore")
      .sort({ createdAt: -1 });
    res.json(claims);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const loadForFinder = async (claimId, userId) => {
  if (!mongoose.isValidObjectId(claimId)) return { error: [400, "Invalid claim id"] };
  const claim = await Claim.findById(claimId);
  if (!claim) return { error: [404, "Claim not found"] };
  const item = await Item.findById(claim.item);
  if (!item) return { error: [404, "Item not found"] };
  if (String(item.reportedBy) !== String(userId)) {
    return { error: [403, "Only the finder can do this"] };
  }
  return { claim, item };
};

export const approveClaim = async (req, res) => {
  try {
    const { claim, item, error } = await loadForFinder(req.params.id, req.user._id);
    if (error) return fail(res, error[0], error[1]);

    if (claim.status !== "pending") return fail(res, 400, "This claim was already reviewed");
    if (!["open", "matched"].includes(item.status)) {
      return fail(res, 400, "This item is already handed over");
    }

    claim.status = "approved";
    await claim.save();
    item.status = "claimed";
    await item.save();

    const others = await Claim.find({
      item: item._id,
      status: "pending",
      _id: { $ne: claim._id },
    });
    await Claim.updateMany(
      { _id: { $in: others.map((o) => o._id) } },
      { status: "rejected" }
    );

    await notify(
      claim.claimant,
      item._id,
      "claim",
      `Your claim for "${item.title}" was approved. The finder will arrange the handover.`
    );
    for (const other of others) {
      await notify(other.claimant, item._id, "claim", `Your claim for "${item.title}" was not approved.`);
    }

    res.json(claim);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const rejectClaim = async (req, res) => {
  try {
    const { claim, item, error } = await loadForFinder(req.params.id, req.user._id);
    if (error) return fail(res, error[0], error[1]);

    if (claim.status !== "pending") return fail(res, 400, "This claim was already reviewed");

    claim.status = "rejected";
    await claim.save();

    await notify(claim.claimant, item._id, "claim", `Your claim for "${item.title}" was not approved.`);
    res.json(claim);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const markReturned = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.itemId)) return fail(res, 400, "Invalid item id");
    const item = await Item.findById(req.params.itemId);
    if (!item) return fail(res, 404, "Item not found");
    if (String(item.reportedBy) !== String(req.user._id)) {
      return fail(res, 403, "Only the finder can do this");
    }
    if (item.status !== "claimed") return fail(res, 400, "Approve a claim first");

    item.status = "returned";
    await item.save();

    await User.findByIdAndUpdate(req.user._id, { $inc: { trustScore: 10 } });

    const approved = await Claim.findOne({ item: item._id, status: "approved" });
    if (approved) {
      await notify(approved.claimant, item._id, "claim", `"${item.title}" was marked as returned. Glad you got it back!`);
    }

    res.json(item);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};