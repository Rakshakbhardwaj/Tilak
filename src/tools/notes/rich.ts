const OK = new Set(["B","STRONG","I","EM","U","S","STRIKE","H1","H2","UL","OL","LI","DIV","P","BR","SPAN","FONT","INPUT"]);

// Keeps only safe tags, so stored or pasted HTML can never run code
export function sanitize(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const walk = (node: Element) => {
    for (const el of Array.from(node.children)) {
      if (!OK.has(el.tagName)) { el.remove(); continue; }
      if (el.tagName === "INPUT" && el.getAttribute("type") !== "checkbox") { el.remove(); continue; }
      for (const a of Array.from(el.attributes)) {
        const n = a.name.toLowerCase();
        const keep =
          (el.tagName === "FONT" && n === "color") ||
          (el.tagName === "INPUT" && (n === "type" || n === "checked")) ||
          (n === "style" && /^color:\s*[#\w(),.\s%]+;?$/i.test(a.value.trim()));
        if (!keep) el.removeAttribute(a.name);
      }
      walk(el);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Old plain-text notes and new HTML notes both load correctly
export function toHtml(body: string) {
  if (/<(b|i|u|s|h1|h2|ul|ol|li|div|p|br|span|font|input)[\s>/]/i.test(body)) return sanitize(body);
  return esc(body).replace(/\n/g, "<br>");
}

export function toText(html: string) {
  return new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";
}

export function wordCount(html: string) {
  return toText(html).trim().split(/\s+/).filter(Boolean).length;
}