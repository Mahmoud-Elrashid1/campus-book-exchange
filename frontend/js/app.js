import { api } from "./api.js";
import { CURRENCY } from "./currency.js";

const app = document.querySelector("#app");
const modal = document.querySelector("#modal");
const TEMPLATE_VERSION = "project-audit-5";
const templateFiles = [
  "layout.html",
  "components.html",
  "catalog.html",
  "auth.html",
  "student.html",
  "admin.html",
];
const templates = new Map();
let sessionUser = null;
let sessionReady = false;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

async function loadTemplates() {
  await Promise.all(templateFiles.map(async (file) => {
    const response = await fetch(`/frontend/templates/${file}?v=${TEMPLATE_VERSION}`);
    if (!response.ok) throw new Error(`Could not load the ${file} view templates.`);
    const source = new DOMParser().parseFromString(await response.text(), "text/html");
    source.querySelectorAll("template[id]").forEach((element) => {
      templates.set(element.id, element.innerHTML.trim());
    });
  }));
}

function view(name, values = {}) {
  const source = templates.get(name);
  if (source === undefined) throw new Error(`View template “${name}” was not found.`);
  return source.replace(/\{\{\{\s*(\w+)\s*\}\}\}|\{\{\s*(\w+)\s*\}\}/g, (_match, rawKey, key) => {
    const value = values[rawKey || key] ?? "";
    return rawKey ? String(value) : escapeHtml(value);
  });
}

const money = (amount) => Number(amount) === 0
  ? "Free"
  : new Intl.NumberFormat(CURRENCY.locale, {
      style: "currency",
      currency: CURRENCY.code,
      maximumFractionDigits: CURRENCY.digits,
    }).format(amount);

const date = (value) => new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
}).format(new Date(value));

const current = () => sessionUser;

function setUser(user) {
  sessionUser = user
    ? {
        ...user,
        name: cleanProfileName(user.name),
        phone: cleanProfilePhone(user.phone),
      }
    : null;
}

