import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';

import { useResource } from '../../components/useResource';
import { getTemplate } from '../../services/storage';

export function useTemplate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  return useResource(useCallback(async () => {
    const template = await getTemplate(db, id);
    if (!template) throw new Error('This template is unavailable.');
    return template;
  }, [db, id]), true);
}
