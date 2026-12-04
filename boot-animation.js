(function () {
  const animatedSelectors = [
    ".navbar > *:not(.account-actions)",
    "main > *",
    ".site-footer > *",
    ".contact-details > *",
    ".reviews-section > *",
    ".account-card",
    ".catalog-card",
    ".review-card",
    ".category-button",
    ".contact-card",
    ".about-values article",
    ".process-line > div"
  ];

  function startBootAnimation() {
    const elements = [...new Set(
      animatedSelectors.flatMap((selector) => [...document.querySelectorAll(selector)])
    )].filter((element) => !element.closest("[hidden]"));

    elements.forEach((element, index) => {
      element.classList.add("boot-item");
      element.style.setProperty("--boot-delay", `${Math.min(index * 55, 770)}ms`);
    });

    requestAnimationFrame(() => document.body.classList.add("boot-animation-ready"));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startBootAnimation, { once: true });
  } else {
    startBootAnimation();
  }
})();
