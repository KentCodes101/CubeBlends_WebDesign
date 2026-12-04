const catalogProducts = {
  figurines: { label: "Figurines", products: [["Stormtrooper Figurine", "figurine-stormtrooper.jpg", "Stormtrooper figurine"], ["Sherma Figurine", "figurine-sherma.jpg", "Sherma figurine"]] },
  desk: { label: "Desk Organizers", products: [["Mint Desk Organizer", "desk-organizer-mint.jpg", "Mint desk organizer"], ["Blue Desk Organizer", "desk-organizer-blue.jpg", "Blue desk organizer"], ["Black Desk Organizer", "desk-organizer-black.jpg", "Black desk organizer"]] },
  kitchen: { label: "Kitchen Organizers", products: [["Utensil Organizer", "kitchen-utensil-organizer.jpg", "Kitchen utensil organizer"], ["Modern Utensil Holder", "kitchen-utensil-holder-modern-2spacer.jpg", "Modern kitchen utensil holder"], ["Sink Caddy", "kitchen-sink-caddy-3spacer.jpg", "Kitchen sink caddy"]] },
  keychain: { label: "Keychain", products: [["Car 3D", "Car3D_Accessory.jpg", "Car 3D keychain"], ["Dragon 3D", "Dragon3D_Accessory.jpg", "Dragon 3D keychain"], ["Hexagon Flurry 3D", "HexagonFlurry3D_Accessory.jpg", "Hexagon Flurry 3D keychain"], ["Standard Name Keychain", "keychain-names-standard.jpg", "Standard name keychain"], ["Custom Name Keychain", "keychain-name-tags-custom.jpg", "Custom name keychain"]] },
  "metal-bracelets": { label: "Metal Bracelets", products: [["Metal 3D Bracelet", "MetalBracelets3D_Accessory.jpg", "Metal 3D bracelet"], ["Morph Silver Bracelet", "metal-bracelet-morph-silver.jpg", "Silver metal bracelet"]] },
  "metal-earrings": { label: "Metal earrings", products: [["Silver Geometric Earrings", "metal-earrings-silver-geometric.jpg", "Silver geometric metal earrings"], ["Gunmetal Spiral Earrings", "metal-earrings-gunmetal-spiral.jpg", "Gunmetal spiral metal earrings"]] },
  "metal-rings": { label: "Metal rings", products: [["Triangulated Stainless Ring", "metal-ring-triangulated-stainless.jpeg", "Triangulated stainless steel ring"], ["Dark Steel Ring", "metal-ring-dark-steel.jpeg", "Dark steel metal ring"]] }
};

document.addEventListener("DOMContentLoaded", () => {
  const picker = document.querySelector(".category-picker");
  const results = document.querySelector(".catalog-results");
  const grid = document.querySelector(".product-grid");
  const heading = document.querySelector("#selected-category-heading");
  const categoryList = document.querySelector(".category-list");
  const initialCategoryMarkup = categoryList.innerHTML;
  function bindParentControls() {
    document.querySelectorAll("[data-category-parent]").forEach((parent) => parent.addEventListener("click", () => {
      const list = document.querySelector(`#${parent.getAttribute("aria-controls")}`);
      const expanded = parent.getAttribute("aria-expanded") === "true";
      parent.setAttribute("aria-expanded", String(!expanded)); list.hidden = expanded;
    }));
  }
  function bindCategoryButtons() {
    document.querySelectorAll("[data-category]").forEach((button) => button.addEventListener("click", () => showCategory(button.dataset.category)));
  }
  function showCategory(category) {
    const selected = catalogProducts[category]; if (!selected) return;
    const designType = category === "figurines"
      ? "figurine"
      : category === "desk"
        ? "desk organizer"
        : category === "kitchen"
          ? "kitchen organizer"
          : category;
    heading.textContent = selected.label;
    grid.innerHTML = selected.products.map(([name, image, alt], index) => `<article class="product-card" style="--card-index: ${index}"><img src="images/catalog/${image}" alt="${alt}" /><div class="product-card-body"><h3>${name}</h3><a class="menu-card-action custom-order-trigger" href="#" data-product-type="${designType}" data-design-title="${name}" data-design-image="${image}">Choose this design</a></div></article>`).join("");
    grid.querySelectorAll(".custom-order-trigger").forEach((trigger) => trigger.addEventListener("click", (event) => {
      event.preventDefault();
      const orderTrigger = document.querySelector(".menu-order-button");
      orderTrigger.dataset.productType = trigger.dataset.productType;
      orderTrigger.dataset.designTitle = trigger.dataset.designTitle;
      orderTrigger.dataset.designImage = trigger.dataset.designImage;
      orderTrigger.click();
    }));
    categoryList.innerHTML = `<button class="category-button selected-category-button" type="button" aria-current="true"><span>${selected.label}</span><span class="category-arrow" aria-hidden="true">✓</span></button>`;
    picker.classList.add("category-picker-selected"); results.hidden = false;
    requestAnimationFrame(() => results.classList.add("catalog-results-visible"));
    results.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  bindParentControls();
  bindCategoryButtons();
  document.querySelector(".back-to-categories").addEventListener("click", () => {
    results.classList.remove("catalog-results-visible"); picker.classList.remove("category-picker-selected");
    setTimeout(() => {
      results.hidden = true;
      categoryList.innerHTML = initialCategoryMarkup;
      bindParentControls();
      bindCategoryButtons();
      picker.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 380);
  });
});
