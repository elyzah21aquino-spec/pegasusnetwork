export function getPunishmentStatus(row, now = Date.now()) {
  if (row.type === 'kick') return 'Recorded';
  const revokedByName = String(row.revoked_by_name || '').trim();
  const revokedByUuid = String(row.revoked_by_uuid || '').trim();
  const revokedAt = row.revoked_at_ms ?? row.revoked_at;
  const hasRevoker = [revokedByName, revokedByUuid].some((value) => value && value !== '#' && value.toLowerCase() !== 'null');
  const revocationNumber = Number(revokedAt);
  const hasRevocationTime = revokedAt !== null && revokedAt !== undefined && revokedAt !== ''
    && (Number.isFinite(revocationNumber) ? revocationNumber > 0 : !Number.isNaN(new Date(revokedAt).getTime()));
  if (hasRevoker || hasRevocationTime) return 'Revoked';
  if (row.until_ms === null || row.until_ms === undefined) {
    return Number(row.active_flag ?? 1) === 0 ? 'Revoked' : 'Unknown';
  }
  const until = Number(row.until_ms);
  if (until > 0 && until <= now) return 'Expired';
  if (Number(row.active_flag ?? 1) === 0) return 'Revoked';
  if (until <= 0) return 'Permanent';
  return 'Active';
}
