// OfflineLedger — Live client record
// WatermelonDB emits the same model instance after an update, which React would treat
// as "no change". Wrapping it in a new object makes edits show up straight away.
import { useEffect, useState } from 'react';
import { usersCollection } from '../db';
import { User } from '../db/models/User';

interface ClientState {
  user: User | null;
  loading: boolean;
}

export function useClient(userId: string): ClientState {
  const [state, setState] = useState<ClientState>({ user: null, loading: true });

  useEffect(() => {
    const subscription = usersCollection.findAndObserve(userId).subscribe({
      next: user => setState({ user, loading: false }),
      error: () => setState({ user: null, loading: false }),
    });
    return () => subscription.unsubscribe();
  }, [userId]);

  return state;
}
