// Seasonal hero banner. Each season has several photos; the banner moves to the
// next one every day. To change a season, just add or remove entries here.
// `position` is the vertical crop (0% = top, 100% = bottom) that keeps the dog
// in view, since the banner is much wider than the photos.
const HERO_IMAGES = {
  winter: [
    { id: "photo-1526137966266-60618b40bcd4", position: "50%", alt: "Corgi walking through falling snow" },
    { id: "photo-1641930341438-6cd3482dc4a5", position: "55%", alt: "Husky resting in deep snow" },
    { id: "photo-1643294222802-199af38ff5fb", position: "52%", alt: "Dog in a sweater on a snowy forest walk" },
    { id: "photo-1544303607-9ec7e32551a3", position: "35%", alt: "Red retriever on a leash in the snow" },
  ],
  spring: [
    { id: "photo-1778655700789-d74332a0309f", position: "50%", alt: "Small white dog among cherry blossoms" },
    { id: "photo-1677433849594-395cee7b5deb", position: "48%", alt: "Beagle puppy among yellow flowers" },
    { id: "photo-1693058010238-97b3001d7399", position: "38%", alt: "Happy dog running through a spring meadow" },
    { id: "photo-1776147589665-7eaa2bbc7e2e", position: "27%", alt: "Corgi sitting among wildflowers" },
  ],
  summer: [
    { id: "photo-1749070481590-f3cececabd0e", position: "52%", alt: "Corgi running across a sunny park" },
    { id: "photo-1641147015813-7025d4fb306e", position: "30%", alt: "Golden retriever running on the beach" },
    { id: "photo-1619754226711-70ab984d068a", position: "25%", alt: "Basset hound bounding over sunlit grass" },
    { id: "photo-1676474105430-2de52ade7422", position: "30%", alt: "Shaggy dog running along the shore" },
  ],
  fall: [
    { id: "photo-1781458677941-e7c3d3d1aabf", position: "88%", alt: "Family walking their dog on a leafy forest path" },
    { id: "photo-1607695164466-9526445b8f0b", position: "42%", alt: "Golden retriever on an autumn walk" },
    { id: "photo-1670340554792-ee80cd6f7cde", position: "72%", alt: "Spotted dog exploring fallen leaves" },
  ],
};

function seasonFor(date) {
  const month = date.getMonth(); // 0 = January
  if (month === 11 || month <= 1) return "winter";
  if (month <= 4) return "spring";
  if (month <= 7) return "summer";
  return "fall";
}

function heroImageFor(date) {
  const images = HERO_IMAGES[seasonFor(date)];
  return images[(date.getDate() - 1) % images.length];
}

(function showSeasonalHero() {
  const image = heroImageFor(new Date());
  const img = document.querySelector(".hero-img");
  img.style.objectPosition = `50% ${image.position}`;
  img.alt = image.alt;
  img.src = `https://images.unsplash.com/${image.id}?w=1600&q=80&fm=jpg`;
})();
