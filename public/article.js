// Article text is plain text with a few simple conventions:
//   blank line = new paragraph    "- item"  = bullet     "## text" = heading
//   "1. item"  = numbered list    **text**  = bold
// Everything is added as text nodes, so article text can never inject HTML.
function appendInline(parent, text) {
  text.split(/\*\*(.+?)\*\*/).forEach((part, i) => {
    if (i % 2) {
      const strong = document.createElement("strong");
      strong.textContent = part;
      parent.appendChild(strong);
    } else if (part) {
      parent.appendChild(document.createTextNode(part));
    }
  });
}

function renderArticleBody(container, text) {
  let block = null; // the paragraph or list currently being filled

  function openBlock(tag) {
    if (!block || block.tagName !== tag) {
      block = document.createElement(tag);
      container.appendChild(block);
    }
    return block;
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const heading = line.match(/^#{1,3}\s+(.+)/);
    const bullet = line.match(/^[-*\u2022]\s+(.+)/);
    const numbered = line.match(/^(\d+)[.)]\s+(.+)/);

    if (!line) {
      // A blank line ends a paragraph; lists may have blank lines between items
      if (block?.tagName === "P") block = null;
    } else if (heading) {
      block = null;
      appendInline(openBlock("H2"), heading[1]);
      block = null;
    } else if (bullet || numbered) {
      const list = openBlock(bullet ? "UL" : "OL");
      if (numbered && !list.children.length) list.start = Number(numbered[1]);
      const item = document.createElement("li");
      appendInline(item, bullet ? bullet[1] : numbered[2]);
      list.appendChild(item);
    } else {
      const p = openBlock("P");
      if (p.childNodes.length) p.appendChild(document.createElement("br"));
      appendInline(p, line);
    }
  }
}

async function loadArticle() {
  const status = document.getElementById("articleStatus");
  const id = new URLSearchParams(location.search).get("id");
  try {
    if (!id) throw new Error("Article not found");
    const res = await fetch(`/api/articles/${encodeURIComponent(id)}`);
    const article = await res.json();
    if (!res.ok) throw new Error(article.error);

    document.title = `${article.title} - PawMish`;
    document.getElementById("articleTitle").textContent = article.title;
    document.getElementById("articleDate").textContent = new Date(article.created).toLocaleDateString("en-US", {
      month: "long", day: "numeric", year: "numeric",
    });
    document.getElementById("articleImage").src = article.imageUrl;
    renderArticleBody(document.getElementById("articleBody"), article.body);
    document.getElementById("article").style.display = "";
    status.style.display = "none";
  } catch (err) {
    status.textContent = err.message || "Could not load this article.";
  }
}

loadArticle();
