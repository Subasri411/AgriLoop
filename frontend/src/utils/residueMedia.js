import heroFarmImg from '../assets/hero-farm.jpg';
import riceStrawImg from '../assets/rice-straw.jpg';
import wheatStrawImg from '../assets/wheat-straw.jpg';
import sugarcaneBagasseImg from '../assets/sugarcane-bagasse.jpg';
import coconutResidueImg from '../assets/coconut-residue.jpg';
import cornStoverImg from '../assets/corn-stover.jpg';
import sustainabilityFarmImg from '../assets/sustainability-farm.jpg';

export const HERO_AGRICULTURE_IMAGE = heroFarmImg;

export const AUTH_AGRICULTURE_IMAGE = sustainabilityFarmImg;

export const SUSTAINABILITY_IMAGE = sustainabilityFarmImg;

export const FALLBACK_AGRICULTURE_IMAGE = heroFarmImg;

const CATEGORY_PHOTOS = [
  {
    keywords: ['rice', 'paddy', 'husk'],
    url: riceStrawImg,
  },
  {
    keywords: ['wheat', 'straw', 'barley', 'hay'],
    url: wheatStrawImg,
  },
  {
    keywords: ['sugarcane', 'bagasse', 'cane'],
    url: sugarcaneBagasseImg,
  },
  {
    keywords: ['coconut', 'coir', 'shell', 'husk'],
    url: coconutResidueImg,
  },
  {
    keywords: ['corn', 'maize', 'stover', 'cob'],
    url: cornStoverImg,
  },
  {
    keywords: ['cotton', 'stalk', 'wood', 'biomass'],
    url: sustainabilityFarmImg,
  },
];

export function getResidueImage(residueType) {
  const normalized = String(residueType || '').toLowerCase();
  const match = CATEGORY_PHOTOS.find((entry) =>
    entry.keywords.some((kw) => normalized.includes(kw)),
  );
  return match ? match.url : wheatStrawImg;
}

export function handleImageError(event) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = 'true';
  img.src = FALLBACK_AGRICULTURE_IMAGE;
}
