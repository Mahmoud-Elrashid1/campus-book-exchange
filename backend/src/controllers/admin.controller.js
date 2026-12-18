import {
  changeAdminAccountRole,
  changeAdminAccountStatus,
  changeAdminListingStatus,
  getDashboardSummary,
  listAdminAccounts,
  listAdminInquiries,
  listAdminListings,
  removeAdminAccount,
  removeAdminInquiry,
  removeAdminListing,
  reviewAdminListing,
  createAdminListing,
  updateAdminListing,
  AdminServiceError,
} from "../services/admin.service.js";
import { validateListingInput } from "../validators/listings.validation.js";
import {
  validateAccountRole,
  validateAccountStatus,
  validateAdminId,
  validateListingReview,
  validateListingStatus,
} from "../validators/admin.validation.js";

function sendInvalid(res, validation) {
  return res.status(400).json({ error: validation.error });
}

function handle(error, res, next) {
  if (!(error instanceof AdminServiceError)) return next(error);
  return res.status(error.statusCode).json({
    error: { code: error.code, message: error.message },
  });
}

function withId(req, res) {
  const result = validateAdminId(req.params.id);
  if (!result.valid) sendInvalid(res, result);
  return result;
}

export async function summary(_req, res, next) {
  try {
    return res.status(200).json({ data: await getDashboardSummary() });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function listings(_req, res, next) {
  try {
    return res.status(200).json({ data: await listAdminListings() });
  } catch (error) {
    return handle(error, res, next);
  }
}

function invalidListing(res, validation) {
  return res.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the book details and try again.",
      fields: validation.errors,
    },
  });
}

export async function createListing(req, res, next) {
  const validation = validateListingInput(req.body);
  if (!validation.valid) return invalidListing(res, validation);
  try {
    return res.status(201).json({
      data: await createAdminListing(validation.data, req.user.id),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function updateListing(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  const validation = validateListingInput(req.body, { partial: true });
  if (!validation.valid) return invalidListing(res, validation);
  if (
    !Object.keys(validation.data).length ||
    Object.hasOwn(validation.data, "status")
  ) {
    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Update book details here; change its status from the Books page.",
      },
    });
  }
  try {
    return res.status(200).json({
      data: await updateAdminListing(id.id, validation.data),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function reviewListing(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  const validation = validateListingReview(req.body);
  if (!validation.valid) return sendInvalid(res, validation);
  try {
    const data = await reviewAdminListing(
      id.id,
      req.user.id,
      validation.decision,
      validation.reason,
    );
    return res.status(200).json({ data });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function updateListingStatus(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  const validation = validateListingStatus(req.body);
  if (!validation.valid) return sendInvalid(res, validation);
  try {
    return res.status(200).json({
      data: await changeAdminListingStatus(id.id, validation.status),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function deleteListing(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  try {
    return res.status(200).json({ data: await removeAdminListing(id.id) });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function accounts(_req, res, next) {
  try {
    return res.status(200).json({ data: await listAdminAccounts() });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function updateAccountStatus(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  const validation = validateAccountStatus(req.body);
  if (!validation.valid) return sendInvalid(res, validation);
  try {
    return res.status(200).json({
      data: await changeAdminAccountStatus(
        id.id,
        req.user.id,
        validation.status,
      ),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function updateAccountRole(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  const validation = validateAccountRole(req.body);
  if (!validation.valid) return sendInvalid(res, validation);
  try {
    return res.status(200).json({
      data: await changeAdminAccountRole(id.id, req.user.id, validation.role),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function deleteAccount(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  try {
    return res.status(200).json({
      data: await removeAdminAccount(id.id, req.user.id),
    });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function inquiries(_req, res, next) {
  try {
    return res.status(200).json({ data: await listAdminInquiries() });
  } catch (error) {
    return handle(error, res, next);
  }
}

export async function deleteInquiry(req, res, next) {
  const id = withId(req, res);
  if (!id.valid) return;
  try {
    return res.status(200).json({ data: await removeAdminInquiry(id.id) });
  } catch (error) {
    return handle(error, res, next);
  }
}
