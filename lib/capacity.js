const count = (store, table) => { try { return Number(store.get("SELECT COUNT(*) AS n FROM " + table, []).n || 0); } catch { return 0; } };

export function getCapacityStats(store) {
  let dbBytes = null;
  try {
    const pc = store.get("PRAGMA page_count", []);
    const ps = store.get("PRAGMA page_size", []);
    const pcv = pc && (pc.page_count != null ? pc.page_count : Object.values(pc)[0]);
    const psv = ps && (ps.page_size != null ? ps.page_size : Object.values(ps)[0]);
    if (Number.isFinite(Number(pcv)) && Number.isFinite(Number(psv))) dbBytes = Number(pcv) * Number(psv);
  } catch {}
  const counts = {};
  const tables = ['episodes', 'facts', 'claims', 'traits', 'commitments', 'evidence_links', 'neuromod_state', 'somas', 'tunnels', 'candidates', 'tickets', 'sleep_summaries', 'notebook', 'state_snapshots', 'self_time_log', 'consequences', 'dmn_logs', 'multimodal_assets', 'audit'];
  for (const t of tables) counts[t] = count(store, t);
  let somasByStatus = []; try { somasByStatus = store.all("SELECT status, COUNT(*) AS n FROM somas GROUP BY status", []).map((r) => ({ status: r.status, n: Number(r.n || 0) })); } catch {}
  let tunnelTypes = []; try { tunnelTypes = store.all("SELECT tunnel_type, COUNT(*) AS n FROM tunnels GROUP BY tunnel_type", []).map((r) => ({ type: r.tunnel_type, n: Number(r.n || 0) })); } catch {}
  const avgTunnelsPerSoma = counts.somas ? Number((counts.tunnels / counts.somas).toFixed(1)) : 0;
  const warnings = [];
  if (counts.tunnels > 40000) warnings.push('tunnels_over_40000');
  if (avgTunnelsPerSoma > 30) warnings.push('avg_tunnels_per_soma_over_30');
  if (dbBytes != null && dbBytes > 512 * 1024 * 1024) warnings.push('db_over_512mb');
  if (counts.sleep_summaries > 500) warnings.push('sleep_summaries_over_500');
  return { generatedAt: Date.now(), readOnly: true, dbBytes, counts, somasByStatus, tunnelTypes, avgTunnelsPerSoma, warnings };
}
