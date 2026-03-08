/**
 * Django Admin — dynamic user type form
 * Shows/hides Student / Advisor / Manager fieldset sections based on the
 * user_type dropdown selection.
 */
(function () {
  "use strict";

  // CSS class names used on the <fieldset> elements in add_fieldsets / fieldsets
  var SECTION_CLASSES = {
    student: "student-fields",
    advisor: "advisor-fields",
    manager: "manager-fields",
  };

  function getSectionEl(cls) {
    // Django admin wraps each fieldset in <fieldset class="module ...">
    return document.querySelector("fieldset." + cls);
  }

  function applyVisibility(selectedType) {
    Object.keys(SECTION_CLASSES).forEach(function (type) {
      var el = getSectionEl(SECTION_CLASSES[type]);
      if (!el) return;
      el.style.display = type === selectedType ? "" : "none";
    });
  }

  function init() {
    var sel = document.getElementById("id_user_type");
    if (!sel) return; // not on a user form page

    // Apply on load
    applyVisibility(sel.value);

    // Re-apply on change
    sel.addEventListener("change", function () {
      applyVisibility(this.value);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    // Already loaded (e.g. deferred script)
    init();
  }
})();
