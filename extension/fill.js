// Fills a form with the user's own details. It never presses a button, never ticks a box and
// never answers a question about the user: whatever it does not recognise is left and listed.
(() => {
  const words = (value) =>
    String(value || "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

  // Fields that mention a name, email or place but are about something or someone else.
  const NOT_MINE =
    /\b(refer\w*|emergency|manager|recruiter|spouse|relative|friend|colleague|company|employer|organi[sz]ation|school|university|college|salary|compensation|password|captcha|search|user ?name|preferred|middle|maiden|nick ?name|pronounc\w*|pronouns?|extension|country code|relocat\w*|willing|authori[sz]\w*|visa|sponsor\w*|gender|race|ethnic\w*|disab\w*|veteran|birth|job|position|title)\b/;

  function classifyText(value) {
    const label = words(value);
    if (!label || label.length > 80 || NOT_MINE.test(label)) return "";
    if (/\b(cover letter|motivation letter|letter of motivation)\b/.test(label)) return "letter";
    if (/\be ?mail\b/.test(label)) return "email";
    if (/\b(phone|mobile|telephone|cell)\b/.test(label)) return "phone";
    if (/\blinked ?in\b/.test(label)) return "linkedin";
    if (/\bgit ?hub\b/.test(label)) return "github";
    if (/\b(portfolio|website|personal site)\b/.test(label)) return "website";
    if (/\b(first|given|fore) ?name\b/.test(label)) return "first";
    if (/\b(last|family) ?name\b|\bsurname\b/.test(label)) return "last";
    if (/^(your |full |legal |candidate |applicant |systemfield )*name( required)?$/.test(label)) return "name";
    if (/^(your |current )*(city|town)( required)?$/.test(label)) return "city";
    if (/^(your |current )*(location|city (and|or)? ?country)( required)?$/.test(label)) return "place";
    if (/^(your |current )*country( of residence)?( required)?$/.test(label)) return "country";
    return "";
  }

  function classifyFile(value) {
    const label = words(value);
    if (/\b(autofill|auto fill|parse|import)\b/.test(label)) return "";
    if (/\b(cover|motivation)( ?letter)?\b/.test(label)) return "letterPdf";
    if (/\b(resume|cv|curriculum vitae)\b/.test(label)) return "cvPdf";
    return "";
  }

  const AUTOCOMPLETE = { name: "name", "given-name": "first", "family-name": "last", email: "email", tel: "phone", "address-level2": "city", "country-name": "country" };

  const byIds = (root, ids) =>
    String(ids || "").split(/\s+/).filter(Boolean).map((id) => root.getElementById?.(id)?.textContent || "").join(" ");

  function labelOf(field) {
    const own = [...(field.labels || [])].map((label) => label.textContent).join(" ");
    return (own.trim() || byIds(field.getRootNode(), field.getAttribute("aria-labelledby")).trim() || field.getAttribute("aria-label") || "").trim();
  }

  function groupOf(field) {
    const group = field.closest("fieldset, [role=group]");
    if (!group) return "";
    return group.querySelector("legend")?.textContent || byIds(field.getRootNode(), group.getAttribute("aria-labelledby")) || group.getAttribute("aria-label") || "";
  }

  // A text field people cannot see is a trap for robots or belongs to the page itself.
  function visible(field) {
    if (field.closest("[aria-hidden=true], [hidden], [inert]")) return false;
    const box = field.getBoundingClientRect();
    if (box.width < 8 || box.height < 8 || box.right <= 0 || box.bottom + window.scrollY <= 0) return false;
    if (field.checkVisibility && !field.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    return true;
  }

  function* fields(root) {
    for (const element of root.querySelectorAll("*")) {
      if (element.matches("input, textarea, select")) yield element;
      if (element.shadowRoot) yield* fields(element.shadowRoot);
    }
  }

  const announce = (field) => {
    field.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    field.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    field.style.outline = "2px solid #8b5cf6";
  };

  const asFile = (base64, name) =>
    new File([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], name, { type: "application/pdf" });

  const tidy = (value) => value.replace(/\s+/g, " ").replace(/[\s*:]+$/, "").trim().slice(0, 90);

  function fill(pack) {
    const { person } = pack;
    const [first, ...others] = person.name.split(/\s+/).filter(Boolean);
    const values = {
      ...person,
      first: first || "",
      last: others.join(" "),
      place: [person.city, person.country].filter(Boolean).join(", "),
      letter: pack.letter,
    };
    const safe = person.name.replace(/[^\p{L}\p{M}\p{N} .'-]+/gu, "").trim() || "Candidate";
    const files = {
      cvPdf: pack.cvPdf && [pack.cvPdf, `${safe} - CV.pdf`],
      letterPdf: pack.letterPdf && [pack.letterPdf, `${safe} - Cover letter.pdf`],
    };
    const NAMES = { name: "Name", first: "First name", last: "Last name", email: "Email", phone: "Phone", city: "City", place: "Location", country: "Country", linkedin: "LinkedIn", github: "GitHub", website: "Website", letter: "Cover letter text", cvPdf: "CV", letterPdf: "Cover letter file" };

    const filled = [];
    const left = [];
    const groups = new Set();
    const attached = new Set();
    const all = [...fields(document)];

    // Files first: some sites read the CV and fill boxes from it, and those are then left alone.
    for (const field of all) {
      if (field.type !== "file" || field.disabled || field.files.length) continue;
      const kind = classifyFile([labelOf(field), groupOf(field), field.name, field.id].join(" "));
      if (!kind || !files[kind] || attached.has(kind)) continue;
      if (field.accept && !/pdf|\*\/\*/i.test(field.accept)) continue;
      const transfer = new DataTransfer();
      transfer.items.add(asFile(...files[kind]));
      field.files = transfer.files;
      if (!field.files.length) continue;
      attached.add(kind);
      announce(field);
      filled.push(NAMES[kind]);
    }

    for (const field of all) {
      if (field.type === "file" || !visible(field) || field.disabled || field.readOnly) continue;
      const label = labelOf(field);
      const isText = field.matches("textarea") || ["text", "email", "tel", "url", ""].includes(field.type);

      // A suggestion list only accepts a choice made by hand.
      const isList = field.getAttribute("role") === "combobox" || field.getAttribute("aria-autocomplete") === "list";
      if (isText && !isList && !field.value.trim()) {
        const kind =
          (label && classifyText(label)) ||
          (!label && classifyText(field.placeholder || field.name || field.id)) ||
          (NOT_MINE.test(words(label)) ? "" : AUTOCOMPLETE[String(field.autocomplete || "").split(" ").pop()]) ||
          "";
        const value = values[kind] || "";
        const fits = field.maxLength < 0 || value.length <= field.maxLength;
        // Letters go only in big boxes, and nothing else goes in one.
        if (value && fits && (kind === "letter") === field.matches("textarea")) {
          field.value = value;
          announce(field);
          if (field.value) {
            filled.push(NAMES[kind]);
            continue;
          }
        }
      }

      const choice = field.type === "radio" || field.type === "checkbox";
      const name = tidy((choice && groupOf(field)) || label || field.placeholder || field.name || "");
      const required = field.required || field.getAttribute("aria-required") === "true" || /\*\s*$/.test(label);
      if (!required || !name) continue;
      if (choice) {
        const key = `${field.type}:${field.name || name}`;
        if (groups.has(key)) continue;
        groups.add(key);
        if (!all.some((other) => other.type === field.type && other.name === field.name && other.checked)) left.push(name);
      } else if (!field.value?.trim()) {
        left.push(name);
      }
    }
    return { filled: [...new Set(filled)], left: [...new Set(left)].slice(0, 25), fields: all.length };
  }

  globalThis.JobPilotFill = { classifyText, classifyFile, fill };
})();