function cleanProfileName(value = "") {
  return String(value).replace(/["'“”‘’=]/g, "").trim();
}

function cleanProfilePhone(value = "") {
  return String(value).replace(/[^+()\d\s.-]/g, "").trim();
}

function whatsappNumber(value = "") {
  const digits = cleanProfilePhone(value).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `20${digits.slice(1)}`;
  return digits;
}

function cleanListingText(value = "") {
  return String(value ?? "")
    .replace(/["'“”‘’=]/g, "")
    .trim();
}

const url = (path) => `#/${path}`;

function go(path) {
  location.hash = `/${path}`;
}

function icon(name) {
  return view(name === "search" ? "icon-search" : name === "bookmark" ? "icon-bookmark" : "icon-arrow");
}

function pageTitle(kicker, title, description = "", emphasized = false) {
  const descriptionMarkup = description
    ? view("page-description", { description: escapeHtml(description) })
    : "";
  const titleParts = typeof title === "string"
    ? { before: "", emphasis: title, after: "" }
    : title;
  return view(emphasized ? "page-title-em" : "page-title", {
    kicker,
    title: typeof title === "string" ? title : "",
    before: emphasized ? titleParts.before : "",
    emphasis: emphasized ? titleParts.emphasis : "",
    after: emphasized ? titleParts.after : "",
    descriptionMarkup,
  });
}

function header() {
  const user = current();
  const activeRoute = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("?")[0];
  const links = [{ href: url(""), label: "Browse" }];
  if (!user) links.push({ href: url("signin"), label: "Sign in" });
  if (user?.role === "student") {
    links.push(
      { href: url("my-listings"), label: "My shelf" },
      { href: url("inbox"), label: "Inbox" },
      { href: url("profile"), label: "Profile" },
    );
  }
  if (user?.role === "admin") {
    links.push(
      { href: url("admin"), label: "Desk" },
      { href: url("admin/listings"), label: "Books" },
      { href: url("listing/new"), label: "Add book" },
      { href: url("admin/accounts"), label: "Accounts" },
      { href: url("admin/inquiries"), label: "Messages" },
    );
  }
  const navLinks = links.map((link) => {
    const linkRoute = link.href.replace(/^#\/?/, "").split("?")[0];
    const active = linkRoute === activeRoute ||
      (linkRoute === "listing/new" && activeRoute.startsWith("listing/edit/"));
    return view("nav-link", {
      ...link,
      activeClass: active ? "active" : "",
      ariaCurrent: active ? 'aria-current="page"' : "",
    });
  }).join("") +
    (user ? view("nav-signout") : "");
  const accountActions = user
    ? view("user-actions", {
        profileHref: url(user.role === "admin" ? "admin" : "profile"),
        firstName: user.name.split(" ")[0],
      })
    : view("guest-actions", { arrowIcon: icon("arrow") });
  return view("header", {
    bookmarkIcon: icon("bookmark"),
    searchIcon: icon("search"),
    navLinks,
    accountActions,
  });
}

function shell(content, admin = false) {
  document.body.classList.toggle("admin-mode", admin);
  app.innerHTML = view("layout", {
    adminClass: admin ? "admin-shell" : "",
    header: header(),
    content,
    footer: view("footer", { bookmarkIcon: icon("bookmark") }),
  });
  document.querySelector("#signout")?.addEventListener("click", signOut);
  document.querySelector("#mobile-signout")?.addEventListener("click", signOut);
  document.querySelector("#quick-search")?.addEventListener("submit", (event) => {
    event.preventDefault();
    go(`?q=${encodeURIComponent(event.currentTarget.q.value)}`);
  });
  document.querySelector("#mobile-search")?.addEventListener("click", () => {
    const search = document.querySelector(".header-search");
    const open = search?.classList.toggle("search-open") || false;
    document.querySelector("#mobile-search")?.setAttribute("aria-expanded", String(open));
    document.querySelector("#q-head")?.focus();
  });
  document.querySelector("#mobile-menu")?.addEventListener("click", (event) => {
    const nav = document.querySelector("#main-nav");
    const open = nav?.classList.toggle("mobile-open") || false;
    event.currentTarget.setAttribute("aria-expanded", String(open));
    event.currentTarget.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });
}

function cover(book) {
  const title = book.title || "A good read";
  if (book.cover) return view("cover-image", { cover: book.cover, title });
  const initials = (book.title || "Book")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
  return view("cover-placeholder", {
    title,
    color: book.color || "#1F5A4A",
    initials,
    course: book.course || "NEW CHAPTER",
  });
}

function statusStamp(status) {
  return view("status-stamp", {
    status,
    statusClass: status.toLowerCase().replace(/\s+/g, "-"),
  });
}

function bookCard(book, index) {
  return view("book-card", {
    tilt: ((index % 5) - 2) * 0.42,
    href: url(`book/${encodeURIComponent(book.id)}`),
    title: book.title,
    coverMarkup: cover(book),
    course: book.course || "",
    isbn: book.isbn || "ISBN not listed",
    author: book.author || "Author unknown",
    condition: book.condition,
    priceClass: book.price === 0 ? "free-tag" : "",
    priceText: book.price === 0 ? "✳ FREE" : money(book.price),
    date: date(book.createdAt),
  });
}

function formField(label, name, type = "text", options = {}) {
  const attributes = {
    wideClass: options.wide ? "wide" : "",
    label,
    name,
    type,
    required: options.required ? "required" : "",
    min: options.min != null ? `min="${options.min}"` : "",
    autocomplete: options.autocomplete ? `autocomplete="${options.autocomplete}"` : "",
    value: options.value !== undefined ? `value="${options.value}"` : "",
    placeholder: options.placeholder ? `placeholder="${options.placeholder}"` : "",
    hintMarkup: options.hint ? view("field-hint", { hint: options.hint }) : "",
    toggleMarkup: options.toggle ? view("password-toggle") : "",
  };
  return view("field", attributes);
}

async function signOut() {
  try {
    await api.signOut();
    setUser(null);
    go("");
  } catch (error) {
    window.alert(error.message || "Could not sign out. Please try again.");
  }
}

async function catalog() {
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const state = {
    query: params.get("q") || "",
    course: "",
    condition: "",
    min: "",
    max: "",
    sort: "newest",
    page: 1,
  };
  const conditions = ["New", "Like new", "Good", "Fair", "Worn"]
    .map((label) => view("option", { label, value: label, selected: "" }))
    .join("");
  const sortOptions = [
    ["newest", "Newest first"],
    ["price-low", "Price: low to high"],
    ["price-high", "Price: high to low"],
    ["oldest", "Oldest first"],
    ["title-asc", "Title: A to Z"],
    ["title-desc", "Title: Z to A"],
  ].map(([value, label]) => view("sort-option", { value, label })).join("");
  shell(view("catalog-page", {
    hero: view("hero", { searchIcon: icon("search"), arrowIcon: icon("arrow") }),
    filters: view("filters", { conditions }),
    sortOptions,
  }));
  const heroForm = document.querySelector("#hero-search");
  const headForm = document.querySelector("#quick-search");
  const filterForm = document.querySelector("#filter-form");
  if (state.query) {
    heroForm.q.value = state.query;
    document.querySelector("#q-head").value = state.query;
  }

  const update = async (append = false) => {
    if (!append) state.page = 1;
    const count = document.querySelector("#result-count");
    let result;
    try {
      result = await api.getCatalog(state);
    } catch (error) {
      if (append) state.page -= 1;
      count.textContent = "The shelf is temporarily unavailable.";
      const errorMarkup = view("catalog-load-error", {
        message: error.fields?.min || error.message || "Could not load the shelf.",
      });
      if (append) document.querySelector("#load-more").innerHTML = errorMarkup;
      else document.querySelector("#book-grid").innerHTML = errorMarkup;
      document.querySelector(".catalog-retry").onclick = () => update(append);
      return;
    }
    const { books, meta } = result;
    count.textContent = `${meta.total} ${meta.total === 1 ? "book" : "books"} on the shelf`;
    document.querySelector("#active-search").innerHTML = state.query
      ? view("catalog-search", { query: state.query })
      : "";
    const grid = document.querySelector("#book-grid");
    if (append) {
      const offset = grid.children.length;
      grid.insertAdjacentHTML("beforeend", books.map((book, index) => bookCard(book, offset + index)).join(""));
    } else {
      grid.innerHTML = books.length
        ? books.map(bookCard).join("")
        : view("empty-catalog");
    }
    document.querySelector("#load-more").innerHTML = meta.hasMore
      ? view("load-more")
      : "";
    document.querySelector("#load-more-button")?.addEventListener("click", () => {
      state.page += 1;
      update(true);
    });
    document.querySelector(".clear-query")?.addEventListener("click", () => {
      state.query = "";
      heroForm.q.value = "";
      headForm.q.value = "";
      update();
    });
    document.querySelector(".clear-all")?.addEventListener("click", () => {
      filterForm.reset();
      state.course = state.condition = state.min = state.max = "";
      update();
    });
  };

  heroForm.onsubmit = (event) => {
    event.preventDefault();
    state.query = heroForm.q.value.trim();
    headForm.q.value = state.query;
    update();
    document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
  };
  headForm.onsubmit = (event) => {
    event.preventDefault();
    state.query = headForm.q.value.trim();
    heroForm.q.value = state.query;
    update();
    document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
  };
  filterForm.onsubmit = (event) => {
    event.preventDefault();
    Object.assign(state, Object.fromEntries(new FormData(filterForm)));
    document.querySelector("#filter-drawer").open = false;
    update();
  };
  document.querySelector(".clear-filters").onclick = () => {
    filterForm.reset();
    state.course = state.condition = state.min = state.max = "";
    document.querySelector("#filter-drawer").open = false;
    update();
  };
  document.querySelector(".filter-close").onclick = () => {
    document.querySelector("#filter-drawer").open = false;
  };
  document.querySelector("#sort-select").onchange = (event) => {
    state.sort = event.target.value;
    update();
  };
  await update();
}

async function details(id) {
  let book;
  try {
    book = await api.getCatalogBook(id);
  } catch (error) {
    shell(view("message-page", {
      titleMarkup: pageTitle("THE OPEN SHELF", "This book couldn’t load.", error.message || "Check your connection and try again.", true),
      href: url(""),
      linkText: "Back to the shelf",
    }));
    return;
  }
  const user = current();
  if (!book) return notFound();
  const owner = book.seller;
  let contactMarkup;
  if (book.status !== "Available") {
    contactMarkup = view("book-notice", { message: `This book is ${book.status.toLowerCase()} and can’t receive new inquiries.` });
  } else if (!user) {
    contactMarkup = view("contact-signin", { arrowIcon: icon("arrow") });
  } else if (user.id === book.ownerId) {
    contactMarkup = view("book-notice", { message: "This is your listing. You can’t send an inquiry to yourself." });
  } else if (user.role !== "student") {
    contactMarkup = view("book-notice", { message: "Only student accounts can send inquiries about available listings." });
  } else {
    contactMarkup = view("inquiry-form", { arrowIcon: icon("arrow") });
  }
  const sellerAvatar = owner?.avatar
    ? view("seller-photo", { avatar: owner.avatar })
    : view("seller-initials", {
        initials: (owner?.name || "?").split(" ").map((part) => part[0]).join("").slice(0, 2),
      });
  shell(view("book-detail", {
    coverMarkup: cover(book),
    statusMarkup: statusStamp(book.status),
    condition: book.condition,
    course: book.course || "",
    isbn: book.isbn || "ISBN not listed",
    title: book.title,
    author: book.author || "Author unknown",
    price: money(book.price),
    description: book.description,
    sellerAvatar,
    sellerName: owner?.name || "Campus student",
    date: date(book.createdAt),
    contactMarkup,
  }));
  document.querySelector("#inquiry-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    const error = form.querySelector("#form-error");
    const success = form.querySelector("#form-success");
    error.textContent = "";
    success.textContent = "";
    if (form.message.value.trim().length < 8) {
      error.textContent = "Please add a little more detail (at least 8 characters).";
      return;
    }
    button.disabled = true;
    button.textContent = "Sending…";
    try {
      await api.sendInquiry({ listingId: book.id, message: form.message.value.trim() }, user);
      form.reset();
      success.textContent = "Message sent! You can follow replies in your inbox.";
    } catch (error) {
      error.textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = `Send inquiry ${icon("arrow")}`;
    }
  });
}

function authPage(kind) {
  const register = kind === "register";
  const titleMarkup = register
    ? pageTitle("JOIN THE SHELF", "Make room for a good read.", "Create a student account to list books and message sellers.")
    : pageTitle("WELCOME BACK", "Pick up where you left off.", "Sign in to your campus bookshelf.");
  const fields = [
    ...(register ? [formField("Full name", "name", "text", { required: true, autocomplete: "name" })] : []),
    formField("Email address", "email", "email", { required: true, autocomplete: "email", placeholder: "you@campus.edu" }),
    ...(register ? [formField("Phone number", "phone", "tel", { required: true, autocomplete: "tel", placeholder: "01X XXX XXXX" })] : []),
    formField("Password", "password", "password", { required: true, autocomplete: register ? "new-password" : "current-password", toggle: true }),
  ].join("");
  shell(view("auth-page", {
    titleMarkup,
    fields,
    submitText: register ? "Create account" : "Sign in",
    switchText: register ? "Already on the shelf?" : "New to the exchange?",
    switchHref: url(register ? "signin" : "register"),
    switchLink: register ? "Sign in" : "Create an account",
    hint: register ? "Use a password with at least 8 characters." : "Use the password for your campus account.",
    arrowIcon: icon("arrow"),
  }));
  document.querySelector(".show-password").onclick = (event) => {
    const input = document.querySelector("#password");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    event.currentTarget.textContent = show ? "Hide" : "Show";
    event.currentTarget.setAttribute("aria-label", show ? "Hide password" : "Show password");
  };
  document.querySelector("#auth-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const error = document.querySelector("#form-error");
    const button = form.querySelector("button[type=submit]");
    error.textContent = "";
    form.querySelectorAll(".field-error").forEach((element) => (element.textContent = ""));
    if (register && data.name.trim().length < 2) form.querySelector('[data-error="name"]').textContent = "Enter your full name.";
    if (register && !/^[+()\d\s.-]{7,40}$/.test(data.phone.trim())) form.querySelector('[data-error="phone"]').textContent = "Enter a valid phone number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) form.querySelector('[data-error="email"]').textContent = "Enter a valid email address.";
    if (register && data.password.length < 8) form.querySelector('[data-error="password"]').textContent = "Use at least 8 characters.";
    if (form.querySelector(".field-error:not(:empty)")) return;
    button.disabled = true;
    button.textContent = register ? "Creating account…" : "Signing in…";
    try {
      const user = register
        ? await api.register({ ...data, email: data.email.toLowerCase() })
        : await api.signIn(data.email, data.password);
      setUser(user);
      go(user.role === "admin" ? "admin" : "");
    } catch (requestError) {
      const fieldErrors = requestError.fields || {};
      for (const [field, message] of Object.entries(fieldErrors)) {
        const element = form.querySelector(`[data-error="${field}"]`);
        if (element) element.textContent = message;
      }
      if (!Object.keys(fieldErrors).length) error.textContent = requestError.message;
    } finally {
      button.disabled = false;
      button.innerHTML = `${register ? "Create account" : "Sign in"} ${icon("arrow")}`;
    }
  };
}

async function myListings() {
  const user = current();
  let rows;
  try {
    rows = await api.getListings({ includeHidden: true, ownerId: user.id });
  } catch (error) {
    shell(view("retry-message", {
      kicker: "YOUR STUDENT SHELF",
      title: "Your shelf couldn’t load.",
      message: error.message || "Please try again.",
    }));
    document.querySelector("#retry").onclick = myListings;
    return;
  }
  const cards = rows.map((book) => {
    let reviewNote = "";
    if (book.status === "Pending approval") reviewNote = view("review-pending");
    if (book.status === "Declined") reviewNote = view("review-declined");
    let statusControl = "";
    if (!["Pending approval", "Declined"].includes(book.status)) {
      const options = ["Available", "Sold", "Hidden"].map((status) => view("option", {
        label: status,
        value: status,
        selected: book.status === status ? "selected" : "",
      })).join("");
      statusControl = view("status-control", { id: book.id, options });
    }
    return view("my-listing-card", {
      coverMarkup: cover(book),
      statusMarkup: statusStamp(book.status),
      course: cleanListingText(book.course),
      title: cleanListingText(book.title) || "Untitled book",
      price: money(book.price),
      condition: book.condition,
      reviewNote,
      editHref: url(`listing/edit/${book.id}`),
      statusControl,
      id: book.id,
    });
  }).join("");
  shell(view("my-listings", {
    backLink: view("shelf-back-link"),
    titleMarkup: pageTitle("YOUR STUDENT SHELF", "Your books, your way.", "List a book for review, then manage its status once it’s approved.", true),
    countText: `${rows.length} ${rows.length === 1 ? "listing" : "listings"} filed`,
    listingsMarkup: rows.length ? view("listings-list", { cards }) : view("empty-listings"),
  }));
  document.querySelectorAll("[data-status]").forEach((element) => {
    element.onchange = async () => {
      element.disabled = true;
      try {
        await api.updateListing(element.dataset.status, { status: element.value }, user);
        await myListings();
      } catch (error) {
        window.alert(error.message || "Could not update this listing.");
        await myListings();
      }
    };
  });
  document.querySelectorAll(".delete-listing").forEach((element) => {
    element.onclick = () => confirmDialog(
      "Delete this listing?",
      "This permanently removes the book and its inquiries from your shelf.",
      async () => {
        await api.deleteListing(element.dataset.id, user);
        await myListings();
      },
    );
  });
}

async function listingForm(id) {
  const user = current();
  const isAdmin = user.role === "admin";
  const edit = Boolean(id);
  const book = edit
    ? await api.getListing(id, user)
    : { title: "", author: "", isbn: "", course: "", condition: "", description: "", price: "", cover: "", color: "#E4472B" };
  if (edit && (!book || (user.role !== "admin" && book.ownerId !== user.id))) return denied();
  const fields = [
    formField("Book title", "title", "text", { required: true, value: cleanListingText(book.title), wide: true, placeholder: "e.g. The Shining" }),
    formField("Author", "author", "text", { value: cleanListingText(book.author), placeholder: "e.g. Stephen King" }),
    formField("Course code", "course", "text", { value: cleanListingText(book.course), placeholder: "e.g. CS-301" }),
    formField("ISBN", "isbn", "text", { value: cleanListingText(book.isbn), placeholder: "Optional" }),
    view("condition-field", {
      options: ["", "New", "Like new", "Good", "Fair", "Worn"].map((condition) => view("option", {
        label: condition || "Choose one",
        value: condition,
        selected: book.condition === condition ? "selected" : "",
      })).join(""),
    }),
    formField("Price (EGP)", "price", "number", { required: true, value: cleanListingText(book.price), min: 0, placeholder: "e.g. 250 · enter 0 for free" }),
    view("textarea-field", { value: cleanListingText(book.description) }),
  ].join("");
  const submitLabel = isAdmin
    ? (edit ? "Save book changes" : "Add book to catalog")
    : (edit ? "Save changes" : "Submit for approval");
  shell(view("listing-form-page", {
    backHref: url(user.role === "admin" ? "admin/listings" : "my-listings"),
    backLabel: user.role === "admin" ? "all listings" : "my shelf",
    titleMarkup: pageTitle(
      isAdmin ? (edit ? "DESK · EDIT BOOK" : "DESK · ADD BOOK") : (edit ? "UPDATE YOUR LISTING" : "ADD TO THE SHELF"),
      isAdmin ? (edit ? "Update the catalog." : "Add a book to the shelf.") : (edit ? "Make a few changes." : "Give a good book a new chapter."),
      edit && !isAdmin
        ? "After you save, this listing will return to the admin review queue."
        : isAdmin
          ? edit ? "Update its details or replace the cover image. Your changes are saved directly." : "Add the details and cover image. Admin-added books appear in the catalog immediately."
          : edit ? "Update the listing details." : "Add the book details and submit it for administrator approval.",
    ),
    fields,
    coverMarkup: cover(book),
    submitText: submitLabel,
    arrowIcon: icon("arrow"),
  }));
  const listingFormElement = document.querySelector("#listing-form");
  listingFormElement.autocomplete = "off";
  listingFormElement.querySelectorAll('[name="title"], [name="author"], [name="course"], [name="isbn"], [name="price"], [name="description"]').forEach((field) => {
    field.value = cleanListingText(field.value);
    field.autocomplete = "off";
    field.addEventListener("input", () => {
      const cleanValue = cleanListingText(field.value);
      if (field.value !== cleanValue) field.value = cleanValue;
    });
  });
  const fileInput = document.querySelector("#cover");
  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const error = document.querySelector("#form-error");
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type)) {
      error.textContent = "Choose a JPEG, PNG, or WebP image.";
      fileInput.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      error.textContent = "Choose an image smaller than 2 MB.";
      fileInput.value = "";
      return;
    }
    error.textContent = "";
    const preview = URL.createObjectURL(file);
    const previewImage = view("cover-image", { cover: preview, title: "Selected book cover preview" });
    const currentPreview = document.querySelector(".upload-box .cover-art, .upload-box .uploaded-cover");
    if (currentPreview) currentPreview.outerHTML = previewImage;
  };
  document.querySelector("#listing-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const enteredPrice = data.price;
    for (const field of ["title", "author", "isbn", "course", "description"]) {
      data[field] = cleanListingText(data[field]);
    }
    data.price = Number(enteredPrice);
    const error = document.querySelector("#form-error");
    error.textContent = "";
    [
      ["title", data.title.trim().length > 0, "Add the book title."],
      ["condition", !!data.condition, "Choose the book condition."],
      ["description", data.description.trim().length >= 10, "Write at least 10 characters about the book."],
      ["price", enteredPrice.trim() !== "" && data.price >= 0 && Number.isFinite(data.price), "Enter a price of zero or more."],
    ].forEach(([field, valid, message]) => {
      const element = form.querySelector(`[data-error="${field}"]`);
      if (element) element.textContent = valid ? "" : message;
    });
    if (form.querySelector(".field-error:not(:empty)")) return;
    const button = form.querySelector(".form-submit");
    button.disabled = true;
    button.textContent = "Saving…";
    try {
      const selectedImage = fileInput.files?.[0];
      delete data.coverFile;
      if (selectedImage) {
        button.textContent = "Uploading photo…";
        Object.assign(data, await api.uploadBookImage(selectedImage));
        button.textContent = "Saving listing…";
      }
      if (isAdmin && edit) await api.updateAdminListing(id, data);
      else if (isAdmin) await api.createAdminListing(data);
      else if (edit) await api.updateListing(id, data, user);
      else await api.createListing(data, user.id);
      go(user.role === "admin" ? "admin/listings" : "my-listings");
    } catch (error) {
      document.querySelector("#form-error").textContent = error.message;
      for (const [field, message] of Object.entries(error.fields || {})) {
        const element = form.querySelector(`[data-error="${field}"]`);
        if (element) element.textContent = message;
      }
    } finally {
      button.disabled = false;
      button.innerHTML = `${submitLabel} ${icon("arrow")}`;
    }
  };
}

async function inbox() {
  const user = current();
  let inquiries;
  try {
    inquiries = await api.getInquiries(user);
  } catch (error) {
    shell(view("retry-message", {
      kicker: "NOTES PASSED ALONG",
      title: "Your inbox couldn’t load.",
      message: error.message || "Please try again.",
    }));
    document.querySelector("#retry").onclick = inbox;
    return;
  }
  const received = inquiries.filter((item) => item.recipientId === user.id);
  const sent = inquiries.filter((item) => item.senderId === user.id);
  const activeTab = new URLSearchParams(location.hash.split("?")[1] || "").get("view") === "sent" ? "sent" : "received";
  const visibleRows = activeTab === "received" ? received : sent;
  const cards = visibleRows.length
    ? visibleRows.map((item) => {
        const direction = activeTab;
        const other = direction === "received" ? item.sender : item.recipient;
        const contactMarkup = direction === "received"
          ? view("inquiry-contact", { email: other?.email || "", phone: other?.phone || "" })
          : view("inquiry-sent");
        return view("inquiry-card", {
          title: item.listingTitle || "Removed listing",
          date: date(item.createdAt),
          message: item.message,
          directionLabel: direction === "received" ? "FROM" : "SENT TO",
          otherName: other?.name || "Campus student",
          contactMarkup,
        });
      }).join("")
    : view("empty-inbox", {
        title: activeTab === "received" ? "No notes yet." : "No inquiries sent yet.",
        message: activeTab === "received"
          ? "When someone asks about your book, their message will land right here."
          : "When you contact a seller, your message will be saved here.",
        browseLink: activeTab === "sent" ? view("browse-link") : "",
      });
  const tabs = [
    ["received", "Received", received.length],
    ["sent", "Sent", sent.length],
  ].map(([key, label, count]) => view("inbox-tab", {
    selected: String(activeTab === key),
    className: activeTab === key ? "active" : "",
    href: url(key === "received" ? "inbox" : "inbox?view=sent"),
    label,
    count,
  })).join("");
  shell(view("inbox-page", {
    backLink: view("shelf-back-link"),
    titleMarkup: pageTitle("NOTES PASSED ALONG", "Your inbox.", "Keep track of the messages you’ve received and the inquiries you’ve sent."),
    tabs,
    cards,
  }));
}

async function profile() {
  const user = current();
  const initials = user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  shell(view("profile-page", {
    backLink: view("shelf-back-link"),
    titleMarkup: pageTitle("YOUR DETAILS", "A little about you.", "Update the details you share with other students.", true),
    avatarMarkup: user.avatar
      ? view("profile-avatar-image", { avatar: user.avatar, alt: "Your profile picture" })
      : escapeHtml(initials),
    fields: formField("Full name", "name", "text", { required: true, value: cleanProfileName(user.name), autocomplete: "off", placeholder: "Your first and last name" }) +
      formField("Phone number", "phone", "tel", { required: true, value: cleanProfilePhone(user.phone), autocomplete: "off", placeholder: "e.g. 01012345678" }),
    arrowIcon: icon("arrow"),
  }));
  const nameInput = document.querySelector('#profile-form [name="name"]');
  const phoneInput = document.querySelector('#profile-form [name="phone"]');
  nameInput.value = cleanProfileName(user.name);
  phoneInput.value = cleanProfilePhone(user.phone);
  nameInput.addEventListener("input", () => {
    const cleanValue = cleanProfileName(nameInput.value);
    if (nameInput.value !== cleanValue) nameInput.value = cleanValue;
  });
  phoneInput.addEventListener("input", () => {
    const cleanValue = cleanProfilePhone(phoneInput.value);
    if (phoneInput.value !== cleanValue) phoneInput.value = cleanValue;
  });
  const fileInput = document.querySelector("#avatar");
  fileInput.onchange = () => {
    const image = fileInput.files?.[0];
    if (!image) return;
    const error = document.querySelector("#form-error");
    if (image.size > 2 * 1024 * 1024) {
      error.textContent = "Choose an image smaller than 2 MB.";
      fileInput.value = "";
      return;
    }
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(image.type)) {
      error.textContent = "Choose a JPG, PNG, or WebP image.";
      fileInput.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      document.querySelector("#profile-avatar").innerHTML = view("profile-avatar-image", {
        avatar: reader.result,
        alt: "Selected profile picture preview",
      });
      document.querySelector("#form-error").textContent = "";
    };
    reader.readAsDataURL(image);
  };
  document.querySelector("#profile-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const error = document.querySelector("#form-error");
    const success = document.querySelector("#form-success");
    const button = form.querySelector("button[type=submit]");
    delete data.avatarFile;
    error.textContent = "";
    success.textContent = "";
    if (data.name.trim().length < 2) error.textContent = "Enter your full name.";
    else if (!/^\+?[\d\s()-]{8,}$/.test(data.phone)) error.textContent = "Enter a valid phone number.";
    if (error.textContent) return;
    try {
      button.disabled = true;
      button.textContent = "Saving…";
      const image = fileInput.files?.[0];
      if (image) {
        button.textContent = "Uploading photo…";
        Object.assign(data, await api.uploadProfileImage(image));
      } else {
        data.avatar = user.avatar || "";
        data.avatarPublicId = user.avatarPublicId || "";
      }
      setUser(await api.updateProfile(user.id, data));
      success.textContent = "Your profile is saved.";
    } catch (requestError) {
      error.textContent = requestError.message;
    } finally {
      button.disabled = false;
      button.innerHTML = `Save profile ${icon("arrow")}`;
    }
  };
}

