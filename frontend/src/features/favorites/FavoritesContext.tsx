"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/features/auth/AuthContext";
import { getStoredToken, listingsApi } from "@/lib/api-client";
import { SavedListingDto } from "@/types";

interface FavoritesContextValue {
  savedItems: SavedListingDto[];
  savedIds: Set<string>;
  favCount: number;
  loading: boolean;
  error: string | null;
  needsDetailSync: boolean;
  refreshFavorites: (force?: boolean) => Promise<void>;
}

const EMPTY_SET = new Set<string>();

const DEFAULT_CONTEXT: FavoritesContextValue = {
  savedItems: [],
  savedIds: EMPTY_SET,
  favCount: 0,
  loading: false,
  error: null,
  needsDetailSync: false,
  refreshFavorites: async () => {},
};

const FavoritesContext = createContext<FavoritesContextValue>(DEFAULT_CONTEXT);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, role, isLoading: authLoading } = useAuth();
  const [savedItems, setSavedItems] = useState<SavedListingDto[]>([]);
  const [savedIdList, setSavedIdList] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsDetailSync, setNeedsDetailSync] = useState(false);

  const loadedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const requestVersionRef = useRef(0);
  const mutationEpochRef = useRef(0);
  const pendingMutationsRef = useRef<Map<string, boolean>>(new Map());
  const pendingIdsOverrideRef = useRef<string[] | null>(null);
  const savedItemsRef = useRef<SavedListingDto[]>([]);

  savedItemsRef.current = savedItems;

  const accountKey =
    !authLoading && user && role === "Tenant" && getStoredToken()
      ? user.accountId || user.email || String(user.id)
      : null;

  const refreshFavorites = useCallback(
    async (force = false) => {
      if (!accountKey) {
        loadedKeyRef.current = null;
        inFlightRef.current = null;
        pendingMutationsRef.current.clear();
        pendingIdsOverrideRef.current = null;
        setSavedItems([]);
        setSavedIdList([]);
        setNeedsDetailSync(false);
        setError(null);
        setLoading(false);
        return;
      }

      if (!force && loadedKeyRef.current === accountKey && !needsDetailSync) {
        return;
      }

      if (!force && inFlightRef.current?.key === accountKey) {
        return inFlightRef.current.promise;
      }

      const version = ++requestVersionRef.current;
      const startMutationEpoch = mutationEpochRef.current;
      pendingMutationsRef.current.clear();
      pendingIdsOverrideRef.current = null;
      const targetKey = accountKey;
      setLoading(true);
      setError(null);

      const promise = (async () => {
        try {
          const res = await listingsApi.getSavedListings();
          if (requestVersionRef.current !== version) return;
          if (res.isSuccess && Array.isArray(res.data)) {
            loadedKeyRef.current = targetKey;
            if (mutationEpochRef.current === startMutationEpoch) {
              setSavedItems(res.data);
              setSavedIdList(res.data.map((item) => String(item.listingId)));
              setNeedsDetailSync(false);
            } else {
              const previousById = new Map(
                savedItemsRef.current.map((item) => [String(item.listingId), item])
              );
              const fetchedById = new Map(
                res.data.map((item) => [String(item.listingId), item])
              );
              let nextIds =
                pendingIdsOverrideRef.current !== null
                  ? [...pendingIdsOverrideRef.current]
                  : res.data.map((item) => String(item.listingId));

              for (const [id, isFav] of pendingMutationsRef.current.entries()) {
                if (isFav) {
                  if (!nextIds.includes(id)) nextIds.push(id);
                } else {
                  nextIds = nextIds.filter((existingId) => existingId !== id);
                }
              }

              const nextItems: SavedListingDto[] = [];
              let missingDetails = false;
              for (const id of nextIds) {
                const item = fetchedById.get(id) ?? previousById.get(id);
                if (item) {
                  nextItems.push(item);
                } else {
                  missingDetails = true;
                }
              }

              pendingMutationsRef.current.clear();
              pendingIdsOverrideRef.current = null;
              setSavedItems(nextItems);
              setSavedIdList(nextIds);
              setNeedsDetailSync(missingDetails);
            }
            setError(null);
          } else {
            setError(res.error?.message || "Không thể tải danh sách tin đã lưu.");
          }
        } catch {
          if (requestVersionRef.current !== version) return;
          setError("Lỗi kết nối máy chủ khi tải danh sách tin đã lưu.");
        } finally {
          if (requestVersionRef.current === version && inFlightRef.current?.key === targetKey) {
            inFlightRef.current = null;
          }
          if (requestVersionRef.current === version) {
            setLoading(false);
          }
        }
      })();

      inFlightRef.current = { key: targetKey, promise };
      return promise;
    },
    [accountKey, needsDetailSync]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!accountKey) {
      requestVersionRef.current++;
      loadedKeyRef.current = null;
      inFlightRef.current = null;
      pendingMutationsRef.current.clear();
      pendingIdsOverrideRef.current = null;
      setSavedItems([]);
      setSavedIdList([]);
      setNeedsDetailSync(false);
      setError(null);
      setLoading(false);
      return;
    }

    if (loadedKeyRef.current !== accountKey) {
      refreshFavorites(false);
    }
  }, [authLoading, accountKey, refreshFavorites]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleFavUpdated = (e: Event) => {
      if (!accountKey) return;
      const detail = (e as CustomEvent<{ id?: string; isFavorite?: boolean; ids?: string[] }>).detail;
      if (Array.isArray(detail?.ids)) {
        const nextIds = [...new Set(detail.ids.map(String))];
        mutationEpochRef.current += 1;
        pendingIdsOverrideRef.current = nextIds;
        pendingMutationsRef.current.clear();
        setSavedIdList(nextIds);
        setSavedItems((prev) => prev.filter((item) => nextIds.includes(String(item.listingId))));
        return;
      }
      if (detail?.id && typeof detail?.isFavorite === "boolean") {
        const targetId = String(detail.id);
        mutationEpochRef.current += 1;
        pendingMutationsRef.current.set(targetId, detail.isFavorite);
        if (detail.isFavorite) {
          setSavedIdList((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
          setNeedsDetailSync((prev) => prev || !savedItemsRef.current.some((item) => String(item.listingId) === targetId));
        } else {
          setSavedIdList((prev) => prev.filter((id) => id !== targetId));
          setSavedItems((prev) => prev.filter((item) => String(item.listingId) !== targetId));
        }
      }
    };

    window.addEventListener("homematch:favorites-updated", handleFavUpdated);
    return () => {
      window.removeEventListener("homematch:favorites-updated", handleFavUpdated);
    };
  }, [accountKey]);

  const savedIds = useMemo(() => new Set(savedIdList), [savedIdList]);

  const value = useMemo<FavoritesContextValue>(
    () => ({
      savedItems,
      savedIds,
      favCount: savedIdList.length,
      loading,
      error,
      needsDetailSync,
      refreshFavorites,
    }),
    [savedItems, savedIds, savedIdList.length, loading, error, needsDetailSync, refreshFavorites]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  return useContext(FavoritesContext);
}
