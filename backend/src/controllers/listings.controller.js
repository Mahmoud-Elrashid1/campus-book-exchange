import * as service from "../services/listings.service.js";
import {
  validateListingId,
  validateListingInput,
} from "../validators/listings.validation.js";

function invalid(res, errors) {
  return res.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the listing details and try again.",
      fields: errors,
    },
  });
}
function handle(error, res, next) {
  if (!(error instanceof service.ListingsServiceError)) return next(error);
  return res
    .status(error.statusCode)
    .json({ error: { code: error.code, message: error.message } });
}
function idFrom(req, res) {
  const result = validateListingId(req.params.id);
  if (!result.valid) invalid(res, result.errors);
  return result;
}

export async function list(req, res, next) {
  try {
    return res.json({ data: await service.getStudentListings(req.user.id) });
  } catch (error) {
    return handle(error, res, next);
  }
}
export async function details(req, res, next) {
  const id = idFrom(req, res);
  if (!id.valid) return;
  try {
    return res.json({
      data: await service.getStudentListing(id.id, req.user.id),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}
export async function create(req, res, next) {
  const validation = validateListingInput(req.body);
  if (!validation.valid) return invalid(res, validation.errors);
  try {
    return res.status(201).json({
      data: await service.createStudentListing(validation.data, req.user.id),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}
export async function update(req, res, next) {
  const id = idFrom(req, res);
  if (!id.valid) return;
  const validation = validateListingInput(req.body, { partial: true });
  if (!validation.valid) return invalid(res, validation.errors);
  try {
    return res.json({
      data: await service.updateStudentListing(
        id.id,
        req.user.id,
        validation.data,
      ),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}
export async function remove(req, res, next) {
  const id = idFrom(req, res);
  if (!id.valid) return;
  try {
    return res.json({
      data: await service.deleteStudentListing(id.id, req.user.id),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}
