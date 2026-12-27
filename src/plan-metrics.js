export const PLAN_METRICS = Object.freeze({
  playtime: { label: 'Playtime', unit: 'duration', order: 'playtime_ms', description: 'Active playtime recorded by Plan, excluding AFK time where available.' },
  kills: { label: 'PvP Kills', unit: 'count', order: 'pvp_kills', description: 'Player-versus-player kills recorded by Plan.' },
  deaths: { label: 'Deaths', unit: 'count', order: 'deaths', description: 'Deaths recorded in Plan player sessions.' },
  mob_kills: { label: 'Mob Kills', unit: 'count', order: 'mob_kills', description: 'Mob kills recorded in Plan player sessions.' },
  sessions: { label: 'Sessions', unit: 'count', order: 'sessions', description: 'Number of recorded play sessions.' },
});

export const PLAN_PERIODS = Object.freeze({ all: 0, '7d': 7 * 86400000, '30d': 30 * 86400000 });
