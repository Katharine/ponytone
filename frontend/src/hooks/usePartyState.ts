import { useState } from 'react';
import type { Member } from '../types';

export function usePartyState() {
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [playersReadyState, setPlayersReadyState] = useState<Record<string, boolean>>({});
  const [playersLoadProgress, setPlayersLoadProgress] = useState<Record<string, number>>({});

  const handleCommonSocketMessage = (data: any): boolean => {
    switch (data.action) {
      case 'member_list':
        setMembers(data.members || {});
        return true;

      case 'new_member':
        setMembers((prev) => ({
          ...prev,
          [data.channel]: {
            nick: data.nick,
            colour: data.colour,
            id: data.id,
            difficulty: data.difficulty,
            isMic: data.isMic,
          },
        }));
        return true;

      case 'member_left':
        setMembers((prev) => {
          const updated = { ...prev };
          delete updated[data.channel];
          return updated;
        });
        return true;

      case 'readyCheckUpdate':
        setPlayersReadyState(data.readyStates || {});
        return true;

      case 'loadProgressUpdate':
        setPlayersLoadProgress(data.progressStates || {});
        return true;

      default:
        return false;
    }
  };

  return {
    members,
    setMembers,
    playersReadyState,
    setPlayersReadyState,
    playersLoadProgress,
    setPlayersLoadProgress,
    handleCommonSocketMessage,
  };
}
export type UsePartyStateReturn = ReturnType<typeof usePartyState>;
