import { Router } from "express";
import { predictRisk } from "../services/aiClient.js";
import { predictPayloadSchema } from "../utils/validation.js";

const router = Router();

router.post("/predict", async (request, response, next) => {
  try {
    const payload = predictPayloadSchema.parse(request.body);
    const prediction = await predictRisk(payload.features);
    response.json({
      success: true,
      prediction
    });
  } catch (error) {
    next(error);
  }
});

export default router;

