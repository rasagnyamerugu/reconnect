import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  createClaim, getMyClaims, getItemClaims, approveClaim, rejectClaim, markReturned,
} from "../controllers/claimController.js";

const router = Router();

router.use(protect);

router.post("/", createClaim);
router.get("/mine", getMyClaims);
router.get("/item/:itemId", getItemClaims);
router.put("/item/:itemId/return", markReturned);
router.put("/:id/approve", approveClaim);
router.put("/:id/reject", rejectClaim);

export default router;