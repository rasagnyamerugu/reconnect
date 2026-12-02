import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getChatForItem, getMessages, sendMessage } from "../controllers/chatController.js";

const router = Router();

router.use(protect);

router.get("/item/:itemId", getChatForItem);
router.get("/:claimId/messages", getMessages);
router.post("/:claimId/messages", sendMessage);

export default router;