function adminLoadFailure(error) {
  shell(view("message-page", {
    titleMarkup: pageTitle("THE LIBRARY DESK", "The desk couldn’t load.", error?.message || "Please try again in a moment."),
    href: url("admin"),
    linkText: "Back to the desk",
  }), true);
}

function adminListingTable(rows, accounts) {
  const tableRows = rows.map((book) => {
    const owner = accounts.find((account) => account.id === book.ownerId);
    const bookTitle = cleanListingText(book.title) || "Untitled book";
    const bookCourse = cleanListingText(book.course);
    const titleInitials = (bookTitle || "Book")
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("");
    const coverMarkup = book.cover
      ? view("admin-book-photo", { cover: book.cover, title: bookTitle })
      : view("admin-book-photo-placeholder", { initials: titleInitials });
    let actions;
    if (book.status === "Pending approval") {
      actions = view("admin-review-actions", { id: book.id });
    } else if (book.status === "Declined") {
      actions = view("admin-declined");
    } else {
      const options = ["Available", "Sold", "Hidden"].map((status) => view("option", {
        value: status,
        label: status,
        selected: status === book.status ? "selected" : "",
      })).join("");
      actions = view("admin-status", { id: book.id, title: book.title, options });
    }
    return view("admin-listing-row", {
      rowClass: book.status === "Pending approval" ? "pending-row" : "",
      title: bookTitle,
      course: bookCourse,
      coverMarkup,
      editHref: url(`listing/edit/${encodeURIComponent(book.id)}`),
      owner: cleanProfileName(owner?.name) || "Unknown student",
      price: money(book.price),
      stamp: statusStamp(book.status),
      actions,
      id: book.id,
    });
  }).join("");
  return view("admin-listing-table", { rows: tableRows });
}

