import {
  AtSign, Briefcase, Building2, Carrot, Citrus, Clapperboard, Code2, Container, Dribbble, Drama, Film, Globe,
  Hash, Key, Landmark, Laptop, Lightbulb, LucideIcon, Medal, Music, PawPrint, PenLine, Popcorn, Shuffle, Star,
  Tag, Trophy, Tv, UtensilsCrossed,
} from 'lucide-react';
import { CUSTOM_CATEGORY_ID, RANDOM_MIX } from './engine/words';

/** One plain line icon per category, by category id. */
const ICONS: Record<string, LucideIcon> = {
  [RANDOM_MIX]: Shuffle,
  [CUSTOM_CATEGORY_ID]: PenLine,
  movies: Clapperboard,
  bollywood: Drama,
  hollywood: Film,
  'web-series': Popcorn,
  'tv-shows': Tv,
  'actors-celebrities': Star,
  cricket: Trophy,
  football: Dribbble,
  sports: Medal,
  vegetables: Carrot,
  fruits: Citrus,
  'food-drinks': UtensilsCrossed,
  animals: PawPrint,
  countries: Globe,
  cities: Building2,
  'famous-places': Landmark,
  technology: Laptop,
  'software-devops': Container,
  programming: Code2,
  'social-media': AtSign,
  'everyday-objects': Key,
  brands: Tag,
  music: Music,
  professions: Briefcase,
  'general-knowledge': Lightbulb,
};

export const categoryIcon = (id: string): LucideIcon => ICONS[id] ?? Hash;
