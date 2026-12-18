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
    const { data, meta } = await catalogRequest("", filters);
    return { books: data, meta };
  },

  async getCatalogFilters() {
    return (await catalogRequest("/filters")).data;
  },

  async getCatalogBook(id) {
    try {
      return (await catalogRequest(`/${encodeURIComponent(id)}`)).data;
    } catch (error) {
      if (error.status === 404 || error.status === 400) return null;
      throw error;
    }
  },

  async getListings() {
    return studentListingsRequest();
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
    throw new Error("Sign in to open your book listing.");
  },

  async createListing(data) {
    return studentListingsRequest("", { method: "POST", body: data });
  },

  async updateListing(id, data, actor) {
    if (actor?.role === "student") {
      return studentListingsRequest(`/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: data,
      });
    }
    throw new Error("Only student accounts can update their own listings.");
  },

  async deleteListing(id, actor) {
    if (actor?.role === "student") {
      return studentListingsRequest(`/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    }
    throw new Error("Only student accounts can delete their own listings.");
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

    throw new Error("Sign in with a student account to send an inquiry.");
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

    throw new Error("Sign in to view your inbox.");
  },
  async deleteInquiry(id, actor) {
    if (actor?.role === "admin") {
      await adminRequest(`/inquiries/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      return true;
    }
    throw Error("Only administrators can remove inquiries.");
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
