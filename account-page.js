(function () {
  const USER_KEY = "cubeblendsCurrentUser";
  const ACCOUNTS_KEY = "cubeblendsAccounts";
  const ORDERS_KEY = "cubeblendsOrders";
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]));
  const formatDate = (date) => new Intl.DateTimeFormat("en-PH", { dateStyle: "medium" }).format(new Date(date));

  async function hashPassword(password) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function askSaveConfirmation(modal) {
    return new Promise((resolve) => {
      modal.hidden = false;
      modal.classList.add("account-confirm-open");
      const finish = (accepted) => {
        modal.classList.remove("account-confirm-open");
        modal.hidden = true;
        resolve(accepted);
      };
      modal.querySelector(".account-confirm-save").onclick = () => finish(true);
      modal.querySelectorAll(".account-cancel-save, .account-confirm-close").forEach((button) => {
        button.onclick = () => finish(false);
      });
      modal.onclick = (event) => { if (event.target === modal) finish(false); };
    });
  }

  function renderOrders(user) {
    const history = document.querySelector("#order-history");
    const orders = read(ORDERS_KEY, []).filter((order) => order.ownerEmail === user.email).reverse();
    document.querySelector(".order-count").textContent = `${orders.length} ${orders.length === 1 ? "order" : "orders"}`;
    if (!orders.length) {
      history.innerHTML = `<div class="empty-orders"><span class="empty-orders-mark">◇</span><h3>No orders yet</h3><p>Your confirmed custom orders will appear here.</p><a class="account-outline-button" href="catalog.html">Explore the catalog</a></div>`;
      return;
    }
    history.innerHTML = orders.map((order) => `<article class="order-history-item"><div class="order-history-top"><div><span class="order-id">${escapeHtml(order.id || "CUSTOM ORDER")}</span><h3>${escapeHtml(order.title)}</h3></div><span class="order-status">${escapeHtml(order.status || "Received")}</span></div><p class="order-history-date">Confirmed ${formatDate(order.createdAt)}</p><dl><div><dt>Design type</dt><dd>${escapeHtml(order.productType)}</dd></div><div><dt>Details</dt><dd>${escapeHtml(order.details)}</dd></div></dl><a class="account-outline-button" href="contact.html">Follow up on this request <span aria-hidden="true">↗</span></a></article>`).join("");
  }

  document.addEventListener("DOMContentLoaded", () => {
    const user = read(USER_KEY, null);
    const form = document.querySelector("#profile-form");
    const confirmModal = document.querySelector("#account-save-confirm");
    if (!user) {
      document.querySelector(".account-shell").innerHTML = `<section class="account-login-prompt"><p class="eyebrow">Your CubeBlends space</p><h1>Sign in to view your account</h1><p>Your profile and confirmed orders will be waiting for you here.</p><button class="debug-primary-button" type="button">Open sign in</button></section>`;
      document.querySelector(".account-login-prompt button").addEventListener("click", () => document.querySelector(".account-actions .btn-signin").click());
      return;
    }
    const avatar = document.querySelector(".account-avatar");
    const preview = document.querySelector(".account-image-preview");
    const imageInput = form.profileImage;
    form.profileName.value = user.profileName || "";
    form.querySelector('[name="email"]').textContent = user.email;
    const setImage = (source) => { avatar.src = source || "images/Profile-Icon.png"; preview.innerHTML = source ? `<img src="${source}" alt="New profile preview" />` : `<span>Upload a photo to personalize your account.</span>`; };
    setImage(user.profileImage);
    imageInput.addEventListener("change", () => {
      const file = imageInput.files[0];
      if (!file) return;
      if (file.size > 1.5 * 1024 * 1024) { document.querySelector(".account-form-message").textContent = "Please choose an image smaller than 1.5 MB."; imageInput.value = ""; return; }
      const reader = new FileReader(); reader.onload = () => setImage(reader.result); reader.readAsDataURL(file);
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const message = document.querySelector(".account-form-message");
      const name = form.profileName.value.trim();
      if (!name || [...name].length > 10) { message.textContent = "Username must be between 1 and 10 characters."; return; }
      if (!(await askSaveConfirmation(confirmModal))) {
        message.textContent = "Your changes were not saved.";
        return;
      }
      const accounts = read(ACCOUNTS_KEY, []);
      const account = accounts.find((item) => item.email === user.email);
      if (!account) { message.textContent = "Your account could not be found in this browser."; return; }
      account.profileName = name;
      if (form.password.value) account.passwordHash = await hashPassword(form.password.value);
      account.profileImage = avatar.src.includes("images/Profile-Icon.png") && !user.profileImage ? "" : avatar.src;
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
      localStorage.setItem(USER_KEY, JSON.stringify(account));
      message.textContent = "Your account details have been saved.";
      form.password.value = "";
      window.dispatchEvent(new StorageEvent("storage", { key: USER_KEY }));
    });
    renderOrders(user);
  });
})();
