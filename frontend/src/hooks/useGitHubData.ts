import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { githubApi } from '../services/api';

export const useUserInfo = (username: string) =>
  useQuery({
    queryKey: ['user', username.toLowerCase()],
    queryFn: ({ signal }) => githubApi.getUserInfo(username, signal),
  });

export const useRepositories = (username: string) =>
  useQuery({
    queryKey: ['repos', username.toLowerCase()],
    queryFn: ({ signal }) => githubApi.getUserRepositories(username, signal),
  });

export const useLanguages = (username: string) =>
  useQuery({
    queryKey: ['languages', username.toLowerCase()],
    queryFn: ({ signal }) => githubApi.getUserLanguageStats(username, signal),
  });

export const useActivity = (username: string) =>
  useQuery({
    queryKey: ['activity', username.toLowerCase()],
    queryFn: ({ signal }) => githubApi.getUserActivity(username, signal),
  });

/** Only users have a contribution calendar, so pass enabled: false for an organization. */
export const useContributions = (username: string, year: number | null = null, enabled = true) =>
  useQuery({
    queryKey: ['contributions', username.toLowerCase(), year],
    queryFn: ({ signal }) => githubApi.getUserContributions(username, year, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

const rateLimitQuery = {
  queryKey: ['rate-limit'],
  queryFn: ({ signal }: { signal: AbortSignal }) => githubApi.getRateLimit(signal),
};

/** True once the server is known to have no token. Reads what the header badge loaded, without another request. */
export const useServerLacksToken = (): boolean =>
  useQuery({ ...rateLimitQuery, enabled: false }).data?.authenticated === false;

export const useRateLimit = () =>
  useQuery({
    ...rateLimitQuery,
    refetchInterval: 60_000,
    staleTime: 0,
    retry: false,
  });
