export const CATS = [
  { key: "Component Libraries", slug: "components", label: "Component libraries", short: "Components", file: "component-libraries.md" },
  { key: "Design Systems", slug: "systems", label: "Design systems", short: "Systems", file: "design-systems.md" },
  { key: "Design Inspiration", slug: "inspiration", label: "Design inspiration", short: "Inspiration", file: "design-inspiration.md" },
  { key: "Developer Tools", slug: "tools", label: "Developer tools", short: "Tools", file: "developer-tools.md" },
  { key: "Prompts", slug: "prompts", label: "Prompts", short: "Prompts", file: "prompts.md" },
];

export function categoryPath(category) {
  return category ? `/${category.slug}/` : "/";
}

export const origin = "https://design.ghuf.app";

export function pageMetadata(category, count) {
  const url = origin + categoryPath(category);
  const title = category ? `${category.label} | Curated Design` : "Curated Design | Design Tools Directory";
  const description = category
    ? `Explore ${count} curated ${category.label.toLowerCase()} with short descriptions and direct links to the original resources.`
    : `Browse ${count} design resources across component libraries, design systems, UI inspiration, developer tools and AI prompts.`;
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage",
    name: title, url, description, inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: "Curated Design", url: origin + "/" },
  };
  return { title, description, url, schema };
}
