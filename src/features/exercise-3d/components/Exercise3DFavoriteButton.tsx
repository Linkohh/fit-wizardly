import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useHaptics } from '@/hooks/useHaptics';
import { cn } from '@/lib/utils';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { motionFavoriteId } from '../favorites';

interface Exercise3DFavoriteButtonProps {
  motionId: string;
  name: string;
  className?: string;
}

export function Exercise3DFavoriteButton({ motionId, name, className }: Exercise3DFavoriteButtonProps) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const id = motionFavoriteId(motionId);
  // Selector, not the whole store: one heart re-renders, not all 680.
  const favorite = usePreferencesStore((state) => state.favorites.includes(id));
  const toggleFavorite = usePreferencesStore((state) => state.toggleFavorite);

  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={t(favorite ? 'browse3d.favorite_remove' : 'browse3d.favorite_add', { name })}
      onClick={() => {
        void haptics.selection();
        toggleFavorite(id);
      }}
      className={cn(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
        favorite && 'text-rose-600 dark:text-rose-300',
        className
      )}
    >
      <Heart aria-hidden="true" className={cn('h-5 w-5', favorite && 'fill-current')} />
    </button>
  );
}
