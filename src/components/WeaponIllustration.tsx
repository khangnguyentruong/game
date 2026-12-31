import React from 'react';
import { WeaponDef, getResolvedWeaponAppearance } from '../data/weapons';

interface WeaponIllustrationProps {
  weapon: WeaponDef;
  namedSkinId?: string;
  wrapId?: string;
  className?: string;
}

export const WeaponIllustration: React.FC<WeaponIllustrationProps> = ({
  weapon,
  namedSkinId = 'default',
  wrapId = 'default',
  className = 'w-full h-full',
}) => {
  const c = getResolvedWeaponAppearance(weapon, namedSkinId, wrapId);
  const id = weapon.id;
  const mv = c.meshVariant;

  const renderShape = () => {
    // Special Named Skin Silhouettes!
    if (mv === 'ak47') {
      return (
        <g>
          {/* Wooden AK stock & handguard */}
          <polygon points="8,47 28,37 28,49 11,57" fill={c.trim} />
          <rect x="28" y="34" width="38" height="12" rx="1.5" fill={c.body} />
          <rect x="66" y="35" width="22" height="9" rx="1.5" fill={c.trim} />
          <rect x="88" y="37" width="22" height="4" fill={c.body} />
          <polygon points="104,33 108,37 104,37" fill={c.body} />
          <path d="M52,46 Q57,62 67,65 L57,66 Q47,60 44,46 Z" fill={c.accent} />
          <polygon points="32,46 39,46 35,59 28,59" fill={c.trim} />
        </g>
      );
    }

    if (mv === 'karambit') {
      return (
        <g>
          <circle cx="30" cy="54" r="9" fill="none" stroke={c.trim} strokeWidth="5" />
          <path d="M36,49 L56,34 L62,42 L42,56 Z" fill={c.trim} />
          {/* Curved tiger-claw Karambit blade */}
          <path d="M58,35 Q86,14 102,38 Q78,30 61,42 Z" fill={c.body} stroke={c.accent} strokeWidth="1.5" />
        </g>
      );
    }

    if (mv === 'pencil_rpg') {
      return (
        <g>
          {/* Giant #2 Pencil RPG! */}
          <rect x="14" y="34" width="12" height="12" rx="2" fill="#f472b6" />
          <rect x="25" y="34" width="6" height="12" fill="#cbd5e1" />
          <rect x="31" y="34" width="58" height="12" fill="#facc15" />
          <polygon points="89,34 108,40 89,46" fill="#fde68a" />
          <polygon points="101,38 109,40 101,42" fill="#18181b" />
          <rect x="44" y="46" width="7" height="13" fill="#78350f" />
        </g>
      );
    }

    if (mv === 'finger_gun') {
      return (
        <g>
          {/* Roblox yellow Finger Gun! */}
          <rect x="30" y="34" width="38" height="22" rx="5" fill="#fcd34d" />
          <rect x="64" y="34" width="32" height="10" rx="4" fill="#fcd34d" />
          <rect x="46" y="21" width="11" height="16" rx="4" fill="#fcd34d" />
          <circle cx="62" cy="39" r="3.5" fill="#38bdf8" />
        </g>
      );
    }

    if (mv === 'wondergun') {
      return (
        <g>
          {/* Retro Raygun / Wondergun */}
          <ellipse cx="56" cy="36" rx="26" ry="12" fill={c.body} />
          <circle cx="88" cy="36" r="5" fill={c.glow} />
          <ellipse cx="76" cy="36" rx="3" ry="11" fill={c.trim} />
          <ellipse cx="83" cy="36" rx="3" ry="8" fill={c.trim} />
          <polygon points="36,46 48,46 42,64 30,64" fill={c.trim} />
          <polygon points="44,24 58,16 62,25" fill={c.accent} />
        </g>
      );
    }

    if (mv === 'boneclaw') {
      return (
        <g>
          <rect x="30" y="35" width="40" height="12" rx="2" fill={c.body} />
          <rect x="14" y="38" width="18" height="7" fill={c.trim} />
          <rect x="70" y="38" width="30" height="4" fill={c.trim} />
          <path d="M40,34 L34,18 L48,32 M56,34 L56,15 L64,34 M72,34 L78,18 L80,35" stroke={c.body} strokeWidth="4" fill={c.accent} />
          <path d="M52,47 Q56,64 66,65 L58,66 Q47,62 44,47 Z" fill={c.accent} />
          <polygon points="98,34 114,40 98,46" fill={c.glow} />
        </g>
      );
    }

    if (mv === 'apex') {
      return (
        <g>
          <polygon points="16,35 74,29 92,36 86,48 28,49" fill={c.body} />
          <polygon points="42,30 66,21 76,29" fill={c.trim} />
          <rect x="36" y="37" width="50" height="5" fill={c.glow} />
          <rect x="85" y="33" width="18" height="9" rx="1" fill={c.trim} />
          <rect x="38" y="48" width="10" height="17" transform="rotate(15 43 48)" fill={c.trim} />
          <polygon points="12,38 24,36 24,46 12,44" fill={c.accent} />
        </g>
      );
    }

    if (mv === 'hyper') {
      return (
        <g>
          <rect x="24" y="32" width="36" height="14" rx="3" fill={c.body} />
          <circle cx="44" cy="40" r="5" fill={c.glow} />
          <polygon points="56,33 112,28 110,35 58,38" fill={c.body} stroke={c.glow} strokeWidth="1.5" />
          <polygon points="34,45 42,45 38,62 30,62" fill={c.trim} />
        </g>
      );
    }

    if (mv === 'lightning') {
      return (
        <g>
          <line x1="14" y1="61" x2="34" y2="48" stroke={c.trim} strokeWidth="7" strokeLinecap="round" />
          <rect x="33" y="40" width="6" height="16" fill={c.accent} />
          <polyline points="40,42 56,28 50,38 72,22 65,33 87,17 81,29 108,14" fill="none" stroke={c.body} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="40,42 56,28 50,38 72,22 65,33 87,17 81,29 108,14" fill="none" stroke={c.glow} strokeWidth="1.8" />
        </g>
      );
    }

    if (mv === 'sheriff') {
      return (
        <g>
          <rect x="46" y="27" width="48" height="9" rx="1.5" fill={c.body} />
          <rect x="31" y="28" width="20" height="15" rx="3" fill={c.accent} />
          <polygon points="41,30 44,34 49,34 45,37 47,41 41,38 36,41 38,37 34,34 39,34" fill={c.glow} />
          <polygon points="24,43 39,40 33,64 19,61" fill={c.trim} />
        </g>
      );
    }

    if (mv === 'balloon') {
      return (
        <g>
          <ellipse cx="58" cy="36" rx="33" ry="14" fill={c.body} stroke={c.accent} strokeWidth="1.5" />
          <ellipse cx="79" cy="36" rx="16" ry="6" fill={c.accent} />
          <ellipse cx="20" cy="44" rx="10" ry="7" fill={c.trim} />
          <circle cx="42" cy="31" r="4" fill="#ffffff" opacity="0.65" />
        </g>
      );
    }

    if (mv === 'balisong') {
      return (
        <g>
          <rect x="14" y="44" width="36" height="7" rx="2" transform="rotate(-18 32 48)" fill={c.trim} />
          <rect x="18" y="34" width="34" height="7" rx="2" transform="rotate(18 35 38)" fill={c.trim} />
          <circle cx="49" cy="40" r="4" fill={c.accent} />
          <polygon points="52,37 106,25 51,44" fill={c.body} />
        </g>
      );
    }

    if (mv === 'pixel') {
      // Blocky pixel-art layered silhouette for any weapon
      return (
        <g shapeRendering="crispEdges">
          <rect x="12" y="38" width="20" height="9" fill={c.trim} />
          <rect x="30" y="30" width="44" height="18" fill={c.body} />
          <rect x="34" y="22" width="14" height="8" fill={c.accent} />
          <rect x="72" y="34" width="28" height="8" fill={c.trim} />
          <rect x="98" y="36" width="9" height="5" fill={c.accent} />
          <rect x="44" y="48" width="12" height="17" fill={c.accent} />
          <rect x="58" y="34" width="8" height="6" fill={c.glow} />
        </g>
      );
    }

    if (mv === 'gothic') {
      return (
        <g>
          <line x1="54" y1="18" x2="54" y2="32" stroke={c.accent} strokeWidth="4" />
          <line x1="46" y1="24" x2="62" y2="24" stroke={c.accent} strokeWidth="4" />
          <polygon points="54,12 57,19 54,18 51,19" fill={c.glow} />
          <rect x="20" y="34" width="52" height="14" rx="2" fill={c.body} />
          <rect x="72" y="37" width="32" height="6" fill={c.trim} />
          <polygon points="44,48 55,48 60,64 49,64" fill={c.trim} />
        </g>
      );
    }

    if (mv === 'key') {
      return (
        <g>
          <circle cx="26" cy="39" r="11" fill="none" stroke={c.body} strokeWidth="6" />
          <rect x="36" y="35" width="64" height="8" rx="2" fill={c.body} />
          <rect x="84" y="43" width="6" height="11" fill={c.accent} />
          <rect x="95" y="43" width="6" height="8" fill={c.accent} />
          <circle cx="64" cy="39" r="3" fill={c.glow} />
        </g>
      );
    }

    switch (id) {
      case 'assault_rifle':
        return (
          <g>
            <polygon points="10,44 28,36 28,50 10,56" fill={c.trim} />
            <rect x="27" y="32" width="46" height="14" rx="2" fill={c.body} />
            <rect x="72" y="34" width="26" height="7" rx="1" fill={c.trim} />
            <rect x="96" y="35" width="14" height="4" fill={c.accent} />
            <rect x="40" y="25" width="16" height="7" rx="1.5" fill={c.trim} />
            <rect x="44" y="27" width="8" height="3" fill={c.accent} />
            <polygon points="34,46 41,46 37,60 30,60" fill={c.trim} />
            <polygon points="52,46 62,46 67,65 56,66" fill={c.accent} />
          </g>
        );

      case 'sniper':
        return (
          <g>
            <polygon points="6,46 28,38 28,50 8,55" fill={c.body} />
            <rect x="26" y="36" width="40" height="10" rx="2" fill={c.body} />
            <rect x="65" y="38" width="42" height="4.5" fill={c.trim} />
            <rect x="105" y="36" width="9" height="8" rx="1" fill={c.accent} />
            <rect x="34" y="23" width="32" height="8" rx="3" fill={c.trim} />
            <polygon points="30,22 36,24 36,30 30,32" fill={c.accent} />
            <polygon points="64,24 71,21 71,33 64,30" fill={c.accent} />
            <rect x="44" y="31" width="4" height="5" fill={c.trim} />
            <rect x="55" y="31" width="4" height="5" fill={c.trim} />
            <rect x="45" y="46" width="12" height="10" fill={c.trim} />
            <polygon points="30,46 36,46 33,58 27,58" fill={c.trim} />
            <line x1="84" y1="42" x2="79" y2="57" stroke={c.trim} strokeWidth="3" />
            <line x1="86" y1="42" x2="91" y2="57" stroke={c.trim} strokeWidth="3" />
          </g>
        );

      case 'shotgun':
        return (
          <g>
            <polygon points="8,48 30,38 32,48 11,58" fill={c.trim} />
            <rect x="30" y="35" width="34" height="11" rx="2" fill={c.body} />
            <rect x="64" y="35" width="40" height="5" fill={c.body} />
            <rect x="64" y="41" width="36" height="4" fill={c.trim} />
            <rect x="68" y="43" width="22" height="7" rx="2" fill={c.trim} />
            <rect x="38" y="38" width="4" height="5" fill={c.accent} />
            <rect x="44" y="38" width="4" height="5" fill={c.accent} />
            <rect x="50" y="38" width="4" height="5" fill={c.accent} />
          </g>
        );

      case 'burst_rifle':
        return (
          <g>
            <rect x="14" y="33" width="66" height="15" rx="3" fill={c.body} />
            <rect x="26" y="23" width="40" height="10" rx="2" fill={c.trim} />
            <rect x="33" y="27" width="26" height="4" fill="#090d16" />
            <rect x="80" y="37" width="24" height="5" fill={c.trim} />
            <rect x="101" y="36" width="7" height="7" fill={c.accent} />
            <polygon points="20,48 30,48 33,65 22,65" fill={c.accent} />
            <polygon points="46,48 53,48 50,61 43,61" fill={c.trim} />
          </g>
        );

      case 'wildcat':
        return (
          <g>
            {/* Compact high-ROF tactical SMG silhouette */}
            <rect x="26" y="31" width="48" height="14" rx="2.5" fill={c.body} />
            <rect x="12" y="34" width="16" height="5" fill={c.trim} />
            <rect x="74" y="35" width="22" height="6" fill={c.trim} />
            <rect x="94" y="34" width="8" height="8" rx="1" fill={c.accent} />
            <polygon points="52,45 61,45 65,65 55,65" fill={c.accent} />
            <polygon points="32,45 40,45 36,60 28,60" fill={c.trim} />
          </g>
        );

      case 'bow':
        return (
          <g>
            <path d="M38,10 Q74,40 38,70" fill="none" stroke={c.body} strokeWidth="6" strokeLinecap="round" />
            <path d="M38,10 Q70,40 38,70" fill="none" stroke={c.trim} strokeWidth="2.5" />
            <line x1="38" y1="12" x2="38" y2="68" stroke={c.accent} strokeWidth="2" />
            <line x1="26" y1="40" x2="96" y2="40" stroke={c.accent} strokeWidth="3.5" />
            <polygon points="94,34 108,40 94,46" fill={c.glow} />
          </g>
        );

      case 'crossbow':
        return (
          <g>
            <polygon points="12,46 32,38 32,49 14,56" fill={c.trim} />
            <rect x="30" y="35" width="58" height="10" rx="2" fill={c.body} />
            <path d="M76,18 Q95,40 76,62" fill="none" stroke={c.accent} strokeWidth="5" strokeLinecap="round" />
            <line x1="76" y1="20" x2="54" y2="38" stroke={c.glow} strokeWidth="2" />
            <line x1="76" y1="60" x2="54" y2="42" stroke={c.glow} strokeWidth="2" />
            <rect x="42" y="27" width="20" height="7" rx="2" fill={c.trim} />
            <polygon points="88,36 108,40 88,44" fill={c.glow} />
          </g>
        );

      case 'rpg':
        return (
          <g>
            <rect x="14" y="35" width="68" height="10" rx="2" fill={c.body} />
            <polygon points="8,32 16,35 16,45 8,48" fill={c.trim} />
            <rect x="34" y="34" width="24" height="12" fill={c.trim} />
            <polygon points="82,34 98,29 112,40 98,51 82,46" fill={c.accent} />
            <rect x="42" y="46" width="7" height="14" fill={c.trim} />
            <rect x="58" y="46" width="7" height="12" fill={c.trim} />
          </g>
        );

      case 'gunblade':
        return (
          <g>
            <polygon points="12,48 30,37 35,47 18,58" fill={c.trim} />
            <rect x="30" y="34" width="34" height="11" rx="2" fill={c.trim} />
            <circle cx="44" cy="40" r="5" fill={c.accent} />
            <polygon points="56,33 110,31 98,48 56,47" fill={c.body} />
            <line x1="60" y1="36" x2="103" y2="35" stroke={c.accent} strokeWidth="2.5" />
          </g>
        );

      case 'energy_rifle':
        return (
          <g>
            <polygon points="10,44 28,33 32,49 12,54" fill={c.trim} />
            <polygon points="28,30 88,30 98,38 86,48 28,48" fill={c.body} />
            <rect x="38" y="36" width="46" height="5" rx="2" fill={c.accent} />
            <rect x="92" y="35" width="16" height="7" rx="2" fill={c.glow} />
            <polygon points="44,23 64,23 68,30 40,30" fill={c.trim} />
            <polygon points="48,48 58,48 62,62 50,62" fill={c.accent} />
          </g>
        );

      case 'grenade_launcher':
        return (
          <g>
            <polygon points="10,46 28,38 28,50 12,56" fill={c.trim} />
            <rect x="34" y="29" width="28" height="24" rx="5" fill={c.body} stroke={c.accent} strokeWidth="2" />
            <line x1="43" y1="29" x2="43" y2="53" stroke={c.trim} strokeWidth="2" />
            <line x1="53" y1="29" x2="53" y2="53" stroke={c.trim} strokeWidth="2" />
            <rect x="62" y="33" width="36" height="13" rx="2" fill={c.body} />
            <rect x="95" y="32" width="7" height="15" rx="1" fill={c.accent} />
            <polygon points="29,48 36,48 33,61 26,61" fill={c.trim} />
          </g>
        );

      case 'minigun':
        return (
          <g>
            <rect x="16" y="32" width="38" height="22" rx="4" fill={c.body} />
            <rect x="24" y="52" width="22" height="16" rx="3" fill={c.accent} />
            <path d="M26,32 L30,21 L48,21 L50,32" fill="none" stroke={c.trim} strokeWidth="4" />
            <rect x="54" y="33" width="50" height="3" fill={c.trim} />
            <rect x="54" y="38" width="50" height="3" fill={c.accent} />
            <rect x="54" y="43" width="50" height="3" fill={c.trim} />
            <rect x="54" y="48" width="50" height="3" fill={c.trim} />
            <rect x="74" y="31" width="5" height="22" fill={c.body} />
            <rect x="96" y="31" width="6" height="22" fill={c.accent} />
          </g>
        );

      case 'paintball_gun':
        return (
          <g>
            <rect x="28" y="36" width="46" height="11" rx="4" fill={c.body} />
            <rect x="74" y="38" width="28" height="6" rx="2" fill={c.accent} />
            <ellipse cx="48" cy="23" rx="16" ry="9" fill={c.accent} />
            <rect x="45" y="30" width="6" height="7" fill={c.trim} />
            <rect x="10" y="46" width="24" height="11" rx="5" fill={c.trim} />
            <polygon points="34,47 41,47 39,61 32,61" fill={c.body} />
          </g>
        );

      case 'flamethrower':
        return (
          <g>
            <rect x="12" y="28" width="22" height="26" rx="6" fill={c.body} />
            <rect x="16" y="32" width="14" height="6" rx="2" fill={c.accent} />
            <rect x="34" y="35" width="48" height="11" rx="3" fill={c.trim} />
            <rect x="82" y="33" width="18" height="14" rx="2" fill={c.body} />
            <polygon points="100,36 115,32 109,40 116,47 100,44" fill={c.glow} />
          </g>
        );

      case 'permafrost':
        return (
          <g>
            <polygon points="10,44 30,32 88,32 108,39 86,47 30,47" fill={c.body} />
            <polygon points="40,32 47,19 54,32" fill={c.accent} />
            <polygon points="56,32 64,17 71,32" fill={c.glow} />
            <polygon points="73,32 79,22 85,32" fill={c.accent} />
            <rect x="34" y="37" width="62" height="4" fill={c.trim} />
            <polygon points="50,47 60,47 56,63 46,63" fill={c.trim} />
          </g>
        );

      case 'distortion':
        return (
          <g>
            <polygon points="12,45 32,31 74,31 74,50 32,50" fill={c.body} />
            <circle cx="90" cy="40" r="11" fill={c.trim} stroke={c.accent} strokeWidth="3" />
            <circle cx="90" cy="40" r="5" fill={c.glow} />
            <ellipse cx="90" cy="40" rx="17" ry="6" fill="none" stroke={c.glow} strokeWidth="2" />
            <polygon points="38,50 47,50 44,63 35,63" fill={c.trim} />
          </g>
        );

      case 'scepter':
        return (
          <g>
            <line x1="14" y1="56" x2="88" y2="28" stroke={c.body} strokeWidth="7" strokeLinecap="round" />
            <line x1="14" y1="56" x2="88" y2="28" stroke={c.trim} strokeWidth="2.5" />
            <circle cx="94" cy="25" r="12" fill={c.accent} />
            <polygon points="94,10 99,25 94,40 89,25" fill="#ffffff" />
          </g>
        );

      case 'handgun':
        return (
          <g>
            <rect x="32" y="28" width="48" height="13" rx="2" fill={c.body} />
            <rect x="36" y="41" width="42" height="5" fill={c.trim} />
            <polygon points="34,44 48,44 42,64 28,64" fill={c.trim} />
            <rect x="76" y="31" width="6" height="6" fill={c.accent} />
          </g>
        );

      case 'exogun':
        return (
          <g>
            <polygon points="26,30 82,27 96,37 80,46 34,46" fill={c.body} />
            <rect x="40" y="34" width="44" height="5" rx="2" fill={c.accent} />
            <circle cx="92" cy="37" r="6" fill={c.glow} />
            <polygon points="34,45 48,45 42,64 28,64" fill={c.trim} />
            <polygon points="44,27 64,21 68,28" fill={c.trim} />
          </g>
        );

      case 'revolver':
        return (
          <g>
            <rect x="48" y="28" width="46" height="9" rx="1.5" fill={c.body} />
            <rect x="34" y="30" width="18" height="14" rx="3" fill={c.accent} />
            <polygon points="26,42 40,40 34,64 20,62" fill={c.trim} />
            <polygon points="28,27 34,31 30,34" fill={c.body} />
          </g>
        );

      case 'uzi':
        return (
          <g>
            <rect x="32" y="27" width="46" height="15" rx="2" fill={c.body} />
            <rect x="78" y="31" width="14" height="6" fill={c.trim} />
            <rect x="48" y="42" width="11" height="26" rx="1.5" fill={c.trim} />
            <rect x="50" y="54" width="7" height="12" fill={c.accent} />
          </g>
        );

      case 'shorty':
        return (
          <g>
            <polygon points="20,48 38,36 42,46 26,60" fill={c.trim} />
            <rect x="38" y="31" width="52" height="7" rx="2" fill={c.body} />
            <rect x="38" y="38" width="52" height="6" rx="2" fill={c.body} />
            <rect x="48" y="43" width="24" height="6" rx="2" fill={c.accent} />
          </g>
        );

      case 'spray':
        return (
          <g>
            <rect x="30" y="28" width="52" height="13" rx="3" fill={c.body} />
            <polygon points="36,41 48,41 44,64 32,64" fill={c.trim} />
            <rect x="62" y="41" width="9" height="18" rx="2" fill={c.accent} />
            <rect x="82" y="31" width="10" height="6" fill={c.accent} />
          </g>
        );

      case 'daggers':
        return (
          <g>
            <g transform="rotate(-18 60 40)">
              <rect x="22" y="37" width="22" height="6" rx="2" fill={c.trim} />
              <rect x="43" y="32" width="4" height="16" fill={c.accent} />
              <polygon points="47,34 98,40 47,46" fill={c.body} />
            </g>
            <g transform="rotate(16 60 44)">
              <rect x="24" y="41" width="20" height="6" rx="2" fill={c.trim} />
              <rect x="43" y="36" width="4" height="16" fill={c.accent} />
              <polygon points="47,38 96,44 47,50" fill={c.glow} opacity="0.9" />
            </g>
          </g>
        );

      case 'flare_gun':
        return (
          <g>
            <rect x="38" y="27" width="44" height="16" rx="3" fill={c.body} />
            <rect x="78" y="26" width="8" height="18" rx="2" fill={c.accent} />
            <polygon points="28,42 44,40 38,63 24,61" fill={c.trim} />
          </g>
        );

      case 'energy_pistols':
        return (
          <g>
            <g transform="translate(-6, -7)">
              <polygon points="30,30 78,28 86,36 76,42 32,42" fill={c.body} />
              <rect x="42" y="33" width="36" height="4" fill={c.accent} />
              <polygon points="34,42 45,42 40,58 30,58" fill={c.trim} />
            </g>
            <g transform="translate(10, 9)">
              <polygon points="30,30 78,28 86,36 76,42 32,42" fill={c.body} />
              <rect x="42" y="33" width="36" height="4" fill={c.glow} />
              <polygon points="34,42 45,42 40,58 30,58" fill={c.trim} />
            </g>
          </g>
        );

      case 'slingshot':
        return (
          <g>
            <path d="M42,16 L58,42 L74,16" fill="none" stroke={c.body} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="58" y1="42" x2="58" y2="68" stroke={c.body} strokeWidth="9" strokeLinecap="round" />
            <line x1="42" y1="18" x2="28" y2="34" stroke={c.trim} strokeWidth="3" />
            <line x1="74" y1="18" x2="28" y2="34" stroke={c.trim} strokeWidth="3" />
            <circle cx="28" cy="34" r="6" fill={c.accent} />
          </g>
        );

      case 'warper':
        return (
          <g>
            <polygon points="26,32 76,26 94,37 76,47 32,45" fill={c.body} />
            <circle cx="64" cy="37" r="7" fill={c.trim} stroke={c.accent} strokeWidth="2.5" />
            <circle cx="92" cy="37" r="5" fill={c.glow} />
            <polygon points="32,44 45,44 39,64 26,64" fill={c.trim} />
          </g>
        );

      case 'glass_cannon':
        return (
          <g>
            <polygon points="24,26 88,22 102,38 88,54 24,48" fill={c.body} stroke={c.trim} strokeWidth="2" />
            <polygon points="40,33 92,31 96,38 92,45 40,43" fill={c.accent} />
            <polygon points="28,48 42,48 36,66 22,66" fill={c.trim} />
          </g>
        );

      case 'fists':
        return (
          <g>
            <rect x="22" y="26" width="32" height="28" rx="8" fill={c.body} stroke={c.accent} strokeWidth="2.5" />
            <rect x="64" y="22" width="32" height="28" rx="8" fill={c.body} stroke={c.accent} strokeWidth="2.5" />
            <rect x="26" y="46" width="24" height="8" fill={c.trim} />
            <rect x="68" y="42" width="24" height="8" fill={c.trim} />
          </g>
        );

      case 'katana':
        return (
          <g>
            <line x1="14" y1="62" x2="36" y2="48" stroke={c.trim} strokeWidth="7" strokeLinecap="round" />
            <line x1="16" y1="61" x2="34" y2="49" stroke={c.accent} strokeWidth="2.5" strokeDasharray="3 3" />
            <ellipse cx="38" cy="47" rx="4" ry="9" transform="rotate(-32 38 47)" fill={c.accent} />
            <path d="M39,46 Q74,26 108,14 Q79,34 42,50 Z" fill={mv === 'saber' ? c.glow : c.body} />
            <path d="M40,47 Q74,28 106,15" fill="none" stroke="#ffffff" strokeWidth="2" />
          </g>
        );

      case 'scythe':
        return (
          <g>
            <line x1="18" y1="66" x2="76" y2="18" stroke={c.body} strokeWidth="6.5" strokeLinecap="round" />
            <path d="M68,16 Q108,16 106,52 Q92,30 66,26 Z" fill={c.trim} stroke={c.accent} strokeWidth="2" />
          </g>
        );

      case 'knife':
      case 'glast_shard':
        return (
          <g>
            <line x1="22" y1="58" x2="44" y2="44" stroke={c.trim} strokeWidth="8" strokeLinecap="round" />
            <rect x="41" y="36" width="5" height="16" transform="rotate(-32 43 44)" fill={c.accent} />
            <polygon points="45,39 98,18 51,49" fill={c.body} />
            <line x1="48" y1="42" x2="92" y2="21" stroke={c.glow} strokeWidth="2" />
          </g>
        );

      case 'chainsaw':
        return (
          <g>
            <rect x="14" y="28" width="38" height="26" rx="5" fill={c.body} />
            <path d="M22,28 L22,19 L42,19 L42,28" fill="none" stroke={c.trim} strokeWidth="4" />
            <rect x="52" y="34" width="54" height="13" rx="6" fill={c.accent} stroke={c.trim} strokeWidth="2.5" strokeDasharray="5 3" />
            <rect x="20" y="35" width="24" height="12" rx="2" fill={c.trim} />
          </g>
        );

      case 'riot_shield':
        return (
          <g>
            <rect x="34" y="10" width="52" height="60" rx="8" fill={c.body} stroke={c.accent} strokeWidth="3" />
            <rect x="42" y="18" width="36" height="16" rx="3" fill={c.trim} opacity="0.85" />
            <line x1="42" y1="46" x2="78" y2="46" stroke={c.accent} strokeWidth="3" />
          </g>
        );

      case 'battle_axe':
        return (
          <g>
            <line x1="18" y1="64" x2="86" y2="18" stroke={c.trim} strokeWidth="6.5" strokeLinecap="round" />
            <path d="M62,14 Q84,6 92,24 Q74,28 62,14 Z" fill={c.body} stroke={c.accent} strokeWidth="2" />
            <path d="M74,26 Q98,28 96,48 Q78,42 74,26 Z" fill={c.body} stroke={c.accent} strokeWidth="2" />
          </g>
        );

      case 'trowel':
        return (
          <g>
            <rect x="16" y="46" width="24" height="9" rx="3" transform="rotate(-22 28 50)" fill={c.trim} />
            <path d="M38,45 L48,35 L58,38" fill="none" stroke={c.body} strokeWidth="4" />
            <polygon points="54,38 98,24 76,52" fill={c.body} />
            <rect x="74" y="48" width="26" height="13" rx="1.5" fill={c.accent} />
          </g>
        );

      case 'spear':
        return (
          <g>
            <line x1="10" y1="64" x2="86" y2="24" stroke={c.trim} strokeWidth="5.5" strokeLinecap="round" />
            <polygon points="82,19 112,12 90,31" fill={c.body} stroke={c.accent} strokeWidth="1.5" />
          </g>
        );

      case 'maul':
        return (
          <g>
            <line x1="16" y1="64" x2="78" y2="24" stroke={c.trim} strokeWidth="6.5" strokeLinecap="round" />
            <rect x="62" y="10" width="34" height="24" rx="3" transform="rotate(-32 79 22)" fill={c.body} stroke={c.accent} strokeWidth="2.5" />
          </g>
        );

      case 'grenade':
        return (
          <g>
            <ellipse cx="60" cy="44" rx="18" ry="21" fill={c.body} stroke={c.trim} strokeWidth="3" />
            <rect x="53" y="17" width="14" height="8" fill={c.trim} />
            <path d="M67,19 L78,24 L75,40" fill="none" stroke={c.accent} strokeWidth="3" />
            <circle cx="50" cy="20" r="5" fill="none" stroke={c.accent} strokeWidth="2.5" />
          </g>
        );

      case 'medkit':
        return (
          <g>
            <rect x="30" y="22" width="60" height="42" rx="6" fill={c.body} stroke={c.trim} strokeWidth="3" />
            <path d="M48,22 L48,14 L72,14 L72,22" fill="none" stroke={c.trim} strokeWidth="4" />
            <rect x="55" y="30" width="10" height="26" rx="1.5" fill={c.trim} />
            <rect x="47" y="38" width="26" height="10" rx="1.5" fill={c.trim} />
          </g>
        );

      case 'subspace_tripmine':
        return (
          <g>
            <rect x="36" y="16" width="48" height="48" rx="4" fill="none" stroke={c.body} strokeWidth="5" />
            <line x1="36" y1="16" x2="84" y2="64" stroke={c.body} strokeWidth="3" />
            <line x1="84" y1="16" x2="36" y2="64" stroke={c.body} strokeWidth="3" />
            <polygon points="60,20 66,34 80,40 66,46 60,60 54,46 40,40 54,34" fill={c.accent} />
            <circle cx="60" cy="40" r="6" fill="#ffffff" />
          </g>
        );

      case 'freeze_ray':
        return (
          <g>
            <rect x="28" y="30" width="44" height="16" rx="4" fill={c.body} />
            <circle cx="54" cy="28" r="10" fill={c.trim} stroke={c.accent} strokeWidth="2" />
            <ellipse cx="82" cy="38" rx="4" ry="11" fill={c.accent} />
            <ellipse cx="92" cy="38" rx="3" ry="8" fill={c.glow} />
            <polygon points="32,46 44,46 39,62 28,62" fill={c.body} />
          </g>
        );

      case 'molotov':
        return (
          <g>
            <rect x="48" y="32" width="24" height="34" rx="6" fill={c.body} />
            <rect x="55" y="18" width="10" height="15" fill={c.body} />
            <path d="M60,18 Q72,6 80,16 Q68,20 62,18" fill={c.accent} />
            <rect x="50" y="42" width="20" height="12" fill={c.trim} />
          </g>
        );

      case 'flashbang':
      case 'smoke_grenade':
        return (
          <g>
            <rect x="45" y="20" width="30" height="46" rx="5" fill={c.body} stroke={c.trim} strokeWidth="3" />
            <rect x="45" y="32" width="30" height="8" fill={c.accent} />
            <rect x="53" y="12" width="14" height="8" fill={c.trim} />
          </g>
        );

      case 'satchel':
        return (
          <g>
            <rect x="32" y="22" width="56" height="38" rx="4" fill={c.body} stroke={c.trim} strokeWidth="3" />
            <rect x="42" y="22" width="8" height="38" fill={c.trim} />
            <rect x="70" y="22" width="8" height="38" fill={c.trim} />
            <circle cx="60" cy="41" r="6" fill={c.accent} />
          </g>
        );

      case 'holodome':
        return (
          <g>
            <path d="M26,56 A34,34 0 0,1 94,56 Z" fill={c.body} fillOpacity="0.45" stroke={c.accent} strokeWidth="3" />
            <ellipse cx="60" cy="56" rx="34" ry="7" fill={c.trim} stroke={c.accent} strokeWidth="2" />
            <circle cx="60" cy="56" r="6" fill={c.glow} />
          </g>
        );

      case 'war_horn':
        return (
          <g>
            <path d="M24,52 Q56,56 88,22 L98,38 Q58,68 20,58 Z" fill={c.body} stroke={c.accent} strokeWidth="2.5" />
            <ellipse cx="93" cy="30" rx="6" ry="11" transform="rotate(-32 93 30)" fill={c.trim} />
          </g>
        );

      case 'jump_pad':
        return (
          <g>
            <polygon points="22,56 34,42 86,42 98,56" fill={c.trim} stroke={c.body} strokeWidth="2" />
            <ellipse cx="60" cy="44" rx="24" ry="6" fill={c.accent} />
            <polygon points="60,16 72,30 64,30 64,38 56,38 56,30 48,30" fill={c.glow} />
          </g>
        );

      case 'warpstone':
        return (
          <g>
            <polygon points="60,12 84,34 74,64 46,64 36,34" fill={c.body} stroke={c.accent} strokeWidth="3" />
            <polygon points="60,22 73,36 66,54 54,54 47,36" fill={c.accent} />
          </g>
        );

      case 'grappler':
        return (
          <g>
            <rect x="26" y="32" width="44" height="14" rx="3" fill={c.body} />
            <polygon points="30,46 42,46 37,62 26,62" fill={c.trim} />
            <line x1="70" y1="39" x2="94" y2="39" stroke={c.trim} strokeWidth="4" />
            <path d="M84,22 L100,39 L84,56" fill="none" stroke={c.accent} strokeWidth="4.5" strokeLinecap="round" />
          </g>
        );

      default:
        return <rect x="30" y="30" width="60" height="20" rx="4" fill={c.body} />;
    }
  };

  return (
    <svg viewBox="0 0 120 76" className={className} aria-label={weapon.name}>
      {renderShape()}
    </svg>
  );
};
