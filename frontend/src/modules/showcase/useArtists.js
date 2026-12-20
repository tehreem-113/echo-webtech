import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { API_BASE } from "./ui";

// Loads artists from GET /api/artists. refetch() reloads them.
export default function useArtists() {
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    axios
      .get(`${API_BASE}/api/artists`)
      .then((res) => { if (!cancelled) setArtists(res.data.data || []); })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || "Could not load artists from the server.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  return { artists, loading, error, refetch };
}
