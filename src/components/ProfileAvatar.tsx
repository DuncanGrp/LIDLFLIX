import React from 'react';
import {
  Cat,
  Coffee,
  Crown,
  Film,
  Heart,
  Music,
  Smile,
  Star,
  Tv,
  User,
  Zap,
} from 'lucide-react';
import { FamilyProfile } from '../context/ProfileContext';

interface ProfileAvatarProps {
  profile?: FamilyProfile | null;
  icon?: string;
  color?: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

export function ProfileAvatar({
  profile,
  icon,
  color,
  avatarUrl,
  size = 'md',
  className = '',
}: ProfileAvatarProps) {
  const activeIcon = icon || profile?.avatarIcon || 'smile';
  const activeColor = color || profile?.avatarColor || '#FF3B4E';
  const activeAvatarUrl = avatarUrl !== undefined ? avatarUrl : profile?.avatarUrl;
  const [imageError, setImageError] = React.useState(false);

  React.useEffect(() => {
    setImageError(false);
  }, [activeAvatarUrl]);

  const sizeClasses = {
    xs: 'w-6 h-6 rounded-md text-xs',
    sm: 'w-8 h-8 rounded-lg text-sm',
    md: 'w-10 h-10 rounded-xl text-base',
    lg: 'w-14 h-14 rounded-2xl text-xl',
    xl: 'w-24 h-24 sm:w-28 sm:h-28 rounded-2xl sm:rounded-3xl text-3xl',
    '2xl': 'w-32 h-32 sm:w-36 sm:h-36 rounded-3xl text-4xl',
  };

  const iconSizes = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-7 h-7',
    xl: 'w-12 h-12 sm:w-14 sm:h-14',
    '2xl': 'w-16 h-16 sm:w-18 sm:h-18',
  };

  const renderIcon = () => {
    const iconClass = `${iconSizes[size]} text-[#F8F7F3] shrink-0 drop-shadow-md`;
    switch (activeIcon) {
      case 'smile':
        return <Smile className={iconClass} strokeWidth={2.2} />;
      case 'star':
        return <Star className={iconClass} strokeWidth={2.2} />;
      case 'crown':
        return <Crown className={iconClass} strokeWidth={2.2} />;
      case 'heart':
        return <Heart className={iconClass} strokeWidth={2.2} />;
      case 'zap':
        return <Zap className={iconClass} strokeWidth={2.2} />;
      case 'cat':
        return <Cat className={iconClass} strokeWidth={2.2} />;
      case 'coffee':
        return <Coffee className={iconClass} strokeWidth={2.2} />;
      case 'music':
        return <Music className={iconClass} strokeWidth={2.2} />;
      case 'tv':
        return <Tv className={iconClass} strokeWidth={2.2} />;
      case 'film':
        return <Film className={iconClass} strokeWidth={2.2} />;
      default:
        return <User className={iconClass} strokeWidth={2.2} />;
    }
  };

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 shadow-lg border border-[#F8F7F3]/20 select-none overflow-hidden transition-transform ${sizeClasses[size]} ${className}`}
      style={{ backgroundColor: activeColor }}
      aria-hidden="true"
    >
      {activeAvatarUrl && !imageError ? (
        <img
          src={activeAvatarUrl}
          alt={profile?.name || 'Profile'}
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        renderIcon()
      )}
    </div>
  );
}
