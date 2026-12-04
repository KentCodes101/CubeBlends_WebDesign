(function () {
  // GitHub Pages has no server runtime, so keep the demo account database in
  // localStorage. This survives page reloads and future visits on the same browser.
  const USER_KEY = "cubeblendsCurrentUser";
  const ACCOUNTS_KEY = "cubeblendsAccounts";
  const ORDERS_KEY = "cubeblendsOrders";

  let currentUser = readJson(USER_KEY);

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function isValidEmail(email) {
    const parts = email.split("@");
    if (parts.length !== 2) return false;

    const [localPart, domain] = parts;
    if (
      !localPart ||
      localPart.length > 64 ||
      !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(localPart)
    ) {
      return false;
    }

    return (
      domain.length <= 253 &&
      /^(?=.{1,253}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/.test(
        domain
      )
    );
  }

  async function hasMailExchangeRecord(email) {
    const domain = email.split("@")[1];
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(
        `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`,
        {
          headers: { Accept: "application/dns-json" },
          signal: controller.signal,
        }
      );
      if (!response.ok) return false;

      const result = await response.json();
      return (
        result.Status === 0 &&
        Array.isArray(result.Answer) &&
        result.Answer.some(
          (answer) =>
            answer.type === 15 &&
            !/(?:eforward|registrar-servers|parking)/i.test(answer.data || "")
        )
      );
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function hashPassword(password) {
    if (!window.crypto || !crypto.subtle) return btoa(password);
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
    return Array.from(new Uint8Array(bytes), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function openModal(modal) {
    modal.classList.add("debug-modal-open");
    document.body.classList.add("debug-modal-active");
  }

  function closeModal(modal) {
    modal.classList.remove("debug-modal-open");
    if (!document.querySelector(".debug-modal-open")) {
      document.body.classList.remove("debug-modal-active");
    }
  }

  async function clearInvalidCurrentUser() {
    if (!currentUser) return;
    if (typeof currentUser.email !== "string" || !isValidEmail(currentUser.email)) {
      localStorage.removeItem(USER_KEY);
      currentUser = null;
      return;
    }

    try {
      if (!(await hasMailExchangeRecord(currentUser.email))) {
      localStorage.removeItem(USER_KEY);
        currentUser = null;
      }
    } catch {
      // Keep the session when the verification service is temporarily unavailable.
    }
  }

  function showNotice(message) {
    let notice = document.querySelector(".debug-notice");
    if (!notice) {
      notice = createElement("div", "debug-notice");
      document.body.appendChild(notice);
    }
    notice.textContent = message;
    notice.classList.add("debug-notice-visible");
    window.setTimeout(() => notice.classList.remove("debug-notice-visible"), 3500);
  }

  async function buildUi() {
    await clearInvalidCurrentUser();

    const authModal = createElement("div", "debug-modal");
    authModal.innerHTML = `
      <div class="debug-modal-card" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button class="debug-modal-close" type="button" aria-label="Close">&times;</button>
        <div class="debug-tabs" role="tablist">
          <button type="button" class="debug-tab active" data-mode="signin">Sign In</button>
          <button type="button" class="debug-tab" data-mode="login">Log In</button>
        </div>
        <h2 id="auth-title">Create an account</h2>
        <form class="auth-form">
          <label class="profile-name-field">Profile name
            <input name="profileName" autocomplete="nickname" maxlength="10" required placeholder="Up to 10 characters" />
            <small class="debug-field-note">Maximum 10 letters, numbers, or special characters.</small>
          </label>
          <label>Email
            <input name="email" type="email" autocomplete="email" required placeholder="you@example.com" />
          </label>
          <label>Password
            <input name="password" type="password" autocomplete="current-password" required minlength="4" placeholder="At least 4 characters" />
          </label>
          <p class="debug-form-error" role="alert"></p>
          <button class="debug-primary-button auth-submit" type="submit">Sign In</button>
        </form>
      </div>`;
    document.body.appendChild(authModal);

    const orderModal = createElement("div", "debug-modal");
    orderModal.innerHTML = `
      <div class="debug-modal-card order-modal-card" role="dialog" aria-modal="true" aria-labelledby="order-title">
        <div class="selected-design-preview" hidden>
          <img class="selected-design-image" alt="" />
        </div>
        <div class="selected-design-details-panel">
          <button class="debug-modal-close" type="button" aria-label="Close">&times;</button>
          <h2 id="order-title">Start a custom order</h2>
          <p class="order-email-note" role="status"></p>
          <p class="order-measurement-note order-email-note" role="note">Custom printed orders require specific measurements to be added in the design details, make sure to have them beforehand.</p>
          <form class="order-form" novalidate>
          <label>Custom order title
            <input name="title" required maxlength="80" placeholder="Name your design" />
          </label>
          <label>Design type
            <input name="productType" type="text" required maxlength="80" placeholder="e.g. Container, Keychain, Figurine, etc." />
          </label>
          <label>Design details
            <textarea name="details" required rows="5" maxlength="1500" placeholder="Describe the shape, size, colors, and style you want"></textarea>
            <span class="field-hint design-details-count" aria-live="polite">0 / 1500 characters</span>
          </label>
          <div class="order-dimensions accessory-dimensions" hidden>
            <label><span class="dimension-label-length">Length (mm)</span>
              <input name="length" type="number" min="0.1" step="0.1" required />
            </label>
            <label><span class="dimension-label-width">Width (mm)</span>
              <input name="width" type="number" min="0.1" step="0.1" required />
            </label>
            <label><span class="dimension-label-thickness">Thickness (mm)</span>
              <input name="thickness" type="number" min="0.1" step="0.1" required />
            </label>
          </div>
          <p class="bracelet-process-note" hidden>Metal bracelet designs are printed flat first, then bent into a circular shape.</p>
          <div class="order-dimensions keyring-dimensions" hidden>
            <label><span class="hole-diameter-label">Hole diameter (mm)</span>
              <input name="holeDiameter" type="number" min="0.1" step="0.1" />
            </label>
            <label><span class="hole-thickness-label">Hole thickness (mm)</span>
              <input name="holeThickness" type="number" min="0.1" step="0.1" />
            </label>
          </div>
          <label>Mailing address
            <textarea name="address" required rows="3" maxlength="500" placeholder="Recipient name, street address, city, and postal code"></textarea>
          </label>
          <label><span class="design-images-label">Design images (optional)</span>
            <input name="images" type="file" accept="image/*" multiple />
          </label>
          <div class="order-image-preview" aria-live="polite"></div>
          <label>3D modeled file (optional)
            <input name="modelFile" type="file" accept=".stl,.obj,.3mf,.fbx,.gltf,.glb,.blend" />
          </label>
          <p class="order-price-note">Prices may vary depending on the design requested.</p>
          <p class="debug-form-error" role="alert"></p>
          <button class="debug-primary-button" type="submit">Review order</button>
          </form>
        </div>
      </div>`;
    document.body.appendChild(orderModal);

    const createConfirmModal = (modalClass, cardClass, titleId) => {
      const modal = createElement("div", `debug-modal ${modalClass}`);
      modal.innerHTML = `
      <div class="debug-modal-card confirm-modal-card ${cardClass}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
        <button class="debug-modal-close" type="button" aria-label="Close">&times;</button>
        <h2 id="${titleId}">Confirm your order?</h2>
        <p class="debug-confirm-warning">Are all the details you entered final? Please review them carefully before confirming.</p>
        <div class="order-confirm-summary"></div>
        <div class="debug-confirm-actions">
          <button type="button" class="debug-secondary-button edit-order">Go back and edit</button>
          <button type="button" class="debug-primary-button confirm-order">Confirm order</button>
        </div>
      </div>`;
      document.body.appendChild(modal);
      return modal;
    };
    const customConfirmModal = createConfirmModal(
      "custom-confirm-modal",
      "custom-confirm-modal-card",
      "custom-confirm-title"
    );
    const designConfirmModal = createConfirmModal(
      "design-confirm-modal",
      "design-confirm-modal-card",
      "design-confirm-title"
    );

    setupAccountHeader();
    setupAuth(authModal);
    setupOrder(orderModal, customConfirmModal, designConfirmModal);
    setupMenuGalleries();
  }

  function setupAccountHeader() {
    const accountActions = document.querySelector(".account-actions");
    if (!accountActions) return;

    accountActions.innerHTML = "";
    const signInButton = createElement("a", "btn-signin", currentUser ? currentUser.profileName : "Sign In");
    signInButton.href = currentUser ? "#" : "signin.html";
    const profileLink = createElement("button", "profile-link");
    profileLink.type = "button";
    profileLink.innerHTML = `<img class="profile-icon" alt="Profile photo" />`;
    accountActions.append(signInButton, profileLink);

    if (currentUser) {
      signInButton.setAttribute("aria-label", `Signed in as ${currentUser.profileName}`);
      profileLink.setAttribute("aria-label", `Open ${currentUser.profileName}'s account menu`);
      profileLink.querySelector("img").src = currentUser.profileImage || "images/Profile-Icon.png";

      let menu = accountActions.querySelector(".profile-menu");
      if (!menu) {
        menu = createElement("div", "profile-menu");
        menu.innerHTML = `<div class="profile-menu-name"></div><a class="profile-menu-account" href="account.html">View account</a><button type="button" class="logout-button">Log out</button>`;
        accountActions.appendChild(menu);
      }
      menu.querySelector(".profile-menu-name").textContent = currentUser.profileName;
      menu.querySelector(".logout-button").addEventListener("click", () => {
        localStorage.removeItem(USER_KEY);
        currentUser = null;
        window.location.reload();
      });

      const openMenu = (event) => {
        event.preventDefault();
        menu.classList.toggle("profile-menu-open");
      };
      signInButton.addEventListener("click", openMenu);
      profileLink.addEventListener("click", openMenu);

      document.addEventListener("click", (event) => {
        if (!accountActions.contains(event.target)) {
          menu.classList.remove("profile-menu-open");
        }
      });
    } else {
      signInButton.addEventListener("click", (event) => {
        event.preventDefault();
        openModal(document.querySelectorAll(".debug-modal")[0]);
      });
      profileLink.querySelector("img").src = "images/Profile-Icon.png";
      profileLink.addEventListener("click", (event) => {
        event.preventDefault();
        openModal(document.querySelectorAll(".debug-modal")[0]);
      });
    }
    accountActions.classList.add("account-actions-ready");
  }

  function setupAuth(authModal) {
    const form = authModal.querySelector(".auth-form");
    const tabs = authModal.querySelectorAll(".debug-tab");
    const title = authModal.querySelector("#auth-title");
    const submit = authModal.querySelector(".auth-submit");
    const profileField = authModal.querySelector(".profile-name-field");
    let mode = "signin";

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        mode = tab.dataset.mode;
        tabs.forEach((item) => item.classList.toggle("active", item === tab));
        const isSignin = mode === "signin";
        title.textContent = isSignin ? "Create an account" : "Log in to your account";
        submit.textContent = isSignin ? "Sign In" : "Log In";
        profileField.style.display = isSignin ? "" : "none";
        form.profileName.required = isSignin;
      });
    });

    authModal.querySelector(".debug-modal-close").addEventListener("click", () => closeModal(authModal));
    authModal.addEventListener("click", (event) => {
      if (event.target === authModal) closeModal(authModal);
    });

    form.addEventListener("submit", async (event) => {
      event.preventEvent?.();
      event.preventDefault();
      const error = form.querySelector(".debug-form-error");
      error.textContent = "";
      const email = form.email.value.trim().toLowerCase();
      const password = form.password.value;
      if (!isValidEmail(email)) {
        error.textContent = "Please enter a valid email address.";
        return;
      }
      submit.disabled = true;
      try {
        if (!(await hasMailExchangeRecord(email))) {
          error.textContent = "Please enter an email address from a real mail provider.";
          return;
        }
      } catch {
        error.textContent = "We could not verify this email provider. Please try again.";
        return;
      } finally {
        submit.disabled = false;
      }
      const passwordHash = await hashPassword(password);

      let accounts = readJson(ACCOUNTS_KEY) || [];
      if (mode === "signin") {
        const profileName = form.profileName.value.trim();
        if (!profileName) {
          error.textContent = "Please enter a profile name.";
          return;
        }
        if (Array.from(profileName).length > 10) {
          error.textContent = "Profile name must be 10 characters or fewer.";
          return;
        }
        if (accounts.some((account) => account.email === email)) {
          error.textContent = "An account with this email already exists in this session.";
          return;
        }
        const account = { email, profileName, passwordHash, profileImage: "" };
        accounts.push(account);
        writeJson(ACCOUNTS_KEY, accounts);
        currentUser = account;
      } else {
        const account = accounts.find(
          (item) => item.email === email && item.passwordHash === passwordHash
        );
        if (!account) {
          error.textContent = "No matching account was found. Check your email and password.";
          return;
        }
        currentUser = account;
      }

      writeJson(USER_KEY, currentUser);
      closeModal(authModal);
      showNotice(`Welcome, ${currentUser.profileName}.`);
      setupAccountHeader();
    });
  }

  function setupOrder(orderModal, customConfirmModal, designConfirmModal) {
    const orderForm = orderModal.querySelector(".order-form");
    const preview = orderModal.querySelector(".order-image-preview");
    const imageInput = orderForm.images;
    const productTypeInput = orderForm.productType;
    const keyringDimensions = orderForm.querySelector(".keyring-dimensions");
    const dimensionInputs = orderForm.querySelectorAll(".accessory-dimensions input, .keyring-dimensions input");
    const modelFileInput = orderForm.modelFile;
    const emailNote = orderModal.querySelector(".order-email-note");
    const measurementNote = orderModal.querySelector(".order-measurement-note");
    const orderTitle = orderModal.querySelector("#order-title");
    const selectedDesignPreview = orderModal.querySelector(".selected-design-preview");
    const selectedDesignImage = orderModal.querySelector(".selected-design-image");
    const widthLabel = orderModal.querySelector(".dimension-label-width");
    const thicknessLabel = orderModal.querySelector(".dimension-label-thickness");
    const holeDiameterLabel = orderModal.querySelector(".hole-diameter-label");
    const holeThicknessLabel = orderModal.querySelector(".hole-thickness-label");
    const braceletProcessNote = orderModal.querySelector(".bracelet-process-note");
    const designImagesLabel = orderModal.querySelector(".design-images-label");
    const designDetailsInput = orderForm.details;
    const designDetailsCount = orderModal.querySelector(".design-details-count");
    const formError = orderForm.querySelector(".debug-form-error");
    let selectedImages = [];
    let imageSelectionVersion = 0;
    let pendingOrderData = null;
    let discardTargetModal = null;
    const discardModal = createElement("div", "debug-modal");
    discardModal.innerHTML = `
      <div class="debug-modal-card debug-discard-card" role="dialog" aria-modal="true" aria-labelledby="discard-order-title">
        <button class="debug-modal-close discard-cancel" type="button" aria-label="Keep editing">&times;</button>
        <div class="debug-discard-icon" aria-hidden="true">!</div>
        <h2 id="discard-order-title">Discard this order?</h2>
        <p class="debug-discard-message">Exiting will discard this order and delete all details and uploaded files.</p>
        <div class="debug-discard-actions">
          <button class="debug-secondary-button discard-cancel" type="button">Keep editing</button>
          <button class="debug-primary-button discard-confirm" type="button">Discard order</button>
        </div>
      </div>`;
    document.body.appendChild(discardModal);

    const updateEmailNote = () => {
      emailNote.textContent =
        `Printing details and further order clarifications will be sent to your account email: ${currentUser.email}`;
    };
    const updateDesignDetailsCount = () => {
      designDetailsCount.textContent = `${designDetailsInput.value.length} / ${designDetailsInput.maxLength} characters`;
    };

    const updateProductFields = () => {
      const hasProductType = Boolean(productTypeInput.value);
      const isSelectedDesign = Boolean(orderForm.dataset.selectedDesign);
      const isKeychain = productTypeInput.value.trim().toLowerCase() === "keychain";
      const isMetalEarring = productTypeInput.value.trim().toLowerCase() === "metal-earrings";
      const isMetalRing = productTypeInput.value.trim().toLowerCase() === "metal-rings";
      const isMetalBracelet = productTypeInput.value.trim().toLowerCase() === "metal-bracelets";
      const accessoryDimensions = orderForm.querySelector(".accessory-dimensions");
      const showDimensions = hasProductType && isSelectedDesign;
      accessoryDimensions.hidden = !showDimensions;
      accessoryDimensions.querySelectorAll("input").forEach((input) => {
        input.required = showDimensions;
      });
      braceletProcessNote.hidden = !(showDimensions && isMetalBracelet);
      const showHoleDimensions = showDimensions && (isKeychain || isMetalEarring || isMetalRing);
      const holeLabelPrefix = isKeychain
        ? "Keyring hole"
        : isMetalEarring
          ? "Earring hole"
          : isMetalRing
            ? "Ring hole"
            : "Hole";
      holeDiameterLabel.textContent = `${holeLabelPrefix} diameter (mm)`;
      holeThicknessLabel.textContent = `${holeLabelPrefix} thickness (mm)`;
      keyringDimensions.hidden = !showHoleDimensions;
      keyringDimensions.querySelectorAll("input").forEach((input) => {
        input.required = showHoleDimensions;
      });
    };
    dimensionInputs.forEach((input) => {
      input.inputMode = "decimal";
      input.addEventListener("keydown", (event) => {
        if (["e", "E", "+", "-"].includes(event.key)) event.preventDefault();
      });
      input.addEventListener("input", () => {
        const numericValue = input.value.replace(/[^0-9.]/g, "");
        const decimalIndex = numericValue.indexOf(".");
        const sanitizedValue = decimalIndex === -1
          ? numericValue
          : `${numericValue.slice(0, decimalIndex + 1)}${numericValue.slice(decimalIndex + 1).replace(/\./g, "")}`;
        if (input.value !== sanitizedValue) input.value = sanitizedValue;
      });
    });
    const clearOrderDraft = () => {
      orderForm.reset();
      formError.textContent = "";
      updateDesignDetailsCount();
      delete orderForm.dataset.selectedDesign;
      selectedImages = [];
      imageSelectionVersion += 1;
      preview.innerHTML = "";
      orderTitle.textContent = "Start a custom order";
      selectedDesignPreview.hidden = true;
      selectedDesignImage.removeAttribute("src");
      orderModal.querySelector(".order-modal-card").classList.remove("has-selected-design");
      measurementNote.hidden = false;
      braceletProcessNote.hidden = true;
      widthLabel.textContent = "Width (mm)";
      thicknessLabel.textContent = "Thickness (mm)";
      designImagesLabel.textContent = "Design images (optional)";
      productTypeInput.readOnly = false;
      productTypeInput.removeAttribute("readonly");
      productTypeInput.setAttribute("aria-readonly", "false");
      updateProductFields();
    };
    const hasOrderDraft = () =>
      Boolean(
        orderForm.dataset.selectedDesign ||
          orderForm.title.value.trim() ||
          productTypeInput.value.trim() ||
          orderForm.details.value.trim() ||
          orderForm.address.value.trim() ||
          orderForm.length.value ||
          orderForm.width.value ||
          orderForm.thickness.value ||
          orderForm.holeDiameter.value ||
          orderForm.holeThickness.value ||
          imageInput.files.length ||
          modelFileInput.files.length ||
          selectedImages.length
      );
    const requestDiscard = (sourceModal = null) => {
      discardTargetModal = sourceModal;
      openModal(discardModal);
    };
    const requestOrderClose = () => {
      if (hasOrderDraft()) {
        requestDiscard();
        return;
      }
      clearOrderDraft();
      closeModal(orderModal);
    };
    productTypeInput.addEventListener("change", updateProductFields);
    designDetailsInput.addEventListener("input", updateDesignDetailsCount);
    updateProductFields();
    updateDesignDetailsCount();

    orderModal.querySelector(".debug-modal-close").addEventListener("click", requestOrderClose);
    orderModal.addEventListener("click", (event) => {
      if (event.target === orderModal) requestOrderClose();
    });
    discardModal.querySelectorAll(".discard-cancel").forEach((button) => {
      button.addEventListener("click", () => closeModal(discardModal));
    });
    discardModal.querySelector(".discard-confirm").addEventListener("click", () => {
      clearOrderDraft();
      pendingOrderData = null;
      closeModal(discardModal);
      closeModal(orderModal);
      if (discardTargetModal) closeModal(discardTargetModal);
      discardTargetModal = null;
    });
    discardModal.addEventListener("click", (event) => {
      if (event.target === discardModal) closeModal(discardModal);
    });
    [customConfirmModal, designConfirmModal].forEach((confirmModal) => {
      confirmModal.querySelector(".debug-modal-close").addEventListener("click", () => requestDiscard(confirmModal));
      confirmModal.addEventListener("click", (event) => {
        if (event.target === confirmModal) requestDiscard(confirmModal);
      });
    });

    imageInput.addEventListener("change", async () => {
      const selectionVersion = ++imageSelectionVersion;
      selectedImages = [];
      preview.innerHTML = "";
      const files = Array.from(imageInput.files).slice(0, 6);
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        if (file.size > 2 * 1024 * 1024) {
          showNotice(`${file.name} is larger than 2 MB and was skipped.`);
          continue;
        }
        const dataUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });
        if (selectionVersion !== imageSelectionVersion) return;
        selectedImages.push({ name: file.name, dataUrl });
        const image = document.createElement("img");
        image.src = dataUrl;
        image.alt = file.name;
        preview.appendChild(image);
      }
    });

    document.querySelectorAll(".custom-order-trigger").forEach((trigger) => {
      trigger.addEventListener("click", (event) => {
        event.preventDefault();
        if (!currentUser) {
          showNotice("You must sign in before you can start an order.");
          if (trigger.classList.contains("menu-order-button")) {
            delete trigger.dataset.designTitle;
            delete trigger.dataset.productType;
            delete trigger.dataset.designImage;
          }
          return;
        }
        updateEmailNote();
        const designTitle = trigger.dataset.designTitle;
        formError.textContent = "";
        clearOrderDraft();
        if (designTitle) {
          const productType = trigger.dataset.productType || "";
          orderTitle.textContent = "Add more details";
          selectedDesignImage.src = `images/catalog/${trigger.dataset.designImage}`;
          selectedDesignImage.alt = designTitle;
          selectedDesignPreview.hidden = false;
          orderModal.querySelector(".order-modal-card").classList.add("has-selected-design");
          measurementNote.hidden = true;
          widthLabel.textContent = "Width (mm)";
          thicknessLabel.textContent = "Height (mm)";
          designImagesLabel.textContent = "Design images (optional)";
          productTypeInput.value = productType.charAt(0).toUpperCase() + productType.slice(1);
          productTypeInput.readOnly = true;
          productTypeInput.setAttribute("readonly", "");
          productTypeInput.setAttribute("aria-readonly", "true");
          orderForm.title.value = designTitle;
          orderForm.details.value = "Based on this design.";
          updateDesignDetailsCount();
          orderForm.dataset.selectedDesign = designTitle;
          updateProductFields();
        } else {
          orderTitle.textContent = "Start a custom order";
          selectedDesignPreview.hidden = true;
          selectedDesignImage.removeAttribute("src");
          orderModal.querySelector(".order-modal-card").classList.remove("has-selected-design");
          measurementNote.hidden = false;
          widthLabel.textContent = "Width (mm)";
          thicknessLabel.textContent = "Thickness (mm)";
          designImagesLabel.textContent = "Design images (optional)";
        }
        openModal(orderModal);
        if (trigger.classList.contains("menu-order-button")) {
          delete trigger.dataset.designTitle;
          delete trigger.dataset.productType;
          delete trigger.dataset.designImage;
        }
      });
    });

    orderForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const formError = orderForm.querySelector(".debug-form-error");
      formError.textContent = "";
      const title = orderForm.title.value.trim();
      const details = orderForm.details.value.trim();
      const address = orderForm.address.value.trim();
      const productType = productTypeInput.value;
      const length = orderForm.length.value;
      const width = orderForm.width.value;
      const thickness = orderForm.thickness.value;
      const holeDiameter = orderForm.holeDiameter.value;
      const holeThickness = orderForm.holeThickness.value;
      const isSelectedDesign = Boolean(orderForm.dataset.selectedDesign);
      const hasHoleMeasurements = isSelectedDesign && ["keychain", "metal-earrings", "metal-rings"].includes(productType.trim().toLowerCase());
      if (
        !title ||
        !details ||
        !address ||
        !productType ||
        (isSelectedDesign && (!length || !width || !thickness)) ||
        (hasHoleMeasurements && (!holeDiameter || !holeThickness))
      ) {
        formError.textContent = "Please complete all required order fields.";
        return;
      }
      const modelFile = modelFileInput.files[0];
      if (modelFile && modelFile.size > 10 * 1024 * 1024) {
        formError.textContent = "The 3D modeled file must be 10 MB or smaller.";
        return;
      }
      const modelData = modelFile
        ? {
            name: modelFile.name,
            type: modelFile.type,
            dataUrl: await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.readAsDataURL(modelFile);
            }),
          }
        : null;
      // In choose-this-design mode, the second and third values are labeled
      // Width and Height in the form; the regular mode labels them Width and
      // Thickness. Their stored order remains length x second x third.
      const dimensions = isSelectedDesign
        ? `${length} x ${width} x ${thickness} mm`
        : "Not provided";
      const holeMeasurements = hasHoleMeasurements
        ? `${holeDiameter} mm diameter x ${holeThickness} mm thickness`
        : "Not applicable";
      const selectedDesign = orderForm.dataset.selectedDesign || "Custom design";
      pendingOrderData = {
        id: `CB-${Date.now().toString(36).toUpperCase()}`,
        title,
        details,
        address,
        productType,
        selectedDesign,
        dimensions,
        holeMeasurements,
        images: selectedImages,
        modelFile: modelData,
        ownerEmail: currentUser.email,
        status: "Received",
        createdAt: new Date().toISOString(),
      };

      const confirmModal = isSelectedDesign ? designConfirmModal : customConfirmModal;
      const summary = confirmModal.querySelector(".order-confirm-summary");
      const measurementSummary = isSelectedDesign
        ? `
        <div><strong>Measurements:</strong><span data-summary-field="measurements"></span></div>
        ${hasHoleMeasurements ? '<div><strong>Hole measurements:</strong><span data-summary-field="holeMeasurements"></span></div>' : ""}`
        : "";
      const orderTypeSummary = !isSelectedDesign
        ? '<div><strong>Order type:</strong><span data-summary-field="orderType">Custom order</span></div>'
        : "";
      summary.innerHTML = `
        <div><strong>Title:</strong><span data-summary-field="title"></span></div>
        <div><strong>Account email:</strong><span data-summary-field="email"></span></div>
        ${orderTypeSummary}
        <div><strong>Design details:</strong><span data-summary-field="details"></span></div>
        <div><strong>Design type:</strong><span data-summary-field="productType"></span></div>
        ${measurementSummary}
        <div><strong>Mailing address:</strong><span data-summary-field="address"></span></div>
        <div><strong>Images:</strong><span data-summary-field="images"></span></div>
        <div><strong>3D model:</strong><span data-summary-field="modelFile"></span></div>`;
      const summaryValue = (field) => summary.querySelector(`[data-summary-field="${field}"]`);
      summaryValue("title").textContent = title;
      summaryValue("email").textContent = currentUser.email;
      summaryValue("details").textContent = details;
      summaryValue("productType").textContent = productType.trim().toLowerCase() === "bracelet" ? "Flexi bracelet" : productType;
      if (isSelectedDesign) {
        summaryValue("measurements").textContent = dimensions;
        if (hasHoleMeasurements) summaryValue("holeMeasurements").textContent = holeMeasurements;
      }
      summaryValue("address").textContent = address;
      summaryValue("images").textContent =
        selectedImages.length ? selectedImages.map((image) => image.name).join(", ") : "No images added";
      summaryValue("modelFile").textContent = modelFile ? modelFile.name : "No 3D model attached";

      closeModal(orderModal);
      openModal(confirmModal);
    });

    [customConfirmModal, designConfirmModal].forEach((confirmModal) => {
      confirmModal.querySelector(".edit-order").addEventListener("click", () => {
        closeModal(confirmModal);
        openModal(orderModal);
      });

      confirmModal.querySelector(".confirm-order").addEventListener("click", () => {
        if (!pendingOrderData) return;
        const orders = readJson(ORDERS_KEY) || [];
        orders.push(pendingOrderData);
        try {
          writeJson(ORDERS_KEY, orders);
          closeModal(confirmModal);
          showNotice(
            `Custom order confirmed. Printing updates will be sent to ${pendingOrderData.ownerEmail}.`
          );
        } catch {
          showNotice("The order is too large to store for this session. Try fewer or smaller images.");
        }
        pendingOrderData = null;
        clearOrderDraft();
      });
    });
  }

  function setupMenuGalleries() {
    document.querySelectorAll(".menu-gallery-shell").forEach((galleryShell) => {
      const gallery = galleryShell.querySelector(".menu-gallery");
      galleryShell.querySelectorAll(".gallery-scroll").forEach((button) => {
        button.addEventListener("click", () => {
          const direction = Number(button.dataset.direction);
          gallery.scrollBy({
            left: direction * Math.max(gallery.clientWidth * 0.8, 280),
            behavior: "smooth",
          });
        });
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUi);
  } else {
    buildUi();
  }
})();
