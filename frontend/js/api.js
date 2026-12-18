import { initialAccounts, initialListings, initialInquiries } from "./data.js";
const wait = (value) =>
  new Promise((resolve) =>
    setTimeout(() => resolve(structuredClone(value)), 380),
  );

async function authRequest(path, { method = "GET", body } = {}) {
  const response = await fetch(`/api/auth${path}`, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      result.error?.message || "The authentication request failed.",
    );
    error.code = result.error?.code;
    error.fields = result.error?.fields || {};
    error.status = response.status;
    throw error;
  }

  return result.data;
}

async function catalogRequest(path = "", params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== "" && value != null) search.set(key, value);
  }
  const suffix = search.size ? `?${search}` : "";
  const response = await fetch(`/api/catalog${path}${suffix}`, {
    credentials: "same-origin",
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      result.error?.message || "The catalog request failed.",
    );
    error.code = result.error?.code;
    error.fields = result.error?.fields || {};
    error.status = response.status;
    throw error;
  }

  return result;
}

async function adminRequest(path, { method = "GET", body } = {}) {
  const response = await fetch(`/api/admin${path}`, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      result.error?.message || "The administrator request failed.",
    );
    error.code = result.error?.code;
    error.status = response.status;
    error.fields = result.error?.fields || {};
    throw error;
  }
  return result.data;
}

async function studentListingsRequest(
  path = "",
  { method = "GET", body } = {},
) {
  const response = await fetch(`/api/listings${path}`, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      result.error?.message || "The listing request failed.",
    );
    error.code = result.error?.code;
    error.fields = result.error?.fields || {};
    error.status = response.status;
    throw error;
  }
  return result.data;
}

