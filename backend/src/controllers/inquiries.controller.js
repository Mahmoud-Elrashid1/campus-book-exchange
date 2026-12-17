import * as service from "../services/inquiries.service.js";
import { validateInquiry } from "../validators/inquiries.validation.js";

function invalid(res, errors) {
  return res.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the submitted fields and try again.",
      fields: errors,
    },
  });
}

export async function list(req, res, next) {
  try {
    return res.json({ data: await service.getInbox(req.user.id) });
  } catch (error) {
    return next(error);
  }
}

export async function create(req, res, next) {
  const result = validateInquiry(req.body);
  if (!result.valid) return invalid(res, result.errors);

  try {
    return res
      .status(201)
      .json({ data: await service.sendInquiry(result.data, req.user.id) });
  } catch (error) {
    return next(error);
  }
}
