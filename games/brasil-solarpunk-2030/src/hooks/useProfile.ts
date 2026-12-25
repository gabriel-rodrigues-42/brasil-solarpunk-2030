import { useCallback, useRef, useState, type RefObject } from 'react';
import type { MapId } from '../data/maps';
import { loadProfile, saveProfile, type PlayerProfile } from '../services/storage';
import { soundEngine } from '../services/audio';
import { haptics } from '../services/haptics';

export type UpdateProfile = (updater: (prev: PlayerProfile) => PlayerProfile) => void;

export interface ProfileStore {
  profile: PlayerProfile;
  /** Latest profile for Phaser bus handlers and async callbacks (written during render and by updateProfile). */
  profileRef: RefObject<PlayerProfile>;
  /** Applies an update, keeps profileRef current and persists it. */
  updateProfile: UpdateProfile;
}

/** The persisted player profile. Loading it also applies the saved audio and haptics settings. */
export function useProfile(devClearedMaps: MapId[] | null): ProfileStore {
  const [profile, setProfile] = useState<PlayerProfile>(() => {
    const loaded = loadProfile(devClearedMaps ?? []);
    soundEngine.setMusicVolume(loaded.musicVolume);
    soundEngine.setSfxVolume(loaded.sfxVolume);
    soundEngine.setMuted(loaded.muted);
    haptics.setEnabled(loaded.hapticsEnabled);
    return loaded;
  });

  const profileRef = useRef(profile);
  // Latest-value ref read by Phaser bus handlers and async callbacks; it must be current during the same render
  // pass (child effects run before any parent effect could sync it), and updateProfile also writes it eagerly.
  // eslint-disable-next-line react-hooks/refs -- intentional latest-value ref, see above
  profileRef.current = profile;

  const updateProfile = useCallback<UpdateProfile>((updater) => {
    setProfile((prev) => {
      const next = updater(prev);
      profileRef.current = next;
      saveProfile(next);
      return next;
    });
  }, []);

  return { profile, profileRef, updateProfile };
}