function bindAdminListingActions(refresh) {
  document.querySelectorAll(".admin-status").forEach((element) => {
    element.onchange = async () => {
      try {
        await api.adminListing(element.dataset.id, element.value);
        refresh();
      } catch (error) {
        window.alert(error.message || "Could not update this listing.");
      }
    };
  });
  document.querySelectorAll(".admin-del").forEach((element) => {
    element.onclick = () => confirmDialog(
      "Delete this listing?",
      "This removes the book and attached inquiries.",
      async () => {
        await api.adminListing(element.dataset.id, "delete");
        refresh();
      },
    );
  });
  document.querySelectorAll(".approve-listing,.decline-listing").forEach((element) => {
    element.onclick = async () => {
      const action = element.classList.contains("approve-listing") ? "approve" : "decline";
      let reason = "";
      if (action === "decline") {
        reason = window.prompt("Why is this listing being declined?") ?? "";
        if (!reason.trim()) return;
      }
      try {
        await api.adminListing(element.dataset.id, action, reason.trim());
        refresh();
      } catch (error) {
        window.alert(error.message || "Could not review this listing.");
      }
    };
  });
}

async function adminHome() {
  let counts;
  let listings;
  let accounts;
  try {
    [counts, listings, accounts] = await Promise.all([
      api.getCounts(),
      api.getAdminListings(),
      api.getAccounts(),
    ]);
  } catch (error) {
    return adminLoadFailure(error);
  }
  const latest = listings.slice()
    .sort((a, b) => Number(b.status === "Pending approval") - Number(a.status === "Pending approval"))
    .slice(0, 5);
  shell(view("admin-home", {
    backLink: view("admin-back-link", { href: url(""), label: "Back to the bookshelf" }),
    titleMarkup: pageTitle("THE LIBRARY DESK", "Your admin workspace.", "Add books, review student submissions, manage accounts, and moderate messages.", true),
    accounts: counts.accounts,
    available: counts.available,
    pending: counts.pending,
    sold: counts.sold,
    pendingDisplay: String(counts.pending).padStart(2, "0"),
    table: adminListingTable(latest, accounts),
  }), true);
  bindAdminListingActions(() => adminHome());
}

