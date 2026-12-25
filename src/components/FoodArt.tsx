import React from 'react';
import { RecipeDef } from '../types/game';

interface FoodArtProps {
  recipe: RecipeDef;
  size?: number;
}

/**
 * Charming stylized cartoon SVG illustrations for every dish in the digital cookbook.
 */
export const FoodArt: React.FC<FoodArtProps> = ({ recipe, size = 110 }) => {
  const { id, category, themeColor, accentColor } = recipe;

  const renderDish = () => {
    // Burgers
    if (id.includes('burger')) {
      const hasCheese = id.includes('cheese') || id.includes('chicken');
      const pattyColor = id.includes('chicken') ? '#d89b48' : '#6e3823';
      return (
        <g>
          <ellipse cx="60" cy="86" rx="44" ry="9" fill="rgba(0,0,0,0.14)" />
          <rect x="24" y="69" width="72" height="14" rx="7" fill="#d99a48" stroke="#9e6422" strokeWidth="2.5" />
          <path d="M22 66 Q30 57 38 66 Q46 57 54 66 Q62 57 70 66 Q78 57 86 66 Q94 58 98 66" fill="none" stroke="#53c245" strokeWidth="7" strokeLinecap="round" />
          <rect x="23" y="55" width="74" height="12" rx="6" fill={pattyColor} stroke="#3e1d11" strokeWidth="2.2" />
          {hasCheese && <polygon points="24,54 96,54 88,66 60,58 34,65" fill="#ffd233" stroke="#d49c11" strokeWidth="1.5" />}
          <rect x="26" y="48" width="68" height="7" rx="3.5" fill="#e8402e" />
          <path d="M24 50 C24 22, 96 22, 96 50 Z" fill="#e6a64c" stroke="#9e6422" strokeWidth="2.5" />
          <ellipse cx="44" cy="34" rx="3" ry="1.8" fill="#fff2cc" />
          <ellipse cx="62" cy="29" rx="3" ry="1.8" fill="#fff2cc" />
          <ellipse cx="77" cy="37" rx="3" ry="1.8" fill="#fff2cc" />
          <ellipse cx="52" cy="40" rx="2.6" ry="1.6" fill="#fff2cc" />
        </g>
      );
    }

    // French Fries
    if (id === 'french_fries') {
      return (
        <g>
          <ellipse cx="60" cy="92" rx="32" ry="7" fill="rgba(0,0,0,0.14)" />
          <rect x="34" y="20" width="8" height="44" rx="3" fill="#ffd23f" stroke="#c98e12" strokeWidth="2" transform="rotate(-12 38 42)" />
          <rect x="46" y="14" width="8" height="48" rx="3" fill="#ffe066" stroke="#c98e12" strokeWidth="2" transform="rotate(-4 50 38)" />
          <rect x="57" y="12" width="9" height="50" rx="3" fill="#ffcf38" stroke="#c98e12" strokeWidth="2" />
          <rect x="69" y="17" width="8" height="46" rx="3" fill="#ffd952" stroke="#c98e12" strokeWidth="2" transform="rotate(8 73 40)" />
          <rect x="80" y="24" width="8" height="42" rx="3" fill="#f5be2c" stroke="#c98e12" strokeWidth="2" transform="rotate(15 84 44)" />
          <path d="M30 48 L90 48 L80 90 L40 90 Z" fill="#e6392e" stroke="#9e1e16" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M34 52 Q60 66 86 52" fill="none" stroke="#ffcf38" strokeWidth="3" />
          <circle cx="60" cy="70" r="8" fill="#ffd23f" />
        </g>
      );
    }

    // Pizza
    if (id === 'pizza') {
      return (
        <g>
          <ellipse cx="60" cy="84" rx="44" ry="12" fill="rgba(0,0,0,0.14)" />
          <circle cx="60" cy="56" r="38" fill="#d99a48" stroke="#996120" strokeWidth="3" />
          <circle cx="60" cy="56" r="31" fill="#e6422c" />
          <circle cx="60" cy="56" r="27" fill="#ffd452" />
          <circle cx="48" cy="46" r="6" fill="#c93022" />
          <circle cx="72" cy="48" r="6" fill="#c93022" />
          <circle cx="58" cy="68" r="6" fill="#c93022" />
          <circle cx="44" cy="64" r="3" fill="#46a842" />
          <circle cx="74" cy="65" r="3" fill="#46a842" />
          <circle cx="62" cy="39" r="3" fill="#46a842" />
          <line x1="60" y1="22" x2="60" y2="90" stroke="#c98820" strokeWidth="1.5" opacity="0.5" />
          <line x1="26" y1="56" x2="94" y2="56" stroke="#c98820" strokeWidth="1.5" opacity="0.5" />
        </g>
      );
    }

    // Sandwich / Toast / Garlic Bread
    if (id.includes('sandwich') || id.includes('toast') || id === 'garlic_bread') {
      return (
        <g>
          <ellipse cx="60" cy="86" rx="40" ry="8" fill="rgba(0,0,0,0.14)" />
          <rect x="24" y="42" width="72" height="40" rx="8" fill="#e8bd79" stroke="#a6732d" strokeWidth="2.5" />
          <rect x="28" y="34" width="64" height="12" rx="4" fill={id === 'veg_sandwich' ? '#53c245' : '#ffdf6b'} />
          <rect x="22" y="22" width="76" height="40" rx="8" fill="#f0c784" stroke="#a6732d" strokeWidth="2.5" transform="rotate(-4 60 42)" />
          <rect x="46" y="34" width="18" height="12" rx="3" fill="#ffe878" stroke="#c99f1c" strokeWidth="1.5" transform="rotate(8 55 40)" />
        </g>
      );
    }

    // Dosa / Appam / Porotta / Chapati
    if (id.includes('dosa') || id === 'appam' || id === 'kerala_porotta' || id === 'chapati') {
      return (
        <g>
          <ellipse cx="60" cy="78" rx="46" ry="15" fill="#f7f5f0" stroke="#d5cfc2" strokeWidth="2.5" />
          {id.includes('dosa') ? (
            <path d="M22 68 L62 24 L98 68 Z" fill={themeColor} stroke="#945f1e" strokeWidth="2.5" strokeLinejoin="round" />
          ) : (
            <ellipse cx="60" cy="68" rx="34" ry="15" fill={themeColor} stroke="#a67432" strokeWidth="2.5" />
          )}
          <ellipse cx="60" cy="67" rx="18" ry="8" fill={accentColor} opacity="0.7" />
          <circle cx="86" cy="72" r="9" fill="#f5efe1" stroke="#b5aa94" strokeWidth="1.8" />
          <circle cx="86" cy="72" r="5" fill="#63b548" />
        </g>
      );
    }

    // Drinks (Tea, Coffee, Juices, Milkshakes)
    if (category === 'DRINKS') {
      const isHot = id === 'tea' || id === 'coffee';
      if (isHot) {
        return (
          <g>
            <ellipse cx="58" cy="86" rx="36" ry="8" fill="#f5efe1" stroke="#cfc6b5" strokeWidth="2.2" />
            <path d="M84 48 C98 48, 98 68, 82 68" fill="none" stroke="#fff7ec" strokeWidth="7" strokeLinecap="round" />
            <path d="M84 48 C98 48, 98 68, 82 68" fill="none" stroke="#bfb4a3" strokeWidth="2" strokeLinecap="round" />
            <path d="M32 42 L84 42 L78 80 Q58 88 38 80 Z" fill="#fffaf2" stroke="#c7bcb0" strokeWidth="2.5" />
            <ellipse cx="58" cy="43" rx="26" ry="7" fill={themeColor} stroke="#6b4222" strokeWidth="2" />
            <path d="M46 28 Q50 20 46 14" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
            <path d="M62 25 Q66 17 62 10" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.8" />
          </g>
        );
      }
      return (
        <g>
          <ellipse cx="60" cy="92" rx="22" ry="6" fill="rgba(0,0,0,0.14)" />
          <line x1="66" y1="10" x2="58" y2="56" stroke="#ff595e" strokeWidth="5" strokeLinecap="round" />
          <path d="M40 30 L80 30 L74 88 L46 88 Z" fill="rgba(255,255,255,0.6)" stroke="#a9c5d9" strokeWidth="2.5" />
          <path d="M42 42 L78 42 L73 86 L47 86 Z" fill={themeColor} />
          {(id.includes('milkshake')) && (
            <path d="M38 36 Q60 16 82 36 Z" fill="#fffaf0" stroke="#e0d6c5" strokeWidth="2" />
          )}
          <circle cx="52" cy="58" r="3" fill="rgba(255,255,255,0.55)" />
          <circle cx="66" cy="70" r="2.5" fill="rgba(255,255,255,0.55)" />
          <circle cx="76" cy="30" r="9" fill={accentColor} stroke="#d99a1e" strokeWidth="1.5" />
        </g>
      );
    }

    // Desserts (Cake, Waffles, Sundae, Brownies)
    if (category === 'DESSERTS') {
      if (id === 'ice_cream_sundae') {
        return (
          <g>
            <path d="M30 62 L90 62 L76 86 L44 86 Z" fill="#e6f2fa" stroke="#a6c3d6" strokeWidth="2.5" />
            <circle cx="48" cy="52" r="16" fill="#fff3d4" stroke="#e0cfa5" strokeWidth="2" />
            <circle cx="72" cy="52" r="16" fill="#f7b2c4" stroke="#d9899d" strokeWidth="2" />
            <circle cx="60" cy="38" r="16" fill="#fff8e8" stroke="#e0cfa5" strokeWidth="2" />
            <path d="M46 34 Q60 44 74 34" fill="none" stroke="#5c3120" strokeWidth="5" strokeLinecap="round" />
            <circle cx="60" cy="20" r="7" fill="#e63946" />
          </g>
        );
      }
      return (
        <g>
          <ellipse cx="60" cy="84" rx="44" ry="11" fill="#f7f5f0" stroke="#d5cfc2" strokeWidth="2.5" />
          <rect x="28" y="42" width="64" height="36" rx="8" fill={themeColor} stroke="#3d1e12" strokeWidth="2.5" />
          <path d="M28 52 Q40 60 52 50 Q64 60 76 50 Q88 60 92 52 L92 42 L28 42 Z" fill={accentColor} opacity="0.9" />
          <circle cx="60" cy="35" r="7" fill="#e63946" />
        </g>
      );
    }

    // Pancakes / Eggs
    if (id === 'pancakes') {
      return (
        <g>
          <ellipse cx="60" cy="84" rx="44" ry="11" fill="#f7f5f0" stroke="#d5cfc2" strokeWidth="2.5" />
          <ellipse cx="60" cy="70" rx="34" ry="12" fill="#cf8a38" stroke="#8f581c" strokeWidth="2" />
          <ellipse cx="60" cy="58" rx="33" ry="12" fill="#db9642" stroke="#8f581c" strokeWidth="2" />
          <ellipse cx="60" cy="46" rx="31" ry="11" fill="#e6a652" stroke="#8f581c" strokeWidth="2" />
          <path d="M42 42 Q60 66 76 46" fill="none" stroke="#9e4d12" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
          <rect x="52" y="34" width="16" height="10" rx="3" fill="#ffe878" stroke="#c99e1c" strokeWidth="1.5" />
        </g>
      );
    }

    if (id.includes('egg') || id === 'omelette') {
      return (
        <g>
          <ellipse cx="60" cy="76" rx="44" ry="15" fill="#f7f5f0" stroke="#d5cfc2" strokeWidth="2.5" />
          <ellipse cx="60" cy="64" rx="32" ry="16" fill={themeColor} stroke="#c98e1e" strokeWidth="2.5" />
          <circle cx="52" cy="62" r="5" fill="#e83f2e" />
          <circle cx="68" cy="66" r="4" fill="#53c245" />
          <circle cx="62" cy="58" r="3" fill="#d98cb3" />
        </g>
      );
    }

    // Default bowl dish (curries, biryani, fried rice, pasta, noodles, mac & cheese, idli, puttu)
    return (
      <g>
        <ellipse cx="60" cy="86" rx="36" ry="8" fill="rgba(0,0,0,0.14)" />
        <ellipse cx="60" cy="54" rx="38" ry="14" fill={themeColor} stroke="#734522" strokeWidth="2" />
        <path d="M22 54 Q60 98 98 54 Z" fill="#fffaf2" stroke="#c4bab0" strokeWidth="2.5" />
        <ellipse cx="52" cy="52" rx="10" ry="5" fill={accentColor} opacity="0.85" />
        <ellipse cx="69" cy="55" rx="8" ry="4" fill="#ffffff" opacity="0.7" />
        <circle cx="44" cy="56" r="3.5" fill="#53c245" />
        <path d="M48 34 Q52 24 48 18" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
        <path d="M68 32 Q72 22 68 16" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      </g>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 105"
      style={{ display: 'block', overflow: 'visible' }}
      aria-label={recipe.name}
    >
      {renderDish()}
    </svg>
  );
};
