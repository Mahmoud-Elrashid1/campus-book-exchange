import {
  CatalogServiceError,
  browseCatalog,
  getBookDetails,
  getFilterOptions,
} from "../services/catalog.service.js";
import {
  validateCatalogQuery,
  validateListingId,
} from "../validators/catalog.validation.js";

function sendValidationError(res, errors) {
  return res.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the search options and try again.",
      fields: errors,
    },
  });
}

function handleCatalogError(error, res, next) {
  if (!(error instanceof CatalogServiceError)) return next(error);

  return res.status(error.statusCode).json({
    error: { code: error.code, message: error.message },
  });
}

export async function browse(req, res, next) {
  const validation = validateCatalogQuery(req.query);
  if (!validation.valid) return sendValidationError(res, validation.errors);

  try {
    const { items, meta } = await browseCatalog(validation.data);
    return res.status(200).json({ data: items, meta });
  } catch (error) {
    return handleCatalogError(error, res, next);
  }
}

export async function filters(_req, res, next) {
  try {
    return res.status(200).json({ data: await getFilterOptions() });
  } catch (error) {
    return handleCatalogError(error, res, next);
  }
}

export async function details(req, res, next) {
  const validation = validateListingId(req.params.id);
  if (!validation.valid) return sendValidationError(res, validation.errors);

  try {
    const book = await getBookDetails(validation.data.id);
    return res.status(200).json({ data: book });
  } catch (error) {
    return handleCatalogError(error, res, next);
  }
}