async function adminListings() {
  let rows;
  let accounts;
  try {
    [rows, accounts] = await Promise.all([api.getAdminListings(), api.getAccounts()]);
  } catch (error) {
    return adminLoadFailure(error);
  }
  rows.sort((a, b) => Number(b.status === "Pending approval") - Number(a.status === "Pending approval"));
  shell(view("admin-listings-page", {
    backLink: view("admin-back-link", { href: url("admin"), label: "Back to desk overview" }),
    titleMarkup: pageTitle("THE LIBRARY DESK · BOOKS", "Manage the catalog.", "Add books, upload or replace cover photos, edit details, review student submissions, and update availability.", true),
    pendingCount: rows.filter((book) => book.status === "Pending approval").length,
    pendingLabel: rows.filter((book) => book.status === "Pending approval").length === 1 ? "student book awaiting review" : "student books awaiting review",
    table: adminListingTable(rows, accounts),
  }), true);
  bindAdminListingActions(() => adminListings());
}

async function adminAccounts() {
  let accounts;
  try {
    accounts = await api.getAccounts();
  } catch (error) {
    return adminLoadFailure(error);
  }
  const adminCount = accounts.filter((account) => account.role === "admin").length;
  const studentCount = accounts.filter((account) => account.role === "student").length;
  const rows = accounts.map((account) => {
    const isSelf = account.id === current()?.id;
    const roles = ["student", "admin"].map((role) => view("admin-account-role-option", {
      id: account.id,
      role,
      label: role === "student" ? "Student" : "Admin",
      selected: String(role === account.role),
      selectedClass: role === account.role ? "is-selected" : "",
      disabled: isSelf ? "disabled" : "",
    })).join("");
    let actions;
    if (isSelf) {
      actions = view("admin-own-account");
    } else {
      actions = view("admin-other-account", {
        id: account.id,
        toggleText: account.status === "Suspended" ? "Restore" : "Suspend",
        deleteMarkup: account.role === "admin" ? view("admin-desk-badge") : view("admin-account-delete", { id: account.id }),
      });
    }
    return view("admin-account-row", {
      name: cleanProfileName(account.name),
      accountType: account.role === "admin" ? "DESK TEAM" : "STUDENT",
      email: account.email,
      phone: cleanProfilePhone(account.phone) || "No phone number added",
      id: account.id,
      roles,
      status: account.status,
      statusClass: account.status === "Suspended" ? "suspended" : "",
      actions,
    });
  }).join("");
  shell(view("admin-accounts-page", {
    backLink: view("admin-back-link", { href: url("admin"), label: "Back to desk overview" }),
    titleMarkup: pageTitle("THE LIBRARY DESK · PEOPLE", "Manage your team.", "Keep student accounts, desk access, and account status organized in one place.", true),
    adminCount,
    adminLabel: adminCount === 1 ? "administrator" : "administrators",
    studentCount,
    studentLabel: studentCount === 1 ? "student" : "students",
    rows,
  }), true);
  document.querySelectorAll(".account-role-option").forEach((element) => {
    element.onclick = () => {
      const account = accounts.find((item) => item.id === element.dataset.id);
      const nextRole = element.dataset.role;
      if (!account || account.id === current()?.id || account.role === nextRole) return;
      const granting = nextRole === "admin";
      confirmDialog(
        granting ? "Grant admin access?" : "Remove admin access?",
        granting
          ? `${cleanProfileName(account.name)} will be able to manage books, accounts, and messages.`
          : `${cleanProfileName(account.name)} will return to student access.`,
        async () => {
          await api.adminAccountRole(account.id, nextRole);
          await adminAccounts();
        },
        granting ? "Grant access" : "Change to student",
      );
    };
  });
  document.querySelectorAll(".suspend-account").forEach((element) => {
    element.onclick = async () => {
      const account = accounts.find((item) => item.id === element.dataset.id);
      try {
        await api.adminAccount(account.id, account.status === "Suspended" ? "restore" : "suspend");
        await adminAccounts();
      } catch (error) {
        window.alert(error.message || "Could not update this account.");
      }
    };
  });
  document.querySelectorAll(".delete-account").forEach((element) => {
    element.onclick = () => confirmDialog(
      "Delete this account?",
      "Accounts that still own listings or appear in inquiry history cannot be deleted.",
      async () => {
        await api.adminAccount(element.dataset.id, "delete");
        await adminAccounts();
      },
    );
  });
}