async function uploadCloudinaryImage(file, purpose) {
  const signatureResponse = await fetch("/api/uploads/signature", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose }),
  });
  const signatureResult = await signatureResponse.json().catch(() => ({}));
  if (!signatureResponse.ok) {
    throw new Error(
      signatureResult.error?.message || "Could not prepare the image upload.",
    );
  }

  const signed = signatureResult.data;
  const form = new FormData();
  form.set("file", file);
  form.set("api_key", signed.apiKey);
  form.set("timestamp", String(signed.timestamp));
  form.set("asset_folder", signed.assetFolder);
  form.set("overwrite", String(signed.overwrite));
  form.set("public_id", signed.publicId);
  form.set("upload_preset", signed.uploadPreset);
  form.set("signature", signed.signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/image/upload`,
    { method: "POST", body: form },
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url || !result.public_id) {
    throw new Error(
      result.error?.message || "Cloudinary could not upload this image.",
    );
  }

  return { url: result.secure_url, publicId: result.public_id };
}

let listings = structuredClone(initialListings);
let accounts = structuredClone(initialAccounts);
let inquiries = structuredClone(initialInquiries);
let nextListing = 21,
  nextInquiry = 5,
  nextAccount = 10;

function getDemoCatalog(filters = {}) {
  const availability = filters.availability || "available";
  let rows = listings.filter((book) => {
    if (availability === "sold") return book.status === "Sold";
    if (availability === "all")
      return ["Available", "Sold"].includes(book.status);
    return book.status === "Available";
  });

  if (filters.query) {
    const query = String(filters.query).trim().toLowerCase();
    rows = rows.filter((book) =>
      [book.title, book.author, book.isbn].some((value) =>
        value?.toLowerCase().includes(query),
      ),
    );
  }
  if (filters.course) {
    const course = String(filters.course).trim().toLowerCase();
    rows = rows.filter((book) => book.course.toLowerCase().includes(course));
  }
  if (filters.condition)
    rows = rows.filter((book) => book.condition === filters.condition);
  if (filters.min !== "" && filters.min != null)
    rows = rows.filter((book) => book.price >= Number(filters.min));
  if (filters.max !== "" && filters.max != null)
    rows = rows.filter((book) => book.price <= Number(filters.max));

  const newest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
  const title = (a, b) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
  const sort = filters.sort || "newest";
  if (sort === "oldest") rows.sort((a, b) => -newest(a, b));
  else if (sort === "price-low")
    rows.sort((a, b) => a.price - b.price || newest(a, b));
  else if (sort === "price-high")
    rows.sort((a, b) => b.price - a.price || newest(a, b));
  else if (sort === "title-asc")
    rows.sort((a, b) => title(a, b) || newest(a, b));
  else if (sort === "title-desc")
    rows.sort((a, b) => title(b, a) || newest(a, b));
  else rows.sort(newest);

  const limit = Math.max(1, Math.min(48, Number(filters.limit) || 12));
  const page = Math.max(1, Number(filters.page) || 1);
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    books: structuredClone(rows.slice((page - 1) * limit, page * limit)).map(
      (book) => ({
        ...book,
        isAvailable: book.status === "Available",
        isDemo: true,
      }),
    ),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasMore: page < totalPages,
      sort,
      availability,
      source: "demo",
    },
  };
}

export const api = {
  async uploadBookImage(file) {
    const uploaded = await uploadCloudinaryImage(file, "book");
    return { cover: uploaded.url, coverPublicId: uploaded.publicId };
  },
  async uploadProfileImage(file) {
    const uploaded = await uploadCloudinaryImage(file, "avatar");
    return { avatar: uploaded.url, avatarPublicId: uploaded.publicId };
  },

  async getCatalog(filters = {}) {
    try {
      const { data, meta } = await catalogRequest("", filters);
      if (meta?.total > 0) return { books: data, meta };
    } catch {}
    return getDemoCatalog(filters);
  },

  async getCatalogFilters() {
    return (await catalogRequest("/filters")).data;
  },

  async getCatalogBook(id) {
    try {
      return (await catalogRequest(`/${encodeURIComponent(id)}`)).data;
    } catch (error) {
      const demoBook = listings.find((book) => String(book.id) === String(id));
      if (!demoBook) {
        if (error.status === 404 || error.status === 400) return null;
        throw error;
      }

      const owner = accounts.find(
        (account) => String(account.id) === String(demoBook.ownerId),
      );
      return {
        ...structuredClone(demoBook),
        isDemo: true,
        seller: owner
          ? {
              id: owner.id,
              name: owner.name,
              avatar: owner.avatar || "",
            }
          : null,
      };
    }
  },

  async getListings(filters = {}) {
    if (filters.ownerId) return studentListingsRequest();
    await wait(null);
    let rows = listings.filter(
      (x) => filters.includeHidden || x.status === "Available",
    );
    if (filters.ownerId)
      rows = rows.filter((x) => x.ownerId === filters.ownerId);
    if (filters.query) {
      const q = filters.query.toLowerCase();
      rows = rows.filter((x) =>
        [x.title, x.author, x.isbn].some((v) => v?.toLowerCase().includes(q)),
      );
    }
    if (filters.course)
      rows = rows.filter((x) =>
        x.course.toLowerCase().includes(filters.course.toLowerCase()),
      );
    if (filters.condition)
      rows = rows.filter((x) => x.condition === filters.condition);

    if (filters.min !== "" && filters.min != null)
      rows = rows.filter((x) => x.price >= Number(filters.min));

    if (filters.max !== "" && filters.max != null)
      rows = rows.filter((x) => x.price <= Number(filters.max));

    if (filters.sort === "price-low") rows.sort((a, b) => a.price - b.price);
    else if (filters.sort === "price-high")
      rows.sort((a, b) => b.price - a.price);
    else rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return structuredClone(rows);
  },

  async getListing(id, actor) {
    if (actor?.role === "student") {
      try {
        return await studentListingsRequest(`/${encodeURIComponent(id)}`);
      } catch (error) {
        if (error.status === 404 || error.status === 400) return null;
        throw error;
      }
    }
    if (actor?.role === "admin") {
      const rows = await this.getAdminListings();
      return rows.find((listing) => listing.id === id) || null;
    }
    await wait(null);
    return structuredClone(listings.find((x) => x.id === id) || null);
  },

  async createListing(data, ownerId) {
    if (
      typeof ownerId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        ownerId,
      )
    ) {
      return studentListingsRequest("", { method: "POST", body: data });
    }
    await wait(null);
    const row = {
      ...data,
      id: `b${nextListing++}`,
      ownerId,
      status: "Pending approval",
      createdAt: new Date().toISOString(),
      color: "#E4472B",
    };

    listings.unshift(row);
    return structuredClone(row);
  },

  async updateListing(id, data, actor) {
    if (actor?.role === "student") {
      return studentListingsRequest(`/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: data,
      });
    }
    await wait(null);
    const row = listings.find((x) => x.id === id);
    if (!row || (actor.role !== "admin" && row.ownerId !== actor.id))
      throw Error("You do not have permission to edit this listing.");
    if (actor.role !== "admin" && data.status) {
      if (!["Available", "Sold", "Hidden"].includes(data.status))
        throw Error("Choose a valid listing status.");
      if (
        ["Pending approval", "Declined"].includes(row.status) &&
        data.status !== row.status
      )
        throw Error(
          "This listing must be approved before it can become available.",
        );
    }
    const contentChanged = Object.keys(data).some((key) => key !== "status");
    Object.assign(row, data);
    if (actor.role !== "admin" && contentChanged)
      row.status = "Pending approval";
    return structuredClone(row);
  },

  async deleteListing(id, actor) {
    if (actor?.role === "student") {
      return studentListingsRequest(`/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    }
    await wait(null);
    const row = listings.find((x) => x.id === id);
    if (!row || (actor.role !== "admin" && row.ownerId !== actor.id))
      throw Error("You do not have permission to delete this listing.");
    listings = listings.filter((x) => x.id !== id);
    inquiries = inquiries.filter((q) => q.listingId !== id);
    return true;
  },

  async getAccounts() {
    return adminRequest("/accounts");
  },

  async getAdminListings() {
    return adminRequest("/listings");
  },

  async getAdminInquiries() {
    return adminRequest("/inquiries");
  },

  async register(data) {
    return authRequest("/register", { method: "POST", body: data });
  },

  async signIn(email, password) {
    return authRequest("/sign-in", {
      method: "POST",
      body: { email, password },
    });
  },

  async signOut() {
    return authRequest("/sign-out", { method: "POST" });
  },

  async getCurrentSession() {
    return authRequest("/me");
  },

  async updateProfile(id, data) {
    const response = await fetch("/api/users/me", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(
        result.error?.message || "Could not update profile.",
      );
      error.fields = result.error?.fields || {};
      throw error;
    }
    return result.data;
  },

  async sendInquiry(data, sender) {
    if (sender?.id) {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error?.message || "Could not send inquiry.");
      }
      return result.data;
    }

    await wait(null);
    const listing = listings.find((x) => x.id === data.listingId);

    if (!listing || listing.status !== "Available")
      throw Error("This book is no longer available.");

    if (listing.ownerId === sender.id)
      throw Error("You cannot message yourself about your own listing.");

    const q = {
      ...data,
      id: `q${nextInquiry++}`,
      senderId: sender.id,
      recipientId: listing.ownerId,
      createdAt: new Date().toISOString(),
    };

    inquiries.unshift(q);
    return structuredClone(q);
  },

  async getInquiries(user) {
    if (user?.id) {
      const response = await fetch("/api/inquiries", {
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error?.message || "Could not load inbox.");
      }
      return result.data;
    }

    await wait(null);
    return structuredClone(
      inquiries.filter(
        (q) =>
          user.role === "admin" ||
          q.recipientId === user.id ||
          q.senderId === user.id,
      ),
    );
  },
  async deleteInquiry(id, actor) {
    if (actor?.role === "admin") {
      await adminRequest(`/inquiries/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      return true;
    }
    await wait(null);
    if (actor?.role !== "admin")
      throw Error("You do not have permission to remove this inquiry.");
    if (!inquiries.some((q) => q.id === id)) throw Error("Inquiry not found.");
    inquiries = inquiries.filter((q) => q.id !== id);
    return true;
  },
  async adminAccount(id, action) {
    if (action === "delete") {
      await adminRequest(`/accounts/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      return true;
    }
    return adminRequest(`/accounts/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { status: action === "suspend" ? "suspended" : "active" },
    });
  },

  async adminAccountRole(id, role) {
    return adminRequest(`/accounts/${encodeURIComponent(id)}/role`, {
      method: "PATCH",
      body: { role },
    });
  },

  async adminListing(id, action, reason = "") {
    const encodedId = encodeURIComponent(id);
    if (action === "delete") {
      await adminRequest(`/listings/${encodedId}`, { method: "DELETE" });
      return true;
    }
    if (action === "approve" || action === "decline") {
      return adminRequest(`/listings/${encodedId}/review`, {
        method: "PATCH",
        body: { decision: action, reason },
      });
    }
    return adminRequest(`/listings/${encodedId}/status`, {
      method: "PATCH",
      body: { status: action },
    });
  },
  async createAdminListing(data) {
    return adminRequest("/listings", { method: "POST", body: data });
  },
  async updateAdminListing(id, data) {
    return adminRequest(`/listings/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: data,
    });
  },
  async getCounts() {
    return adminRequest("/summary");
  },
};
