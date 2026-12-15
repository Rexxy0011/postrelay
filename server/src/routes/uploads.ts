import { Router } from "express";
import multer from "multer";
import { requireAuth } from "../middleware/auth.js";
import { storeMediaBuffer } from "../services/storage.js";

const router = Router();
router.use(requireAuth);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype.startsWith("image/")) {
            cb(null, true);
        } else {
            cb(new Error("Only image files are supported"));
        }
    },
});

router.post("/", upload.single("file"), async (req, res, next) => {
    try {
        if (!req.file) {
            res.status(400).json({ error: "No image file provided" });
            return;
        }

        const stored = await storeMediaBuffer({
            buffer: req.file.buffer,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
        });

        res.status(201).json({
            mediaUrl: stored.mediaUrl,
            mediaType: "image",
            filename: stored.filename,
            storageMode: stored.storageMode,
        });
    } catch (err) {
        next(err);
    }
});

export default router;