async function adminInquiries() {
  const user = current();
  let inquiries;
  try {
    inquiries = await api.getAdminInquiries();
  } catch (error) {
    return adminLoadFailure(error);
  }
  inquiries.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const cards = inquiries.length
    ? inquiries.map((item) => view("admin-inquiry-card", {
        title: cleanListingText(item.listingTitle) || "Removed listing",
        date: date(item.createdAt),
        message: item.message || "No message was provided.",
        senderName: cleanProfileName(item.sender?.name) || "Unknown student",
        senderEmail: item.sender?.email || "",
        senderPhone: cleanProfilePhone(item.sender?.phone),
        recipientName: cleanProfileName(item.recipient?.name) || "Unknown student",
        recipientEmail: item.recipient?.email || "",
        recipientPhone: cleanProfilePhone(item.recipient?.phone),
        subject: encodeURIComponent(`Campus Book Exchange inquiry: ${cleanListingText(item.listingTitle) || "book"}`),
        body: encodeURIComponent(`Hello ${cleanProfileName(item.sender?.name) || "there"},\n\nI’m following up about your inquiry for ${cleanListingText(item.listingTitle) || "a book"}: “${item.message}”`),
        contactBuyerHref: whatsappNumber(item.sender?.phone)
          ? `https://wa.me/${whatsappNumber(item.sender.phone)}?text=${encodeURIComponent(`Hi ${cleanProfileName(item.sender?.name) || "there"}, I’m contacting you about your inquiry for ${cleanListingText(item.listingTitle) || "a book"}.`)}`
          : `mailto:${item.sender?.email || ""}?subject=${encodeURIComponent(`Campus Book Exchange inquiry: ${cleanListingText(item.listingTitle) || "book"}`)}&body=${encodeURIComponent(`Hello ${cleanProfileName(item.sender?.name) || "there"},\n\nI’m following up about your inquiry for ${cleanListingText(item.listingTitle) || "a book"}.`)}`,
        contactBuyerTargetAttrs: whatsappNumber(item.sender?.phone) ? 'target="_blank" rel="noopener noreferrer"' : "",
        contactBuyerLabel: whatsappNumber(item.sender?.phone) ? "Message buyer on WhatsApp" : "Email the buyer",
        senderPhoneMarkup: cleanProfilePhone(item.sender?.phone)
          ? view("admin-inquiry-phone", { phone: cleanProfilePhone(item.sender.phone), label: "Call buyer" })
          : "",
        recipientPhoneMarkup: cleanProfilePhone(item.recipient?.phone)
          ? view("admin-inquiry-phone", { phone: cleanProfilePhone(item.recipient.phone), label: "Call owner" })
          : "",
        id: item.id,
      })).join("")
    : view("empty-admin-inquiries");
  shell(view("admin-inquiries-page", {
    backLink: view("admin-back-link", { href: url("admin"), label: "Back to desk overview" }),
    titleMarkup: pageTitle("THE LIBRARY DESK · MODERATION", "Messages passed along.", "Review student inquiries across the exchange and remove unwanted messages.", true),
    inquiries: cards,
  }), true);
  document.querySelectorAll(".moderate-inquiry").forEach((element) => {
    element.onclick = () => confirmDialog(
      "Remove this inquiry?",
      "This removes the selected message from the exchange.",
      async () => {
        await api.deleteInquiry(element.dataset.id, user);
        await adminInquiries();
      },
    );
  });
}

