import { Router } from "express";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { getStats, getUsers, setBlocked, getAllItems } from "../controllers/adminController.js";

const router = Router();

router.use(protect, adminOnly);

router.get("/stats", getStats);
router.get("/users", getUsers);
router.put("/users/:id/block", setBlocked);
router.get("/items", getAllItems);

export default router;