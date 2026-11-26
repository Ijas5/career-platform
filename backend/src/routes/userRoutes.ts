import { Router } from "express";
import { getMyProfile } from "../controllers/userController";
import { protect } from "../middleware/authMiddleware";
import { updateMyProfile } from "../controllers/userController";


const router = Router();

router.get("/me", protect, getMyProfile);

router.patch("/me", protect, updateMyProfile);

export default router;
