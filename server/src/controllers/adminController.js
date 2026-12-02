import mongoose from "mongoose";
import User from "../models/User.js";
import Item from "../models/Item.js";
import Claim from "../models/Claim.js";

const TZ = "Asia/Kolkata";
const dayKey = (d) => d.toLocaleDateString("en-CA", { timeZone: TZ });

export const getStats = async (req, res) => {
  try {
    const [users, items, lost, found, returned, open, claims, pendingClaims, byCategory, recent] =
      await Promise.all([
        User.countDocuments(),
        Item.countDocuments(),
        Item.countDocuments({ type: "lost" }),
        Item.countDocuments({ type: "found" }),
        Item.countDocuments({ status: "returned" }),
        Item.countDocuments({ status: "open" }),
        Claim.countDocuments(),
        Claim.countDocuments({ status: "pending" }),
        Item.aggregate([
          { $group: { _id: "$category", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        Item.aggregate([
          { $match: { createdAt: { $gte: new Date(Date.now() - 8 * 86400000) } } },
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } },
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

    const counts = Object.fromEntries(recent.map((r) => [r._id, r.count]));
    const daily = [];
    for (let i = 6; i >= 0; i--) {
      const key = dayKey(new Date(Date.now() - i * 86400000));
      daily.push({ date: key, count: counts[key] || 0 });
    }

    res.json({
      users, items, lost, found, returned, open, claims, pendingClaims,
      byCategory: byCategory.map((c) => ({ category: c._id, count: c.count })),
      daily,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getUsers = async (req, res) => {
  try {
    const [users, counts] = await Promise.all([
      User.find().select("-password").sort({ createdAt: -1 }).lean(),
      Item.aggregate([{ $group: { _id: "$reportedBy", count: { $sum: 1 } } }]),
    ]);
    const byUser = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
    res.json(users.map((u) => ({ ...u, reports: byUser[String(u._id)] || 0 })));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const setBlocked = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "User not found" });
    if (target.role === "admin") {
      return res.status(400).json({ message: "Admins cannot be blocked" });
    }

    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { isBlocked: Boolean(req.body.blocked) },
      { new: true }
    ).select("-password");

    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getAllItems = async (req, res) => {
  try {
    const items = await Item.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("reportedBy", "name email");
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};