function confirmDialog(title, message, onConfirm, confirmText = "Yes, delete") {
  modal.innerHTML = view("confirm-dialog", { title, message, confirmText });
  if (confirmText !== "Yes, delete") {
    modal.querySelector("#modal-confirm").classList.remove("danger-button");
    modal.querySelector("#modal-confirm").classList.add("confirm-button");
  }
  modal.showModal();
  modal.querySelectorAll(".modal-close,#modal-cancel").forEach((element) => {
    element.onclick = () => modal.close();
  });
  modal.querySelector("#modal-confirm").onclick = async () => {
    modal.close();
    try {
      await onConfirm();
    } catch (error) {
      window.alert(error.message || "That action could not be completed.");
    }
  };
}

function denied() {
  shell(view("message-page", {
    titleMarkup: pageTitle("STAFF ONLY", "This shelf is staff-only.", "Your student account can’t open the administrator area.", true),
    href: url(""),
    linkText: "Back to the open shelf",
  }));
}

function notFound() {
  shell(view("message-page", {
    titleMarkup: pageTitle("PAGE NOT FOUND", "This page wandered off shelf.", "Let’s get you back to the books.", true),
    href: url(""),
    linkText: "Return to the shelf",
  }));
}

async function dispatch() {
  const hashRoute = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const route = hashRoute.split("?")[0];
  const user = current();
  if (!route || hashRoute.startsWith("?")) return catalog();
  if (route === "signin" || route === "register") return authPage(route);
  if (route.startsWith("book/")) return details(route.split("/")[1]);
  if (["my-listings", "inbox", "profile"].includes(route)) {
    if (!user) return authPage("signin");
    if (user.role !== "student") return denied();
    if (route === "my-listings") return myListings();
    if (route === "inbox") return inbox();
    return profile();
  }
  if (route === "listing/new" || route.startsWith("listing/edit/")) {
    if (!user) return authPage("signin");
    const canManageAsAdmin = user.role === "admin";
    if (user.role !== "student" && !canManageAsAdmin) return denied();
    const listingId = route.startsWith("listing/edit/") ? route.split("/")[2] : null;
    return listingForm(listingId);
  }
  if (route.startsWith("admin")) {
    if (!user || user.role !== "admin") return denied();
    if (route === "admin") return adminHome();
    if (route === "admin/listings") return adminListings();
    if (route === "admin/accounts") return adminAccounts();
    if (route === "admin/inquiries") return adminInquiries();
    return notFound();
  }
  return notFound();
}

window.addEventListener("hashchange", () => {
  if (sessionReady) dispatch();
});

async function initializeSession() {
  try {
    await loadTemplates();
  } catch (error) {
    app.textContent = "The site could not load its page templates. Refresh to try again.";
    console.error("Could not load frontend templates:", error.message);
    return;
  }
  try {
    setUser(await api.getCurrentSession());
  } catch (error) {
    setUser(null);
    if (error.status !== 401) console.error("Could not restore the sign-in session:", error.message);
  } finally {
    sessionReady = true;
    dispatch();
  }
}

initializeSession();
